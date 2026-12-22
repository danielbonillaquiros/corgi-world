import type Phaser from 'phaser';
import { IMAGE_KEYS } from '@/config/AssetConfig';

/**
 * Procedurally draws placeholder textures for anything that doesn't have
 * dedicated art (currently just the sky backdrop and collection/impact
 * particles). Each is generated once via Graphics -> generateTexture so
 * the rest of the game just treats them as normal textures. Replacing any
 * of these later only means dropping a real PNG into public/assets and
 * pointing the matching key at it in AssetConfig — ground, obstacles and
 * decorations already moved to real art (see utils/groundTexture.ts and
 * systems/TerrainIndex.ts).
 */
export function generatePlaceholderTextures(scene: Phaser.Scene): void {
  generateSkyGradient(scene);
  generateSpark(scene);
  generateDust(scene);
}

function generateSkyGradient(scene: Phaser.Scene): void {
  const key = IMAGE_KEYS.skyGradient;
  if (scene.textures.exists(key)) return;
  const w = 4;
  const h = 512;
  const canvasTexture = scene.textures.createCanvas(key, w, h);
  if (!canvasTexture) return;
  const ctx = canvasTexture.getContext();
  const gradient = ctx.createLinearGradient(0, 0, 0, h);
  gradient.addColorStop(0, '#6fb9ef');
  gradient.addColorStop(0.55, '#8fd7fd');
  gradient.addColorStop(1, '#dff4fb');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, w, h);
  canvasTexture.refresh();
}

function generateSpark(scene: Phaser.Scene): void {
  const key = IMAGE_KEYS.particleSpark;
  if (scene.textures.exists(key)) return;
  const size = 10;
  const g = scene.add.graphics();
  g.fillStyle(0xfff3c4, 1);
  g.fillCircle(size / 2, size / 2, size / 2);
  g.fillStyle(0xffd23f, 1);
  g.fillCircle(size / 2, size / 2, size / 3);
  g.generateTexture(key, size, size);
  g.destroy();
}

function generateDust(scene: Phaser.Scene): void {
  const key = IMAGE_KEYS.particleDust;
  if (scene.textures.exists(key)) return;
  const size = 12;
  const g = scene.add.graphics();
  g.fillStyle(0xd8c9a8, 0.9);
  g.fillCircle(size / 2, size / 2, size / 2);
  g.generateTexture(key, size, size);
  g.destroy();
}
