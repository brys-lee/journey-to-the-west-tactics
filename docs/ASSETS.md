# Art, story and sound: what the game loads

Add a file in the right place and the game uses it the next time the page loads. No code needs changing. Until a file exists, the game uses a simple stand-in picture or sound, so files can arrive in any order.

The first battle is **Black Wind Mountain**. The boss is the **Black Wind Demon**, a huge black bear who stole Tripitaka's cassock.

## Art

Josh's format in `art/README.md` and `art/manifest.json` is the one the game follows. The game finds every picture through the manifest, so sizes, anchors and style can change there.

The game downloads a few big sheets from `art/packed/` in place of hundreds of small pictures, and a smaller WebP copy of each portrait and backdrop. **You don't need to make those.** When a changed picture reaches `main`, GitHub packs it and commits the result a minute or two later (`.github/workflows/pack.yml`). Pull before you carry on.

To see a changed character, effect, tile, prop, portrait or backdrop on your own computer before that, run `python art/source/pack.py`. Until then it keeps its old look there, and `npm test` says so. If `art/packed/` clashes in a merge, take either side: GitHub packs it again.

### Characters

Add each one under `units` in the manifest, with these names. The game uses the four pictures under `views` (`down_left`, `down_right`, `up_left`, `up_right`), and turns each character the way they walk or strike.

| Name | Who | Art |
| --- | --- | --- |
| `monkey_king` | Fighter | Done |
| `black_wind_demon` | Boss | Done |
| `tripitaka` | Healer, a monk with a ringed staff | Done |
| `pigsy` | Tank, with a nine-tooth rake | Done |
| `white_dragon_horse` | Mage | Done |
| `sandy` | Support, with a crescent-blade staff | Done |
| `wolf_demon` | Minion, claws and teeth | Done |
| `snake_demon` | Minion, spits venom | Done |
| `grey_wolf_taoist` | Lieutenant, a wolf in Taoist robes who brews elixirs | Done |
| `white_snake_scholar` | Lieutenant, a pale scholar in white with a fan | Done |
| `weasel_scout` | Minion on Yellow Wind Ridge, light and quick with a spear | Done |
| `tiger_soldier` | Minion on Yellow Wind Ridge, heavily armoured | Done |
| `tiger_vanguard` | Lieutenant on Yellow Wind Ridge, who sheds his skin | Done |
| `yellow_wind_demon` | Boss of Yellow Wind Ridge | Done |
| `lingji` | Healer the game controls, a headless monk locked in the temple | Done |

With standing pictures only, the game animates a character by moving, tilting and flashing it.

### Character animations

A character's `sheets` entry holds four sheets, one for each direction. They are never mirrored.

```json
"monkey_king": {
  "file": "characters/heroes/monkey_king/down_right.png", "size": [96, 96], "anchor": [48, 80], "views": { ... },
  "sheets": {
    "size": [192, 144], "anchor": [96, 108],
    "views": { "down_left": "...", "down_right": "...", "up_left": "...", "up_right": "..." },
    "moves": { "sweep": { "down_left": "...", "down_right": "...", "up_left": "...", "up_right": "..." } }
  }
}
```

- `size` and `anchor` here are for the frames of the sheets, which can be larger than the standing picture so that a swung weapon isn't cut off.
- Every sheet is 6 frames across. The rows, from the top, are idle, move, attack, ability, hurt and defeat. `animation` in the manifest lists the rows, which ones loop, how fast each plays (`rates`), and the frame a blow lands on (`lands`).
- `moves` is for abilities with a movement of their own, by ability name. Each is one row of 6 frames per direction, and replaces the attack or ability row. Give each one a speed in `rates`. Use `{}` if there are none.
- All four views must be there, or the character stays a still picture.
- Leave out shadows and health bars, because the game adds them.

The older single `sheet`, which the game mirrors, still works for a character without `sheets`.

### Ability effects

`effects` has one strip of 6 frames for each ability, plus `rest` and `fortify`:

```json
"sweep": { "file": "effects/abilities/sweep.png", "size": [208, 176], "anchor": [104, 104], "rate": 14, "under": false }
```

It plays once when the blow lands, with its anchor on the centre of the target hex, or of the user's own hex for abilities that hit all around them. `under` draws it beneath the characters. Without one, the game draws a ring and sparks.

Every ability has one now, and so do the five heavenly favours (`thunder`, `mercy`, `march`, `flood`, `curtain`), whose strips play on each hex that Heaven answers on. Potions borrow an ability's strip with `art`. The names are in `game/src/rules/data.js`.

### Things that fly

`projectiles` has a looping strip of 6 frames for each ability that hits one target from a distance, in the same format without `under`. Draw it pointing right. The game turns it towards the target, then plays the ability's effect.

### Items, potions and scrolls

Each item's picture is `art/items/<id>.png`, 48 by 48 like the others. All of them are done. They are described in `game/src/rules/gear.js`.

Potions, scrolls and one-use treasures go in `art/finds/<id>.png`. All of them are done. `iron` and `merit` aren't used any more. Potions and scrolls are described in `game/src/rules/data.js`. The treasures are the six marked `wonder` there. The five cursed scrolls are black, with an eye in place of the blade.

### Statuses

`statuses` has a loop for `bind`, `slow`, `taunt`, `guard`, `frenzy`, `poison` and `shield`:

```json
"bind": { "rate": 8, "normal": { "file": "...", "size": [96, 112], "anchor": [48, 84] }, "boss": { "file": "...", "size": [168, 196], "anchor": [84, 147] } }
```

Each file has 6 frames across and 2 rows. The top row goes behind the character and the bottom row in front. The boss uses the larger version.

### Portraits (optional)

Add `"portrait"` with a square picture, 128 x 128 or larger. Dialogue uses it. The story screens cut the character out, so that no dark square shows. Either give the picture a clear background, or paint one plain dark colour behind the character with no glow, gradient or shadow, and the game removes it. The character should look to the right, and be cut off only by the left and bottom edges.

### The map

The camera looks down from higher than in `art/previews/cave_scene.png`, and the map is a cave with height steps. A hex top is 64 wide and **40** tall on screen.

- The 64 x 32 tiles still work. The game stretches the top face from 32 to 40 tall, and paints the rock sides itself.
- Neighbouring hexes sit 48 across and 20 down, or 40 straight down. Each height level lifts a hex by 13.
- Used now: `cave_floor_1` to `4`, `cave_floor_cracked`, `cave_moss`, `cave_bones`, `cave_dais`, `cave_water_1` and `2`, `cave_stalagmite_1` and `2`, `cave_pillar`, `cave_brazier`, `cave_furnace`, `cave_rubble`, `cave_wind_vent`, `cave_wind`.
- Needed, under `props` in the manifest: `chest` (a treasure chest) and `pouch` (a small bag that a demon drops). Same 64 x 96 size and `[32, 64]` anchor as the other props.
- Not used yet: `cave_chasm`, `cave_ledge`, `cave_wall_1` and `2`.

- Needed, under `tiles`: `cave_lava`, a pool of molten rock. Optional, under `props`: `cave_lava_glow`, sparks that drift above it. The game draws stand-ins.
- Needed, under `tiles`: `cave_bridge`, a short plank bridge over the stream. The game draws a stand-in.

The ridge has its own `ridge_` tiles and props, drawn by `art/source/ridge.py`, including its traps (quicksand, cactus and scorpion nest) and Lingji's temple. `python3 art/source/export.py new` writes only the pictures that don't exist yet.

### Backdrops (optional)

Story screens can have a full-screen picture behind the portraits. Add them under `backdrops` in the manifest. They fill the screen and are cropped to fit, so keep anything important near the middle. 640 x 360 or larger works well.

```json
"backdrops": { "monastery_fire": { "file": "backdrops/monastery_fire.png" } }
```

The story uses `monastery_fire`, `mountain`, `dawn` and `burning_temple` so far. It has pictures for them in `game/src/story/`, along with a portrait of Guanyin. The first three and Guanyin were made in Leonardo.ai on its free plan. Yours replace them when they are in the manifest.

The five pictures in `game/src/view/pictures/` fill the box of each heavenly favour. They were made in Leonardo.ai too.

## Dialogue: `story/black-wind-mountain.json`

The game has sample dialogue in `game/src/story/black-wind-mountain.sample.json`. **Don't edit that one.** Write yours in `story/black-wind-mountain.json`, and each scene there replaces the sample scene with the same name. Scenes you haven't written yet keep the sample.

```json
{
  "scenes": {
    "intro": [
      { "who": "tripitaka", "text": "My cassock is gone." },
      { "who": "monkey_king", "text": "Then someone in this cave has it.", "voice": true }
    ]
  }
}
```

- `who` is a name from the character table, and picks the portrait. A character without a portrait shows their battle picture. For someone who isn't in the battle, such as Guanyin, add `"name"` to the line, and a `portrait` under their name in `units` in the manifest when there is one.
- A line without `who` is narration.
- Demons appear on the right and heroes on the left. Add `"side": "left"` or `"right"` to a line to change that.
- Lines up to about 200 letters fit on every screen.
- To remove a sample scene, give it an empty list: `"nest": []`.
- Write new lines in your own words. The original novel is free to use, but modern translations of it are not.

A scene can also be an object, to add more than lines. All of these but `lines` are optional:

```json
"road": {
  "title": "The Road Up", "above": "Chapter Two",
  "backdrop": "mountain", "music": "explore",
  "lines": [ { "who": "pigsy", "text": "Up. It's always up." } ],
  "goal": "Track the Black Wind Demon into its cave."
}
```

`title` and `above` make a title page. Without a `backdrop`, the scene plays over the darkened map. `goal` is a last page that tells the player what to do next.

### How each character talks

You should be able to tell who is speaking with the names covered up.

| Who | Voice |
| --- | --- |
| Monkey King | Playful, disruptive and vain. Teases everyone, brags about wrecking Heaven, shouts, and can't resist a prank. Obeys Tripitaka, eventually |
| Tripitaka | Gentle and devout. Worries, scolds Monkey King, prays for enemies, and looks for the good in them |
| Pigsy | Hungry, lazy and put upon. Complains, and is often right |
| Sandy | Calm and loyal, in short plain sentences. Looks after Tripitaka and the bags, and says little |
| White Dragon Horse | A proud exiled prince. Dry, formal, and stung by being used as a horse |
| Black Wind Demon | Vain and cultured, a host with a grand manner. Underneath, he wants to be admired |
| Grey Wolf Taoist | Polite and exact, obsessed with his recipe |
| White Snake Scholar | Silky and witty, with an elegant excuse for anything |
| Guanyin | Serene and kind, in few words |

### Where scenes appear

`moments` in the same file says which scenes play when. Any moment you list replaces the sample's. A moment can have several scenes, or `[]` for none.

```json
"moments": { "camp:gate": [], "beaten:gate": ["gate"] }
```

| Moment | When it is | Sample scenes |
| --- | --- | --- |
| `opening` | Before the first game, once | `prologue`, `road` |
| `start` | On entering the cave | `intro` |
| `camp:gate` | When the gate guards notice the party | `gate` |
| `camp:nest` | When the snake nest does | `nest` |
| `camp:taoist` | When the Grey Wolf Taoist does | `wave2` |
| `camp:scholar` | When the White Snake Scholar does | `wave3` |
| `camp:throne` | When the Black Wind Demon does | `boss` |
| `beaten:gate`, `beaten:nest`, `beaten:taoist`, `beaten:scholar` | When that fight is won, before the rewards | `after_taoist`, `after_scholar` |
| `wall-falls` | When both seal keepers are beaten | `seals_broken` |
| `enrage` | When the boss falls to half health | `enrage` |
| `victory` | After winning | `victory`, `epilogue` |
| `defeat` | After losing | `defeat` |

The player can beat the two seal keepers in either order, so neither one's scenes should mention that the other is dead.

### The second battle: `story/yellow-wind-ridge.json`

Yellow Wind Ridge works the same way, with its sample in `game/src/story/yellow-wind-ridge.sample.json`. Open it with `?battle=yellow-wind-ridge`. Tripitaka is a captive there and doesn't fight. The player may skip Lingji's temple, so scenes after it shouldn't take Lingji for granted.

| Moment | When it is | Sample scenes |
| --- | --- | --- |
| `opening` | Before the first game, once | `warning`, `ambush`, `taken` |
| `start` | On stepping onto the ridge | `ridge` |
| `camp:scouts` | When the `scouts` camp notices the party | `scouts` |
| `camp:temple` | When the `temple` camp notices the party | `temple` |
| `camp:tiger` | When the `tiger` camp notices the party | `tiger` |
| `camp:cave` | When the `cave` camp notices the party | `boss` |
| `shed` | When the Tiger Vanguard leaves an empty skin behind | `skin` |
| `beaten:tiger` | When the `tiger` camp is beaten | `tiger_beaten` |
| `eyes` | When the temple ointment cures Monkey King's eyes | `eyes` |
| `guest` | When Lingji joins | `lingji` |
| `muster` | When the horn sounds and the cliff guards march to the cave | `horn` |
| `enrage` | When the boss falls to half health | `enrage` |
| `victory` | After winning | `victory`, `epilogue` |
| `defeat` | After losing | `defeat` |

## Sound

The game only asks for the sounds in `sound/list.json`. **You don't need to edit it.** GitHub brings it up to date when a sound reaches `main`. To hear a new sound on your own computer before that, run `npm run sounds`. Voices don't need it.

Everything is MP3. Only use sound that is free to share, and keep a list of where each file came from in `sound/SOURCES.md`.

- **Music**, `sound/music/<name>.mp3`: `explore`, `battle` and `boss` loop. `victory` and `defeat` play once. Each town and act also has its own, named after the place: `gao_village`, `yellow_wind_explore`, `yellow_wind_battle` and `yellow_wind_boss`, all looping. `town`, `town-black_wind_demon` and `town-yellow_wind_demon` are for the town, the last two after beating that boss.
- **Ability sounds**, `sound/sfx/abilities/<ability id>.mp3`. Each one plays in place of the shared effect below. Potions borrow the sound of the ability whose art they use.
- **Effects**, `sound/sfx/<name>.mp3`, under about 1.5 seconds:

| Name | Heard when |
| --- | --- |
| `hit-light`, `hit-heavy` | A weapon swings |
| `magic`, `fire`, `heal`, `wind`, `roar`, `leap` | An ability of that kind is used |
| `thunder` | Lightning, for the Monkey King's heavenly favour |
| `heaven` | The other heavenly favours |
| `hurt`, `crit` | A blow lands, normal or critical |
| `defeat` | Someone falls |
| `step` | Each hex walked |
| `wave` | A demon camp is found |
| `click` | An ability is picked |
| `chest` | A chest or pouch is opened |

- **Voices**, `sound/voice/<scene>-<line number>.mp3`, for example `intro-2.mp3`. Also add `"voice": true` to that line of dialogue.

## Not used by the game yet

The title screen and the scrolling credits aren't built. When you're ready for them, write the credits as plain text in `story/credits.txt`.
