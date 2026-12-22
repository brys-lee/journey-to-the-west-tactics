# Where the sounds came from

Every file here was made from code by Claude, in `sound/source/`. Nothing was sampled or downloaded, so there is nobody to credit. To make them all again, run `node sound/source/make.mjs` (it needs ffmpeg).

Any other sound the game plays is a stand-in from `game/src/view/synth.js`.

| File | Used for | What you hear |
| --- | --- | --- |
| `sfx/fire.mp3` | Fire | A thump of flame, then flickers, snaps and pops |
| `sfx/roar.mp3` | Roar | A deep chest growl |
| `music/battle.mp3` | Ordinary fights | The game's own battle tune, faster, with more drums. Loops |
| `music/boss.mp3` | The last fight | The game's own boss tune, faster, with drums throughout, gongs and a low horn. Loops |
| `sfx/abilities/clone.mp3` | Hair Clone | A hair is plucked, blown on, and puffs into a second monkey. After that, every note comes in pairs. |
| `sfx/abilities/somersault.mp3` | Cloud Somersault | Whistles up through the clouds and lands with a thud. |
| `sfx/abilities/sixarms.mp3` | Three Heads, Six Arms | Three voices shout together, then six quick swings land. |
| `sfx/abilities/sutra.mp3` | Sutra Light | A small temple bell, then a chord of light opening upwards. |
| `sfx/abilities/binding.mp3` | Binding Sutra | Paper slips flutter, a wooden fish taps faster and faster, and the seal snaps shut. |
| `sfx/abilities/heal.mp3` | Healing Prayer | A singing bowl with warm notes rising over it. |
| `sfx/abilities/mantra.mp3` | Mantra of Mercy | Monks chanting one long low note, opened by a bell. |
| `sfx/abilities/boast.mp3` | Marshal's Boast | Two thumps on the chest, then a war horn. |
| `sfx/abilities/feast.mp3` | Feast | Three bites, a gulp, and a pat on the belly. |
| `sfx/abilities/water.mp3` | Water Bolt | Drops gather, shoot, and splash. |
| `sfx/abilities/current.mp3` | Dragon Current | River water swirling faster and higher as it lifts the demon. |
| `sfx/abilities/tidalwave.mp3` | Tidal Wave | The sea draws itself up, crashes, and hisses away as foam. |
| `sfx/abilities/dragonfire.mp3` | Dragon Fire | The dragon draws breath, then growls out a crackling blaze. |
| `sfx/abilities/ward.mp3` | River Ward | Bubbles, then a dome of water closing with a glassy ring. |
| `sfx/abilities/quicksand.mp3` | Flowing Sand | Dry sand running, until the ground sinks beneath it. |
| `sfx/abilities/skullstorm.mp3` | Storm of Skulls | Nine hollow skulls rattle past on a moaning wind, then burst into venom. |
| `sfx/abilities/spit.mp3` | Venom Spit | A hiss, a wet splat, and acid sizzling. |
| `sfx/abilities/cinder.mp3` | Cinder Talisman | Paper scrapes and catches, then pops in a shower of embers. |
| `sfx/abilities/elixir.mp3` | Elixir of Frenzy | A cork pops, three gulps go down, and a heart starts to race. |
| `sfx/abilities/venom.mp3` | White Snake Coil | Scales slide round and round, tighter each time, then the squeeze. |
| `sfx/abilities/blackwind.mp3` | Black Wind | The boss's own weather: a deep howl with something heavy inside it. |

The files in `sfx/abilities/` are named after the abilities in `game/src/rules/data.js`. The game needs a small change before it plays them; until then it uses the shared sound for each kind.
