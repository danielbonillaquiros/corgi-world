"""
Authors the Corgi Village tilemap: a deliberate, coordinate-by-coordinate
level design expressed as code (not random/procedural generation). Emits
Tiled-compatible JSON structures consumed by export_map.py.

Coordinate system: tile units, origin top-left, x grows right, y grows down
(standard Tiled/Phaser convention). World pixel size = MAP_W*TILE x MAP_H*TILE.
"""
from common import (
    TILE, MAP_W, MAP_H, TIER_UPPER, TIER_MAIN, TIER_LOWER, TIER_ROOT,
    cgid, tgid, propgid, buildinggid, GID_LANDMARK,
)

# ---------------------------------------------------------------------------
# Tile-layer grids: one list[int] per layer, row-major, 0 = empty.
# ---------------------------------------------------------------------------


def empty_grid():
    return [0] * (MAP_W * MAP_H)


LAYERS = {
    "tree_trunks": empty_grid(),
    "rear_branches": empty_grid(),
    "rear_vegetation": empty_grid(),
    "structural_supports": empty_grid(),
    "walkable_platforms": empty_grid(),
    "bridges_stairways": empty_grid(),
    "foreground_foliage": empty_grid(),
}


def set_tile(layer, x, y, gid):
    if 0 <= x < MAP_W and 0 <= y < MAP_H:
        LAYERS[layer][y * MAP_W + x] = gid


def h_run(layer, x0, x1, y, left, mid, right, solo=None):
    """Place a left/middle*/right run spanning tiles x0..x1 inclusive at row y."""
    if x1 == x0:
        set_tile(layer, x0, y, solo if solo else mid)
        return
    set_tile(layer, x0, y, left)
    for x in range(x0 + 1, x1):
        set_tile(layer, x, y, mid)
    set_tile(layer, x1, y, right)


def v_run(layer, x, y0, y1, top, mid, bottom, solo=None):
    if y1 == y0:
        set_tile(layer, x, y0, solo if solo else mid)
        return
    set_tile(layer, x, y0, top)
    for y in range(y0 + 1, y1):
        set_tile(layer, x, y, mid)
    set_tile(layer, x, y1, bottom)


# ---------------------------------------------------------------------------
# Reusable structural pieces
# ---------------------------------------------------------------------------

def floor_run(x0, x1, y, style="gold"):
    """A one-way walkable deck run on the 'walkable_platforms' layer."""
    names = {
        "gold": ("floor_gold_left_0", "floor_gold_middle_1", "floor_gold_right_6", "floor_gold_solo_7"),
        "red": ("floor_red_left_8", "floor_red_middle_9", "floor_red_right_13", "floor_red_solo_14"),
        "old": ("floor_old_middle_11", "floor_old_middle_11", "floor_old_middle_11", "floor_old_middle_11"),
        "weathered": ("weathered_floor_left_0", "weathered_floor_middle_1", "weathered_floor_right_3", "weathered_floor_middle_1"),
    }
    left, mid, right, solo = names[style]
    h_run("walkable_platforms", x0, x1, y, cgid(left), cgid(mid), cgid(right), cgid(solo))


def rope_bridge(x0, x1, y, style="gold"):
    names = {
        "gold": ("rope_bridge_gold_left_0", "rope_bridge_gold_middle_1", "rope_bridge_gold_right_5", "rope_bridge_gold_solo_11"),
        "old": ("rope_bridge_old_left_6", "rope_bridge_old_middle_7", "rope_bridge_old_right_10", "rope_bridge_old_middle_7"),
    }
    left, mid, right, solo = names[style]
    h_run("bridges_stairways", x0, x1, y, cgid(left), cgid(mid), cgid(right), cgid(solo))
    # Suspension ropes at both ends, one row up, purely decorative.
    set_tile("rear_vegetation", x0, y - 1, cgid("rope_anchor_plate"))
    set_tile("rear_vegetation", x1, y - 1, cgid("rope_anchor_plate"))


def ladder(x, y_top, y_bottom, wide=True):
    fam = "ladder_wide" if wide else "ladder_narrow"
    top = f"{fam}_top_{0 if wide else 6}"
    bottom = f"{fam}_bottom_{4 if wide else 8}"
    mid = f"{fam}_middle_1" if wide else f"{fam}_middle_7"
    v_run("bridges_stairways", x, y_top, y_bottom, cgid(top), cgid(mid), cgid(bottom))


def stairs(x0, y_bottom, direction="up", style="gold"):
    """4-tile-wide 45-degree staircase. direction='up' climbs left->right."""
    name = f"stairs_{'ascending' if direction == 'up' else 'descending'}_{style}"
    gid = cgid(name)
    for i in range(4):
        step_y = y_bottom - i if direction == "up" else y_bottom - (3 - i)
        set_tile("bridges_stairways", x0 + i, step_y, gid)


def railing(x0, x1, y, style="wood"):
    names = {
        "wood": ("wood_fence_left_0", "wood_fence_middle_1", "wood_fence_right_4", "wood_fence_solo_5"),
        "rope": ("rope_fence_left_6", "rope_fence_middle_7", "rope_fence_right_11", "rope_fence_solo_12"),
    }
    left, mid, right, solo = names[style]
    h_run("foreground_foliage", x0, x1, y, cgid(left), cgid(mid), cgid(right), cgid(solo))


def trunk_column(x0, x1, y_top, y_bottom, style="normal"):
    """A trunk block x0..x1 wide, y_top..y_bottom tall, using the giant mango
    tree tileset. Uses the 8-wide 'wide' top/bottom variants for width>=6,
    otherwise the 7-wide standard family."""
    suffix = "" if style == "normal" else f"_{style}"
    for y in range(y_top, y_bottom + 1):
        if x1 == x0:
            set_tile("tree_trunks", x0, y, tgid("trunk_narrow_standard_7"))
            continue
        set_tile("tree_trunks", x0, y, tgid("trunk_left_standard_0"))
        for x in range(x0 + 1, x1):
            name = "trunk_middle_standard_1"
            set_tile("tree_trunks", x, y, tgid(name))
        set_tile("tree_trunks", x1, y, tgid("trunk_right_standard_6"))
    # Root flare at the very bottom row.
    set_tile("tree_trunks", x0, y_bottom + 1, tgid("root_flare_left_8_0"))
    for x in range(x0 + 1, x1):
        set_tile("tree_trunks", x, y_bottom + 1, tgid("root_flare_middle_8_1"))
    set_tile("tree_trunks", x1, y_bottom + 1, tgid("root_flare_right_8_3"))


def canopy_blob(x0, x1, y0, y1):
    """Fills a rectangular canopy mass on rear_vegetation, with rounded top
    corners for a softer silhouette (per the tree index's own notes)."""
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            if y == y0 and x == x0:
                name = "canopy_top_left_0"
            elif y == y0 and x == x1:
                name = "canopy_top_right_1"
            elif y == y1 and x == x0:
                name = "canopy_bottom_left_2"
            elif y == y1 and x == x1:
                name = "canopy_bottom_right_3"
            elif y == y0:
                name = "canopy_top_4"
            elif y == y1:
                name = "canopy_bottom_7"
            elif x == x0:
                name = "canopy_left_10"
            elif x == x1:
                name = "canopy_right_12"
            else:
                name = "canopy_fill_0"
            set_tile("rear_vegetation", x, y, tgid(name))


def branch_run(x0, x1, y, moss=False):
    tag = "moss" if moss else "bark"
    set_tile("rear_branches", x0, y, tgid(f"branch_horizontal_left_tip_{tag}_{0 if not moss else 6}"))
    for x in range(x0 + 1, x1):
        set_tile("rear_branches", x, y, tgid(f"branch_horizontal_middle_{tag}_{1 if not moss else 7}"))
    set_tile("rear_branches", x1, y, tgid(f"branch_horizontal_right_tip_{tag}_{5 if not moss else 10}"))


def support_column(x, y_top, y_bottom):
    set_tile("structural_supports", x, y_top, cgid("column_top"))
    for y in range(y_top + 1, y_bottom):
        set_tile("structural_supports", x, y, cgid("column_middle"))
    set_tile("structural_supports", x, y_bottom, cgid("column_bottom"))


def beam(x0, x1, y):
    h_run("structural_supports", x0, x1, y, cgid("beam_horizontal_left"), cgid("beam_horizontal_middle"), cgid("beam_horizontal_right"))


def diagonal_brace(x, y, up=True):
    set_tile("structural_supports", x, y, cgid("diagonal_support_up" if up else "diagonal_support_down"))


# ===========================================================================
# THE ACTUAL VILLAGE LAYOUT
# ===========================================================================

OBJECTS = {
    "spawn_points": [],
    "npc_spawns": [],
    "entrances": [],
    "interaction_zones": [],
    "adventure_transition": [],
    "village_arrival": [],
    "respawn_points": [],
    "climbable_areas": [],
    "camera_boundaries": [],
    "kill_fall_recovery_zones": [],
    "expansion_reserved": [],
    "buildings_layer": [],       # gid objects: 4 buildings + landmark
    "environmental_props": [],  # gid objects: furniture/decoration
}


def add_obj(bucket, name, x, y, w, h, props=None):
    OBJECTS[bucket].append({
        "name": name, "x": x * TILE, "y": y * TILE, "width": w * TILE, "height": h * TILE,
        "properties": props or {},
    })


def add_obj_px(bucket, name, x, y, w, h, props=None):
    OBJECTS[bucket].append({"name": name, "x": x, "y": y, "width": w, "height": h, "properties": props or {}})


def add_gid_obj(bucket, name, gid, x_tile, y_tile_bottom, w_px, h_px, props=None):
    """A Tiled tile-object: gid image anchored with its bottom-left at
    (x_tile*TILE, y_tile_bottom*TILE) — Tiled's default tile-object anchor."""
    add_obj_px(bucket, name, x_tile * TILE, y_tile_bottom * TILE, w_px, h_px, dict(props or {}, gid=gid))


# --- Zone 1: Great Mango Tree arrival (x 1..18) --------------------------
floor_run(2, 17, TIER_MAIN, style="old")
support_column(3, TIER_MAIN + 1, TIER_ROOT - 1)
support_column(16, TIER_MAIN + 1, TIER_ROOT - 1)
add_gid_obj("buildings_layer", "great_mango_tree_landmark", GID_LANDMARK, 1, TIER_MAIN - 4, 512, 512)
add_obj("village_arrival", "great_mango_tree_arrival", 6, TIER_MAIN - 2, 6, 2,
        {"interactionType": "arrival", "destination": "great_mango_tree_exterior", "checkpointId": "arrival"})
add_obj("spawn_points", "player_default_spawn", 8, TIER_MAIN - 1, 1, 1, {"facing": "right"})
add_obj("respawn_points", "checkpoint_arrival", 9, TIER_MAIN - 1, 1, 1, {"checkpointId": "arrival"})
railing(2, 17, TIER_MAIN - 1, style="wood")

# --- Bridge 1: arrival -> Tree A (x 18..24) -------------------------------
rope_bridge(18, 24, TIER_MAIN, style="old")

# --- Zone 2: Tree A (x 24..50) --------------------------------------------
trunk_column(29, 36, TIER_UPPER - 5, TIER_ROOT - 1)
canopy_blob(24, 42, TIER_UPPER - 11, TIER_UPPER - 6)
branch_run(24, 29, TIER_UPPER)
branch_run(36, 44, TIER_UPPER)
floor_run(25, 44, TIER_UPPER, style="gold")
railing(25, 44, TIER_UPPER - 1, style="rope")
add_gid_obj("buildings_layer", "player_treehouse", buildinggid("treehouse"), 29, TIER_UPPER + 14 / 16, 192, 192)
add_obj("entrances", "player_home_entrance", 33, TIER_UPPER - 1, 2, 2,
        {"interactionType": "enter_building", "buildingId": "player_home"})
add_obj("respawn_points", "checkpoint_treehouse", 27, TIER_UPPER - 1, 1, 1, {"checkpointId": "treehouse"})

ladder(26, TIER_UPPER + 1, TIER_MAIN - 1, wide=True)
add_obj("climbable_areas", "ladder_upper_to_main_treeA", 26, TIER_UPPER + 1, 1, TIER_MAIN - TIER_UPPER - 1,
        {"connects": "upper<->main"})

floor_run(24, 49, TIER_MAIN, style="gold")
beam(24, 49, TIER_MAIN + 3)
support_column(24, TIER_MAIN + 1, TIER_ROOT - 1)
support_column(49, TIER_MAIN + 1, TIER_ROOT - 1)
diagonal_brace(26, TIER_MAIN + 1, up=False)
diagonal_brace(47, TIER_MAIN + 1, up=True)
railing(24, 49, TIER_MAIN - 1, style="wood")

# --- Zone 3: Village Square (x 50..65) ------------------------------------
floor_run(50, 65, TIER_MAIN, style="gold")
beam(50, 65, TIER_MAIN + 3)
support_column(51, TIER_MAIN + 1, TIER_ROOT - 1)
support_column(64, TIER_MAIN + 1, TIER_ROOT - 1)
railing(50, 57, TIER_MAIN - 1, style="wood")
railing(60, 65, TIER_MAIN - 1, style="wood")
add_obj("npc_spawns", "caretaker_spawn", 57, TIER_MAIN - 1, 1, 1, {"npcId": "caretaker"})
add_obj("respawn_points", "checkpoint_village_square", 57, TIER_MAIN - 1, 1, 1, {"checkpointId": "village_square"})
add_obj("interaction_zones", "village_square_notice_board", 58, TIER_MAIN - 1, 1, 1,
        {"interactionType": "notice_board"})

ladder(55, TIER_MAIN + 1, TIER_LOWER - 1, wide=False)
add_obj("climbable_areas", "ladder_main_to_lower_square", 55, TIER_MAIN + 1, 1, TIER_LOWER - TIER_MAIN - 1,
        {"connects": "main<->lower"})

# --- Zone 4: Scruffy dog's resting area (x 50..62, lower tier) ------------
floor_run(50, 62, TIER_LOWER, style="weathered")
beam(50, 62, TIER_LOWER + 3)
support_column(50, TIER_LOWER + 1, TIER_ROOT - 1)
support_column(61, TIER_LOWER + 1, TIER_ROOT - 1)
railing(50, 62, TIER_LOWER - 1, style="rope")
add_obj("npc_spawns", "scruffy_dog_spawn", 56, TIER_LOWER - 1, 1, 1, {"npcId": "oscar"})
add_obj("respawn_points", "checkpoint_resting_area", 55, TIER_LOWER - 1, 1, 1, {"checkpointId": "resting_area"})
add_obj("interaction_zones", "dog_bed", 56, TIER_LOWER - 1, 1, 1, {"interactionType": "rest_spot"})

# --- Bridge 2: Village Square -> Tree B (x 65..71) ------------------------
rope_bridge(65, 71, TIER_MAIN, style="gold")

# --- Zone 5: Tree B (x 71..101) -------------------------------------------
trunk_column(83, 90, TIER_UPPER - 5, TIER_ROOT - 1, style="moss")
canopy_blob(74, 100, TIER_UPPER - 11, TIER_UPPER - 6)
branch_run(74, 83, TIER_UPPER, moss=True)
branch_run(90, 99, TIER_UPPER, moss=True)
floor_run(75, 98, TIER_UPPER, style="old")
railing(75, 98, TIER_UPPER - 1, style="rope")
add_obj("interaction_zones", "scenic_overlook_treeB", 84, TIER_UPPER - 1, 4, 2,
        {"interactionType": "scenic_overlook"})
add_obj("expansion_reserved", "expansion_stub_upper_treeB", 92, TIER_UPPER, 6, 1,
        {"note": "reserved for future vertical expansion above Tree B"})
ladder(80, TIER_UPPER + 1, TIER_MAIN - 1, wide=True)
add_obj("climbable_areas", "ladder_upper_to_main_treeB", 80, TIER_UPPER + 1, 1, TIER_MAIN - TIER_UPPER - 1,
        {"connects": "upper<->main"})

floor_run(71, 101, TIER_MAIN, style="red")
beam(71, 101, TIER_MAIN + 3)
support_column(71, TIER_MAIN + 1, TIER_ROOT - 1)
support_column(86, TIER_MAIN + 1, TIER_ROOT - 1)
support_column(101, TIER_MAIN + 1, TIER_ROOT - 1)
railing(71, 73, TIER_MAIN - 1, style="wood")
railing(99, 101, TIER_MAIN - 1, style="wood")

add_gid_obj("buildings_layer", "mango_market", buildinggid("mango_market"), 74, TIER_MAIN + 14 / 16, 192, 192)
add_obj("entrances", "mango_market_entrance", 78, TIER_MAIN - 1, 2, 2,
        {"interactionType": "enter_building", "buildingId": "mango_market"})
add_obj("npc_spawns", "merchant_spawn", 80, TIER_MAIN - 1, 1, 1, {"npcId": "merchant"})
add_obj("respawn_points", "checkpoint_market", 81, TIER_MAIN - 1, 1, 1, {"checkpointId": "market"})

add_gid_obj("buildings_layer", "adventure_workshop", buildinggid("adventure_workshop"), 90, TIER_MAIN + 14 / 16, 192, 192)
add_obj("entrances", "adventure_workshop_entrance", 94, TIER_MAIN - 1, 2, 2,
        {"interactionType": "enter_building", "buildingId": "adventure_workshop"})
add_obj("npc_spawns", "inventor_spawn", 96, TIER_MAIN - 1, 1, 1, {"npcId": "inventor"})
add_obj("respawn_points", "checkpoint_workshop", 97, TIER_MAIN - 1, 1, 1, {"checkpointId": "workshop"})

# --- Bridge 3: Tree B -> Tree C (x 101..107) ------------------------------
rope_bridge(101, 107, TIER_MAIN, style="old")

# --- Zone 6: Tree C + Adventure Gate (x 107..126) -------------------------
trunk_column(110, 115, TIER_UPPER - 2, TIER_ROOT - 1)
canopy_blob(107, 120, TIER_UPPER - 8, TIER_UPPER - 3)
floor_run(107, 126, TIER_MAIN, style="gold")
beam(107, 126, TIER_MAIN + 3)
support_column(108, TIER_MAIN + 1, TIER_ROOT - 1)
support_column(125, TIER_MAIN + 1, TIER_ROOT - 1)
railing(107, 112, TIER_MAIN - 1, style="wood")

add_gid_obj("buildings_layer", "adventure_gate", buildinggid("adventure_gate"), 114, TIER_MAIN + 14 / 16, 192, 192)
add_obj("adventure_transition", "adventure_gate_departure", 118, TIER_MAIN - 2, 3, 2,
        {"interactionType": "start_endless_runner", "destination": "mango_forest_run"})
add_obj("respawn_points", "checkpoint_gate", 113, TIER_MAIN - 1, 1, 1, {"checkpointId": "gate"})

stairs(120, TIER_MAIN - 1, direction="down", style="gold")
floor_run(107, 119, TIER_LOWER, style="old")
railing(107, 119, TIER_LOWER - 1, style="rope")
add_obj("interaction_zones", "scenic_overlook_gate", 108, TIER_LOWER - 1, 5, 2,
        {"interactionType": "scenic_overlook"})

# --- Zone 7: far-right reserved expansion (x 126..128) --------------------
floor_run(123, 127, TIER_MAIN, style="old")
add_obj("expansion_reserved", "expansion_stub_far_right", 122, TIER_MAIN - 4, 6, 4,
        {"note": "reserved for a future district east of the Adventure Gate"})

# --- Global metadata -------------------------------------------------------
add_obj_px("camera_boundaries", "village_camera_bounds", 0, 0, MAP_W * TILE, MAP_H * TILE)
add_obj_px("kill_fall_recovery_zones", "below_village_fall_recovery", 0, (TIER_ROOT + 3) * TILE, MAP_W * TILE, 2 * TILE,
           {"behavior": "teleport_to_nearest_checkpoint"})

# --- Decorative props (furniture etc.) ------------------------------------
PROP_PLACEMENTS = [
    # Great Mango Tree arrival
    ("lantern_standing", 4, TIER_MAIN), ("lantern_standing", 15, TIER_MAIN),
    ("signpost_right", 13, TIER_MAIN),
    # Treehouse porch
    ("flowers_pot_pink", 31, TIER_UPPER), ("fern_pot", 40, TIER_UPPER),
    ("lantern_paper", 26, TIER_UPPER),
    # Village square
    ("bench_long", 52, TIER_MAIN), ("bench_long", 61, TIER_MAIN),
    ("picnic_table", 57, TIER_MAIN), ("bunting_flags", 56, TIER_MAIN - 2),
    ("lamp_post", 50, TIER_MAIN), ("lamp_post", 64, TIER_MAIN),
    ("planter_box_red", 54, TIER_MAIN),
    # Resting area
    ("hammock_bench", 60, TIER_LOWER), ("bowl_food", 57, TIER_LOWER),
    ("terrarium_hanging_1", 51, TIER_LOWER - 1),
    # Mango Market frontage
    ("basket_mangoes_1", 76, TIER_MAIN), ("basket_mangoes_2", 83, TIER_MAIN),
    ("crate_wood", 73, TIER_MAIN), ("signpost_left", 72, TIER_MAIN),
    # Adventure Workshop frontage
    ("crate_wood", 89, TIER_MAIN), ("barrel", 100, TIER_MAIN),
    ("chest_wood", 99, TIER_MAIN),
    # Tree B overlook
    ("wind_chime", 85, TIER_UPPER - 1), ("succulent_hanging", 95, TIER_UPPER - 1),
    # Adventure Gate
    ("signpost_right", 117, TIER_MAIN), ("lantern_standing", 112, TIER_MAIN),
    ("lantern_standing", 123, TIER_MAIN),
    ("flower_pot_pink2", 109, TIER_LOWER), ("succulent_pot", 118, TIER_LOWER),
]
for name, x, y in PROP_PLACEMENTS:
    add_gid_obj("environmental_props", f"prop_{name}_{x}_{y}", propgid(name), x, y, 64, 64)
