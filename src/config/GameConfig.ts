/**
 * Central tunable configuration for Corgi World.
 *
 * Every number that affects movement, physics, scrolling, spawning or
 * difficulty lives here so the game can be rebalanced without touching
 * system/entity code.
 */

export const DESIGN = {
  /** The game canvas always matches the live viewport (Scale.RESIZE) so
   * backgrounds can cover any aspect ratio without stretching; these are
   * just sane floors so an embedded iframe or tiny window never collapses
   * the layout. */
  minWidth: 480,
  minHeight: 270,
};

export const PHYSICS = {
  gravity: 2200,
  /** Extra gravity multiplier applied while falling (not holding jump / past apex). */
  fallGravityMultiplier: 1.35,
  jumpVelocity: -780,
  /** Multiplier applied to remaining upward velocity when the jump button is
   * released early, to support variable jump height. */
  jumpCutMultiplier: 0.45,
  /** Seconds the player may still jump after walking off a ledge. */
  coyoteTimeMs: 110,
  /** Seconds a jump press is remembered before landing, so an early press
   * still triggers a jump on touchdown. */
  jumpBufferMs: 140,
  /** Max fall speed so collisions stay predictable at high speed. */
  maxFallSpeed: 1600,
};

export const GROUND = {
  /** Distance from the bottom of the viewport to the surface the corgi runs on. */
  marginFromBottom: 96,
};

export const PLAYER = {
  /** Where the corgi sits horizontally, as a fraction of viewport width. */
  screenXRatio: 1 / 3,
  /** ~150px tall on a 720px-high viewport — big enough to read clearly,
   * not so big it dwarfs obstacles and the running surface. */
  spriteScale: 0.85,
  /** Collision body size in source pixels (before spriteScale), independent
   * from the sprite frame size, tuned to be smaller & more forgiving than
   * the visual art. The sprite uses origin (0.5, 1) (feet at `this.y`) and
   * every frame's content is pre-aligned flush with the frame's bottom edge
   * (see ASSET_PATHS.corgi), so bodyOffsetY + bodyHeight stays close to the
   * 181px frame height — otherwise the body's floor and the sprite's drawn
   * feet drift apart and the corgi visually sinks into (or hovers above)
   * the ground. */
  bodyWidth: 92,
  bodyHeight: 90,
  bodyOffsetX: 45,
  bodyOffsetY: 86,
};

export const TERRAIN = {
  /** Applied to the ground tiles, obstacles and decorations, which all
   * come from the same 32x32 tileset grid — one scale keeps that world
   * visually consistent (no mismatched "zoom level" between a tile-sized
   * obstacle and the ground it sits on). Native size (1x) read as too
   * small/subtle next to the corgi (~154px tall); the obstacle collision
   * bounds stay comfortably under the jump apex height (~138px, see
   * utils/jumpMath) even at this larger scale, so every obstacle stays
   * clearable. */
  scale: 1.75,
};

export const SCROLL = {
  /** World-space px/sec at the start of a run. Also the reference speed
   * against which Corgi scales its run-animation playback rate. */
  baseSpeed: 300,
  /** Speed added per second survived, before the difficulty cap. */
  speedPerSecond: 2.4,
  maxSpeed: 760,
};

export const PARALLAX = {
  layers: {
    sky: 0.0,
    distantLandscape: 0.1,
    distantForest: 0.25,
    middleForest: 0.5,
    foregroundVegetation: 0.85,
    ground: 1.0,
  },
};

export const DIFFICULTY = {
  /** Distance (meters, i.e. world px / 10) thresholds that gate harder content. */
  tiers: [
    {
      distance: 0,
      speedCap: 360,
      minGapMs: 1400,
      allowDoubleObstacles: false,
      allowAerialFormations: false,
    },
    {
      distance: 120,
      speedCap: 460,
      minGapMs: 1150,
      allowDoubleObstacles: false,
      allowAerialFormations: true,
    },
    {
      distance: 300,
      speedCap: 560,
      minGapMs: 1000,
      allowDoubleObstacles: true,
      allowAerialFormations: true,
    },
    {
      distance: 550,
      speedCap: 660,
      minGapMs: 900,
      allowDoubleObstacles: true,
      allowAerialFormations: true,
    },
    {
      distance: 900,
      speedCap: 760,
      minGapMs: 820,
      allowDoubleObstacles: true,
      allowAerialFormations: true,
    },
  ],
  /** Safety margin multiplied onto the computed minimum-clearable gap. */
  gapSafetyMultiplier: 1.25,
};

export const SPAWN = {
  /** Horizontal world-space padding kept clear right after a run starts. */
  startGraceDistance: 500,
  /** How far beyond the right edge of the screen we keep content generated. */
  lookaheadPadding: 420,
  mangoFormationWeight: 3,
  obstacleWeight: 2,
  decorationWeight: 2,
  emptyWeight: 1,
};

export const FORMATIONS = {
  lineSpacing: 56,
  lineCountMin: 4,
  lineCountMax: 7,
  doubleObstacleGap: 95,
  decorationScaleMin: 0.8,
  decorationScaleMax: 1.3,
};

export const SAVE_KEYS = {
  bestDistance: 'corgi-world:best-distance',
  bestMangoes: 'corgi-world:best-mangoes',
  totalMangoes: 'corgi-world:total-mangoes',
  muted: 'corgi-world:muted',
};

/** Pixels-per-meter used only for the human-readable distance readout. */
export const DISTANCE_SCALE = 10;
