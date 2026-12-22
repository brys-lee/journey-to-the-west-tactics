# Art

Dark fantasy pixel art for the Black Wind Mountain cave battle. `previews/cave_scene.png` shows it all together at double size.

| Folder | What is in it |
| --- | --- |
| `characters/heroes/`, `characters/enemies/` | A folder per character, with one standing picture for each of four directions |
| `portraits/` | A calm face for dialogue, 256 x 256. Made in Leonardo.ai, so the code here does not redraw them |
| `tiles/` | Flat ground hexes |
| `props/` | Taller things that stand on a tile: walls, ledge, pillar, brazier and so on |
| `source/` | The Python code that draws everything |

## Names and sizes

File names are lower case with underscores, such as `characters/heroes/monkey_king/down_left.png`. `manifest.json` lists every file with its size and anchor.

| Picture | Frame | Anchor (the point that goes on the centre of the hex) |
| --- | --- | --- |
| Heroes and most enemies | 96 x 96 | 48, 80 |
| Black Wind Demon | 192 x 176 | 96, 150 |
| Tiles and props | 64 x 96 | 32, 64 |

- Every character has four pictures, named for the way they face on screen: `down_left`, `down_right`, `up_left` and `up_right`. In the manifest they are under `views`, and all four share one size and anchor.
- Don't mirror them. Each direction is drawn separately, so the weapon stays in the same hand and the light always comes from the upper left.
- `file` in the manifest is the `down_right` picture, for code that only loads one.
- Scale by whole numbers only, with smoothing off (`pixelArt: true` in Phaser).

## Building the map

Hexes are flat-topped, 64 wide and 32 tall. For column `q` and row `r`, the centre of a hex is:

    x = 48 * q
    y = 32 * r + 16 * (q % 2)

Draw in two passes, or floor tiles will cut off the feet of units behind them:

1. All ground tiles, from the smallest `y` to the largest.
2. Props and units together, from the smallest `y` to the largest. On the same hex, draw the prop first.

`kind` in the manifest is a suggestion for the rules: floor, rough, water, hazard, high, pit or blocked. A unit on `cave_ledge` is drawn 16 pixels higher (`lift`). `cave_wind` goes on top of `cave_wind_vent`.

## Changing the art

Edit the files in `source/`, then run:

    pip install -r art/source/requirements.txt
    python art/source/export.py

This redraws every picture except the portraits, so change the code rather than painting over a PNG.
