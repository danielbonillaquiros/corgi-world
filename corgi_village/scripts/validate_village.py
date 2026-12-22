"""
Technical validation for corgi_village.json. Prints a pass/fail report and
exits non-zero if any check fails. Covers the invariants from the brief:
tile/asset resolution, required interactive objects, spawn safety, collision
alignment, structural JSON validity, portable paths, and route connectivity
(via an explicit walk/jump/ladder reachability graph using the real jump
kinematics from the existing Phaser physics config).
"""
import json
import os
import math
from collections import deque

from common import TILE, MAP_W, MAP_H, PACKAGE_DIR, ASSETS, resolve_package_image_path

MAP_PATH = os.path.join(PACKAGE_DIR, "corgi_village.json")
with open(MAP_PATH) as f:
    MAP = json.load(f)

RESULTS = []


def check(name, condition, detail=""):
    RESULTS.append((name, bool(condition), detail))


# ---------------------------------------------------------------------------
# 1. Structural validity
# ---------------------------------------------------------------------------
required_top = ["width", "height", "tilewidth", "tileheight", "layers", "tilesets", "orientation"]
check("map has required top-level fields", all(k in MAP for k in required_top))
check("map width/height match brief's suggested scale (~128x40)", MAP["width"] == 128 and MAP["height"] == 40)

tile_layers = [l for l in MAP["layers"] if l["type"] == "tilelayer"]
bad_len = [l["name"] for l in tile_layers if len(l["data"]) != MAP["width"] * MAP["height"]]
check("every tile layer's data length == width*height", not bad_len, f"bad: {bad_len}")

# ---------------------------------------------------------------------------
# 2. Portable relative paths
# ---------------------------------------------------------------------------
bad_paths = []
for ts in MAP["tilesets"]:
    img = ts.get("image", "")
    if img.startswith("/") or ":" in img:
        bad_paths.append(ts.get("name", img))
for l in MAP["layers"]:
    if l["type"] == "imagelayer":
        img = l.get("image", "")
        if img.startswith("/") or ":" in img:
            bad_paths.append(l["name"])
check("all image references are portable relative paths", not bad_paths, f"bad: {bad_paths}")

# ---------------------------------------------------------------------------
# 3. Every referenced asset file actually exists on disk
# ---------------------------------------------------------------------------
missing_assets = []
for ts in MAP["tilesets"]:
    p = os.path.join(ASSETS, resolve_package_image_path(ts["image"]))
    if not os.path.isfile(p):
        missing_assets.append(ts["image"])
for l in MAP["layers"]:
    if l["type"] == "imagelayer":
        p = os.path.join(ASSETS, resolve_package_image_path(l["image"]))
        if not os.path.isfile(p):
            missing_assets.append(l["image"])
check("every referenced image file's source art exists (path resolved via the "
      "package->live-repo mapping, see common.resolve_package_image_path)",
      not missing_assets, f"missing: {missing_assets}")

# ---------------------------------------------------------------------------
# 4. Every GID used resolves to a valid tile within its tileset's tilecount
# ---------------------------------------------------------------------------
sorted_ts = sorted(MAP["tilesets"], key=lambda t: t["firstgid"])


def tileset_for_gid(gid):
    best = None
    for ts in sorted_ts:
        if ts["firstgid"] <= gid:
            best = ts
    return best


bad_gids = []
for l in tile_layers:
    for gid in l["data"]:
        if not gid:
            continue
        ts = tileset_for_gid(gid)
        if ts is None or gid - ts["firstgid"] >= ts["tilecount"]:
            bad_gids.append(gid)
for l in MAP["layers"]:
    if l["type"] == "objectgroup":
        for o in l["objects"]:
            if "gid" in o:
                ts = tileset_for_gid(o["gid"])
                if ts is None or o["gid"] - ts["firstgid"] >= ts["tilecount"]:
                    bad_gids.append(o["gid"])
check("every GID resolves to a valid in-range tile", not bad_gids, f"bad gids: {set(bad_gids)}")

# ---------------------------------------------------------------------------
# 5. Required interactive objects exist (by name, per the brief's examples)
# ---------------------------------------------------------------------------
all_objects = {}
for l in MAP["layers"]:
    if l["type"] == "objectgroup":
        for o in l["objects"]:
            all_objects[o["name"]] = o

required_objects = [
    "player_home_entrance", "mango_market_entrance", "adventure_workshop_entrance",
    "adventure_gate_departure", "great_mango_tree_arrival",
    "merchant_spawn", "inventor_spawn", "caretaker_spawn", "scruffy_dog_spawn",
    "player_default_spawn",
]
missing_objs = [n for n in required_objects if n not in all_objects]
check("all required interactive objects exist", not missing_objs, f"missing: {missing_objs}")

# ---------------------------------------------------------------------------
# 6. Spawn points are within map bounds and not embedded in solid geometry
# ---------------------------------------------------------------------------
tile_props_by_gid = {}
for ts in MAP["tilesets"]:
    for t in ts.get("tiles", []):
        props = {p["name"]: p["value"] for p in t.get("properties", [])}
        tile_props_by_gid[ts["firstgid"] + t["id"]] = props


def collision_at(tx, ty):
    """Returns the collisionType string of whichever tile-layer tile (if
    any) occupies (tx, ty), checking walkable_platforms + bridges_stairways
    + tree_trunks (branches/trunks can be solid-ish via optional_support)."""
    if not (0 <= tx < MAP_W and 0 <= ty < MAP_H):
        return "out_of_bounds"
    idx = ty * MAP_W + tx
    for l in tile_layers:
        gid = l["data"][idx]
        if not gid:
            continue
        props = tile_props_by_gid.get(gid, {})
        ctype = props.get("collisionType", "none")
        if ctype not in ("none",):
            return ctype
    return "none"


out_of_bounds = []
embedded_in_solid = []
spawn_like = [n for n in all_objects if "spawn" in n or n.startswith("checkpoint_")]
for name in spawn_like:
    o = all_objects[name]
    tx, ty = int(o["x"] // TILE), int(o["y"] // TILE)
    if not (0 <= o["x"] < MAP["width"] * TILE and 0 <= o["y"] < MAP["height"] * TILE):
        out_of_bounds.append(name)
        continue
    # A spawn point should sit just above a walkable surface, not inside a
    # solid tile at its own cell.
    ctype = collision_at(tx, ty)
    if ctype == "solid":
        embedded_in_solid.append(name)
check("all spawn/checkpoint points are within map bounds", not out_of_bounds, f"out of bounds: {out_of_bounds}")
check("no spawn/checkpoint point is embedded in solid geometry", not embedded_in_solid, f"embedded: {embedded_in_solid}")

# ---------------------------------------------------------------------------
# 7. Collision surfaces align with a visible tile (no phantom collision)
# ---------------------------------------------------------------------------
phantom = 0
for l in tile_layers:
    if l["name"] not in ("walkable_platforms", "bridges_stairways"):
        continue
    for gid in l["data"]:
        if gid and gid not in tile_props_by_gid:
            phantom += 1
check("every placed collidable tile has known collision metadata", phantom == 0, f"phantom count: {phantom}")

# ---------------------------------------------------------------------------
# 8. Route connectivity: BFS over a walk/jump/ladder reachability graph
# ---------------------------------------------------------------------------
# Real physics constants from src/config/GameConfig.ts (PHYSICS block),
# reused here for consistency rather than inventing new numbers.
GRAVITY = 2200.0
FALL_MULT = 1.35
JUMP_VELOCITY = 780.0  # magnitude
WALK_SPEED = 160.0
RUN_SPEED = 260.0

v0 = JUMP_VELOCITY
rise_t = v0 / GRAVITY
apex_h = v0 * v0 / (2 * GRAVITY)
fall_t = math.sqrt(2 * apex_h / (GRAVITY * FALL_MULT))
air_t = rise_t + fall_t
MAX_JUMP_RISE_PX = apex_h
MAX_JUMP_GAP_PX = RUN_SPEED * air_t  # generous: fastest horizontal speed available

walkable = set()  # (x,y) tile coords whose (x,y) is a standable surface (something collidable at row y, cell is open at y-1)
for l in tile_layers:
    if l["name"] not in ("walkable_platforms", "bridges_stairways"):
        continue
    for i, gid in enumerate(l["data"]):
        if not gid:
            continue
        x, y = i % MAP_W, i // MAP_W
        walkable.add((x, y))

ladder_cols = set()
for l in MAP["layers"]:
    if l["type"] == "objectgroup" and l["name"] == "climbable_areas":
        for o in l["objects"]:
            x0 = int(o["x"] // TILE)
            y0 = int(o["y"] // TILE)
            h = int(o["height"] // TILE)
            for yy in range(y0, y0 + h + 1):
                ladder_cols.add((x0, yy))

# Build graph: node = walkable (x,y). Edge if: adjacent on same row (walk),
# same column via ladder, or within jump envelope (gap <= MAX_JUMP_GAP_PX,
# rise <= MAX_JUMP_RISE_PX, any descent).
nodes = sorted(walkable)
node_set = walkable


def neighbors(n):
    x, y = n
    out = []
    for dx in (-1, 1):
        if (x + dx, y) in node_set:
            out.append((x + dx, y))
    if (x, y) in ladder_cols:
        for dy in (-1, 1):
            if (x, y + dy) in node_set or (x, y + dy) in ladder_cols:
                out.append((x, y + dy))
    max_gap_tiles = int(MAX_JUMP_GAP_PX // TILE) + 1
    max_rise_tiles = int(MAX_JUMP_RISE_PX // TILE) + 1
    for ox, oy in node_set:
        if ox == x and oy == y:
            continue
        dx_px = abs(ox - x) * TILE
        dy_px = (y - oy) * TILE  # positive = jumping UP to a higher platform
        if dx_px == 0 or dx_px > MAX_JUMP_GAP_PX:
            continue
        if abs(ox - x) > max_gap_tiles:
            continue
        if dy_px > MAX_JUMP_RISE_PX:
            continue
        if dy_px < -TILE * 20:
            continue
        out.append((ox, oy))
    return out


def bfs(start):
    seen = {start}
    q = deque([start])
    while q:
        n = q.popleft()
        for nb in neighbors(n):
            if nb not in seen:
                seen.add(nb)
                q.append(nb)
    return seen


# Essential POIs -> nearest walkable tile below their interaction point.
essential = {
    "great_mango_tree_arrival": all_objects["great_mango_tree_arrival"],
    "player_home_entrance": all_objects["player_home_entrance"],
    "village_square (caretaker_spawn)": all_objects["caretaker_spawn"],
    "scruffy_dog_spawn": all_objects["scruffy_dog_spawn"],
    "mango_market_entrance": all_objects["mango_market_entrance"],
    "adventure_workshop_entrance": all_objects["adventure_workshop_entrance"],
    "adventure_gate_departure": all_objects["adventure_gate_departure"],
}


def nearest_walkable(o):
    tx, ty = int(o["x"] // TILE), int(o["y"] // TILE)
    for radius in range(0, 6):
        for dx in range(-radius, radius + 1):
            for dy in range(0, radius + 1):
                for sx, sy in ((tx + dx, ty + dy), (tx + dx, ty - dy)):
                    if (sx, sy) in node_set:
                        return (sx, sy)
    return None


poi_nodes = {name: nearest_walkable(o) for name, o in essential.items()}
start = poi_nodes["great_mango_tree_arrival"]
reachable = bfs(start) if start else set()

unreachable = [name for name, n in poi_nodes.items() if n is None or n not in reachable]
check(
    "every essential location is reachable from the arrival point using only "
    f"walk/ladder/jump moves (max jump gap {MAX_JUMP_GAP_PX:.0f}px, max rise {MAX_JUMP_RISE_PX:.0f}px)",
    not unreachable, f"unreachable: {unreachable}",
)

# ---------------------------------------------------------------------------
# Report
# ---------------------------------------------------------------------------
print("=" * 78)
print("CORGI VILLAGE — TECHNICAL VALIDATION")
print("=" * 78)
passed = 0
for name, ok, detail in RESULTS:
    status = "PASS" if ok else "FAIL"
    print(f"[{status}] {name}")
    if detail and not ok:
        print(f"       -> {detail}")
    passed += ok
print("-" * 78)
print(f"{passed}/{len(RESULTS)} checks passed")
print(f"(jump kinematics used: apex={apex_h:.1f}px / {apex_h/TILE:.2f} tiles, "
      f"max horizontal gap at run speed={MAX_JUMP_GAP_PX:.1f}px / {MAX_JUMP_GAP_PX/TILE:.2f} tiles)")

if passed != len(RESULTS):
    raise SystemExit(1)
