# Corgi World

A cozy, colorful pixel-art endless runner. An energetic corgi auto-runs through a
tropical mango forest, collecting mangoes while the player times jumps over
obstacles. Built with **Phaser 3 + TypeScript + Vite**, runs entirely in the
browser with no backend.

This is the MVP foundation for a larger game — see
[Future extensibility](#future-extensibility) for what the architecture is
already set up to grow into.

## Quick start

Requires Node.js 18+.

```bash
npm install
npm run dev       # starts Vite at http://localhost:5173
```

Other scripts:

```bash
npm run build         # type-check + production build to dist/
npm run preview       # serve the production build locally
npm run lint          # ESLint
npm run lint:fix      # ESLint with autofix
npm run format        # Prettier write
npm run format:check  # Prettier check only
```

Opening `dist/index.html` directly via `file://` will not work (ES module
imports require an HTTP server) — use `npm run preview` or deploy `dist/` to
any static host.

## Controls

| Input                             | Action                                             |
| --------------------------------- | -------------------------------------------------- |
| Space / W / Up Arrow              | Jump (hold for a higher jump, tap for a short hop) |
| Tap anywhere in the gameplay area | Jump (mobile/touch)                                |

Jumping has coyote time (~110ms grace after leaving the ground) and input
buffering (~140ms), so presses slightly before/after the "ideal" frame still
register — see `PHYSICS` in `src/config/GameConfig.ts`.

## Project structure

```text
corgi-world/
├── public/assets/
│   ├── characters/corgi-spritesheet-aligned.png # 8x6 grid, 181x181/frame (see below)
│   ├── backgrounds/*.png                        # 3 parallax layers
│   ├── collectibles/mango-sprite-sheet.png       # 8x1 grid, 32x32/frame
│   ├── terrain/                                 # tileset + its JSON tile index (see below)
│   ├── audio/mango-forest-soundtrack.mp3        # background music
│   ├── effects/ · ui/                           # reserved for future assets
├── src/
│   ├── main.ts                 # Phaser game config + boot
│   ├── config/
│   │   ├── GameConfig.ts       # every gameplay tunable (see below)
│   │   └── AssetConfig.ts      # asset keys/paths + sprite-sheet frame maps
│   ├── scenes/
│   │   ├── BootScene.ts        # probes which audio files exist, then → Preload
│   │   ├── PreloadScene.ts     # loads art/audio, builds ground texture + placeholders
│   │   ├── MenuScene.ts        # title, best distance, Play
│   │   ├── GameScene.ts        # one run: wires every system together + HUD
│   │   └── GameOverScene.ts    # stats overlay, launched on top of a paused GameScene
│   ├── entities/
│   │   ├── Corgi.ts            # player: physics, animation state machine, jump feel
│   │   ├── Mango.ts            # pooled collectible
│   │   ├── Obstacle.ts         # pooled obstacle (12 tileset variants + real collision bounds)
│   │   └── Decoration.ts       # pooled, non-colliding ground clutter (30 tileset variants)
│   ├── systems/
│   │   ├── ParallaxSystem.ts   # 6-layer scrolling background
│   │   ├── InputSystem.ts      # keyboard + tap → jumpdown/jumpup events
│   │   ├── SpawnSystem.ts      # procedural generation + pooling + recycling
│   │   ├── DifficultySystem.ts # speed ramp + tiered difficulty
│   │   ├── AudioSystem.ts      # sound playback with synthesized-SFX fallback
│   │   ├── SaveSystem.ts       # localStorage best distance/mangoes
│   │   ├── TerrainIndex.ts     # reads the tileset's JSON tile index at runtime
│   │   └── formations.ts       # mango-formation shape generators
│   ├── ui/
│   │   ├── Hud.ts               # mango counter, distance, pause/mute buttons
│   │   └── Button.ts            # shared pixel-styled button
│   ├── utils/
│   │   ├── jumpMath.ts          # closed-form jump trajectory (shared by player + spawner)
│   │   ├── rng.ts               # seedable PRNG (mulberry32) + weighted picks
│   │   ├── textures.ts          # procedurally-drawn placeholder textures (sky, particles)
│   │   ├── groundTexture.ts     # composites real tileset frames into the ground texture
│   │   ├── synth.ts             # tiny Web Audio SFX synthesizer (fallback)
│   │   └── assetProbe.ts        # HEAD-checks optional audio files before loading
│   └── types/index.ts
```

## Architecture notes

**Scrolling model.** The camera never moves. The corgi's x position is fixed
on screen (`PLAYER.screenXRatio` of viewport width); everything else —
background layers, obstacles, mangoes, decorations — moves left every frame.
`DifficultySystem` is the single source of truth for current scroll speed and
distance traveled; every other system reads from it rather than tracking its
own copy.

**Parallax.** `ParallaxSystem` manages one `ParallaxLayer` per row of the
speed table in `PARALLAX.layers`. None of the three background PNGs are
pixel-perfect seamless loops (verified by diffing left/right edge columns),
so rather than risk a visible hard seam with native texture tiling, each
layer renders a strip of plain `Image` objects and **alternates horizontally
flipped copies** — a classic trick that makes a seam invisible in busy
foliage art without touching the source files. Tiles recycle from the
trailing edge to the leading edge as they scroll off, so tile count stays
bounded regardless of run length.

**Jump feel.** `Corgi` (in `entities/Corgi.ts`) implements coyote time, input
buffering, variable jump height (cutting upward velocity on early release),
and extra gravity while falling — all driven by `PHYSICS` config and Arcade
Physics, so it's consistent across frame rates. The animation state machine
(`idle/run/jump/fall/land/hit`) prevents conflicting animations and scales
run-cycle playback speed to current scroll speed.

**Collision bodies vs. sprite size.** Every entity's Arcade body is smaller
than its visual sprite and independently configured (`PLAYER.bodyWidth/Height/Offset*`
for the corgi, a fixed inset for obstacles, 70% for mangoes) so collisions
feel forgiving rather than pixel-exact.

**Relative scale.** Ground tiles, obstacles and decorations all come from
the same 32x32 tileset grid and share one scale (`TERRAIN.scale`, currently
1.75 — native size read as too small/subtle next to the corgi), so the
tile-based world reads as one consistent "zoom level" rather than a chunky
ground under more/less detailed props. The corgi (`PLAYER.spriteScale`,
0.85 — a separate, hand-authored sprite sheet at a different native
resolution) was tuned against that to read as a clear, grounded character
without dwarfing what it jumps over. `SpawnSystem`'s fairness math always
reads obstacles' actual `displayWidth` (the scaled, on-screen footprint),
not the source texture size, so gap calculations stay correct regardless
of either scale factor.

**Terrain tileset.** `mango-forest-tileset.png` (32x32 grid) ships with a
sidecar JSON tile index (names, grid position, per-tile collision bounds).
`systems/TerrainIndex.ts` loads and parses it once at runtime rather than
hand-copying tile data into TypeScript, so the game can't drift out of
sync with the actual asset. `Obstacle` uses each tile's real
`collision.bounds` for its Arcade body instead of a generic inset — a thin
fallen branch and a squat boulder get correctly different-shaped hitboxes.
`Decoration` picks from all 30 `category: "decoration"` tiles. The ground
layer composites one grass-top tile over one soil-fill tile into a single
texture (`utils/groundTexture.ts`, via `RenderTexture.drawFrame`) so
`ParallaxSystem`'s existing tiling code needs no changes. Two 2-cell-wide
obstacle tiles (`wide_boulder`, `wide_log`) and the tileset's `platform`
category (one-way platforms) aren't used yet — the former would need a
composited multi-frame texture, the latter doesn't fit this flat-ground
runner's movement model.

**Procedural generation & fairness.** `SpawnSystem` keeps a "frontier"
ahead of the player and generates patterns (obstacle / mango formation /
decoration / empty gap) until that frontier is filled, rather than
regenerating anything per-frame. `utils/jumpMath.ts` computes the corgi's
actual jump trajectory (accounting for the asymmetric fall gravity) in
closed form; `SpawnSystem` uses that to guarantee every gap is at least as
wide as a full jump's horizontal range (times `DIFFICULTY.gapSafetyMultiplier`),
so **no generated sequence can ever demand an impossible jump**. The same
trajectory math places mango "jump arc" and "short hop" formations exactly
along a real jump's path, so collecting them rewards good jump timing rather
than being arbitrary. All collectibles/obstacles/decorations are pooled
(plain-array pools, reused via an `isActive`/`recycle()` contract) and
recycled once they scroll past the left edge, keeping memory flat over long
sessions.

**Difficulty.** `DIFFICULTY.tiers` in `GameConfig.ts` is an ordered list of
`{ distance, speedCap, minGapMs, allowDoubleObstacles, allowAerialFormations }`.
Speed ramps continuously over elapsed time up to the active tier's cap;
later tiers unlock paired obstacles and arc/wave mango formations. Add a tier
to make runs harder for longer, or tune `speedPerSecond` for how fast runs
ramp up.

**Reproducible runs.** `SpawnSystem` is driven by a seedable PRNG
(`utils/rng.ts`, mulberry32). Append `?seed=12345` to the URL to replay the
exact same generated sequence — useful for debugging a specific formation or
fairness edge case.

**Audio fallback.** Background music ships (see the asset table below);
ambient forest sound doesn't yet, and the SFX cues (jump/land/collect/game
over) are still synthesized tones rather than recorded sound. `BootScene`
HEAD-probes each path in `AUDIO_PATHS` before `PreloadScene` ever queues a
load, so a missing file never produces a failed decode or console noise —
`AudioSystem.playSfx()` transparently falls back to a short synthesized
tone (`utils/synth.ts`) for any key that isn't loaded. The game is fully
playable muted (there's a mute toggle in the HUD) or with zero audio
assets present.

**Restarting cleanly.** Phaser's sound manager is game-wide, not
per-scene — restarting `GameScene` (Play Again) creates a brand-new
`AudioSystem` with no memory of the previous run's music, so naively
calling `sound.add(musicKey).play()` again would layer a second track on
top of the first (and a third on the next restart, and so on).
`AudioSystem.startMusic()`/`startAmbient()` call `sound.removeByKey()`
first so each restart has exactly one of each playing, never more.

## Asset integration

Everything the game needs to render is resolved through two files:

- **`src/config/AssetConfig.ts`** — texture/audio keys, file paths, and
  sprite-sheet frame maps.
- **`src/utils/textures.ts`** — procedurally draws textures that don't have
  dedicated art yet (sky gradient, collection/impact particles), generated
  once at boot via `Phaser.GameObjects.Graphics.generateTexture()`. Each
  generator early-returns if a texture with that key already exists, so
  dropping in real art under the same key automatically retires the
  placeholder with **no gameplay code changes**.

Currently provided art (inspected for real dimensions/alpha/layout before
use, not assumed):

| Asset                                  | File                                                     | Layout                                                       |
| -------------------------------------- | -------------------------------------------------------- | ------------------------------------------------------------ |
| Corgi                                  | `characters/corgi-spritesheet-aligned.png`               | 1448×1086, 8×6 grid, 181×181/frame, true alpha               |
| Mango collectible                      | `collectibles/mango-sprite-sheet.png`                    | 256×32, 8×1 grid, 32×32/frame, true alpha                    |
| Terrain (ground/obstacles/decorations) | `terrain/mango-forest-tileset.png` + `.json` index       | 512×256, 16×8 grid, 32×32/frame, true alpha, 125 named tiles |
| Distant landscape                      | `backgrounds/mango-forest-morning-horizon.png`           | 2172×724, opaque                                             |
| Middle mango forest                    | `backgrounds/seamless-mango-forest-pixel-art-layer.png`  | 2172×724, alpha                                              |
| Foreground vegetation                  | `backgrounds/tropical-mango-undergrowth-pixel-strip.png` | 2172×724, alpha, content in bottom ~45%                      |
| Background music                       | `audio/mango-forest-soundtrack.mp3`                      | 64kbps stereo MP3                                            |

Still placeholder (procedurally generated, swap any time):

- Sky gradient, collection sparkle + impact particles.
- **Distant forest** layer (0.25 scroll factor) has no dedicated art yet —
  it reuses the middle-forest texture at a cooler tint and smaller scale for
  atmospheric depth (`ParallaxSystem`), a standard technique until a bespoke
  asset exists.
- Ambient forest sound, and the jump/land/collect/game-over SFX cues (see
  [Adding audio](#adding-audio)).

The corgi sheet is a plain AI-generated grid of similar poses rather than a
hand-authored walk cycle, so the frame indices per animation state
(`CORGI_ANIMATIONS` in `AssetConfig.ts`) were chosen by visually auditing
each row and picking the poses that read best together. Swap in a
purpose-built sheet later by only editing that one block.

**`corgi-spritesheet-aligned.png`** is a processed copy of the original
`corgi-spritesheet.png` (the original is kept untouched alongside it). The
source art's transparent padding below the dog varies wildly frame-to-frame
— a fairly consistent ~25px on idle frames, but up to ~65px on some
run-cycle "leap" frames — so a single fixed sprite origin made the corgi
visibly float by a different amount almost every frame, worst while
running. The aligned copy shifts each used frame's content so its lowest
opaque pixel sits flush with the frame's bottom edge, so a plain
`origin(0.5, 1)` lines up with the ground consistently. (A per-frame
`Frame.customPivot` was tried first instead of touching the art, but Arcade
Physics' `Body.preUpdate` re-derives world position from the sprite's
_current_ display origin on every step — see `updateFromGameObject` in
Phaser's source — so a pivot that changes with the animation frame feeds
back into the simulated position itself and breaks grounding. Fixing the
asset once, offline, avoids that class of bug entirely.) If a redrawn,
baseline-aligned sheet is dropped in later, point `ASSET_PATHS.corgi` back
at it and this preprocessing is no longer needed.

### Adding audio

Background music is already in place (`audio/mango-forest-soundtrack.mp3`).
Drop the rest at the remaining paths listed in `AUDIO_PATHS` in
`AssetConfig.ts`:

```
public/assets/audio/ambient-forest.mp3
public/assets/audio/jump.mp3
public/assets/audio/land.mp3
public/assets/audio/collect.mp3
public/assets/audio/gameover.mp3
```

Nothing else needs to change — `BootScene`'s probe will find them, and
`AudioSystem` prefers a loaded file over its synthesized fallback
automatically.

## Gameplay configuration

All tunables live in `src/config/GameConfig.ts`, grouped by concern:

| Block                          | Controls                                                                                   |
| ------------------------------ | ------------------------------------------------------------------------------------------ |
| `PHYSICS`                      | gravity, jump velocity, coyote time, jump buffer, variable-jump-height cut, max fall speed |
| `PLAYER`                       | on-screen position, sprite scale, collision body size/offset                               |
| `GROUND`                       | how far the running surface sits from the bottom of the viewport                           |
| `TERRAIN`                      | shared scale for ground tiles, obstacles and decorations                                   |
| `SCROLL`                       | starting speed, ramp-up rate, speed cap                                                    |
| `PARALLAX`                     | relative scroll speed per background layer                                                 |
| `DIFFICULTY`                   | distance-gated tiers (speed cap, min gap, unlocks) + the gap safety margin                 |
| `SPAWN`                        | pattern weights, start grace distance, generation lookahead                                |
| `FORMATIONS`                   | mango line spacing/count, double-obstacle gap, decoration scale range                      |
| `SAVE_KEYS` / `DISTANCE_SCALE` | localStorage keys, px-per-meter for the HUD                                                |

Change a number, save, reload — no other code needs to change to rebalance
the game.

## Performance & compatibility

- `pixelArt: true` + `antialias: false` keep nearest-neighbor scaling; the
  Scale Manager runs in `RESIZE` mode so the canvas always matches the
  live viewport (no letterboxing, no stretched art) across aspect ratios and
  orientations.
- All gameplay objects are pooled; nothing is `new`'d or `destroy()`'d during
  steady-state play, so memory stays flat over long sessions.
- The game pauses automatically on window blur (alt-tab, switching apps) and
  resumes only when the player explicitly taps Resume.

## Future extensibility

The architecture deliberately leaves room for (without having implemented
any of it yet, per the brief):

- Additional biomes — add a `ParallaxLayer` set + obstacle/mango textures per biome.
- Playable corgis / unlockable skins — swap the `IMAGE_KEYS.corgi` texture per-save-slot.
- Power-ups, upgrades, quests — `SaveSystem` already separates total vs.
  best-run currency; `DifficultySystem`/`SpawnSystem` are config-driven so new
  pattern types slot into the existing weighted-pick system.
- Multiplayer — nothing here assumes a single local player beyond `Corgi`'s
  fixed screen position; the scrolling/physics model doesn't need to change.
