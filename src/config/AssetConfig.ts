/**
 * Asset manifest: keys, paths and sprite-sheet layout.
 *
 * The corgi sheet is a plain 8x6 grid (181x181 px/frame, verified by
 * inspecting the source PNG) rather than a hand-authored walk-cycle, so the
 * frame indices below were chosen by visually auditing each row and picking
 * the poses that best match each animation state. If a redrawn, purpose-built
 * sheet is dropped in later, only this file needs to change.
 *
 * `corgi-spritesheet-aligned.png` is a processed copy of the original art
 * (see scripts in repo history / README) with every used frame's content
 * shifted so its lowest opaque pixel sits flush with the frame's bottom
 * edge. The original sheet's transparent padding below the dog varies
 * wildly frame-to-frame (idle: a fairly consistent ~25px; some run-cycle
 * "leap" frames: up to ~65px) — with a single fixed origin that makes the
 * corgi appear to float by a different amount on nearly every frame. A
 * per-frame custom pivot was tried instead of touching the art, but Arcade
 * Physics' Body re-derives world position from the sprite's current
 * display origin on every single step (see Body.preUpdate ->
 * updateFromGameObject in Phaser's source), so a pivot that changes with
 * the animation frame feeds back into the simulated position itself and
 * breaks grounding — not just a rendering concern. Fixing the asset once,
 * offline, keeps the origin constant and sidesteps that entirely.
 */

export const IMAGE_KEYS = {
  corgi: 'corgi',
  skyGradient: 'bg-sky-gradient',
  distantLandscape: 'bg-distant-landscape',
  middleForest: 'bg-middle-forest',
  foregroundVegetation: 'bg-foreground-vegetation',
  groundTile: 'ground-tile',
  mango: 'mango-collectible',
  terrainTileset: 'terrain-tileset',
  particleSpark: 'fx-spark',
  particleDust: 'fx-dust',
} as const;

export const ASSET_PATHS = {
  corgi: 'assets/characters/corgi-spritesheet-aligned.png',
  distantLandscape: 'assets/backgrounds/mango-forest-morning-horizon.png',
  middleForest: 'assets/backgrounds/seamless-mango-forest-pixel-art-layer.png',
  foregroundVegetation: 'assets/backgrounds/tropical-mango-undergrowth-pixel-strip.png',
  mango: 'assets/collectibles/mango-sprite-sheet.png',
  terrainTileset: 'assets/terrain/mango-forest-tileset.png',
};

/** The terrain tileset's tile index (names, grid position, per-tile
 * collision bounds) ships as a sidecar JSON next to the image — loaded via
 * Phaser's JSON loader and read at runtime by systems/TerrainIndex.ts
 * rather than hand-copied here, so the data can't drift out of sync with
 * the actual asset. */
export const TERRAIN_INDEX_KEY = 'terrain-index';
export const TERRAIN_INDEX_PATH = 'assets/terrain/mango-forest-tile-index.json';

export const TERRAIN_SHEET = {
  frameWidth: 32,
  frameHeight: 32,
  columns: 16,
  rows: 8,
};

export const AUDIO_KEYS = {
  music: 'sfx-music',
  ambient: 'sfx-ambient',
  jump: 'sfx-jump',
  land: 'sfx-land',
  collect: 'sfx-collect',
  gameOver: 'sfx-gameover',
} as const;

/** Optional audio files. Missing files fail loading gracefully (see
 * PreloadScene) and AudioSystem simply stays silent for that key. */
export const AUDIO_PATHS: Partial<Record<keyof typeof AUDIO_KEYS, string>> = {
  music: 'assets/audio/mango-forest-soundtrack.mp3',
  ambient: 'assets/audio/ambient-forest.mp3',
  jump: 'assets/audio/jump.mp3',
  land: 'assets/audio/land.mp3',
  collect: 'assets/audio/collect.mp3',
  gameOver: 'assets/audio/gameover.mp3',
};

export const CORGI_SHEET = {
  frameWidth: 181,
  frameHeight: 181,
  columns: 8,
  rows: 6,
};

/** 8 frames of a gentle shimmer/bob cycle, 32x32 each, single row. */
export const MANGO_SHEET = {
  frameWidth: 32,
  frameHeight: 32,
  columns: 8,
};

/** frame(row, col) -> linear frame index into the 8x6 sheet. */
function f(row: number, col: number): number {
  return row * CORGI_SHEET.columns + col;
}

/**
 * Curated frame picks per animation state, keyed to rows that read well
 * together (consistent lighting/pose family within a row).
 */
export const CORGI_ANIMATIONS = {
  idle: {
    frames: [f(0, 0), f(0, 1), f(0, 2), f(0, 3), f(0, 4), f(0, 5), f(0, 6), f(0, 7)],
    frameRate: 5,
    repeat: -1,
  },
  run: {
    frames: [f(1, 0), f(1, 1), f(1, 2), f(1, 3), f(1, 4), f(1, 5), f(1, 6), f(1, 7)],
    frameRate: 14,
    repeat: -1,
  },
  jump: { frames: [f(2, 3)], frameRate: 1, repeat: 0 },
  fall: { frames: [f(2, 4)], frameRate: 1, repeat: 0 },
  land: { frames: [f(3, 3)], frameRate: 1, repeat: 0 },
  hit: { frames: [f(2, 1)], frameRate: 1, repeat: 0 },
} as const;
