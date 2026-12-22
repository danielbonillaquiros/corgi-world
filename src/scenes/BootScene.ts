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
    // Corgi Village is a Phase 2A integration/development scene, opted
    // into via ?village=1 — it has its own preload() and doesn't need the
    // endless runner's asset probe/placeholder-texture pipeline.
    if (new URLSearchParams(window.location.search).has('village')) {
      this.scene.start('Village');
      return;
    }
    const availableAudio = await probeAvailableAudio(AUDIO_PATHS);
    this.scene.start('Preload', { availableAudio });
  }
}
