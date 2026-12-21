import Phaser from 'phaser';
import { IMAGE_KEYS, CORGI_ANIMATIONS } from '@/config/AssetConfig';
import { PHYSICS, PLAYER, SCROLL } from '@/config/GameConfig';
import type { PlayerAnimState } from '@/types';

const ANIM_KEY = (state: PlayerAnimState): string => `corgi-${state}`;

/**
 * The player character. Horizontal position is fixed on screen (the world
 * scrolls instead, per the endless-runner brief) — this entity only ever
 * simulates vertical motion, driven by Arcade Physics for consistent,
 * frame-rate-independent jumps.
 *
 * Responsive-platforming feel (coyote time, input buffering, variable jump
 * height, squashy landings) is implemented directly here rather than via a
 * generic "input system" indirection, since all of it is really one
 * cohesive piece of player-feel tuning that reads best kept together.
 */
export class Corgi extends Phaser.Physics.Arcade.Sprite {
  private animState: PlayerAnimState = 'idle';
  private isRunningMode = false;

  private timeSinceGrounded = Infinity;
  private timeSinceJumpPressed = Infinity;
  private landingTimer = 0;
  private hit = false;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    Corgi.ensureAnimations(scene);

    super(scene, x, y, IMAGE_KEYS.corgi, CORGI_ANIMATIONS.idle.frames[0]);
    scene.add.existing(this);
    scene.physics.add.existing(this);

    // The art is pre-processed (see AssetConfig's comment on ASSET_PATHS.corgi)
    // so every frame's feet sit flush with the bottom edge — a single fixed
    // origin is correct here (per-frame custom pivots were tried instead of
    // touching the art, but Arcade Physics resyncs body position from the
    // sprite's current display origin every step, so a pivot that changes
    // with the animation frame fed back into the simulated position itself).
    this.setOrigin(0.5, 1);
    this.setScale(PLAYER.spriteScale);
    this.setDepth(10);

    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setSize(PLAYER.bodyWidth, PLAYER.bodyHeight);
    body.setOffset(PLAYER.bodyOffsetX, PLAYER.bodyOffsetY);
    body.setAllowGravity(true);
    body.setGravityY(PHYSICS.gravity);
    body.setMaxVelocityY(PHYSICS.maxFallSpeed);
    body.setCollideWorldBounds(false);

    this.playState('idle');
  }

  private static ensureAnimations(scene: Phaser.Scene): void {
    for (const [state, def] of Object.entries(CORGI_ANIMATIONS) as [
      PlayerAnimState,
      (typeof CORGI_ANIMATIONS)[keyof typeof CORGI_ANIMATIONS],
    ][]) {
      const key = ANIM_KEY(state);
      if (scene.anims.exists(key)) continue;
      scene.anims.create({
        key,
        frames: def.frames.map((frame) => ({ key: IMAGE_KEYS.corgi, frame })),
        frameRate: def.frameRate,
        repeat: def.repeat,
      });
    }
  }

  /** Begins the auto-run (called once gameplay starts, after any intro idle). */
  startRunning(): void {
    this.isRunningMode = true;
    if (this.isGrounded() && this.animState !== 'hit') {
      this.playState('run');
    }
  }

  stopRunning(): void {
    this.isRunningMode = false;
  }

  setJumpHeld(held: boolean): void {
    if (!held) this.applyJumpCut();
  }

  /** Registers a jump press this frame; buffering means it still fires if
   * the corgi lands shortly after the press. */
  requestJump(): void {
    this.timeSinceJumpPressed = 0;
  }

  isGrounded(): boolean {
    const body = this.body as Phaser.Physics.Arcade.Body;
    return body.blocked.down || body.touching.down;
  }

  /** @param delta ms since last frame. @param scrollSpeed current world scroll speed, used to scale run animation playback. */
  update(delta: number, scrollSpeed: number): void {
    const body = this.body as Phaser.Physics.Arcade.Body;
    const grounded = this.isGrounded();

    if (grounded) {
      this.timeSinceGrounded = 0;
    } else {
      this.timeSinceGrounded += delta;
    }
    this.timeSinceJumpPressed += delta;

    // Extra gravity while falling makes the arc feel snappier without
    // affecting the rise, which stays governed by jumpVelocity alone.
    body.setAccelerationY(
      body.velocity.y > 0 ? PHYSICS.gravity * (PHYSICS.fallGravityMultiplier - 1) : 0,
    );

    if (!this.hit) {
      this.tryConsumeBufferedJump();
      this.updateAnimationState(grounded, delta);
    }

    if (this.animState === 'run') {
      this.anims.timeScale = Phaser.Math.Clamp(scrollSpeed / SCROLL.baseSpeed, 0.6, 2.2);
    } else {
      this.anims.timeScale = 1;
    }
  }

  private tryConsumeBufferedJump(): void {
    const canJump = this.timeSinceGrounded <= PHYSICS.coyoteTimeMs;
    const wantsJump = this.timeSinceJumpPressed <= PHYSICS.jumpBufferMs;
    if (canJump && wantsJump) {
      this.performJump();
    }
  }

  private performJump(): void {
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setVelocityY(PHYSICS.jumpVelocity);
    this.timeSinceGrounded = Infinity;
    this.timeSinceJumpPressed = Infinity;
    this.playState('jump');
    this.emit('corgi-jump');
  }

  private applyJumpCut(): void {
    const body = this.body as Phaser.Physics.Arcade.Body;
    if (body.velocity.y < 0) {
      body.setVelocityY(body.velocity.y * PHYSICS.jumpCutMultiplier);
    }
  }

  private updateAnimationState(grounded: boolean, delta: number): void {
    const body = this.body as Phaser.Physics.Arcade.Body;

    if (!grounded) {
      if (body.velocity.y < 0 && this.animState !== 'jump') {
        this.playState('jump');
      } else if (body.velocity.y >= 0 && this.animState !== 'fall') {
        this.playState('fall');
      }
      return;
    }

    // Just touched down after being airborne: brief landing squash.
    if (this.animState === 'jump' || this.animState === 'fall') {
      this.playState('land');
      this.landingTimer = 90;
      this.emit('corgi-land');
      return;
    }

    if (this.animState === 'land') {
      this.landingTimer -= delta;
      if (this.landingTimer > 0) return;
    }

    const desired: PlayerAnimState = this.isRunningMode ? 'run' : 'idle';
    if (this.animState !== desired) {
      this.playState(desired);
    }
  }

  playHit(): void {
    this.hit = true;
    this.playState('hit');
  }

  reset(x: number, y: number): void {
    this.hit = false;
    this.isRunningMode = false;
    this.timeSinceGrounded = Infinity;
    this.timeSinceJumpPressed = Infinity;
    this.landingTimer = 0;
    this.setPosition(x, y);
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setVelocity(0, 0);
    body.setAcceleration(0, 0);
    this.playState('idle');
  }

  private playState(state: PlayerAnimState): void {
    this.animState = state;
    this.play(ANIM_KEY(state), true);
  }

  getState(): PlayerAnimState {
    return this.animState;
  }
}
