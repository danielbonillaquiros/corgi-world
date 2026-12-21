import { DIFFICULTY, DISTANCE_SCALE, SCROLL } from '@/config/GameConfig';
import type { DifficultyTier } from '@/types';

/**
 * Single source of truth for "how far has this run gone and how hard
 * should it be right now". Scroll speed is derived from elapsed time
 * (ramping up to a cap) rather than set directly, so speed and distance
 * can never drift out of sync with each other.
 */
export class DifficultySystem {
  private elapsedMs = 0;
  private distancePx = 0;
  private currentSpeed = SCROLL.baseSpeed;

  reset(): void {
    this.elapsedMs = 0;
    this.distancePx = 0;
    this.currentSpeed = SCROLL.baseSpeed;
  }

  update(deltaMs: number): void {
    this.elapsedMs += deltaMs;
    const tier = this.getTier();
    const ramped = SCROLL.baseSpeed + SCROLL.speedPerSecond * (this.elapsedMs / 1000);
    this.currentSpeed = Math.min(ramped, tier.speedCap, SCROLL.maxSpeed);
    this.distancePx += (this.currentSpeed * deltaMs) / 1000;
  }

  getSpeed(): number {
    return this.currentSpeed;
  }

  getDistancePx(): number {
    return this.distancePx;
  }

  getDistanceMeters(): number {
    return this.distancePx / DISTANCE_SCALE;
  }

  getTier(): DifficultyTier {
    const meters = this.distancePx / DISTANCE_SCALE;
    let tier = DIFFICULTY.tiers[0];
    for (const t of DIFFICULTY.tiers) {
      if (meters >= t.distance) tier = t;
    }
    return tier;
  }
}
