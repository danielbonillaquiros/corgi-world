import Phaser from 'phaser';
import type { Recyclable } from '@/types';

/**
 * Purely cosmetic ground clutter (ferns, flowers, pebbles, fallen leaves)
 * with no physics body — fills out the procedural generation without
 * affecting gameplay. Pooled the same way as Mango/Obstacle for a stable
 * memory footprint.
 */
export class Decoration extends Phaser.GameObjects.Image implements Recyclable {
  constructor(scene: Phaser.Scene, x: number, y: number, texture: string, frame?: number) {
    super(scene, x, y, texture, frame);
    scene.add.existing(this);
    this.setOrigin(0.5, 1);
    this.setDepth(4);
  }

  activate(x: number, y: number, texture: string, frame: number, scale: number): void {
    this.setTexture(texture, frame);
    this.setPosition(x, y);
    this.setScale(scale);
    this.setActive(true);
    this.setVisible(true);
  }

  get isActive(): boolean {
    return this.active;
  }

  recycle(): void {
    this.setActive(false);
    this.setVisible(false);
  }
}
