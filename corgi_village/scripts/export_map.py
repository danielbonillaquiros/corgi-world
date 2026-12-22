"""
Turns build_village_map.py's authored LAYERS/OBJECTS into real Tiled JSON:
  - corgi_village.tmj        (editable source, external .tsj tileset refs)
  - corgi_village.json       (Phaser runtime, tilesets embedded)
  - tilesets/village_construction.tsj
  - tilesets/village_trees.tsj
  - tilesets/village_props.tsj
  - tilesets/village_buildings.tsj
  - tilesets/village_landmark.tsj
  - village_objects.json     (flat, Phaser-friendly extraction of every object layer)
  - village_tile_index.json  (consolidated tile metadata across all 5 tilesets)
"""
import json
import os
from PIL import Image

from common import (
    TILE, MAP_W, MAP_H, PACKAGE_DIR, ASSETS,
    CONSTRUCTION, TREE, C_BYID, T_BYID,
    CONSTRUCTION_PNG, TREE_PNG, PROPS_PNG, BUILDINGS_PNG, LANDMARK_PNG,
    GID_CONSTRUCTION, GID_TREES, GID_PROPS, GID_BUILDINGS, GID_LANDMARK,
    PROPS, BUILDINGS,
)
import build_village_map as village

TILESETS_DIR = os.path.join(PACKAGE_DIR, "tilesets")
os.makedirs(TILESETS_DIR, exist_ok=True)

NEXT_OBJECT_ID = [1]
NEXT_LAYER_ID = [1]


def next_object_id():
    v = NEXT_OBJECT_ID[0]
    NEXT_OBJECT_ID[0] += 1
    return v


def next_layer_id():
    v = NEXT_LAYER_ID[0]
    NEXT_LAYER_ID[0] += 1
    return v


def flatten_collision(tile):
    """Tiled tile properties must be a flat array of {name,type,value}."""
    props = []

    def add(name, type_, value):
        props.append({"name": name, "type": type_, "value": value})

    add("category", "string", tile.get("category", ""))
    if tile.get("family"):
        add("family", "string", tile["family"])
    if tile.get("part"):
        add("part", "string", tile["part"])
    collision = tile.get("collision")
    if collision:
        add("collisionType", "string", collision.get("type", "solid"))
        if "surfaceY" in collision:
            add("collisionSurfaceY", "int", collision["surfaceY"])
        if "bounds" in collision:
            l, t, r, b = collision["bounds"]
            add("collisionBoundsLeft", "int", l)
            add("collisionBoundsTop", "int", t)
            add("collisionBoundsRight", "int", r)
            add("collisionBoundsBottom", "int", b)
        if "nominalSurfaceY" in collision:
            add("collisionSurfaceY", "int", collision["nominalSurfaceY"])
        if "stepWidth" in collision:
            add("collisionStepWidth", "int", collision["stepWidth"])
        if "surfaceYs" in collision:
            add("collisionSurfaceYs", "string", ",".join(str(v) for v in collision["surfaceYs"]))
        if collision.get("solid"):
            add("solid", "bool", True)
    else:
        add("collisionType", "string", "none")
    return props


def build_tileset_json(name, image_rel, tile_w, tile_h, columns, rows, source_index=None, extra_names=None):
    img_path = os.path.join(ASSETS, image_rel)
    w, h = Image.open(img_path).size
    tilecount = columns * rows
    # .tsj files live in corgi_village/tilesets/; the package ships its own
    # self-contained copy of each referenced image under corgi_village/assets/
    # (mirroring public/assets/'s structure) so the map stays portable and
    # editable without the full corgi-world repo. This is independent of the
    # live Phaser integration, which loads images by explicit path in
    # VillageScene.ts and never reads this "image" field.
    package_image_rel = f"../assets/{image_rel}"
    ts = {
        "columns": columns,
        "image": package_image_rel.replace("\\", "/"),
        "imageheight": h,
        "imagewidth": w,
        "margin": 0,
        "name": name,
        "spacing": 0,
        "tilecount": tilecount,
        "tileheight": tile_h,
        "tilewidth": tile_w,
        "type": "tileset",
        "tiledversion": "1.10.2",
        "version": "1.10",
    }
    tiles = []
    if source_index is not None:
        for tid, tile in sorted(source_index.items()):
            tiles.append({"id": tid, "properties": flatten_collision(tile)})
    elif extra_names is not None:
        for i, nm in enumerate(extra_names):
            tiles.append({"id": i, "properties": [{"name": "name", "type": "string", "value": nm}]})
    if tiles:
        ts["tiles"] = tiles
    return ts


def write_tsj(name, tileset_json):
    path = os.path.join(TILESETS_DIR, f"{name}.tsj")
    with open(path, "w") as f:
        json.dump(tileset_json, f, indent=2)
    return path


# --- Build the 5 tileset definitions ---------------------------------------
TS_CONSTRUCTION = build_tileset_json("village_construction", CONSTRUCTION_PNG, 32, 32, 16, 8, source_index=C_BYID)
TS_TREES = build_tileset_json("village_trees", TREE_PNG, 32, 32, 16, 8, source_index=T_BYID)
TS_PROPS = build_tileset_json("village_props", PROPS_PNG, 64, 64, 8, 4, extra_names=PROPS)
TS_BUILDINGS = build_tileset_json("village_buildings", BUILDINGS_PNG, 192, 192, 2, 2, extra_names=BUILDINGS)
TS_LANDMARK = build_tileset_json("village_landmark", LANDMARK_PNG, 512, 512, 1, 1, extra_names=["great_mango_tree"])

write_tsj("village_construction", TS_CONSTRUCTION)
write_tsj("village_trees", TS_TREES)
write_tsj("village_props", TS_PROPS)
write_tsj("village_buildings", TS_BUILDINGS)
write_tsj("village_landmark", TS_LANDMARK)

TILESET_DEFS = [
    (GID_CONSTRUCTION, "village_construction", TS_CONSTRUCTION),
    (GID_TREES, "village_trees", TS_TREES),
    (GID_PROPS, "village_props", TS_PROPS),
    (GID_BUILDINGS, "village_buildings", TS_BUILDINGS),
    (GID_LANDMARK, "village_landmark", TS_LANDMARK),
]

# --- Tile layers -------------------------------------------------------------
TILE_LAYER_ORDER = [
    "tree_trunks", "rear_branches", "rear_vegetation", "structural_supports",
    "walkable_platforms", "bridges_stairways", "foreground_foliage",
]


def tile_layer_json(name):
    return {
        "id": next_layer_id(), "name": name, "type": "tilelayer",
        "width": MAP_W, "height": MAP_H, "x": 0, "y": 0,
        "opacity": 1, "visible": True,
        "data": village.LAYERS[name],
    }


IMAGE_LAYERS = [
    # Procedurally generated utility gradient (not a replacement for any
    # provided art — see asset_validation_report.md §"atmospheric depth").
    # Fills the vertical space below the village with a sky-to-canopy-haze
    # gradient so looking down communicates great height instead of flat
    # void, the same placeholder-texture convention already used by the
    # endless runner's sky gradient.
    ("atmospheric_depth", "backgrounds/corgi-village-depth-gradient.png", 0.0, 0.0),
    ("distant_background", "backgrounds/corgi-village-far-background.png", 0.1, 0.0),
    ("middle_background", "backgrounds/corgi-village-middle-background.png", 0.35, 0.05),
]


def image_layer_json(name, image_rel, parallaxx, parallaxy):
    # corgi_village.tmj/.json live at the package root, alongside assets/.
    package_image_rel = f"assets/{image_rel}"
    return {
        "id": next_layer_id(), "name": name, "type": "imagelayer",
        "x": 0, "y": 0, "opacity": 1, "visible": True,
        "image": package_image_rel, "repeatx": True, "repeaty": False,
        "parallaxx": parallaxx, "parallaxy": parallaxy,
    }


# --- Object layers -----------------------------------------------------------
OBJECT_LAYER_ORDER = [
    "buildings_layer", "environmental_props",
    "spawn_points", "npc_spawns", "entrances", "interaction_zones",
    "adventure_transition", "village_arrival", "respawn_points",
    "climbable_areas", "camera_boundaries", "kill_fall_recovery_zones",
    "expansion_reserved",
]

DISPLAY_NAME = {
    "buildings_layer": "buildings",
    "environmental_props": "environmental_props",
    "spawn_points": "spawn_points",
    "npc_spawns": "npc_spawns",
    "entrances": "entrances",
    "interaction_zones": "interaction_zones",
    "adventure_transition": "adventure_transition",
    "village_arrival": "village_arrival",
    "respawn_points": "respawn_points",
    "climbable_areas": "climbable_areas",
    "camera_boundaries": "camera_boundaries",
    "kill_fall_recovery_zones": "kill_fall_recovery_zones",
    "expansion_reserved": "expansion_reserved",
}


def props_to_tiled(props):
    out = []
    for k, v in props.items():
        if isinstance(v, bool):
            out.append({"name": k, "type": "bool", "value": v})
        elif isinstance(v, int):
            out.append({"name": k, "type": "int", "value": v})
        elif isinstance(v, float):
            out.append({"name": k, "type": "float", "value": v})
        else:
            out.append({"name": k, "type": "string", "value": v})
    return out


def object_layer_json(bucket):
    objs = []
    for o in village.OBJECTS[bucket]:
        props = dict(o["properties"])
        gid = props.pop("gid", None)
        obj = {
            "id": next_object_id(), "name": o["name"], "type": "", "visible": True,
            "x": o["x"], "y": o["y"], "width": o["width"], "height": o["height"],
            "rotation": 0,
        }
        if gid is not None:
            obj["gid"] = gid
        if props:
            obj["properties"] = props_to_tiled(props)
        objs.append(obj)
    return {
        "id": next_layer_id(), "name": DISPLAY_NAME[bucket], "type": "objectgroup",
        "x": 0, "y": 0, "opacity": 1, "visible": True, "draworder": "topdown",
        "objects": objs,
    }


def build_map(embedded):
    layers = []
    for spec in IMAGE_LAYERS:
        layers.append(image_layer_json(*spec))
    for name in TILE_LAYER_ORDER:
        layers.append(tile_layer_json(name))
    for bucket in OBJECT_LAYER_ORDER:
        layers.append(object_layer_json(bucket))

    if embedded:
        tilesets = [dict({"firstgid": gid}, **ts) for gid, name, ts in TILESET_DEFS]
    else:
        tilesets = [
            {"firstgid": gid, "source": f"tilesets/{name}.tsj"} for gid, name, ts in TILESET_DEFS
        ]

    return {
        "compressionlevel": -1,
        "width": MAP_W, "height": MAP_H,
        "tilewidth": TILE, "tileheight": TILE,
        "infinite": False,
        "orientation": "orthogonal",
        "renderorder": "right-down",
        "tiledversion": "1.10.2",
        "type": "map",
        "version": "1.10",
        "nextlayerid": NEXT_LAYER_ID[0],
        "nextobjectid": NEXT_OBJECT_ID[0],
        "layers": layers,
        "tilesets": tilesets,
    }


def reset_counters():
    NEXT_OBJECT_ID[0] = 1
    NEXT_LAYER_ID[0] = 1


# --- village_objects.json: flat, Phaser-friendly extraction -----------------
BUCKET_TO_CAMELCASE = {
    "buildings_layer": "buildings",
    "environmental_props": "environmentalProps",
    "spawn_points": "spawnPoints",
    "npc_spawns": "npcSpawns",
    "entrances": "entrances",
    "interaction_zones": "interactionZones",
    "adventure_transition": "adventureTransition",
    "village_arrival": "villageArrival",
    "respawn_points": "respawnPoints",
    "climbable_areas": "climbableAreas",
    "camera_boundaries": "cameraBoundaries",
    "kill_fall_recovery_zones": "killFallRecoveryZones",
    "expansion_reserved": "expansionReserved",
}

def build_village_objects():
    out = {}
    for bucket, key in BUCKET_TO_CAMELCASE.items():
        entries = []
        for o in village.OBJECTS[bucket]:
            entry = {
                "id": o["name"],
                "x": o["x"], "y": o["y"], "width": o["width"], "height": o["height"],
            }
            props = dict(o["properties"])
            gid = props.pop("gid", None)
            if gid is not None:
                entry["gid"] = gid
            entry.update(props)
            entries.append(entry)
        out[key] = entries
    out["_meta"] = {
        "tileSize": TILE, "mapWidthTiles": MAP_W, "mapHeightTiles": MAP_H,
        "mapWidthPx": MAP_W * TILE, "mapHeightPx": MAP_H * TILE,
        "coordinateSystem": "pixels, origin top-left, x right, y down. "
                             "gid objects are anchored bottom-left (Tiled tile-object convention).",
    }
    return out


# --- village_tile_index.json: consolidated metadata -------------------------
def build_tile_index():
    return {
        "tileSize": TILE,
        "gidRanges": {
            "village_construction": {"firstgid": GID_CONSTRUCTION, "lastgid": GID_CONSTRUCTION + 127, "tileSize": 32},
            "village_trees": {"firstgid": GID_TREES, "lastgid": GID_TREES + 127, "tileSize": 32},
            "village_props": {"firstgid": GID_PROPS, "lastgid": GID_PROPS + 31, "tileSize": "64x64 (see validation report #3)"},
            "village_buildings": {"firstgid": GID_BUILDINGS, "lastgid": GID_BUILDINGS + 3, "tileSize": "192x192"},
            "village_landmark": {"firstgid": GID_LANDMARK, "lastgid": GID_LANDMARK, "tileSize": "512x512"},
        },
        "village_construction": {
            "source": "authored (corgi-village-construction-tile-index.json)",
            "tiles": {str(tid): t for tid, t in C_BYID.items()},
        },
        "village_trees": {
            "source": "authored (corgi-village-giant-mango-tree-tile-index.json)",
            "tiles": {str(tid): t for tid, t in T_BYID.items()},
        },
        "village_props": {
            "source": "DERIVED from pixel/gutter analysis — no authored index exists for this sheet",
            "tiles": {str(i): {"id": i, "name": n, "row": i // 8, "column": i % 8} for i, n in enumerate(PROPS)},
        },
        "village_buildings": {
            "source": "DERIVED (2x2 grid, bottom-aligned content row 178/192 in every cell)",
            "tiles": {str(i): {"id": i, "name": n, "row": i // 2, "column": i % 2} for i, n in enumerate(BUILDINGS)},
        },
        "village_landmark": {
            "source": "single hero illustration, not a grid",
            "tiles": {"0": {"id": 0, "name": "great_mango_tree", "contentBbox": [17, 12, 490, 500]}},
        },
        "characters": {
            "corgi_player": {"source": "Phase 1 (endless runner)", "sheet": "characters/corgi-spritesheet-aligned.png",
                             "frameSize": [181, 181], "grid": [8, 6], "villageScale": 0.38},
            "oscar_scruffy_dog": {"source": "authored (oscar-animation-index.json)",
                                   "sheet": "characters/oscar-spritesheet.png", "frameSize": [64, 64], "grid": [8, 8],
                                   "villageScale": 1.0},
            "npc_merchant": {"source": "DERIVED", "sheet": "characters/corgi-npc-merchant-spritesheet.png",
                              "frameSize": [64, 64], "grid": [6, 3], "villageScale": 1.0,
                              "animations": {"idle": [0, 1, 2, 3], "walk": [6, 7, 8, 9, 10, 11], "alt_idle": [12, 13]}},
            "npc_inventor": {"source": "DERIVED", "sheet": "characters/corgi-npc-inventor-spritesheet.png",
                              "frameSize": [64, 64], "grid": [6, 3], "villageScale": 1.0,
                              "animations": {"idle": [0, 1, 2, 3], "walk": [6, 7, 8, 9, 10, 11], "alt_idle": [12, 13]}},
            "npc_caretaker": {"source": "DERIVED", "sheet": "characters/corgi-npc-caretaker-spritesheet.png",
                               "frameSize": [64, 64], "grid": [6, 3], "villageScale": 1.0,
                               "animations": {"idle": [0, 1, 2, 3], "walk": [6, 7, 8, 9, 10, 11], "alt_idle": [12, 13]}},
        },
    }


if __name__ == "__main__":
    reset_counters()
    tmj = build_map(embedded=False)
    with open(os.path.join(PACKAGE_DIR, "corgi_village.tmj"), "w") as f:
        json.dump(tmj, f, indent=2)

    reset_counters()
    runtime = build_map(embedded=True)
    with open(os.path.join(PACKAGE_DIR, "corgi_village.json"), "w") as f:
        json.dump(runtime, f, indent=2)
    # Also drop a copy where Phaser will actually load it from at runtime.
    phaser_dir = os.path.join(ASSETS, "..", "village")
    os.makedirs(phaser_dir, exist_ok=True)
    with open(os.path.join(phaser_dir, "corgi_village.json"), "w") as f:
        json.dump(runtime, f, indent=2)

    with open(os.path.join(PACKAGE_DIR, "village_objects.json"), "w") as f:
        json.dump(build_village_objects(), f, indent=2)
    with open(os.path.join(PACKAGE_DIR, "village_tile_index.json"), "w") as f:
        json.dump(build_tile_index(), f, indent=2)

    print("Wrote corgi_village.tmj, corgi_village.json (+ public copy), 5 .tsj files")
    print("Wrote village_objects.json, village_tile_index.json")
    print("Layers:", len(tmj["layers"]), "| next object id:", tmj["nextobjectid"])
