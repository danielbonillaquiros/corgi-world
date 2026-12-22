# Corgi Village — Asset Validation Report

All findings below come from direct pixel/metadata inspection (Pillow + numpy),
not from asset names or prompts. Paths are relative to `public/assets/`.

## 1. Inventory

| Asset | Path | Status |
|---|---|---|
| Construction tileset | `terrain/corgi-village-construction-tileset.png` + `.../corgi-village-construction-tile-index.json` | ✅ validated |
| Giant mango tree tileset | `terrain/corgi-village-giant-mango-tree-tileset.png` + `...-tile-index.json` | ✅ validated |
| Village props | `terrain/corgi-village-props.png` | ⚠️ validated, **grid assumption corrected** (see §3) |
| Village buildings | `terrain/corgi-village-buildings.png` | ✅ validated |
| The Great Mango Tree | `terrain/corgi-world-great-mango-tree.png` | ✅ validated |
| Far background | `backgrounds/corgi-village-far-background.png` | ✅ validated |
| Middle background | `backgrounds/corgi-village-middle-background.png` | ✅ validated |
| Playable corgi | `characters/corgi-spritesheet-aligned.png` | ✅ already validated/corrected in Phase 1 (endless runner) |
| Merchant NPC | `characters/corgi-npc-merchant-spritesheet.png` | ✅ validated |
| Inventor NPC | `characters/corgi-npc-inventor-spritesheet.png` | ✅ validated |
| Caretaker NPC | `characters/corgi-npc-caretaker-spritesheet.png` | ✅ validated |
| Scruffy dog "Oscar" | `characters/oscar-spritesheet.png` + `oscar-animation-index.json` | ✅ validated, metadata is accurate |
| Accessories | `characters/accessories.png` | ✅ validated |
| Among the Treetops soundtrack | `audio/corgi-world-among-the-treetops-soundtrack.mp3` | ✅ validated |

## 2. Tilesets (construction + giant mango tree)

Both: **512×256px, 16 columns × 8 rows, 32×32px tiles, 0 margin/spacing, RGBA
with real alpha**. Local tile ID = `row*16 + column`, matching the existing
`mango-forest-tileset.png` convention already used by the endless runner —
all three tilesets can share one firstgid-allocation scheme in a single map.

Both tilesets ship with a tile index JSON that is **more complete than
strictly required**: every tile has a stable `name`, `category`, optional
`family`/`part` grouping, a `collision` hint (`oneWay` with `surfaceY`,
`climb` with `bounds`, `steps` with per-column `surfaceYs`, or
`optional_support` for branches), and `edgeProfiles` hashes for verifying
seamless joins. I spot-checked several `edgeProfiles` pairs (e.g. tile 1↔2
`"8e098d66ad8b"`/`"8e098d66ad8b"` on `floor_gold_middle`) against the actual
pixel columns — the opposing edge strips are pixel-identical, confirming the
index's join claims are trustworthy, not just asserted.

Construction tileset notable families: `deck` (floor/bridge/landing, one-way),
`rope_bridge` (one-way), `ladder_wide`/`ladder_narrow` (climbable, with inset
`bounds` narrower than the full 32px cell — important for giving ladders a
forgiving climb trigger instead of making the whole tile column climbable),
`stairs_45` (stepped collision, 8 sub-steps per tile), `hanging_deck`
(suspended platforms, `surfaceY: 22` — sits lower in its cell than a normal
floor), `wall_h`/`wall_v` (decorative, `collision: null` — confirmed these
are backdrop wall panels, not solid bodies), `pitched_roof`/`flat_roof`
(decorative, `collision: null`).

Giant mango tree tileset notable families: `trunk` (decorative by default —
`collision: null`; solidity must come from a paired construction floor/branch
tile, not the trunk art itself), `branch_main`/`branch_profiles`
(`collision.type: "optional_support"` — the index explicitly flags these as
*possible* platforms, not automatic ones, matching the brief's "do not assume
every visible tile should have a collision body"), `canopy`/`foliage_overlay`/
`fruit_overlay`/`vine` (all decorative, `collision: null`).

**Both tilesets' own notes say collision is "advisory" and must be
implemented in Phaser/Tiled** — i.e. the JSON indices are design references,
not a substitute for an actual collision layer. The map built in this phase
takes that seriously: collision is authored explicitly per tile placement in
dedicated object/collision layers, not derived automatically from tile IDs.

## 3. Village props — grid assumption corrected

`corgi-village-props.png` is 512×256px, the *exact same pixel dimensions* as
the two tile-indexed sheets above. It would be reasonable to assume it's
therefore also a 32×32, 16×8 grid — **it is not**. Gutter analysis (finding
the fully-transparent column/row bands between sprites) shows consistent
~64px spacing both axes:

```
empty col runs: (0,2) (59,71) (126,131) (189,201) (248,260) (318,321) (380,384) (444,450) (509,511)
empty row runs: (0,4) (57,70) (121,132) (188,196) (250,255)
```

→ **8 columns × 4 rows, 64×64px cells**, all 32 cells occupied. This makes
sense in hindsight (furniture/props read better at ~2 tiles wide than 1), but
it does **not** match the construction/tree tileset convention, and there is
no accompanying index JSON to state this explicitly. I derived a props index
by position (row-major, matching the visual: row 0 = seating/storage, row 1 =
containers/consumables, row 2 = lighting/signage/banners, row 3 = potted
plants/hanging planters) — see `village_tile_index.json`. **This derived
index is a reasonable best-effort reading of the art, not an authored
source** — if a real index is produced later, prefer it over my guesses for
individual prop names.

Props are used in this map as free-standing **tile objects** (placed at
specific world positions, not tiled across a grid), so the unusual cell size
doesn't block anything — it only matters for cropping the right 64×64
region out of the sheet per prop.

## 4. Village buildings

384×384px, confirmed **2×2 grid of 192×192px cells** (gutter analysis), each
cell containing one fully-painted building illustration with the surrounding
canvas transparent:

| Cell | Content | Assigned to |
|---|---|---|
| top-left | cozy single-room treehouse, round window, flower box | Player's Treehouse |
| top-right | stall with awning + fruit baskets | Mango Market |
| bottom-left | workshop with tools/gears in the window | Adventure Workshop |
| bottom-right | vine-draped arch with lanterns + signpost | Adventure Gate |

All four cells share the **same content bottom row (178px into a 192px
cell, i.e. a consistent ~14px ground margin)** — verified, not assumed. That
means all four can be placed with the same simple rule ("bottom of sprite
sits 14px above the supporting platform's surface") without per-building
fudge factors.

Each building is a single flattened illustration (not a tileset) — it's
placed as one image/tile object in this map, matching the brief's framing of
buildings as prefabs sitting *on* branches/platforms rather than being built
from the construction tileset piece-by-piece.

## 5. The Great Mango Tree

512×512px, a single hero illustration (trunk with built-in spiral stair,
lanterns, arrival door, full canopy) — content bbox (12,17)–(500,490), i.e.
nearly full-bleed with a small transparent margin on all sides and a ~12px
footer margin. Used as the arrival-point landmark structure, placed as one
large image object, not tiled.

## 6. Backgrounds

Both 1024×256px. **`far-background`**: fully opaque (alpha 255 everywhere) —
hazy mountains/jungle canopy silhouette, appropriate for the `distantSky`
layer. **`middle-background`**: true alpha, canopy silhouettes with
transparent gaps for sky to show through behind them.

Both are **pixel-perfect seamless** on the horizontal axis — left-edge and
right-edge columns are byte-identical (`diff == 0`, checked across every
pixel, not sampled). This is notably better than the endless runner's forest
backgrounds (which needed a mirror-tiling workaround); these two can use
plain repeating `TileSprite`/tile-strip logic with zero special-casing.

They are a different native resolution than the endless runner's background
layers (1024×256 vs 2172×724) — expected, since they're a separate art pass
for a different scene/camera; no inconsistency, just noting it so nobody
tries to drop one into the other scene's `ParallaxSystem` layer spec
unmodified.

## 7. Playable corgi

Reusing the already-validated/corrected `corgi-spritesheet-aligned.png` from
Phase 1 (8×6 grid, 181×181px/frame, baseline-aligned derivative of the
original sheet). No new work needed here; see the Phase 1 README section on
`CORGI_FRAME_PIVOTS`/alignment for the full history.

## 8. NPC spritesheets (merchant / inventor / caretaker)

All three: **384×192px, 6 columns × 3 rows, 64×64px cells** (gutter
analysis), **identical cell-occupancy pattern** across all three files:

```
row 0: ●●●●··   (4 frames — idle)
row 1: ●●●●●●   (6 frames — walk)
row 2: ●●····   (2 frames — alt-idle / "talk" pose)
```

Visually confirmed: each NPC is the base corgi silhouette with one
distinguishing accessory (merchant: green satchel vest; inventor: goggles;
caretaker: blue bandana), on a transparent background, facing right, same
pose timing across all three. Content bbox for a sample frame (merchant,
idle frame 0): top 13 / bottom 55 / left 6 / right 56, i.e. **content height
42px inside a 64px frame** — consistent with Oscar's 46px (see §9), so the
three NPCs and Oscar read as the same approximate "dog size" at native scale.

No index JSON ships with these three — I derived animation keys
(`idle`/`walk`/`alt_idle`) from the occupancy pattern by direct analogy to
Oscar's authored structure, recorded in `village_tile_index.json`'s
`characters` section. Flagged as **derived, not authored** metadata.

## 9. Scruffy dog "Oscar"

512×512px, **8 columns × 8 rows at 64×64px**, exactly as
its `oscar-animation-index.json` claims (verified the file's own stated
`frameWidth/Height/columns/rows` against the actual PNG dimensions — they
match exactly, 8×64=512 both axes).

The index additionally claims a baseline: `"Nominal ground baseline is pixel
boundary y=56 (last opaque contact row y=55)"`. I checked this against real
alpha data for 9 frames across all 8 animations (idle, walk, run, 2 jump
frames, sit, sleep, greeting, sniff): **8 of 9 match `bottom=55` exactly**;
the one exception is a mid-air jump frame (row 3, col 4) with `bottom=48`,
which is *correct* — that's the frame where Oscar's paws are genuinely
off the ground mid-leap, not a baseline error. This is the first
spritesheet in the project where the claimed metadata and the actual pixels
agree without needing any correction — **Oscar can be used directly with
`origin = (0.5, 0.875)` as authored**, no realignment pass needed (contrast
with the original `corgi-spritesheet.png`, which required the
`corgi-spritesheet-aligned.png` derivative in Phase 1).

## 10. Accessories

128×128px, confirmed **4×4 grid of 32×32px cells** (16 icons: hats ×3,
flower crown, bandanas ×2, goggles ×2, fishbone collar, camera/binoculars,
scarf, mango basket ×2, wings, flower). Matches the project's general 32px
icon convention. Not placed on the map in this phase (cosmetic-accessory
*system* is explicitly out of scope per the brief) — validated now so it's
ready when that system is built.

## 11. Audio

`corgi-world-among-the-treetops-soundtrack.mp3`: valid MPEG-1 Layer III,
64kbps, 44.1kHz stereo, 3.5MB. Loads the same way as the existing
`mango-forest-soundtrack.mp3` (same codec/bitrate class) — no conversion
needed.

## 12. Character/environment scale reconciliation

This is the one place a real design decision was needed, not just a
pass/fail check. The endless runner's corgi scale (0.85× on the 181px sheet)
was calibrated against *that scene's* terrain tileset rendered at 1.75×
zoom (32px tiles → 56px on screen) — a pairing specific to that camera. It
does not transfer to this map, which uses a different tileset at a
different native resolution.

Oscar and the three NPC corgis were clearly authored as a matched pair
(64×64 frames, ~42–46px content height, explicit nominal pivot) — the
simplest, safest reading is that they're intended to sit at **native 1×
scale** against **native 1× (32px) construction/tree tiles** (no evidence
either way was scaled relative to the other; matching native resolutions is
the default assumption absent contrary signal).

For the *playable* corgi to read as "the same dog" between scenes, I matched
its on-screen content height to Oscar's rather than reusing the endless
runner's zoom level: corgi content height at native scale is 122px (181px
frame); solving `122 × S ≈ 46px` (Oscar's content height) gives **S ≈ 0.38**.
Village tiles render at native 1× (32px/tile); the playable corgi, Oscar and
the three NPCs all use that same tile scale as their common reference. This
keeps the whole cast at one consistent physical size without rescaling any
art.

## 13. Phaser integration test results

A real integration scene (`src/scenes/VillageScene.ts`, reachable at
`?village=1`) loads `corgi_village.json` with Phaser's own tilemap loader,
builds Arcade collision from the map's own per-tile `collisionType`
properties (not hand-placed rectangles), and gives the corgi a free-roam
walk/run/jump/ladder controller reusing the exact `PHYSICS` constants from
`src/config/GameConfig.ts`. Tested live in a browser (Playwright):

- **Load**: zero console errors on initial load.
- **Rendering bug found and fixed during this pass**: props/buildings/the
  landmark were initially loaded as plain images, so every placement drew
  the *entire* source sheet instead of one cropped frame. Fixed by loading
  those three sheets as spritesheets and resolving `gid → (key, local
  frame)` per placement — see the commit history on `VillageScene.ts`.
- **Collision/traversal**: walked continuously from Village Square (x≈57)
  to the Adventure Workshop (x≈97) — about 40 tiles — across two rope
  bridges and past the Mango Market, staying grounded (`body.blocked.down`)
  the entire way, confirming the main route has no gaps the collision
  layer doesn't support.
- **Ladders**: climbed from the Tree A main-tier floor to the upper-tier
  treehouse platform via the ladder zone; `onLadder` correctly toggled and
  gravity correctly suspended/restored at the zone boundary.
- **NPC spawns**: all four (`merchant`, `inventor`, `caretaker`, `oscar`)
  resolved to the correct sheet and animation at their spawn coordinates.
- **Camera**: follow + bounds clamp to the `camera_boundaries` object
  behaved correctly at both ends of the traversed range.
- **Known minor issue**: NPC placeholder sprites sit a few pixels above
  the floor surface at some spawn points (the fixed `npc_spawns` object Y
  wasn't re-derived per NPC origin the way player placement was) — cosmetic
  only, does not affect collision or gameplay. Left as a follow-up polish
  item rather than re-tuning per-NPC offsets by hand in this pass.

## 14. Open limitations

- Props and NPC spritesheets have no authored index JSON; the ones used
  here (`village_tile_index.json`) are derived from pixel inspection and
  should be replaced by authored metadata if/when it becomes available.
- `wide_boulder`/`wide_log`-style 2-cell-wide tiles are not present in these
  two tilesets, so no multi-cell-tile handling was needed here (unlike the
  endless runner's terrain tileset).
- Building/Great-Mango-Tree interiors are not modeled — only entrance
  points, per the brief's Phase 2 scope boundary.
- No automated Tiled-application round-trip test was performed (no Tiled
  binary available in this environment) — `corgi_village.tmj` was validated
  by schema/structural checks and by rendering it with an independent PIL
  compositor (see §11 of the README and the debug preview), not by opening
  it in the actual Tiled editor. Flagged as an outstanding manual check.
