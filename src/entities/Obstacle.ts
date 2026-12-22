import Phaser from 'phaser';
import { IMAGE_KEYS } from '@/config/AssetConfig';
import { TERRAIN } from '@/config/GameConfig';
import { getTerrainTile, type ObstacleTileName } from '@/systems/TerrainIndex';
import type { Recyclable } from '@/types';

export type ObstacleVariant = ObstacleTileName;

/**
 * A ground obstacle the corgi must jump. Pooled like Mango; recycled once
 * it scrolls past the left edge of the screen. Texture frame and
 * collision body both come from the real tileset's own index (see
 * TerrainIndex) rather than a generic inset, so the hitbox matches each
 * obstacle's actual silhouette (a thin fallen branch and a squat boulder
 * don't get the same hitbox).
 */
export class Obstacle extends Phaser.Physics.Arcade.Sprite implements Recyclable {
  private variant: ObstacleVariant = 'rock_small';

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, IMAGE_KEYS.terrainTileset, 0);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(6);
    this.setOrigin(0.5, 1);
    this.setScale(TERRAIN.scale);
  }

  activate(x: number, y: number, variant: ObstacleVariant): void {
    this.variant = variant;
    const tile = getTerrainTile(this.scene, variant);
    this.setFrame(tile.id);
    this.setPosition(x, y);
    this.setActive(true);
    this.setVisible(true);

    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    body.enable = true;

    const bounds = tile.collision?.bounds ?? [0, 0, this.width, this.height];
    const [left, top, right, bottom] = bounds;
    body.setSize(right - left, bottom - top);
    body.setOffset(left, top);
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
