import Phaser from 'phaser';
import { AUDIO_PATHS } from '@/config/AssetConfig';
import { probeAvailableAudio } from '@/utils/assetProbe';

/**
 * First scene to run. Probes which optional audio files actually exist
 * (see probeAvailableAudio) before handing off to PreloadScene, so the
 * loader never attempts — and fails — to decode a missing file.
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  async create(): Promise<void> {
    const availableAudio = await probeAvailableAudio(AUDIO_PATHS);
    this.scene.start('Preload', { availableAudio });
  }
}
