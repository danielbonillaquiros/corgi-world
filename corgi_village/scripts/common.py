"""Shared constants and tile-index loading for the Corgi Village map tools."""
import json
import os

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
ASSETS = os.path.join(REPO_ROOT, "public", "assets")
PACKAGE_DIR = os.path.join(REPO_ROOT, "corgi_village")

TILE = 32
MAP_W = 128
MAP_H = 40

# --- Elevation tiers (row index of the walkable floor surface itself) ---
TIER_UPPER = 12
TIER_MAIN = 20
TIER_LOWER = 27
TIER_ROOT = 33

# --- Source art ---
CONSTRUCTION_PNG = "terrain/corgi-village-construction-tileset.png"
CONSTRUCTION_INDEX = os.path.join(ASSETS, "terrain/corgi-village-construction-tile-index.json")
TREE_PNG = "terrain/corgi-village-giant-mango-tree-tileset.png"
TREE_INDEX = os.path.join(ASSETS, "terrain/corgi-village-giant-mango-tree-tile-index.json")
PROPS_PNG = "terrain/corgi-village-props.png"
BUILDINGS_PNG = "terrain/corgi-village-buildings.png"
LANDMARK_PNG = "terrain/corgi-world-great-mango-tree.png"
FAR_BG_PNG = "backgrounds/corgi-village-far-background.png"
MID_BG_PNG = "backgrounds/corgi-village-middle-background.png"
CORGI_PNG = "characters/corgi-spritesheet-aligned.png"
OSCAR_PNG = "characters/oscar-spritesheet.png"
MERCHANT_PNG = "characters/corgi-npc-merchant-spritesheet.png"
INVENTOR_PNG = "characters/corgi-npc-inventor-spritesheet.png"
CARETAKER_PNG = "characters/corgi-npc-caretaker-spritesheet.png"

# --- GID allocation (sequential, in this fixed order) ---
GID_CONSTRUCTION = 1          # 128 tiles -> 1..128
GID_TREES = GID_CONSTRUCTION + 128      # 129 .. 256
GID_PROPS = GID_TREES + 128             # 257 .. 288  (32 tiles)
GID_BUILDINGS = GID_PROPS + 32          # 289 .. 292  (4 tiles)
GID_LANDMARK = GID_BUILDINGS + 4        # 293          (1 tile)


def resolve_package_image_path(json_image_path):
    """corgi_village.tmj/.tsj/.json store paths relative to the *package's*
    own assets/ mirror (so the exported package is portable/self-contained —
    see export_map.py). Dev tooling here reads art straight from the live
    public/assets/ instead of requiring the mirror to exist yet; this strips
    the package-relative prefix and resolves against the real source."""
    p = json_image_path
    if p.startswith("../assets/"):
        p = p[len("../assets/"):]
    elif p.startswith("assets/"):
        p = p[len("assets/"):]
    return p


def load_index(path):
    with open(path) as f:
        return json.load(f)


def name_lookup(index_json):
    """tile name -> local id"""
    return {t["name"]: t["id"] for t in index_json["tiles"]}


def by_id(index_json):
    return {t["id"]: t for t in index_json["tiles"]}


CONSTRUCTION = load_index(CONSTRUCTION_INDEX)
TREE = load_index(TREE_INDEX)
C_NAME = name_lookup(CONSTRUCTION)
C_BYID = by_id(CONSTRUCTION)
T_NAME = name_lookup(TREE)
T_BYID = by_id(TREE)


def cgid(name):
    """Construction tile name -> global id."""
    return GID_CONSTRUCTION + C_NAME[name]


def tgid(name):
    """Tree tile name -> global id."""
    return GID_TREES + T_NAME[name]


# Derived (unauthored) props index: row-major, 8 cols x 4 rows, 64x64 cells.
# Positions determined by gutter/occupancy analysis (see asset_validation_report.md);
# names are a best-effort reading of the artwork, not an authored source.
PROPS = [
    # row 0 — seating / storage
    "bench_long", "stool_round", "picnic_table", "bookshelf",
    "hammock_bench", "basin_teal", "planter_box_red", "planter_box_striped",
    # row 1 — containers / consumables
    "chest_wood", "crate_wood", "barrel", "basket_mangoes_1",
    "basket_mangoes_2", "bowl_food", "watering_can", "shovel",
    # row 2 — lighting / signage / banners
    "lantern_standing", "lantern_paper", "lamp_post", "signpost_left",
    "signpost_right", "banner_shield", "bunting_flags", "wind_chime",
    # row 3 — potted plants / hanging planters
    "flowers_pot_pink", "succulent_pot", "fern_pot", "flower_pot_pink2",
    "succulent_hanging", "terrarium_hanging_1", "terrarium_hanging_2", "flower_box_hanging",
]
PROPS_INDEX = {name: i for i, name in enumerate(PROPS)}


def propgid(name):
    return GID_PROPS + PROPS_INDEX[name]


BUILDINGS = ["treehouse", "mango_market", "adventure_workshop", "adventure_gate"]
BUILDINGS_INDEX = {name: i for i, name in enumerate(BUILDINGS)}


def buildinggid(name):
    return GID_BUILDINGS + BUILDINGS_INDEX[name]
