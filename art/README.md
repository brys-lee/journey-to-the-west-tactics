# Art

Dark fantasy pixel art for the Black Wind Mountain cave battle. `previews/cave_scene.png` shows it all together at double size.

| Folder | What is in it |
| --- | --- |
| `characters/heroes/`, `characters/enemies/` | A folder per character, with one standing picture for each of four directions |
| `characters/.../<name>/sheets/` | The same characters moving, from the same four directions |
| `effects/` | Animated abilities, things that fly, and statuses |
| `portraits/` | A calm face for dialogue, 256 x 256. Made in Leonardo.ai, so the code here does not redraw them |
| `tiles/` | Flat ground hexes |
| `props/` | Taller things that stand on a tile: walls, ledge, pillar, brazier and so on |
| `items/` | A picture for each item a hero can wear or carry |
| `finds/` | Potions and scrolls, and two finds the game no longer uses (star iron and merit) |
| `packed/` | The characters, effects, tiles and props again, joined into a few big sheets for the game to download, and smaller copies of the portraits. Made by `source/pack.py`, never edited by hand |
| `source/` | The Python code that draws everything |

## Names and sizes

File names are lower case with underscores, such as `characters/heroes/monkey_king/down_left.png`. `manifest.json` lists every file with its size and anchor.

| Picture | Frame | Anchor (the point that goes on the centre of the hex) |
| --- | --- | --- |
| Heroes and most enemies | 96 x 96 | 48, 80 |
| Black Wind Demon | 192 x 176 | 96, 150 |
| Tiles and props | 64 x 96 | 32, 64 |
| Items and finds | 48 x 48 | None, they are for menus |

- Every character has four pictures, named for the way they face on screen: `down_left`, `down_right`, `up_left` and `up_right`. In the manifest they are under `views`, and all four share one size and anchor.
- Don't mirror them. Each direction is drawn separately, so the weapon stays in the same hand and the light always comes from the upper left.
- `file` in the manifest is the `down_right` picture, for code that only loads one.
- Scale by whole numbers only, with smoothing off (`pixelArt: true` in Phaser).

## Animations

Every sheet has 6 frames across. `manifest.json` lists each one with its frame size, anchor and speed (`rate`, in frames per second).

**Characters.** A character's `sheets` entry has a sheet for each direction under `views`, with 6 rows: idle, move, attack, ability, hurt and defeat. Idle and move loop. Blows and spells land on frame 4, and the last defeat frame can be held.

- Frames are larger than the standing pictures, so a swung staff isn't cut off: 192 x 144 with the anchor at 96, 108, or 352 x 256 with the anchor at 176, 200 for the Black Wind Demon. Read `size` and `anchor` from `sheets`, not from the character.
- Most abilities learned later have a movement of their own, listed under `moves` by ability name, as do `sweep`, `somersault`, `charge` and `current`. Play these in place of the attack or ability row.

**Abilities.** `effects` has one strip for each ability, plus `rest` and `fortify`. Play it once with its anchor on the centre of the target hex, or of the user's own hex for abilities that hit all around them, when the blow lands. Draw the ones marked `under` beneath the characters, and the rest on top.

**Things that fly.** `projectiles` has a loop for each ability thrown from a distance. They point right, so turn them towards the target. When one arrives, play the ability's effect.

**Statuses.** `statuses` has a loop for each status and one for the River Ward shield. The top row goes behind the character and the bottom row in front. The Black Wind Demon uses the larger `boss` version.

## Items

`previews/items.png` shows them all. Each file is named after the item's id in `game/src/rules/gear.js`, such as `items/golden_staff.png`, and potions and scrolls after their ids in `game/src/rules/data.js` (the elixir is `elixir`, not `red_elixir`). The manifest lists them under `items` and `finds`.

- The party page (`game/src/view/gear.js`) shows them, and falls back to a plain shape for an item with no picture.
- The background is clear, with no frame, so the game can show how rare an item is with its own colours.
- They fill most of the 48 x 48 square, so show them at 48 or 96 pixels.
- A hero's own weapon has the same shape and colours as the one in their hand.
- For a new item, add a function with its id as the name to `source/items.py`, then run `python art/source/export.py items`.

## Building the map

Hexes are flat-topped, 64 wide and 32 tall. For column `q` and row `r`, the centre of a hex is:

    x = 48 * q
    y = 32 * r + 16 * (q % 2)

Draw in two passes, or floor tiles will cut off the feet of units behind them:

1. All ground tiles, from the smallest `y` to the largest.
2. Props and units together, from the smallest `y` to the largest. On the same hex, draw the prop first.

The cave is the Burning Temple: scorched paving, lava, ash and fire. `previews/burning_temple.png` is the picture it follows. Some files keep the names the game already loads, so they don't always match what they show:

| File | What it shows |
| --- | --- |
| `cave_water_1`, `cave_water_2` | The lava stream, bright from edge to edge. Nobody can cross it |
| `cave_lava`, `cave_lava_glow` | A bed of black coals with low flames. It can be walked on, and burns whoever stops there |
| `cave_moss` | A pale lotus alive in the ash, on the hex that heals |
| `cave_brazier` | A stone lantern |
| `cave_pillar` | A burning temple pillar |
| `cave_furnace` | The Black Wind Demon's furnace, a bronze beast |
| `chest`, `pouch` | Treasure, and what a beaten demon drops |

Only ground that hurts glows orange: the cracked floor is safe, so its cracks are dark.

`source/temple.py` draws these and the rest of the temple's ground.

`kind` in the manifest is a suggestion for the rules: floor, rough, water, hazard, high, pit or blocked. A unit on `cave_ledge` is drawn 16 pixels higher (`lift`). `cave_wind` goes on top of `cave_wind_vent`.

## Changing the art

Edit the files in `source/` (`cast.py` for characters, `animate.py` for how they move, `effects.py` for abilities and statuses, `items.py` for items), then run:

    pip install -r art/source/requirements.txt
    python art/source/export.py

This takes a few minutes. It redraws every picture except the portraits, so change the code rather than painting over a PNG.
