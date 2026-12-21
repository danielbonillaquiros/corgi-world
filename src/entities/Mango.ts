import Phaser from 'phaser';
import { IMAGE_KEYS, MANGO_SHEET } from '@/config/AssetConfig';
import type { Recyclable } from '@/types';

const SHIMMER_ANIM_KEY = 'mango-shimmer';

/**
 * A collectible mango. Pooled via a Phaser Group (see SpawnSystem) rather
 * than created/destroyed per pickup, so long sessions don't churn garbage.
 * Visually distinct from the decorative mangoes painted into the
 * background art: bright, gently bobbing and shimmering, and always at
 * ground-jump height rather than hanging in canopy art.
 */
export class Mango extends Phaser.Physics.Arcade.Sprite implements Recyclable {
  private bobTween?: Phaser.Tweens.Tween;
  private collected = false;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, IMAGE_KEYS.mango);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    Mango.ensureAnimations(scene);
    this.setScale(1.3);
    this.setDepth(5);
  }

  private static ensureAnimations(scene: Phaser.Scene): void {
    if (scene.anims.exists(SHIMMER_ANIM_KEY)) return;
    scene.anims.create({
      key: SHIMMER_ANIM_KEY,
      frames: scene.anims.generateFrameNumbers(IMAGE_KEYS.mango, {
        start: 0,
        end: MANGO_SHEET.columns - 1,
      }),
      frameRate: 8,
      repeat: -1,
    });
  }

  activate(x: number, y: number): void {
    this.collected = false;
    this.setPosition(x, y);
    this.setActive(true);
    this.setVisible(true);
    this.setAlpha(1);
    this.setScale(1.3);
    this.play(SHIMMER_ANIM_KEY);

    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    body.enable = true;
    body.setSize(this.width * 0.7, this.height * 0.7);
    body.setOffset(this.width * 0.15, this.height * 0.15);

    this.bobTween?.remove();
    this.bobTween = this.scene.tweens.add({
      targets: this,
      y: y - 10,
      duration: 520,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  get isActive(): boolean {
    return this.active && !this.collected;
  }

  collect(): void {
    this.collected = true;
  }

  recycle(): void {
    this.collected = true;
    this.bobTween?.remove();
    this.bobTween = undefined;
    this.setActive(false);
    this.setVisible(false);
    const body = this.body as Phaser.Physics.Arcade.Body | null;
    if (body) body.enable = false;
  }
}
