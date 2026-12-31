"""Draw every sprite and tile, write art/manifest.json and the sample scene.

    pip install -r art/source/requirements.txt
    python art/source/export.py          # everything, takes a few minutes
    python art/source/export.py items    # only the item pictures
    python art/source/export.py new      # only characters, tiles and props that aren't in the manifest yet
"""
import json
import random
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image

import animate
import bone
import cast
import effects
import items
import pack
import puppet
import ridge
import variants
from tiles import PROPS, TILES

ART = Path(__file__).resolve().parent.parent

DEFAULT_ANCHOR = (48, 80)  # where the feet are in a 96 x 96 frame
variants.wear_chosen()
FRONT = "down_right"  # the view a game that only wants one picture should use
TILE_ANCHOR = (32, 64)
LIFT = {"cave_ledge": 16}


def save(im, path):
    path = ART / path
    path.parent.mkdir(parents=True, exist_ok=True)
    im.save(path, optimize=True)


def save_sheet(im, path):
    """Sheets are large, so store them with a palette when that loses nothing."""
    pixels = np.asarray(im)
    colours, which = np.unique(pixels.reshape(-1, 4), axis=0, return_inverse=True)
    if len(colours) <= 256:
        im = Image.fromarray(which.reshape(pixels.shape[:2]).astype(np.uint8), "P")
        im.putpalette(colours[:, :3].tobytes())
        im.info["transparency"] = colours[:, 3].tobytes()
    save(im, path)


def unit_anchor(name):
    return cast.CAST[name].get("anchor", DEFAULT_ANCHOR)


def sample_scene(units, tiles, props):
    """A 13 by 9 piece of the cave with every character standing in it."""
    cols, rows, ox, oy = 13, 9, 40, 110
    rng = random.Random(4)
    ground = {
        (9, 5): "cave_wind_vent", (2, 6): "cave_water_1", (3, 6): "cave_water_2", (3, 7): "cave_water_1",
        (2, 7): "cave_water_2", (1, 5): "cave_moss", (4, 7): "cave_moss", (10, 7): "cave_bones",
        (6, 7): "cave_rubble", (7, 6): "cave_floor_cracked", (8, 3): "cave_dais", (7, 3): "cave_dais",
        (11, 6): "cave_chasm", (11, 7): "cave_chasm",
    }
    standing = {
        (2, 1): "cave_pillar", (10, 1): "cave_pillar", (1, 2): "cave_brazier", (11, 2): "cave_brazier",
        (6, 1): "cave_furnace", (3, 2): "cave_ledge", (4, 1): "cave_ledge", (4, 2): "cave_ledge",
        (0, 4): "cave_stalagmite_1", (12, 5): "cave_stalagmite_2", (9, 5): "cave_wind",
        **{(q, 0): f"cave_wall_{q % 2 + 1}" for q in range(cols)},
    }
    placed = {
        (8, 3): ("black_wind_demon", "down_left"), (9, 4): ("white_snake_scholar", "down_left"),
        (6, 3): ("grey_wolf_taoist", "down_left"), (7, 5): ("wolf_demon", "down_left"),
        (10, 6): ("snake_demon", "down_left"), (5, 5): ("monkey_king", "up_right"),
        (6, 6): ("pigsy", "up_right"), (3, 5): ("sandy", "down_right"),
        (5, 7): ("tripitaka", "up_right"), (7, 7): ("white_dragon_horse", "up_right"),
    }
    scene = Image.new("RGBA", (ox * 2 + 48 * (cols - 1), oy + 32 * rows + 40), (6, 5, 11, 255))
    cells = sorted(((q, r) for r in range(rows) for q in range(cols)), key=lambda c: (c[1] * 2 + c[0] % 2, c[0]))

    def centre(q, r):
        return ox + 48 * q, oy + 32 * r + 16 * (q % 2)

    for cell in cells:  # first pass: flat ground
        x, y = centre(*cell)
        name = ground.get(cell) or f"cave_floor_{rng.randint(1, 4)}"
        scene.alpha_composite(tiles[name], (x - TILE_ANCHOR[0], y - TILE_ANCHOR[1]))
    for cell in cells:  # second pass: props and units, back to front
        x, y = centre(*cell)
        if cell in standing:
            scene.alpha_composite(props[standing[cell]], (x - TILE_ANCHOR[0], y - TILE_ANCHOR[1]))
        if cell in placed:
            unit, view = placed[cell]
            im, (ax, ay) = units[unit][view], unit_anchor(unit)
            scene.alpha_composite(im, (x - ax, y - ay))
    return scene.resize((scene.width * 2, scene.height * 2), Image.Resampling.NEAREST)


def draw_sheet(job):
    name, view, rows, path = job
    save_sheet((puppet if name in puppet.PICTURED else animate).strip(name, view, rows), path)


def animations(manifest, names):
    """Sheets for these characters: the six usual rows, and one row for each extra move."""
    jobs = []
    for name in names:
        look = cast.CAST[name]
        size, anchor = puppet.frame(name) if name in puppet.PICTURED else animate.frame(name)
        folder = f"characters/{look['side']}/{name}"
        sheets = {"size": list(size), "anchor": list(anchor), "views": {}, "moves": {}}
        for view in cast.VIEWS:
            sheets["views"][view] = f"{folder}/sheets/{view}.png"
            jobs.append((name, view, animate.ROWS, sheets["views"][view]))
            for extra in animate.extras(name):
                file = f"{folder}/sheets/{extra}_{view}.png"
                sheets["moves"].setdefault(extra, {})[view] = file
                jobs.append((name, view, [extra], file))
        manifest["units"][name]["sheets"] = sheets
    with ProcessPoolExecutor() as pool:
        list(pool.map(draw_sheet, jobs))
    manifest["animation"] = {"frames": animate.FRAMES, "rows": animate.ROWS, "rates": animate.RATES,
                             "loops": ["idle", "move"], "lands": animate.LANDS}


def all_effects(manifest):
    for name, (_, (size, anchor), rate) in effects.EFFECTS.items():
        file = f"effects/abilities/{name}.png"
        save_sheet(effects.effect(name), file)
        manifest["effects"][name] = {"file": file, "size": list(size), "anchor": list(anchor), "rate": rate,
                                     "under": name in effects.UNDER}
    for name in effects.PROJECTILES:
        file = f"effects/projectiles/{name}.png"
        save_sheet(effects.projectile(name), file)
        size, anchor = effects.BOLTS.get(name, effects.BOLT)
        manifest["projectiles"][name] = {"file": file, "size": list(size), "anchor": list(anchor), "rate": 12}
    for name in effects.STATUSES:
        entry = manifest["statuses"][name] = {"rate": effects.LOOP_RATE}
        for key, big in (("normal", False), ("boss", True)):
            size, anchor = effects.status_frame(big)
            file = f"effects/statuses/{name}{'_boss' if big else ''}.png"
            save_sheet(effects.status(name, big), file)
            entry[key] = {"file": file, "size": list(size), "anchor": list(anchor)}


def item_pictures(manifest):
    """One picture for each item and find, and a sheet of them all."""
    drawn = []
    for group, names in (("items", items.ITEMS), ("finds", items.FINDS)):
        manifest[group] = {}
        for name in names:
            im = items.draw(name)
            file = f"{group}/{name}.png"
            save(im, file)
            manifest[group][name] = {"file": file, "size": list(im.size)}
            drawn.append(im)
    across, cell = 12, items.SIZE + 8
    sheet = Image.new("RGBA", (across * cell, -(-len(drawn) // across) * cell), (22, 19, 30, 255))
    for i, im in enumerate(drawn):
        sheet.alpha_composite(im, (i % across * cell + 4, i // across * cell + 4))
    save(sheet.resize((sheet.width * 2, sheet.height * 2), Image.Resampling.NEAREST), "previews/items.png")


def write_manifest(manifest):
    (ART / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")


def draw_unit(manifest, name):
    folder, views, pictures = cast.CAST[name]["side"], {}, {}
    for view in cast.VIEWS:
        pictures[view] = im = puppet.still(name, view) if name in puppet.PICTURED else cast.draw(name, view)
        views[view] = f"characters/{folder}/{name}/{view}.png"
        save(im, views[view])
    manifest["units"][name] = {
        "file": views[FRONT], "size": list(im.size), "anchor": list(unit_anchor(name)), "views": views,
    }
    if name in puppet.PICTURED:  # finer pixels than the rest, so the game draws it smaller
        manifest["units"][name].update(anchor=list(puppet.still_frame(name)[1]), scale=puppet.SCALE)
    portrait = f"portraits/{name}.png"  # made in Leonardo.ai, not drawn here
    if (ART / portrait).exists():
        manifest["units"][name]["portrait"] = portrait
    return pictures


def draw_scenery(manifest, group, name):
    draw, kind = {"tiles": TILES, "props": PROPS}[group][name]
    im = draw()
    file = f"{group}/{name}.png"
    save(im, file)
    manifest[group][name] = {"file": file, "size": list(im.size), "anchor": list({**ridge.ANCHORS, **bone.ANCHORS}.get(name, TILE_ANCHOR)),
                             "kind": kind, "lift": LIFT.get(name, 0)}
    return im


def main():
    manifest = {"units": {}, "tiles": {}, "props": {}, "effects": {}, "projectiles": {}, "statuses": {}}
    pictures = {"units": {name: draw_unit(manifest, name) for name in cast.CAST}}
    for group, items in (("tiles", TILES), ("props", PROPS)):
        pictures[group] = {name: draw_scenery(manifest, group, name) for name in items}
    animations(manifest, cast.CAST)
    all_effects(manifest)
    item_pictures(manifest)
    write_manifest(manifest)
    pack.main()
    save(sample_scene(**pictures), "previews/cave_scene.png")


def only_new():
    manifest = json.loads((ART / "manifest.json").read_text())
    names = [name for name in cast.CAST if name not in manifest["units"]]
    for name in names:
        draw_unit(manifest, name)
    for group, items in (("tiles", TILES), ("props", PROPS)):
        for name in items:
            if name not in manifest[group]:
                draw_scenery(manifest, group, name)
    animations(manifest, names)
    write_manifest(manifest)
    pack.main()


def only_items():
    manifest = json.loads((ART / "manifest.json").read_text())
    item_pictures(manifest)
    write_manifest(manifest)


if __name__ == "__main__":
    {"items": only_items, "new": only_new}.get("".join(sys.argv[1:]), main)()
