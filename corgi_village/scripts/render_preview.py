"""
Renders real, pixel-accurate previews directly from corgi_village.json —
no concept art, no hand-drawn mockups. Every pixel comes from cropping the
actual validated source PNGs at the positions the map data specifies.
"""
import json
import os
from PIL import Image, ImageDraw, ImageFont

from common import TILE, MAP_W, MAP_H, PACKAGE_DIR, ASSETS, TIER_MAIN, CORGI_PNG, resolve_package_image_path

MAP_PATH = os.path.join(PACKAGE_DIR, "corgi_village.json")
PREVIEWS = os.path.join(PACKAGE_DIR, "previews")
os.makedirs(PREVIEWS, exist_ok=True)

with open(MAP_PATH) as f:
    MAP = json.load(f)

WORLD_W = MAP_W * TILE
WORLD_H = MAP_H * TILE

_image_cache = {}


def load_image(rel_path):
    rel_path = resolve_package_image_path(rel_path)
    if rel_path not in _image_cache:
        _image_cache[rel_path] = Image.open(os.path.join(ASSETS, rel_path)).convert("RGBA")
    return _image_cache[rel_path]


def tileset_for_gid(gid):
    best = None
    for ts in MAP["tilesets"]:
        if ts["firstgid"] <= gid:
            if best is None or ts["firstgid"] > best["firstgid"]:
                best = ts
    return best


def crop_tile(ts, local_id):
    img = load_image(ts["image"])
    cols = ts["columns"]
    tw, th = ts["tilewidth"], ts["tileheight"]
    col = local_id % cols
    row = local_id // cols
    return img.crop((col * tw, row * th, (col + 1) * tw, (row + 1) * th))


def render_tile_layer(canvas, layer):
    data = layer["data"]
    for i, gid in enumerate(data):
        if not gid:
            continue
        x = i % MAP_W
        y = i // MAP_W
        ts = tileset_for_gid(gid)
        local_id = gid - ts["firstgid"]
        tile_img = crop_tile(ts, local_id)
        canvas.alpha_composite(tile_img, (x * TILE, y * TILE))


def render_image_layer(canvas, layer, world_w):
    img = load_image(layer["image"])
    y = int(layer.get("y", 0))
    x = 0
    while x < world_w:
        canvas.alpha_composite(img, (x, y))
        x += img.width


def render_gid_object(canvas, obj):
    gid = obj.get("gid")
    if not gid:
        return
    ts = tileset_for_gid(gid)
    local_id = gid - ts["firstgid"]
    img = crop_tile(ts, local_id)
    # Tiled tile-objects anchor bottom-left.
    px = int(round(obj["x"]))
    py = int(round(obj["y"] - img.height))
    canvas.alpha_composite(img, (px, py))


def base_render():
    canvas = Image.new("RGBA", (WORLD_W, WORLD_H), (0, 0, 0, 0))
    for layer in MAP["layers"]:
        if layer["type"] == "imagelayer":
            render_image_layer(canvas, layer, WORLD_W)
        elif layer["type"] == "tilelayer":
            render_tile_layer(canvas, layer)
        elif layer["type"] == "objectgroup":
            for obj in layer["objects"]:
                if "gid" in obj:
                    render_gid_object(canvas, obj)
    return canvas


def flatten_on_sky(img):
    bg = Image.new("RGB", img.size, (143, 215, 253))
    bg.paste(img, (0, 0), img)
    return bg


def composite_corgi(canvas, x_tile, y_tile_bottom, scale=0.38):
    corgi_sheet = load_image(CORGI_PNG)
    frame = corgi_sheet.crop((0, 0, 181, 181))  # idle frame 0
    new_w, new_h = int(181 * scale), int(181 * scale)
    frame = frame.resize((new_w, new_h), Image.NEAREST)
    px = int(x_tile * TILE - new_w / 2)
    py = int(y_tile_bottom * TILE - new_h)
    canvas.alpha_composite(frame, (px, py))


COLLISION_COLORS = {
    "oneWay": (80, 200, 120, 140),
    "solid": (220, 80, 80, 140),
    "climb": (90, 160, 230, 140),
    "steps": (230, 170, 60, 150),
    "optional_support": (200, 200, 90, 110),
    "none": None,
}

OBJECT_COLORS = {
    "spawn_points": (255, 255, 0),
    "npc_spawns": (255, 130, 255),
    "entrances": (0, 220, 255),
    "interaction_zones": (255, 160, 0),
    "adventure_transition": (255, 40, 40),
    "village_arrival": (40, 255, 120),
    "respawn_points": (255, 255, 255),
    "climbable_areas": (90, 160, 230),
    "camera_boundaries": (120, 120, 120),
    "kill_fall_recovery_zones": (255, 0, 0),
    "expansion_reserved": (160, 90, 220),
}


def render_debug_overlay(canvas):
    canvas = canvas.copy()
    overlay = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)

    tile_props_by_gid = {}
    for ts in MAP["tilesets"]:
        for t in ts.get("tiles", []):
            props = {p["name"]: p["value"] for p in t.get("properties", [])}
            tile_props_by_gid[ts["firstgid"] + t["id"]] = props

    for layer in MAP["layers"]:
        if layer["type"] != "tilelayer":
            continue
        for i, gid in enumerate(layer["data"]):
            if not gid:
                continue
            props = tile_props_by_gid.get(gid, {})
            ctype = props.get("collisionType", "none")
            color = COLLISION_COLORS.get(ctype)
            if not color:
                continue
            x = (i % MAP_W) * TILE
            y = (i // MAP_W) * TILE
            draw.rectangle([x, y, x + TILE - 1, y + TILE - 1], fill=color, outline=(0, 0, 0, 180))

    for layer in MAP["layers"]:
        if layer["type"] != "objectgroup":
            continue
        color = OBJECT_COLORS.get(layer["name"])
        if color is None:
            continue
        for obj in layer["objects"]:
            x, y, w, h = obj["x"], obj["y"], obj.get("width", 4), obj.get("height", 4)
            if "gid" in obj:
                y = y - h
            draw.rectangle([x, y, x + max(w, 4), y + max(h, 4)], outline=color + (255,), width=2)

    out = Image.alpha_composite(canvas, overlay)
    return out


def crop_world(canvas, x0, y0, w, h, bg=(143, 215, 253)):
    region = canvas.crop((x0, y0, x0 + w, y0 + h))
    out = Image.new("RGB", region.size, bg)
    out.paste(region, (0, 0), region)
    return out


if __name__ == "__main__":
    print("Rendering base composite...")
    canvas = base_render()

    full = flatten_on_sky(canvas)
    # Downscale the full overview to a manageable file size while staying legible.
    scale = 0.5
    full_small = full.resize((int(full.width * scale), int(full.height * scale)), Image.NEAREST)
    full_small.save(os.path.join(PREVIEWS, "corgi_village_preview.png"))
    print("  wrote corgi_village_preview.png", full_small.size)

    # Village Square gameplay-scale preview (x 48..67 tiles, full map height band around MAIN/LOWER tiers)
    sq = crop_world(canvas, 48 * TILE, (TIER_MAIN - 10) * TILE, 20 * TILE, 22 * TILE)
    sq.save(os.path.join(PREVIEWS, "village_square_preview.png"))
    print("  wrote village_square_preview.png", sq.size)

    # Close-ups
    closeups = {
        "treehouse_closeup.png": (24 * TILE, (TIER_MAIN - 16) * TILE, 26 * TILE, 18 * TILE),
        "mango_market_closeup.png": (70 * TILE, (TIER_MAIN - 6) * TILE, 20 * TILE, 14 * TILE),
        "adventure_workshop_closeup.png": (86 * TILE, (TIER_MAIN - 6) * TILE, 20 * TILE, 14 * TILE),
        "adventure_gate_closeup.png": (105 * TILE, (TIER_MAIN - 6) * TILE, 24 * TILE, 16 * TILE),
    }
    for fname, (x, y, w, h) in closeups.items():
        crop_world(canvas, x, y, w, h).save(os.path.join(PREVIEWS, fname))
        print("  wrote", fname)

    # Corgi-scale reference preview: composite the player sprite standing in the Village Square.
    scale_canvas = canvas.copy()
    composite_corgi(scale_canvas, 59, TIER_MAIN, scale=0.38)
    composite_corgi(scale_canvas, 63, TIER_MAIN, scale=0.38)
    scale_preview = crop_world(scale_canvas, 48 * TILE, (TIER_MAIN - 10) * TILE, 20 * TILE, 14 * TILE)
    scale_preview.save(os.path.join(PREVIEWS, "corgi_scale_reference_preview.png"))
    print("  wrote corgi_scale_reference_preview.png")

    # Debug/technical preview (collision + spawn/interaction overlay), full map then a legible crop.
    debug_full = render_debug_overlay(canvas)
    debug_flat = flatten_on_sky(debug_full)
    debug_small = debug_flat.resize((int(debug_flat.width * scale), int(debug_flat.height * scale)), Image.NEAREST)
    debug_small.save(os.path.join(PREVIEWS, "corgi_village_debug_preview.png"))
    print("  wrote corgi_village_debug_preview.png", debug_small.size)

    debug_square = Image.new(
        "RGB",
        (20 * TILE, 22 * TILE),
        (143, 215, 253),
    )
    region = debug_full.crop((48 * TILE, (TIER_MAIN - 10) * TILE, 68 * TILE, (TIER_MAIN + 12) * TILE))
    debug_square.paste(region, (0, 0), region)
    debug_square.save(os.path.join(PREVIEWS, "village_square_debug_preview.png"))
    print("  wrote village_square_debug_preview.png")

    print("Done.")
