"""Draw every sprite and tile, write art/manifest.json and the sample scene.

    pip install -r art/source/requirements.txt
    python art/source/export.py
"""
import json
import random
from pathlib import Path

from PIL import Image

import cast
from tiles import PROPS, TILES

ART = Path(__file__).resolve().parent.parent

DEFAULT_ANCHOR = (48, 80)  # where the feet are in a 96 x 96 frame
FRONT = "down_right"  # the view a game that only wants one picture should use
TILE_ANCHOR = (32, 64)
LIFT = {"cave_ledge": 16}


def save(im, path):
    path = ART / path
    path.parent.mkdir(parents=True, exist_ok=True)
    im.save(path, optimize=True)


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


def main():
    manifest = {"units": {}, "tiles": {}, "props": {}}
    pictures = {"units": {}, "tiles": {}, "props": {}}
    for name, look in cast.CAST.items():
        views = {}
        pictures["units"][name] = {}
        for view in cast.VIEWS:
            pictures["units"][name][view] = im = cast.draw(name, view)
            views[view] = f"characters/{look['side']}/{name}/{view}.png"
            save(im, views[view])
        manifest["units"][name] = {
            "file": views[FRONT], "size": list(im.size), "anchor": list(unit_anchor(name)), "views": views,
        }
        portrait = f"portraits/{name}.png"  # made in Leonardo.ai, not drawn here
        if (ART / portrait).exists():
            manifest["units"][name]["portrait"] = portrait
    for group, items in (("tiles", TILES), ("props", PROPS)):
        for name, (draw, kind) in items.items():
            pictures[group][name] = im = draw()
            file = f"{group}/{name}.png"
            save(im, file)
            manifest[group][name] = {"file": file, "size": list(im.size), "anchor": list(TILE_ANCHOR),
                                     "kind": kind, "lift": LIFT.get(name, 0)}
    (ART / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")
    save(sample_scene(**pictures), "previews/cave_scene.png")


if __name__ == "__main__":
    main()
