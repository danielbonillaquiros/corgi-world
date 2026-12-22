import type Phaser from 'phaser';
import { IMAGE_KEYS, TERRAIN_SHEET } from '@/config/AssetConfig';
import { getTerrainTile } from '@/systems/TerrainIndex';

/**
 * Stamps the real grass-top + soil-fill tileset frames into a single
 * vertically-stacked texture under IMAGE_KEYS.groundTile, replacing the
 * old procedurally-drawn placeholder with actual art from
 * mango-forest-tileset.png. ParallaxSystem's ground layer just tiles
 * whatever texture lives at that key, so no changes needed there.
 */
export function buildGroundTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists(IMAGE_KEYS.groundTile)) return;

  const grass = getTerrainTile(scene, 'grass_middle_1');
  const soil = getTerrainTile(scene, 'soil_fill_1');
  const size = TERRAIN_SHEET.frameWidth;

  const rt = scene.make.renderTexture({ width: size, height: size * 2 }, false);
  rt.drawFrame(IMAGE_KEYS.terrainTileset, grass.id, 0, 0);
  rt.drawFrame(IMAGE_KEYS.terrainTileset, soil.id, 0, size);
  rt.saveTexture(IMAGE_KEYS.groundTile);
  rt.destroy();
}
