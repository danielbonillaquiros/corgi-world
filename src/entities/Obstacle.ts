import Phaser from 'phaser';
import { IMAGE_KEYS } from '@/config/AssetConfig';
import { OBSTACLE } from '@/config/GameConfig';
import type { Recyclable } from '@/types';

export type ObstacleVariant = 'rock' | 'log';

const TEXTURE_BY_VARIANT: Record<ObstacleVariant, string> = {
  rock: IMAGE_KEYS.obstacleRock,
  log: IMAGE_KEYS.obstacleLog,
};

/** Fraction of the visual size used for the collision body, so edges of
 * the art (moss tufts, bark highlights) don't cause unfair hits. */
const BODY_INSET = 0.82;

/**
 * A ground obstacle the corgi must jump. Pooled like Mango; recycled once
 * it scrolls past the left edge of the screen.
 */
export class Obstacle extends Phaser.Physics.Arcade.Sprite implements Recyclable {
  private variant: ObstacleVariant = 'rock';

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, IMAGE_KEYS.obstacleRock);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(6);
    this.setOrigin(0.5, 1);
    this.setScale(OBSTACLE.scale);
  }

  activate(x: number, y: number, variant: ObstacleVariant): void {
    this.variant = variant;
    this.setTexture(TEXTURE_BY_VARIANT[variant]);
    this.setPosition(x, y);
    this.setActive(true);
    this.setVisible(true);

    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    body.enable = true;
    body.setSize(this.width * BODY_INSET, this.height * BODY_INSET);
    body.setOffset((this.width * (1 - BODY_INSET)) / 2, this.height * (1 - BODY_INSET));
  }

  get isActive(): boolean {
    return this.active;
  }

  getVariant(): ObstacleVariant {
    return this.variant;
  }

  recycle(): void {
    this.setActive(false);
    this.setVisible(false);
    const body = this.body as Phaser.Physics.Arcade.Body | null;
    if (body) body.enable = false;
  }
}
