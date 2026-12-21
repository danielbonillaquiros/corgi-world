import type Phaser from 'phaser';
import { IMAGE_KEYS } from '@/config/AssetConfig';

/**
 * Procedurally draws every placeholder texture that doesn't have a
 * dedicated hand-painted asset yet (ground, obstacles, particles,
 * decorations, sky backdrop). Each is generated once via Graphics ->
 * generateTexture so the rest of the game just treats them as normal
 * textures. Replacing any of these later only means dropping a real PNG
 * into public/assets and pointing the matching key at it in AssetConfig.
 */
export function generatePlaceholderTextures(scene: Phaser.Scene): void {
  generateSkyGradient(scene);
  generateGroundTile(scene);
  generateObstacleRock(scene);
  generateObstacleLog(scene);
  generateSpark(scene);
  generateDust(scene);
  generateDecorPebble(scene);
  generateDecorTuft(scene);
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

function generateGroundTile(scene: Phaser.Scene): void {
  const key = IMAGE_KEYS.groundTile;
  if (scene.textures.exists(key)) return;
  const w = 64;
  const h = 64;
  const g = scene.add.graphics();

  // Dirt base.
  g.fillStyle(0x5a3a1a, 1);
  g.fillRect(0, 0, w, h);
  g.fillStyle(0x6b4423, 1);
  g.fillRect(0, 10, w, h - 10);

  // Speckles for a bit of texture without breaking the flat pixel-art look.
  const speckles: Array<[number, number, number]> = [
    [6, 20, 0x4a2e14],
    [22, 34, 0x4a2e14],
    [40, 18, 0x4a2e14],
    [52, 44, 0x4a2e14],
    [14, 48, 0x764b28],
    [34, 52, 0x764b28],
  ];
  for (const [x, y, color] of speckles) {
    g.fillStyle(color, 1);
    g.fillRect(x, y, 4, 4);
  }

  // Grass top strip.
  g.fillStyle(0x5a8f3e, 1);
  g.fillRect(0, 0, w, 12);
  g.fillStyle(0x7ab857, 1);
  g.fillRect(0, 0, w, 5);
  for (let x = 0; x < w; x += 8) {
    g.fillStyle(0x6bab4a, 1);
    g.fillRect(x, 3, 4, 6);
  }

  g.generateTexture(key, w, h);
  g.destroy();
}

function generateObstacleRock(scene: Phaser.Scene): void {
  const key = IMAGE_KEYS.obstacleRock;
  if (scene.textures.exists(key)) return;
  const w = 46;
  const h = 44;
  const g = scene.add.graphics();

  g.fillStyle(0x6e7378, 1);
  g.fillRoundedRect(2, 10, w - 4, h - 10, 6);
  g.fillStyle(0x8a8f94, 1);
  g.fillRoundedRect(4, 6, w - 8, h - 16, 8);
  g.fillStyle(0xa7acb0, 1);
  g.fillRoundedRect(8, 8, w * 0.4, h * 0.28, 4);

  // Mossy cap to tie it to the tropical setting.
  g.fillStyle(0x5a8f3e, 1);
  g.fillEllipse(w * 0.35, 9, 18, 7);
  g.fillEllipse(w * 0.68, 6, 14, 6);

  g.lineStyle(2, 0x4a4e52, 0.8);
  g.strokeRoundedRect(4, 6, w - 8, h - 16, 8);

  g.generateTexture(key, w, h);
  g.destroy();
}

function generateObstacleLog(scene: Phaser.Scene): void {
  const key = IMAGE_KEYS.obstacleLog;
  if (scene.textures.exists(key)) return;
  const w = 64;
  const h = 34;
  const g = scene.add.graphics();

  g.fillStyle(0x6b4423, 1);
  g.fillRoundedRect(0, 4, w, h - 4, 6);
  g.fillStyle(0x815420, 1);
  g.fillRoundedRect(0, 4, w, h - 14, 6);

  // End-cap rings.
  g.fillStyle(0xcf9a5f, 1);
  g.fillEllipse(6, h / 2, 9, h / 2 - 2);
  g.fillStyle(0x9a6a37, 1);
  g.fillEllipse(6, h / 2, 5, h / 2 - 6);

  // Bark texture lines.
  for (let x = 14; x < w; x += 10) {
    g.fillStyle(0x5a3a1a, 0.6);
    g.fillRect(x, 6, 2, h - 10);
  }

  g.lineStyle(2, 0x4a2e14, 0.8);
  g.strokeRoundedRect(0, 4, w, h - 4, 6);

  g.generateTexture(key, w, h);
  g.destroy();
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

function generateDecorPebble(scene: Phaser.Scene): void {
  const key = IMAGE_KEYS.decorPebble;
  if (scene.textures.exists(key)) return;
  const w = 16;
  const h = 10;
  const g = scene.add.graphics();
  g.fillStyle(0x7d8186, 1);
  g.fillEllipse(w / 2, h / 2 + 1, w * 0.9, h * 0.8);
  g.fillStyle(0x9ba0a4, 1);
  g.fillEllipse(w / 2 - 2, h / 2 - 1, w * 0.4, h * 0.35);
  g.generateTexture(key, w, h);
  g.destroy();
}

function generateDecorTuft(scene: Phaser.Scene): void {
  const key = IMAGE_KEYS.decorTuft;
  if (scene.textures.exists(key)) return;
  const w = 22;
  const h = 20;
  const g = scene.add.graphics();
  g.fillStyle(0x4c7a2a, 1);
  g.fillTriangle(w * 0.1, h, w * 0.4, h * 0.15, w * 0.55, h);
  g.fillTriangle(w * 0.35, h, w * 0.65, h * 0.05, w * 0.8, h);
  g.fillTriangle(w * 0.55, h, w * 0.85, h * 0.3, w, h);
  g.fillStyle(0x6bab4a, 1);
  g.fillTriangle(w * 0.2, h, w * 0.42, h * 0.35, w * 0.5, h);
  g.generateTexture(key, w, h);
  g.destroy();
}
