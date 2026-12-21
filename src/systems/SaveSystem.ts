import { SAVE_KEYS } from '@/config/GameConfig';
import type { SaveData } from '@/types';

/** Thin wrapper around localStorage so persistence logic (and its failure
 * modes, e.g. private browsing) lives in one place. */
class SaveSystemImpl {
  private cache: SaveData | null = null;

  load(): SaveData {
    if (this.cache) return this.cache;
    this.cache = {
      bestDistanceMeters: this.readNumber(SAVE_KEYS.bestDistance, 0),
      bestMangoes: this.readNumber(SAVE_KEYS.bestMangoes, 0),
      totalMangoes: this.readNumber(SAVE_KEYS.totalMangoes, 0),
      muted: this.readNumber(SAVE_KEYS.muted, 0) === 1,
    };
    return this.cache;
  }

  /** Records the results of a finished run, returning whether new personal
   * bests were set so the UI can celebrate them. */
  recordRun(
    distanceMeters: number,
    mangoes: number,
  ): { newBestDistance: boolean; newBestMangoes: boolean } {
    const data = this.load();
    const newBestDistance = distanceMeters > data.bestDistanceMeters;
    const newBestMangoes = mangoes > data.bestMangoes;

    if (newBestDistance) {
      data.bestDistanceMeters = distanceMeters;
      this.write(SAVE_KEYS.bestDistance, distanceMeters);
    }
    if (newBestMangoes) {
      data.bestMangoes = mangoes;
      this.write(SAVE_KEYS.bestMangoes, mangoes);
    }
    data.totalMangoes += mangoes;
    this.write(SAVE_KEYS.totalMangoes, data.totalMangoes);

    return { newBestDistance, newBestMangoes };
  }

  setMuted(muted: boolean): void {
    const data = this.load();
    data.muted = muted;
    this.write(SAVE_KEYS.muted, muted ? 1 : 0);
  }

  private readNumber(key: string, fallback: number): number {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw === null) return fallback;
      const parsed = Number(raw);
      return Number.isFinite(parsed) ? parsed : fallback;
    } catch {
      return fallback;
    }
  }

  private write(key: string, value: number): void {
    try {
      window.localStorage.setItem(key, String(value));
    } catch {
      // Storage unavailable (private browsing / quota) — fail silently,
      // gameplay must not depend on persistence succeeding.
    }
  }
}

export const SaveSystem = new SaveSystemImpl();
