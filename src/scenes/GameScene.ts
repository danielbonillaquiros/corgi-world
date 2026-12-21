import Phaser from 'phaser';
import { IMAGE_KEYS } from '@/config/AssetConfig';
import { GROUND, PLAYER } from '@/config/GameConfig';
import { Corgi } from '@/entities/Corgi';
import type { Mango } from '@/entities/Mango';
import type { Obstacle } from '@/entities/Obstacle';
import { ParallaxSystem } from '@/systems/ParallaxSystem';
import { InputSystem } from '@/systems/InputSystem';
import { SpawnSystem } from '@/systems/SpawnSystem';
import { DifficultySystem } from '@/systems/DifficultySystem';
import { AudioSystem } from '@/systems/AudioSystem';
import { SaveSystem } from '@/systems/SaveSystem';
import { Hud } from '@/ui/Hud';
import { createButton } from '@/ui/Button';
import { Rng, createSeed } from '@/utils/rng';
import type { GameOverData } from '@/scenes/GameOverScene';

const GROUND_COLLIDER_WIDTH = 4000;

/**
 * Owns a single run end-to-end: scrolling world, player, spawning,
 * difficulty, HUD and game-feel effects. Menu/GameOver are separate
 * scenes layered on top so this scene's lifecycle stays "one run".
 */
export class GameScene extends Phaser.Scene {
  private parallax!: ParallaxSystem;
  private spawnSystem!: SpawnSystem;
  private difficulty!: DifficultySystem;
  private audio!: AudioSystem;
  private hud!: Hud;
  private inputSystem!: InputSystem;
  private corgi!: Corgi;
  private groundCollider!: Phaser.GameObjects.Rectangle;

  private sparkEmitter!: Phaser.GameObjects.Particles.ParticleEmitter;
  private dustEmitter!: Phaser.GameObjects.Particles.ParticleEmitter;
  private impactEmitter!: Phaser.GameObjects.Particles.ParticleEmitter;
  private hitFlash!: Phaser.GameObjects.Rectangle;

  private groundY = 0;
  private mangoCount = 0;
  private runEnded = false;
  private paused = false;
  private pauseOverlay?: Phaser.GameObjects.Container;
  private hintText?: Phaser.GameObjects.Text;

  constructor() {
    super('Game');
  }

  create(): void {
    this.runEnded = false;
    this.paused = false;
    this.mangoCount = 0;
    this.groundY = this.scale.height - GROUND.marginFromBottom;

    this.audio = new AudioSystem(this);
    this.parallax = new ParallaxSystem(this);
    this.spawnSystem = new SpawnSystem(this, new Rng(createSeed()));
    this.spawnSystem.reset(this.groundY, this.scale.width, this.playerX());
    this.difficulty = new DifficultySystem();
    this.difficulty.reset();

    // origin (0.5, 0) so `groundY` is this collider's top surface — Corgi's
    // body is tuned to rest flush against that surface (see PLAYER config).
    this.groundCollider = this.add
      .rectangle(0, this.groundY, GROUND_COLLIDER_WIDTH, 24, 0x000000, 0)
      .setOrigin(0.5, 0);
    this.physics.add.existing(this.groundCollider, true);

    this.corgi = new Corgi(this, this.playerX(), this.groundY);
    this.physics.add.collider(this.corgi, this.groundCollider);
    this.corgi.startRunning();
    this.corgi.on('corgi-jump', () => this.onCorgiJump());
    this.corgi.on('corgi-land', () => this.onCorgiLand());

    this.physics.add.overlap(this.corgi, this.spawnSystem.getMangoes(), (_c, mango) => {
      this.onMangoOverlap(mango as Mango);
    });
    this.physics.add.overlap(this.corgi, this.spawnSystem.getObstacles(), (_c, obstacle) => {
      this.onObstacleOverlap(obstacle as Obstacle);
    });

    this.sparkEmitter = this.add
      .particles(0, 0, IMAGE_KEYS.particleSpark, {
        lifespan: 450,
        speed: { min: 60, max: 180 },
        scale: { start: 1, end: 0 },
        alpha: { start: 1, end: 0 },
        quantity: 1,
        emitting: false,
      })
      .setDepth(50);

    this.dustEmitter = this.add
      .particles(0, 0, IMAGE_KEYS.particleDust, {
        lifespan: 320,
        speed: { min: 30, max: 90 },
        scale: { start: 0.9, end: 0 },
        alpha: { start: 0.7, end: 0 },
        gravityY: 260,
        emitting: false,
      })
      .setDepth(9);

    this.impactEmitter = this.add
      .particles(0, 0, IMAGE_KEYS.particleDust, {
        lifespan: 550,
        speed: { min: 140, max: 340 },
        scale: { start: 1.6, end: 0 },
        alpha: { start: 1, end: 0 },
        gravityY: 500,
        tint: 0xff6a3d,
        emitting: false,
      })
      .setDepth(52);

    this.hitFlash = this.add
      .rectangle(0, 0, this.scale.width, this.scale.height, 0xff2d2d, 1)
      .setOrigin(0, 0)
      .setAlpha(0)
      .setDepth(300)
      .setScrollFactor(0);

    this.hud = new Hud(
      this,
      {
        onPause: () => this.togglePause(),
        onToggleMute: () => this.audio.toggleMuted(),
      },
      this.audio.isMuted(),
    );

    this.inputSystem = new InputSystem(this, (x, y) =>
      this.hud.getBlockedZones().some((zone) => zone.contains(x, y)),
    );
    this.inputSystem.on('jumpdown', () => {
      if (this.runEnded || this.paused) return;
      this.corgi.requestJump();
      this.corgi.setJumpHeld(true);
      this.hideHint();
    });
    this.inputSystem.on('jumpup', () => {
      if (this.runEnded || this.paused) return;
      this.corgi.setJumpHeld(false);
    });

    this.hintText = this.add
      .text(this.scale.width / 2, this.scale.height * 0.3, 'Tap or press Space to jump', {
        fontFamily: '"Press Start 2P", monospace',
        fontSize: '11px',
        color: '#2b1608',
        backgroundColor: '#fff3c4',
        padding: { x: 10, y: 6 },
      })
      .setOrigin(0.5)
      .setDepth(300)
      .setAlpha(0.9);

    this.handleResize(this.scale.width, this.scale.height);
    this.scale.on('resize', (size: Phaser.Structs.Size) =>
      this.handleResize(size.width, size.height),
    );

    this.game.events.on(Phaser.Core.Events.BLUR, () => {
      if (!this.runEnded) this.setPaused(true);
    });

    this.audio.startMusic();
    this.audio.startAmbient();
  }

  private playerX(): number {
    return this.scale.width * PLAYER.screenXRatio;
  }

  private handleResize(width: number, height: number): void {
    const previousGroundY = this.groundY;
    this.groundY = height - GROUND.marginFromBottom;
    const groundYDelta = this.groundY - previousGroundY;

    this.parallax.resize(width, height, this.groundY);
    this.spawnSystem.setViewportWidth(width);
    this.spawnSystem.setGroundY(this.groundY);
    this.hud.layout(width);

    // Shift by the ground's delta (not snap to it) so a resize mid-jump
    // preserves height-above-ground instead of yanking the corgi onto the
    // new floor.
    this.corgi.setPosition(this.playerX(), this.corgi.y + groundYDelta);
    this.groundCollider.setPosition(width / 2, this.groundY);
    (this.groundCollider.body as Phaser.Physics.Arcade.StaticBody).updateFromGameObject();

    this.hintText?.setPosition(width / 2, height * 0.3);
    this.hitFlash.setSize(width, height);
  }

  private hideHint(): void {
    if (!this.hintText) return;
    this.tweens.add({
      targets: this.hintText,
      alpha: 0,
      duration: 200,
      onComplete: () => {
        this.hintText?.destroy();
        this.hintText = undefined;
      },
    });
  }

  private onCorgiJump(): void {
    this.audio.playSfx('jump', 0.7);
    this.dustEmitter.explode(4, this.corgi.x, this.groundY);
  }

  private onCorgiLand(): void {
    this.audio.playSfx('land', 0.6);
    this.dustEmitter.explode(8, this.corgi.x, this.groundY);
  }

  private onMangoOverlap(mango: Mango): void {
    if (!mango.isActive) return;
    mango.collect();
    mango.recycle();
    this.mangoCount += 1;
    this.hud.setMangoCount(this.mangoCount);
    this.audio.playSfx('collect', 0.8);
    this.sparkEmitter.explode(10, mango.x, mango.y);
    this.spawnSparkle(mango.x, mango.y);
  }

  private spawnSparkle(x: number, y: number): void {
    const star = this.add
      .image(x, y, IMAGE_KEYS.particleSpark)
      .setScale(0.5)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(51);
    this.tweens.add({
      targets: star,
      scale: 2.4,
      alpha: 0,
      duration: 260,
      ease: 'Cubic.easeOut',
      onComplete: () => star.destroy(),
    });
  }

  private onObstacleOverlap(_obstacle: Obstacle): void {
    if (this.runEnded) return;
    this.runEnded = true;

    this.corgi.playHit();
    this.cameras.main.shake(280, 0.018);
    this.impactEmitter.explode(18, this.corgi.x, this.corgi.y - 60);
    this.flashHit();
    this.audio.playSfx('gameOver', 0.8);

    const distanceMeters = this.difficulty.getDistanceMeters();
    const { newBestDistance } = SaveSystem.recordRun(distanceMeters, this.mangoCount);

    this.time.delayedCall(650, () => {
      const data: GameOverData = {
        mangoes: this.mangoCount,
        distanceMeters,
        bestDistanceMeters: SaveSystem.load().bestDistanceMeters,
        isNewBestDistance: newBestDistance,
      };
      this.scene.pause('Game');
      this.scene.launch('GameOver', data);
    });
  }

  /** Red screen flash + a few rapid corgi tint-flickers, so a collision
   * reads clearly even at a glance. */
  private flashHit(): void {
    this.hitFlash.setAlpha(0.5);
    this.tweens.add({
      targets: this.hitFlash,
      alpha: 0,
      duration: 350,
      ease: 'Cubic.easeOut',
    });

    this.corgi.setTintFill(0xffffff);
    let flickers = 0;
    const flicker = () => {
      flickers += 1;
      if (flickers > 5) {
        this.corgi.clearTint();
        return;
      }
      if (flickers % 2 === 0) {
        this.corgi.setTintFill(0xffffff);
      } else {
        this.corgi.clearTint();
      }
      this.time.delayedCall(60, flicker);
    };
    this.time.delayedCall(60, flicker);
  }

  private togglePause(): void {
    this.setPaused(!this.paused);
  }

  private setPaused(paused: boolean): void {
    if (this.runEnded || this.paused === paused) return;
    this.paused = paused;
    this.hud.setPauseIcon(paused);

    if (paused) {
      this.physics.world.pause();
      this.tweens.pauseAll();
      this.showPauseOverlay();
    } else {
      this.physics.world.resume();
      this.tweens.resumeAll();
      this.hidePauseOverlay();
    }
  }

  private showPauseOverlay(): void {
    const { width, height } = this.scale;
    const container = this.add.container(0, 0).setDepth(400);

    const dim = this.add.graphics();
    dim.fillStyle(0x0c1a2b, 0.5);
    dim.fillRect(0, 0, width, height);

    const label = this.add
      .text(width / 2, height / 2 - 30, 'PAUSED', {
        fontFamily: '"Press Start 2P", monospace',
        fontSize: '20px',
        color: '#ffffff',
      })
      .setOrigin(0.5);

    const resumeButton = createButton(this, width / 2, height / 2 + 40, 'RESUME', () =>
      this.setPaused(false),
    );

    container.add([dim, label, resumeButton]);
    this.pauseOverlay = container;
  }

  private hidePauseOverlay(): void {
    this.pauseOverlay?.destroy();
    this.pauseOverlay = undefined;
  }

  update(_time: number, delta: number): void {
    if (this.runEnded || this.paused) return;

    this.difficulty.update(delta);
    const speed = this.difficulty.getSpeed();
    const tier = this.difficulty.getTier();

    this.parallax.update((speed * delta) / 1000);
    this.spawnSystem.update(delta, this.difficulty.getDistancePx(), speed, tier);
    this.corgi.update(delta, speed);
    this.hud.setDistanceMeters(this.difficulty.getDistanceMeters());
  }
}
