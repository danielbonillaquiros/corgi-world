import { PHYSICS } from '@/config/GameConfig';

export interface JumpProfile {
  riseTimeSec: number;
  fallTimeSec: number;
  totalAirTimeSec: number;
  apexHeightPx: number;
}

/**
 * Closed-form rise/fall split of a jump, honoring the asymmetric gravity
 * used in play (extra gravity while falling, see Corgi.update). Used both
 * to validate that generated obstacle gaps are clearable and to place
 * mango formations along a trajectory that actually matches what the
 * corgi will fly through.
 *
 * @param velocityScale 1 = full-held jump, <1 approximates a short tap
 * (variable jump height), consistent with how Corgi cuts velocity on
 * early release.
 */
export function computeJumpProfile(velocityScale = 1): JumpProfile {
  const v0 = -PHYSICS.jumpVelocity * velocityScale;
  const gRise = PHYSICS.gravity;
  const gFall = PHYSICS.gravity * PHYSICS.fallGravityMultiplier;

  const riseTimeSec = v0 / gRise;
  const apexHeightPx = (v0 * v0) / (2 * gRise);
  const fallTimeSec = Math.sqrt((2 * apexHeightPx) / gFall);

  return {
    riseTimeSec,
    fallTimeSec,
    totalAirTimeSec: riseTimeSec + fallTimeSec,
    apexHeightPx,
  };
}

/** Height above ground (px) at time `tSec` into a jump described by `profile`. */
export function jumpHeightAt(profile: JumpProfile, tSec: number): number {
  if (tSec <= profile.riseTimeSec) {
    const v0 = Math.sqrt(2 * PHYSICS.gravity * profile.apexHeightPx);
    return v0 * tSec - 0.5 * PHYSICS.gravity * tSec * tSec;
  }
  const fallT = tSec - profile.riseTimeSec;
  const gFall = PHYSICS.gravity * PHYSICS.fallGravityMultiplier;
  return Math.max(0, profile.apexHeightPx - 0.5 * gFall * fallT * fallT);
}

/** Samples `count` evenly-time-spaced points along the arc, returning
 * {xPx, heightPx} where xPx is horizontal travel at `scrollSpeed`. */
export function sampleJumpArc(
  profile: JumpProfile,
  count: number,
  scrollSpeed: number,
  options: { startFraction?: number; endFraction?: number } = {},
): Array<{ xPx: number; heightPx: number }> {
  const startFraction = options.startFraction ?? 0;
  const endFraction = options.endFraction ?? 1;
  const points: Array<{ xPx: number; heightPx: number }> = [];
  for (let i = 0; i < count; i++) {
    const fraction =
      count === 1
        ? (startFraction + endFraction) / 2
        : startFraction + ((endFraction - startFraction) * i) / (count - 1);
    const tSec = fraction * profile.totalAirTimeSec;
    points.push({ xPx: scrollSpeed * tSec, heightPx: jumpHeightAt(profile, tSec) });
  }
  return points;
}
