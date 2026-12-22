import Phaser from 'phaser';
import {
  ASSET_PATHS,
  AUDIO_PATHS,
  CORGI_SHEET,
  MANGO_SHEET,
  TERRAIN_SHEET,
  TERRAIN_INDEX_KEY,
  TERRAIN_INDEX_PATH,
  IMAGE_KEYS,
  AUDIO_KEYS,
} from '@/config/AssetConfig';
import { generatePlaceholderTextures } from '@/utils/textures';
import { buildGroundTexture } from '@/utils/groundTexture';

/**
 * Loads real art assets (with graceful tolerance for the audio files,
 * which don't exist yet — see README) and then generates every
 * placeholder texture that doesn't have dedicated art, so every other
 * scene can assume all textures simply exist.
 */
export class PreloadScene extends Phaser.Scene {
  private availableAudio = new Set<string>();

  constructor() {
    super('Preload');
  }

  init(data: { availableAudio?: string[] }): void {
    this.availableAudio = new Set(data.availableAudio ?? []);
  }

  preload(): void {
    this.buildProgressBar();

    this.load.spritesheet(IMAGE_KEYS.corgi, ASSET_PATHS.corgi, {
      frameWidth: CORGI_SHEET.frameWidth,
      frameHeight: CORGI_SHEET.frameHeight,
    });
    this.load.image(IMAGE_KEYS.distantLandscape, ASSET_PATHS.distantLandscape);
    this.load.image(IMAGE_KEYS.middleForest, ASSET_PATHS.middleForest);
    this.load.image(IMAGE_KEYS.foregroundVegetation, ASSET_PATHS.foregroundVegetation);
    this.load.spritesheet(IMAGE_KEYS.mango, ASSET_PATHS.mango, {
      frameWidth: MANGO_SHEET.frameWidth,
      frameHeight: MANGO_SHEET.frameHeight,
    });
    this.load.spritesheet(IMAGE_KEYS.terrainTileset, ASSET_PATHS.terrainTileset, {
      frameWidth: TERRAIN_SHEET.frameWidth,
      frameHeight: TERRAIN_SHEET.frameHeight,
    });
    this.load.json(TERRAIN_INDEX_KEY, TERRAIN_INDEX_PATH);

    // Only queue audio confirmed present by BootScene's probe — AudioSystem
    // falls back to synthesized tones for any key that isn't loaded here.
    for (const [name, path] of Object.entries(AUDIO_PATHS)) {
      if (!this.availableAudio.has(name)) continue;
      this.load.audio(AUDIO_KEYS[name as keyof typeof AUDIO_KEYS], path);
    }

    this.load.on('loaderror', (file: Phaser.Loader.File) => {
      console.info(`[Corgi World] asset failed to load, continuing without it: ${file.key}`);
    });
  }

  create(): void {
    generatePlaceholderTextures(this);
    buildGroundTexture(this);
    this.scene.start('Menu');
  }

  private buildProgressBar(): void {
    const { width, height } = this.scale;
    const box = this.add.graphics();
    const bar = this.add.graphics();
    const label = this.add
      .text(width / 2, height / 2 + 36, 'Loading Corgi World…', {
        fontFamily: '"Press Start 2P", monospace',
        fontSize: '12px',
        color: '#ffffff',
      })
      .setOrigin(0.5);

    this.cameras.main.setBackgroundColor('#8fd7fd');
    box.fillStyle(0x2b1608, 0.6);
    box.fillRoundedRect(width / 2 - 160, height / 2 - 18, 320, 36, 10);

    this.load.on('progress', (value: number) => {
      bar.clear();
      bar.fillStyle(0xffd23f, 1);
      bar.fillRoundedRect(width / 2 - 152, height / 2 - 10, 304 * value, 20, 6);
    });
    this.load.on('complete', () => {
      box.destroy();
      bar.destroy();
      label.destroy();
    });
  }
}
