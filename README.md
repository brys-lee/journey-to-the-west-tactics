# Journey to the West Tactics

A single-player, turn-based tactics game based on Journey to the West, made by Bryson Lee and Josh O'Hara.

## Where things go

| Folder | What goes in it |
| --- | --- |
| `game/` | Code and battle rules |
| `art/` | Characters, maps, items and animations |
| `story/` | Dialogue, plot and credits text |
| `sound/` | Music and sound effects |

The game picks up art, story and sound files by itself. [docs/ASSETS.md](docs/ASSETS.md) lists the names, sizes and formats.

## Playing it on your computer

You need [Node.js](https://nodejs.org) 22 or newer. There is nothing else to install.

1. In the project folder, run `npm start`.
2. Open http://localhost:8080.

Add `?seed=3` to the address to get the same critical hits every time, which helps when checking a change.

Add `?dev` to the address for developer mode: jump to any act, demon camp or scene, win or lose at once, and change the party. It works on the public game too, and has its own saved game, so your real one is safe.

`npm test` checks the battle rules, and that the packed pictures in `art/packed/` and the list of sounds in `sound/list.json` are up to date. `npm run balance` plays 300 battles by computer and prints how often the heroes win.

## Where the code is

| File | What it does |
| --- | --- |
| `game/src/rules/data.js` | Heroes, demons, abilities, items, skills, loot, map and demon camps. Change numbers here |
| `game/src/rules/battle.js` | The rules: turns, movement, damage, exploring, the dark |
| `game/src/rules/skills.js` | Every hero's skill web |
| `game/src/rules/gear.js` | Every item, its slot, and its class bonus |
| `game/src/rules/prices.js` | What everything costs and sells for |
| `game/src/rules/ai.js` | How demons choose what to do |
| `game/src/rules/jump.js` | Developer mode's jumps to a camp |
| `game/src/story/` | Sample dialogue, until `story/` has its own |
| `game/src/view/` | Everything you see and hear |
| `game/src/main.js` | Joins the rules to the screen |

The game is drawn with [Phaser](https://phaser.io) 4.3.0 (MIT licence), kept in `game/lib/`.

## Working at the same time

1. Pull the latest `main` before you start.
2. Make a branch for each piece of work, for example `art/monkey-king`.
3. Push the branch and open a pull request. Merge it once it works.
4. Tell each other before editing the same file, especially images and sound files, because Git can't combine two versions of those.

This repository is public. Don't commit passwords, keys, email addresses, or art and sound you don't have the right to share.
