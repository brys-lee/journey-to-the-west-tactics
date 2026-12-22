# Art, story and sound: what the game loads

Add a file in the right place and the game uses it the next time the page loads. No code needs changing. Until a file exists, the game uses a simple stand-in picture or sound, so files can arrive in any order.

The first battle is **Black Wind Mountain**. The boss is the **Black Wind Demon**, a huge black bear who stole Tripitaka's cassock.

## Art

Josh's format in `art/README.md` and `art/manifest.json` is the one the game follows. The game finds every picture through the manifest, so sizes, anchors and style can change there.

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

Still needed: `current`, water coiling round a demon and lifting it (it borrows `water` for now). And for the five abilities learned from the skill webs: `sixarms`, `mantra`, `feast`, `tidalwave` and `skullstorm`. The names are in `game/src/rules/data.js`.

### Things that fly

`projectiles` has a looping strip of 6 frames for each ability that hits one target from a distance, in the same format without `under`. Draw it pointing right. The game turns it towards the target, then plays the ability's effect.

### Statuses

`statuses` has a loop for `bind`, `slow`, `taunt`, `guard`, `frenzy`, `poison` and `shield`:

```json
"bind": { "rate": 8, "normal": { "file": "...", "size": [96, 112], "anchor": [48, 84] }, "boss": { "file": "...", "size": [168, 196], "anchor": [84, 147] } }
```

Each file has 6 frames across and 2 rows. The top row goes behind the character and the bottom row in front. The boss uses the larger version.

### Portraits (optional)

Add `"portrait"` with a square picture, 128 x 128 or larger. Dialogue uses it.

### The map

The camera looks down from higher than in `art/previews/cave_scene.png`, and the map is a cave with height steps. A hex top is 64 wide and **40** tall on screen.

- The 64 x 32 tiles still work. The game stretches the top face from 32 to 40 tall, and paints the rock sides itself.
- Neighbouring hexes sit 48 across and 20 down, or 40 straight down. Each height level lifts a hex by 13.
- Used now: `cave_floor_1` to `4`, `cave_floor_cracked`, `cave_moss`, `cave_bones`, `cave_dais`, `cave_water_1` and `2`, `cave_stalagmite_1` and `2`, `cave_pillar`, `cave_brazier`, `cave_furnace`, `cave_rubble`, `cave_wind_vent`, `cave_wind`.
- Needed, under `props` in the manifest: `chest` (a treasure chest) and `pouch` (a small bag that a demon drops). Same 64 x 96 size and `[32, 64]` anchor as the other props.
- Not used yet: `cave_chasm`, `cave_ledge`, `cave_wall_1` and `2`.

- Needed, under `tiles`: `cave_lava`, a pool of molten rock. Optional, under `props`: `cave_lava_glow`, sparks that drift above it. The game draws stand-ins.
- Needed, under `tiles`: `cave_bridge`, a short plank bridge over the stream. The game draws a stand-in.

## Dialogue: `story/black-wind-mountain.json`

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

- `who` is a name from the character table, and picks the portrait. Add `"name"` to show a different name, for example a narrator.
- A scene you leave out is skipped.
- Write new lines in your own words. The original novel is free to use, but modern translations of it are not.

| Scene | When it plays |
| --- | --- |
| `intro` | On entering the cave |
| `wave2` | When the party finds the Grey Wolf Taoist |
| `wave3` | When the party finds the White Snake Scholar |
| `boss` | When the party reaches the Black Wind Demon |
| `enrage` | When the boss falls to half health |
| `victory` | After winning |
| `defeat` | After losing |

## Sound

Everything is MP3. Only use sound that is free to share, and keep a list of where each file came from in `sound/SOURCES.md`.

- **Music**, `sound/music/<name>.mp3`: `explore`, `battle` and `boss` loop. `victory` and `defeat` play once.
- **Effects**, `sound/sfx/<name>.mp3`, under about 1.5 seconds:

| Name | Heard when |
| --- | --- |
| `hit-light`, `hit-heavy` | A weapon swings |
| `magic`, `fire`, `heal`, `wind`, `roar`, `leap` | An ability of that kind is used |
| `hurt`, `crit` | A blow lands, normal or critical |
| `defeat` | Someone falls |
| `step` | Each hex walked |
| `wave` | A demon camp is found |
| `click` | An ability is picked |
| `chest` | A chest or pouch is opened |

- **Voices**, `sound/voice/<scene>-<line number>.mp3`, for example `intro-2.mp3`. Also add `"voice": true` to that line of dialogue.

## Not used by the game yet

The title screen and the scrolling credits aren't built. When you're ready for them, write the credits as plain text in `story/credits.txt`.
