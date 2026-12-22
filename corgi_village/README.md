# Corgi Village — Phase 2A

A handcrafted, technically-validated Tiled map for Corgi Village: a cozy
treehouse settlement built among three giant mango trees plus the unique
Great Mango Tree landmark, connected by rope bridges, ladders and wooden
walkways. This is the environment + gameplay metadata only — no economy,
shops, dialogue or customization logic (see [Scope](#scope)).

Read `asset_validation_report.md` first — it documents what was actually
inspected in the source art (dimensions, grids, alpha, baselines) versus
assumed, including one real inconsistency found and corrected (the props
sheet's grid).

## File manifest

```
corgi_village/
├── corgi_village.tmj          # editable Tiled source (external .tsj refs)
├── corgi_village.json         # Phaser runtime export (tilesets embedded)
├── village_objects.json       # flat extraction of every object layer, camelCase keys
├── village_tile_index.json    # consolidated tile metadata, all 5 tilesets + characters
├── asset_validation_report.md
├── README.md                  # this file
├── tilesets/
│   ├── village_construction.tsj
│   ├── village_trees.tsj
│   ├── village_props.tsj       # not in the original named deliverables, but
│   ├── village_buildings.tsj   # required for the map to resolve — see below
│   └── village_landmark.tsj
├── previews/
│   ├── corgi_village_preview.png          # full village, rendered from real map data
│   ├── corgi_village_debug_preview.png     # + collision/spawn/interaction overlay
│   ├── village_square_preview.png          # gameplay-scale crop
│   ├── village_square_debug_preview.png
│   ├── treehouse_closeup.png
│   ├── mango_market_closeup.png
│   ├── adventure_workshop_closeup.png
│   ├── adventure_gate_closeup.png
│   └── corgi_scale_reference_preview.png   # playable corgi composited in, for scale
└── scripts/
    ├── common.py            # shared constants, GID allocation, tile-index loading
    ├── build_village_map.py # the actual authored layout (coordinates, districts)
    ├── export_map.py        # turns the authored layout into Tiled/Phaser JSON
    ├── render_preview.py    # composites real art into the preview PNGs
    └── validate_village.py  # automated technical validation (11 checks)
```

**Why 5 tilesets, not 2?** The brief names `village_construction.tsj` and
`village_trees.tsj` explicitly. A valid map also needs tileset definitions
for every other GID in use — the props, the 4 buildings, and the Great
Mango Tree landmark are each their own small tileset (1–32 tiles). Skipping
them would mean "tiles reference invalid sprite-sheet coordinates" exactly
the failure mode the brief's validation section asks to catch. All 5 are
real, structurally valid `.tsj` files referencing the real source PNGs.

## Opening in Tiled

Open `corgi_village.tmj` directly — the 5 `.tsj` references and all image
paths are relative to this folder, and use the actual asset files under
`../public/assets/` (not copies), so edits to tile placement are immediately
reflected if you re-run the Phaser export.

> **Outstanding manual check**: no Tiled binary was available in this
> environment to do a literal open-and-render round trip. The `.tmj`'s
> structure was validated against the Tiled JSON Map Format schema by hand
> and by rendering it independently with `render_preview.py` (a from-scratch
> PIL compositor, not Tiled's renderer) — the two should agree, but opening
> it in the actual Tiled application is the one remaining unverified step.

## Phaser integration

`corgi_village.json` (tilesets embedded) is already wired into the live
`corgi-world` Phaser project at `src/scenes/VillageScene.ts` and copied to
`public/village/corgi_village.json`. Run `npm run dev` and visit
`http://localhost:5173/?village=1` to load straight into it instead of the
endless runner's normal Boot → Preload → Menu flow (the default flow is
untouched — this is purely opt-in for development/testing).

`VillageScene.ts` is a working reference for how to consume this map:

- Loads the 5 tileset images + the tilemap JSON, builds all 7 visual tile
  layers via `map.createLayer()`.
- Derives Arcade collision **from the map's own per-tile `collisionType`
  property** (`oneWay`/`steps`), not hardcoded per-layer assumptions —
  `layer.setCollisionByProperty({ collisionType: 'oneWay' })` then flips
  `collideDown/Left/Right = false` so platforms are land-on-top-only.
  (The `.tsj` files, following the source tile indices' own "collision is
  advisory" notes, carry `solid`, `oneWay`, `climb`, `steps`, and
  `optional_support` collision types; this scene only wires up the ones
  this map's walkways/bridges actually use. `optional_support` branch
  tiles are deliberately left non-colliding here — see the tileset's own
  notes on why that's a *possible*, not automatic, platform.)
- Reads `spawn_points`, `npc_spawns`, `climbable_areas`, `camera_boundaries`
  and the buildings/props object layers directly from the loaded map —
  nothing about where things are is hardcoded in the scene.
- Reuses the **exact same jump physics constants** (`PHYSICS` in
  `src/config/GameConfig.ts`) as the endless runner, so the corgi feels
  like the same character in both scenes.

See `asset_validation_report.md` §13 for what was actually exercised in the
browser (collision traversal across ~40 tiles, ladder climbing, camera
bounds, NPC spawn resolution) and the one rendering bug that was found and
fixed in the process (props/buildings initially drew their whole sheet
instead of one cropped frame — fixed by loading them as spritesheets).

## Regenerating

Everything is deterministic — re-running produces byte-identical output
(no randomness anywhere in map generation):

```bash
cd corgi_village/scripts
python3 build_village_map.py   # (imported by export_map.py; not usually run directly)
python3 export_map.py          # writes .tmj/.json/.tsj/village_objects.json/village_tile_index.json
python3 render_preview.py      # writes previews/*.png
python3 validate_village.py    # prints pass/fail for 11 checks, exits non-zero on failure
```

Requires `Pillow` (`pip install pillow`). No other dependencies.

To change the layout, edit the coordinates in `build_village_map.py` (it
reads like a level-design script: `floor_run`, `rope_bridge`, `ladder`,
`trunk_column`, `canopy_blob`, etc. are small helpers over raw tile
placement) and re-run `export_map.py` + `render_preview.py` +
`validate_village.py`.

## World layout

128×40 tiles (4096×1280px) at 32px/tile. Four elevation tiers (row = the
walkable floor's own row):

| Tier | Row | Pixel Y | Hosts |
|---|---|---|---|
| Upper | 12 | 384 | Player's Treehouse, Tree B scenic overlook + reserved expansion stub |
| Main | 20 | 640 | **Primary route** — arrival, Village Square, Mango Market, Adventure Workshop, Adventure Gate |
| Lower | 27 | 864 | Scruffy dog's resting area, Adventure Gate scenic overlook |
| Root | 33 | 1056 | Tree root bases (decorative) |

Every tier change is bridged by a ladder or staircase (vertical gaps between
tiers are 6–8 tiles — well beyond the ~4.3-tile jump apex, deliberately so:
multi-story changes use stairs/ladders, jump mechanics are reserved for
horizontal gaps within a tier). The **main tier is one continuous walkable
path** connecting every essential building with no required jumps at all —
optional upper/lower detours reward exploration without blocking access to
anything (verified by `validate_village.py`'s reachability BFS using the
corgi's real jump kinematics, not an assumption).

Districts, west to east: Great Mango Tree arrival → rope bridge → Tree A
(Treehouse) → Village Square (+ Scruffy Dog's resting area below) → rope
bridge → Tree B (Mango Market + Adventure Workshop) → rope bridge → Tree C
(Adventure Gate) → reserved expansion stub.

## Scope

Out of scope for this phase (per the brief): the Phase 2 economy, inventory,
upgrades, shop/dialogue logic, and character customization. Buildings have
entrance interaction points and a stable `buildingId`; NPCs have spawn
points and a stable `npcId` — enough for those systems to be built against
later without touching this map.

Not implemented: `wide_boulder`/`wide_log`-style multi-cell tiles (the two
tilesets used here don't have any), building interiors (only entrances),
and per-step staircase collision precision (treated as a simple one-way
surface rather than 8 discrete step heights — the index's own notes flag
collision as advisory/to-be-implemented, and this is a reasonable
simplification for a first pass).
