import { computeJumpProfile, sampleJumpArc } from '@/utils/jumpMath';
import type { Rng } from '@/utils/rng';

/** A single mango slot within a formation, relative to the formation's
 * spawn origin. `height` is px above the ground line. */
export interface FormationPoint {
  x: number;
  height: number;
}

export interface Formation {
  points: FormationPoint[];
  /** Total horizontal span this formation occupies, used by the spawner
   * to advance its cursor past it. */
  width: number;
}

const GROUND_LEVEL_HEIGHT = 78;

/** A row of mangoes at chest height — no jump required, just run through. */
export function lineFormation(count: number, spacing: number): Formation {
  const points: FormationPoint[] = [];
  for (let i = 0; i < count; i++) {
    points.push({ x: i * spacing, height: GROUND_LEVEL_HEIGHT });
  }
  return { points, width: (count - 1) * spacing };
}

/** A tight little huddle of mangoes, encouraging a quick detour-free grab. */
export function clusterFormation(rng: Rng): Formation {
  const count = rng.int(3, 5);
  const points: FormationPoint[] = [];
  const spacing = 30;
  for (let i = 0; i < count; i++) {
    const x = (i % 3) * spacing;
    const row = Math.floor(i / 3);
    points.push({ x, height: GROUND_LEVEL_HEIGHT + row * 26 + rng.int(-6, 6) });
  }
  const maxX = Math.max(...points.map((p) => p.x));
  return { points, width: maxX + spacing };
}

/** Mangoes laid directly along a full jump's real trajectory, so holding a
 * clean full jump sweeps through all of them. */
export function fullJumpArcFormation(scrollSpeed: number): Formation {
  const profile = computeJumpProfile(1);
  const samples = sampleJumpArc(profile, 5, scrollSpeed, {
    startFraction: 0.12,
    endFraction: 0.88,
  });
  const points = samples.map((s) => ({ x: s.xPx, height: s.heightPx }));
  const width = points[points.length - 1]?.x ?? 0;
  return { points, width };
}

/** A gentler wave following a short-hop arc, for ascending/descending
 * patterns that reward a lighter tap rather than a full hold. */
export function shortHopWaveFormation(scrollSpeed: number): Formation {
  const profile = computeJumpProfile(0.55);
  const samples = sampleJumpArc(profile, 6, scrollSpeed, {
    startFraction: 0.08,
    endFraction: 0.92,
  });
  const points = samples.map((s) => ({ x: s.xPx, height: s.heightPx }));
  const width = points[points.length - 1]?.x ?? 0;
  return { points, width };
}

/** Mangoes hovering over an obstacle of the given width, reachable exactly
 * when the player jumps to clear it. */
export function aboveObstacleFormation(obstacleWidth: number, scrollSpeed: number): Formation {
  const profile = computeJumpProfile(0.9);
  const samples = sampleJumpArc(profile, 3, scrollSpeed, {
    startFraction: 0.35,
    endFraction: 0.65,
  });
  const points = samples.map((s) => ({ x: s.xPx, height: Math.max(s.heightPx, 40) }));
  return { points, width: Math.max(obstacleWidth, points[points.length - 1]?.x ?? 0) };
}
