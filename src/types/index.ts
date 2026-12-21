export type PlayerAnimState = 'idle' | 'run' | 'jump' | 'fall' | 'land' | 'hit';

export interface DifficultyTier {
  distance: number;
  speedCap: number;
  minGapMs: number;
  allowDoubleObstacles: boolean;
  allowAerialFormations: boolean;
}

export interface RunResult {
  mangoes: number;
  distanceMeters: number;
}

export interface SaveData {
  bestDistanceMeters: number;
  bestMangoes: number;
  totalMangoes: number;
  muted: boolean;
}

/** Shared contract for anything the SpawnSystem places on the ground that
 * needs to be recycled once it scrolls past the left edge. */
export interface Recyclable {
  readonly isActive: boolean;
  recycle(): void;
}
