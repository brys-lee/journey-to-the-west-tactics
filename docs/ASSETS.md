# Art, story and sound: file names and sizes

Save a file with the right name in the right folder and the game uses it the next time the page loads. No code needs changing. Until a file exists, the game shows a simple stand-in (or stays silent), so files can arrive in any order.

The first battle is **Black Wind Mountain**. The boss is the **Black Wind Demon**, a huge black bear who stole Tripitaka's cassock.

## Style

- Dark fantasy pixel art, seen from an isometric camera.
- Draw at the sizes below. The game shows everything at **twice** its file size, so one art pixel becomes a 2 x 2 block. If a tool makes a bigger picture, shrink it to the exact size with "nearest neighbour" scaling.
- PNG with a transparent background. No smooth or blurry edges.
- Light comes from the upper left.

## Who is in the battle

The id is the file name.

| Id | Who | Job |
| --- | --- | --- |
| `monkey-king` | Monkey King, gold headband and iron staff | Fighter |
| `tripitaka` | Tripitaka, the monk, with a ringed staff | Healer |
| `pigsy` | Pigsy, big, with a nine-tooth rake | Tank |
| `dragon-horse` | White Dragon Horse | Mage |
| `sandy` | Sandy, with a crescent-blade staff | Support |
| `wolf` | Wolf Demon, fights with claws and teeth | Minion |
| `snake` | Snake Demon, spits venom | Minion |
| `grey-wolf-taoist` | Grey Wolf Taoist, a wolf in Taoist robes who brews elixirs | Lieutenant |
| `white-snake-scholar` | White Snake Scholar, a pale scholar in white with a fan | Lieutenant |
| `black-wind-demon` | Black Wind Demon, a black bear in dark armour with a black-tassel spear | Boss |

## Characters: `art/units/<id>.png`

One picture for each character, holding all of its animations in a grid of **6 columns by 6 rows**.

| | Every character | Black Wind Demon |
| --- | --- | --- |
| One frame | 48 x 48 | 80 x 80 |
| Whole picture | 288 x 288 | 480 x 480 |
| Feet rest at | 42 pixels down, centred | 72 pixels down, centred |

Each row is one animation, played left to right:

| Row | Animation | Notes |
| --- | --- | --- |
| 1 | Idle | Loops |
| 2 | Move | Loops while walking |
| 3 | Attack | The blow lands on frame 4 |
| 4 | Ability | The magic goes off on frame 4 |
| 5 | Hurt | Short flinch |
| 6 | Defeat | The last frame stays for a moment, then fades |

- Everyone **faces right**. The game flips them to face left.
- Use all 6 frames in every row. If an animation needs fewer, repeat frames.
- Keep a standing body about 30 to 36 pixels tall (55 to 65 for the boss), so it doesn't hide whoever is behind. Weapons can go higher.
- Don't draw a shadow or a health bar. The game adds them.
- If the whole picture is the wrong size, the game keeps the stand-in and says so in the browser console.
- The Monkey King's Hair Clone uses the Monkey King's picture, tinted blue.

## Portraits: `art/portraits/<id>.png`

128 x 128, head and shoulders, facing right. Used in dialogue.

## Cave tiles: `art/tiles/<name>.png`

Every tile is **48 x 64**. The flat top of the hex fills the full width between 28 and 56 pixels down. The front edge of the stone is the 8 pixels below that. The space above is for anything standing on the hex.

The corners of the flat top, as (across, down): (12, 28), (36, 28), (48, 42), (36, 56), (12, 56), (0, 42).

| Name | What it is |
| --- | --- |
| `floor-1`, `floor-2`, `floor-3` | Cave floor. The game mixes the three |
| `rock-1`, `rock-2` | Rock that blocks the way. Keep its peak at least 14 pixels down |
| `pool` | Dark water that nobody can cross |

## Dialogue: `story/black-wind-mountain.json`

```json
{
  "scenes": {
    "intro": [
      { "who": "tripitaka", "text": "My cassock is gone." },
      { "who": "monkey-king", "text": "Then someone in this cave has it.", "voice": true }
    ]
  }
}
```

- `who` is an id from the table above, and picks the portrait and the name. Add `"name"` to show a different name, for example a narrator.
- A scene you leave out is skipped.
- Write new lines in your own words. The original novel is free to use, but modern translations of it are not.

| Scene | When it plays |
| --- | --- |
| `intro` | Before the first wave |
| `wave2` | When the Grey Wolf Taoist arrives |
| `wave3` | When the White Snake Scholar arrives |
| `boss` | When the Black Wind Demon arrives |
| `enrage` | When the boss falls to half health |
| `victory` | After winning |
| `defeat` | After losing |

## Sound

Everything is MP3. Only use sound that is free to share, and keep a list of where each file came from in `sound/SOURCES.md`.

- **Music**, `sound/music/<name>.mp3`: `battle` and `boss` loop. `victory` and `defeat` play once.
- **Effects**, `sound/sfx/<name>.mp3`, under about 1.5 seconds:

| Name | Heard when |
| --- | --- |
| `hit-light`, `hit-heavy` | A weapon swings |
| `magic`, `fire`, `heal`, `wind`, `roar`, `leap` | An ability of that kind is used |
| `hurt`, `crit` | A blow lands, normal or critical |
| `defeat` | Someone falls |
| `step` | Each hex walked |
| `wave` | A new wave arrives |
| `click` | An ability is picked |

- **Voices**, `sound/voice/<scene>-<line number>.mp3`, for example `intro-2.mp3`. Also add `"voice": true` to that line of dialogue.

## Not used by the game yet

The title screen and the scrolling credits aren't built. When you're ready for them, write the credits as plain text in `story/credits.txt`.
