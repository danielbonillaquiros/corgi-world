import type Phaser from 'phaser';
import { AUDIO_KEYS } from '@/config/AssetConfig';
import { playSynth } from '@/utils/synth';
import { SaveSystem } from '@/systems/SaveSystem';

type SfxKey = 'jump' | 'land' | 'collect' | 'gameOver';

const SFX_ASSET_KEY: Record<SfxKey, string> = {
  jump: AUDIO_KEYS.jump,
  land: AUDIO_KEYS.land,
  collect: AUDIO_KEYS.collect,
  gameOver: AUDIO_KEYS.gameOver,
};

/**
 * Plays loaded audio assets when available and falls back to a tiny
 * synthesized tone otherwise, so the game has audible feedback immediately
 * and upgrades for free once real sound files are added to
 * public/assets/audio. Fully safe to call with no audio support at all.
 */
export class AudioSystem {
  private scene: Phaser.Scene;
  private muted: boolean;
  private music?: Phaser.Sound.BaseSound;
  private ambient?: Phaser.Sound.BaseSound;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.muted = SaveSystem.load().muted;
    this.scene.sound.mute = this.muted;
  }

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    this.scene.sound.mute = muted;
    SaveSystem.setMuted(muted);
  }

  toggleMuted(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  playSfx(kind: SfxKey, volume = 1): void {
    if (this.muted) return;
    const assetKey = SFX_ASSET_KEY[kind];
    if (this.scene.cache.audio.exists(assetKey)) {
      this.scene.sound.play(assetKey, { volume });
    } else {
      playSynth(kind, volume);
    }
  }

  startMusic(): void {
    if (!this.scene.cache.audio.exists(AUDIO_KEYS.music)) return;
    // The sound manager is shared game-wide, not per-scene, so a fresh
    // AudioSystem on every GameScene restart has no memory of a previous
    // instance's music — stop any stray copies of this key before adding
    // a new one, or restarts stack multiple overlapping tracks.
    this.scene.sound.removeByKey(AUDIO_KEYS.music);
    this.music = this.scene.sound.add(AUDIO_KEYS.music, { loop: true, volume: 0.35 });
    this.music.play();
  }

  startAmbient(): void {
    if (!this.scene.cache.audio.exists(AUDIO_KEYS.ambient)) return;
    this.scene.sound.removeByKey(AUDIO_KEYS.ambient);
    this.ambient = this.scene.sound.add(AUDIO_KEYS.ambient, { loop: true, volume: 0.25 });
    this.ambient.play();
  }

  stopAll(): void {
    this.music?.stop();
    this.ambient?.stop();
  }
}
