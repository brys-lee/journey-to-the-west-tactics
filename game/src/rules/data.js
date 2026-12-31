// Everything about the battle that you might want to tune: heroes, demons, abilities, map, demon camps.

import { layout } from './layout.js';

// Damage = (Strength or Magic) + power - (Defence or Spirit), then flanking or surrounding, high ground and critical hits.
export const CRIT_MULTIPLIER = 1.5;
export const FLANK_MULTIPLIER = 1.25;
export const SURROUND_MULTIPLIER = 1.5;
export const SURROUND = 3; // how many of one side must stand next to the target
export const HIGH_GROUND_MULTIPLIER = 1.15;
export const GUARD = 8; // Defence and Spirit while guarded
export const REVIVE_FRACTION = 0.5;
export const REGROUP_FRACTION = 0.4;

export const STATUS = {
  bind: { name: 'Bound', desc: "Can't move" },
  slow: { name: 'Slowed', desc: 'Half speed' },
  taunt: { name: 'Taunted', desc: 'Must attack Pigsy if it can' },
  guard: { name: 'Guarded', desc: `+${GUARD} Defence and Spirit` },
  frenzy: { name: 'Frenzied', desc: '+6 Strength and Magic' },
  poison: { name: 'Poisoned', desc: 'Loses 6 health each turn' },
  sleep: { name: 'Asleep', desc: 'Misses its next turn' },
  twice: { name: 'Quickened', desc: 'Acts twice each turn' },
  undying: { name: 'Undying', desc: "Can't fall below 1 health" },
  blind: { name: 'Blinded', desc: 'Only aims at demons within 2 hexes, or beside a friend' },
};

export const BLIND_SIGHT = 2;

// A radius that takes in the whole cave.
export const EVERYWHERE = 99;

// target: enemy | ally | self | hex (an empty hex)
// radius: also hits everyone within this many hexes of the target
// cooldown: how many of the unit's own turns must pass before it can be used again
// desc and use: what it does and when to pick it, shown to the player
// anim: which animation row plays (attack | ability); sfx: file name in sound/sfx
export const ABILITIES = {
  staff: { name: 'Golden Staff', target: 'enemy', range: 1, stat: 'str', power: 10, anim: 'attack', sfx: 'hit-heavy',
    desc: 'A blow from the staff that calmed the sea.',
    use: 'You want one demon down. It hits hardest, and you can use it every turn.' },
  sweep: { name: 'Staff Sweep', target: 'self', radius: 1, hits: 'enemy', range: 0, stat: 'str', power: 6, cooldown: 2, anim: 'attack', sfx: 'hit-heavy',
    desc: 'Hits every demon next to you.',
    use: 'You are standing between two or more demons.' },
  somersault: { name: 'Cloud Somersault', target: 'hex', range: 6, leap: true, radius: 1, hits: 'enemy', stat: 'str', power: 4, cooldown: 3, anim: 'ability', sfx: 'leap',
    desc: 'Leap over anything to an empty hex and strike every demon beside it.',
    use: 'You need to reach demons at the back, escape a corner, or gain high ground.' },
  clone: { name: 'Hair Clone', target: 'hex', range: 1, summon: 'clone', cooldown: 5, anim: 'ability', sfx: 'magic',
    desc: 'Pluck a hair and blow. A clone fights for you, and helps you flank.',
    use: 'You want someone on the far side of a demon, so that your next attacks flank it. It also counts towards surrounding one.' },

  sutra: { name: 'Sutra Light', target: 'enemy', range: 3, stat: 'mag', power: 5, anim: 'attack', sfx: 'magic',
    desc: 'Holy light that burns demons from a distance.',
    use: 'Nobody needs healing. Stay well back while you use it.' },
  heal: { name: 'Healing Prayer', target: 'ally', range: 3, heal: 18, cooldown: 1, anim: 'ability', sfx: 'heal',
    desc: 'Restores health to a hero.',
    use: 'A hero is hurt. Heal early, as Tripitaka can do it every other turn.' },
  binding: { name: 'Binding Sutra', target: 'enemy', range: 4, stat: 'mag', power: 2, effect: { type: 'bind', turns: 1 }, cooldown: 3, anim: 'ability', sfx: 'magic',
    desc: "Light damage, and the demon can't move on its next turn.",
    use: 'A strong demon is about to reach someone fragile.' },

  rake: { name: 'Nine-Tooth Rake', target: 'enemy', range: 1, stat: 'str', power: 9, anim: 'attack', sfx: 'hit-heavy',
    desc: 'A swing of the iron rake.',
    use: 'You want steady damage every turn.' },
  charge: { name: 'Furrow the Earth', target: 'enemy', range: 1, stat: 'str', power: 22, cooldown: 3, anim: 'attack', sfx: 'hit-heavy',
    desc: 'One enormous overhead blow.',
    use: "A tough demon needs to go down. This is Pigsy's biggest hit." },
  boast: { name: "Marshal's Boast", target: 'self', radius: 3, hits: 'enemy', range: 0, effect: { type: 'taunt', turns: 1 }, selfEffect: { type: 'guard', turns: 1 }, cooldown: 2, anim: 'ability', sfx: 'roar',
    desc: 'Demons within 3 hexes must come for Pigsy, who braces for them.',
    use: 'Demons are chasing Tripitaka or the Dragon Horse.' },

  water: { name: 'Water Bolt', target: 'enemy', range: 4, stat: 'mag', power: 6, anim: 'attack', sfx: 'magic',
    desc: 'A lance of river water.',
    use: 'You want to hit one demon safely from far away.' },
  dragonfire: { name: 'Dragon Fire', target: 'enemy', range: 4, radius: 1, hits: 'enemy', stat: 'mag', power: 9, cooldown: 3, anim: 'ability', sfx: 'fire',
    desc: 'Burns the target and every demon beside it.',
    use: 'Demons are bunched together.' },
  current: { name: 'Dragon Current', target: 'enemy', range: 4, stat: 'mag', power: -9, throw: 3, cooldown: 3, anim: 'ability', sfx: 'magic',
    desc: 'A coil of river water lifts one demon and sets it down on a tile you choose, up to 3 hexes away. The boss is too heavy to move more than 1.',
    use: 'There are burning coals nearby to drop it on, or a demon needs taking away from a friend.' },

  spade: { name: 'Crescent Spade', target: 'enemy', range: 1, stat: 'str', power: 8, anim: 'attack', sfx: 'hit-light',
    desc: 'A cut from the crescent blade.',
    use: 'You want steady damage every turn.' },
  ward: { name: 'River Ward', target: 'ally', range: 3, shield: 24, cooldown: 2, anim: 'ability', sfx: 'heal',
    desc: 'A shield of water that soaks up damage.',
    use: 'A hero is about to be attacked. Use it before the damage, not after.' },
  quicksand: { name: 'Flowing Sand', target: 'enemy', range: 3, radius: 1, hits: 'enemy', stat: 'mag', power: 2, effect: { type: 'slow', turns: 2 }, cooldown: 3, anim: 'ability', sfx: 'magic',
    desc: 'Slows the target and every demon beside it for 2 turns.',
    use: 'You want the demons to act half as often, above all the boss.' },

  // Learned from the skill web.
  sixarms: { name: 'Three Heads, Six Arms', target: 'self', radius: 1, hits: 'enemy', range: 0, stat: 'str', power: 8, selfEffect: { type: 'frenzy', turns: 3 }, cooldown: 5, anim: 'ability', sfx: 'roar',
    desc: 'Strike every demon next to you, then hit much harder for 3 turns.',
    use: 'A long fight is starting, or the boss is in reach.' },
  mantra: { name: 'Mantra of Mercy', target: 'self', radius: 2, hits: 'ally', range: 0, heal: 14, cooldown: 4, anim: 'ability', sfx: 'heal',
    desc: 'Heals every hero within 2 hexes.',
    use: 'Several heroes near you are hurt.' },
  feast: { name: 'Feast', target: 'self', range: 0, heal: 45, cooldown: 4, anim: 'ability', sfx: 'heal',
    desc: 'Eat something from the bag and recover a great deal of health.',
    use: 'Pigsy is below half health and still has demons to hold.' },
  tidalwave: { name: 'Tidal Wave', target: 'enemy', range: 4, radius: 2, hits: 'enemy', stat: 'mag', power: 5, effect: { type: 'slow', turns: 1 }, cooldown: 4, anim: 'ability', sfx: 'magic',
    desc: 'Crashes over everything within 2 hexes of the target and slows it.',
    use: 'A whole camp is coming at you.' },
  skullstorm: { name: 'Storm of Skulls', target: 'enemy', range: 4, stat: 'str', power: 16, effect: { type: 'poison', turns: 2 }, cooldown: 3, anim: 'attack', sfx: 'wind',
    desc: 'Nine skulls fly at one demon and leave it poisoned.',
    use: 'You need to hurt someone you can\'t reach.' },

  skythrow: { name: 'Thrown Staff', target: 'enemy', range: 4, stat: 'str', power: 5, cooldown: 2, anim: 'attack', sfx: 'hit-heavy',
    desc: 'Hurl the staff at a demon and call it back.',
    use: 'Lava or a chasm lies between you and a demon.' },
  fixing: { name: 'Fixing Spell', target: 'enemy', range: 3, stat: 'mag', power: -6, effect: { type: 'bind', turns: 2 }, cooldown: 4, anim: 'ability', sfx: 'magic',
    desc: 'One word, and a demon is rooted to the spot for 2 turns.',
    use: 'A demon is standing on burning coals, or you want it kept out of the fight.' },
  lotus: { name: 'Lotus Step', target: 'ally', range: 4, throw: 3, cooldown: 2, anim: 'ability', sfx: 'heal',
    desc: 'A lotus opens under one hero and carries them to a hex you choose, up to 3 away, over anything.',
    use: 'Someone needs to get out of trouble, over the lava, or up to high ground.' },
  bell: { name: 'Golden Bell', target: 'ally', range: 3, shield: 16, cure: true, cooldown: 2, anim: 'ability', sfx: 'heal',
    desc: 'Shields a hero, and rids them of poison, slowness and binding.',
    use: 'Snakes have poisoned someone, or a hero is stuck.' },
  barge: { name: 'Shoulder Barge', target: 'enemy', range: 1, stat: 'str', power: 2, throw: 2, cooldown: 3, anim: 'attack', sfx: 'hit-heavy',
    desc: 'Knocks a demon to a hex you choose, up to 2 away. The boss budges only 1.',
    use: 'There are burning coals close by, or a demon is standing over a friend.' },
  stamp: { name: 'Mudslide', target: 'self', radius: 2, hits: 'enemy', range: 0, stat: 'str', power: 0, effect: { type: 'slow', turns: 1 }, cooldown: 3, anim: 'ability', sfx: 'hit-heavy',
    desc: 'Stamps the ground to mud, hurting and slowing every demon within 2 hexes.',
    use: 'You are holding a bridge or a narrow way.' },
  dragonleap: { name: 'Dragon Leap', target: 'hex', range: 5, leap: true, radius: 1, hits: 'enemy', stat: 'mag', power: 3, cooldown: 3, anim: 'ability', sfx: 'leap',
    desc: 'Leap over anything to an empty hex, scalding every demon beside it.',
    use: 'You want to cross the lava or a chasm, or get away to high ground.' },
  mist: { name: 'Sea Mist', target: 'ally', range: 4, radius: 1, hits: 'ally', effect: { type: 'guard', turns: 2 }, cooldown: 3, anim: 'ability', sfx: 'wind',
    desc: 'Mist hides a hero and every hero beside them, who are guarded for 2 turns.',
    use: 'Your heroes are standing together and about to be hit.' },
  whirlpool: { name: 'Whirlpool', target: 'enemy', range: 3, radius: 1, hits: 'enemy', stat: 'mag', power: -2, effect: { type: 'bind', turns: 1 }, cooldown: 4, anim: 'ability', sfx: 'magic',
    desc: "Holds a demon and every demon beside it, so that they can't move on their next turn.",
    use: 'Demons are coming up a slope or over a bridge together.' },
  chant: { name: 'River Chant', target: 'ally', range: 3, effect: { type: 'frenzy', turns: 2 }, cooldown: 3, anim: 'ability', sfx: 'roar',
    desc: 'A rowing song from the Flowing Sands. One hero hits much harder for 2 turns.',
    use: 'Your strongest hero is next to the demon you want down.' },

  // Heavenly favours. Each hero has one god to call on, once the favour bar is full.
  // from: who answers. revive: fallen heroes get up with this share of their health. cure: takes off harmful statuses.
  thunder: { name: 'Thunder of Heaven', from: 'The Duke of Thunder', target: 'enemy', range: 6, radius: 1, hits: 'enemy', stat: 'str', power: 32, anim: 'ability', sfx: 'thunder',
    desc: 'Lightning strikes a demon and every demon beside it, harder than any staff.',
    use: 'The boss is hurt, or a strong demon has to fall this turn.' },
  mercy: { name: "Guanyin's Mercy", from: 'The Bodhisattva Guanyin', target: 'self', radius: EVERYWHERE, hits: 'ally', range: 0, heal: 34, revive: 0.5, cure: true, anim: 'ability', sfx: 'heaven',
    desc: 'Heals every hero wherever they are, cures them, and brings the fallen back with half their health.',
    use: 'Someone has fallen, or everyone is hurt.' },
  march: { name: 'Army of the Heavenly River', from: "Pigsy's old army", target: 'self', radius: 4, hits: 'enemy', range: 0, stat: 'str', power: 20, effect: { type: 'taunt', turns: 2 }, selfEffect: { type: 'guard', turns: 3 }, anim: 'ability', sfx: 'heaven',
    desc: 'Celestial spears rain on every demon within 4 hexes. They turn on Pigsy, who stands guarded.',
    use: 'Demons have surrounded the party, and Pigsy is healthy enough to take their anger.' },
  flood: { name: "The Dragon King's Flood", from: 'The Dragon King of the West Sea', target: 'self', radius: 5, hits: 'enemy', range: 0, stat: 'mag', power: 20, effect: { type: 'slow', turns: 2 }, anim: 'ability', sfx: 'heaven',
    desc: 'The sea itself breaks over every demon within 5 hexes and slows them for 2 turns.',
    use: 'A whole camp is in reach.' },
  curtain: { name: "The Jade Emperor's Curtain", from: 'The Jade Emperor', target: 'self', radius: EVERYWHERE, hits: 'ally', range: 0, shield: 40, effect: { type: 'guard', turns: 2 }, anim: 'ability', sfx: 'heaven',
    desc: 'A curtain of jade light shields every hero from 40 damage and guards them for 2 turns.',
    use: 'The boss has just grown angry, or the whole party is about to be hit.' },

  // Consumables (marked `potion`). The party shares them, and using one takes the place of an attack. Their strength is the same for everyone.
  // share: heals this part of the target's full health.
  red_elixir: { potion: true, rarity: 'common', name: 'Elixir', target: 'ally', range: 2, heal: 25, anim: 'ability', sfx: 'heal', art: 'heal',
    desc: 'Restores 25 health to a hero up to 2 hexes away.',
    use: 'Someone is hurt and Tripitaka is busy.' },
  peach: { potion: true, rarity: 'epic', name: 'Peach of Immortality', target: 'ally', range: 2, share: 0.5, anim: 'ability', sfx: 'heal', art: 'heal',
    desc: 'Restores half of full health to a hero up to 2 hexes away.',
    use: 'Someone with a lot of health, such as Pigsy, is close to falling.' },
  tea: { potion: true, rarity: 'common', name: 'Clear-Mind Tea', target: 'ally', range: 2, heal: 10, cure: true, anim: 'ability', sfx: 'heal', art: 'heal',
    desc: 'Restores 10 health and washes away poison, slowness and binding.',
    use: 'Snakes have poisoned someone, or a hero is stuck.' },
  tiger_wine: { potion: true, rarity: 'uncommon', name: 'Tiger-Bone Wine', target: 'ally', range: 2, effect: { type: 'frenzy', turns: 3 }, anim: 'ability', sfx: 'roar', art: 'chant',
    desc: 'A hero hits much harder for 3 turns.',
    use: 'A long fight is starting and your strongest hero is about to reach it.' },
  turtle_soup: { potion: true, rarity: 'uncommon', name: 'Black Turtle Soup', target: 'ally', range: 2, effect: { type: 'guard', turns: 3 }, anim: 'ability', sfx: 'heal', art: 'mist',
    desc: 'A hero is guarded for 3 turns.',
    use: 'One hero has to stand in the way of a whole camp.' },
  incense: { potion: true, rarity: 'rare', name: 'Sleeping Incense', target: 'enemy', range: 4, effect: { type: 'bind', turns: 2 }, anim: 'ability', sfx: 'magic', art: 'fixing',
    desc: "One demon can't move for 2 turns.",
    use: 'A strong demon should stay where it is while you deal with the others.' },
  viper_jar: { potion: true, rarity: 'rare', name: 'Jar of Vipers', target: 'enemy', range: 4, radius: 1, hits: 'enemy', effect: { type: 'poison', turns: 3 }, anim: 'attack', sfx: 'magic', art: 'skullstorm',
    desc: 'Poisons a demon and every demon beside it for 3 turns.',
    use: 'Tough demons are standing together at the start of a fight.' },
  mud_jar: { potion: true, rarity: 'common', name: 'Jar of River Mud', target: 'enemy', range: 4, radius: 1, hits: 'enemy', effect: { type: 'slow', turns: 2 }, anim: 'attack', sfx: 'magic', art: 'quicksand',
    desc: 'Slows a demon and every demon beside it for 2 turns.',
    use: 'A camp is rushing at you, or the boss acts too often.' },

  // One-use treasures (marked `wonder`). They are used like consumables, but there is only one of each in a game.
  // headline: what it does, in the fewest words. power: damage that no Defence, position or luck changes. banish: beats a demon outright, unless it is a boss.
  golden_elixir: { potion: true, wonder: true, rarity: 'heavenly', name: "Laozi's Golden Elixir", target: 'ally', range: 2, effect: { type: 'twice', turns: 3 }, anim: 'ability', sfx: 'heaven', art: 'sixarms',
    headline: 'Acts twice, 3 turns',
    desc: 'A hero acts twice in each of their next 3 turns.',
    use: 'Your strongest hero has reached the boss.' },
  jade_seal: { potion: true, wonder: true, rarity: 'heavenly', name: "The Jade Emperor's Seal", target: 'self', radius: EVERYWHERE, hits: 'ally', range: 0, effect: { type: 'undying', turns: 2 }, anim: 'ability', sfx: 'heaven', art: 'curtain',
    headline: 'Nobody can fall, 2 turns',
    desc: "No hero's health can drop below 1 until each has had 2 more turns.",
    use: 'Several heroes are close to falling, and the fight is nearly won.' },
  ginseng_fruit: { potion: true, wonder: true, rarity: 'epic', name: 'Ginseng Fruit', target: 'self', radius: EVERYWHERE, hits: 'ally', range: 0, share: 1, revive: 1, cure: true, anim: 'ability', sfx: 'heaven', art: 'mercy',
    headline: 'Heals and raises everyone',
    desc: 'Restores every hero to full health, cures them, and brings the fallen back.',
    use: 'Heroes have fallen and the rest are badly hurt.' },
  purple_gourd: { potion: true, wonder: true, rarity: 'epic', name: 'Purple-Gold Gourd', target: 'enemy', range: 4, banish: true, anim: 'ability', sfx: 'wind', art: 'blackwind',
    headline: 'Swallows 1 demon',
    desc: 'Call a demon by name and it is sucked inside for good. A boss is too strong for it.',
    use: 'A lieutenant at full health stands in your way.' },
  purple_bells: { potion: true, wonder: true, rarity: 'rare', name: 'Purple-Gold Bells', target: 'enemy', range: 4, radius: 2, hits: 'enemy', power: 40, anim: 'ability', sfx: 'fire', art: 'dragonfire',
    headline: '40 damage, wide area',
    desc: 'Fire, smoke and sand pour out for 40 damage to a demon and every demon within 2 hexes of it. Defence and Spirit are no help.',
    use: 'A whole camp is standing close together.' },
  sleep_insects: { potion: true, wonder: true, rarity: 'rare', name: 'Sleep Insects', target: 'self', radius: EVERYWHERE, hits: 'enemy', range: 0, effect: { type: 'sleep', turns: 1 }, anim: 'ability', sfx: 'magic', art: 'fixing',
    headline: 'All demons miss a turn',
    desc: 'Every demon in the fight nods off and misses its next turn.',
    use: 'The demons are about to strike and you need a moment to heal or get away.' },

  bite: { name: 'Bite', target: 'enemy', range: 1, stat: 'str', power: 5, anim: 'attack', sfx: 'hit-light', desc: '' },
  spit: { name: 'Venom Spit', target: 'enemy', range: 3, stat: 'mag', power: 5, anim: 'attack', sfx: 'magic', desc: '' },
  cinder: { name: 'Cinder Talisman', target: 'enemy', range: 4, stat: 'mag', power: 7, anim: 'attack', sfx: 'fire', desc: '' },
  elixir: { name: 'Elixir of Frenzy', target: 'ally', range: 4, heal: 8, effect: { type: 'frenzy', turns: 2 }, cooldown: 2, anim: 'ability', sfx: 'magic', desc: '' },
  fan: { name: 'Bone Fan', target: 'enemy', range: 2, stat: 'mag', power: 8, anim: 'attack', sfx: 'hit-light', desc: '' },
  venom: { name: 'White Snake Coil', target: 'enemy', range: 3, stat: 'mag', power: 4, effects: [{ type: 'bind', turns: 1 }, { type: 'poison', turns: 2 }], cooldown: 2, anim: 'ability', sfx: 'magic', desc: '' },
  spear: { name: 'Black-Tassel Spear', target: 'enemy', range: 2, stat: 'str', power: 10, anim: 'attack', sfx: 'hit-heavy', desc: '' },
  blackwind: { name: 'Black Wind', target: 'self', radius: 2, hits: 'enemy', range: 0, stat: 'mag', power: 9, effect: { type: 'slow', turns: 1 }, cooldown: 2, anim: 'ability', sfx: 'wind', desc: '' },

  // Yellow Wind Ridge. gust: calls a great gust. calm: stops the wind.
  javelin: { name: 'Bone Javelin', target: 'enemy', range: 3, stat: 'str', power: 5, anim: 'attack', sfx: 'hit-light', desc: '' },
  cleaver: { name: 'Tiger Cleaver', target: 'enemy', range: 1, stat: 'str', power: 7, anim: 'attack', sfx: 'hit-heavy', desc: '' },
  twinsabres: { name: 'Twin Sabres', target: 'enemy', range: 1, stat: 'str', power: 11, anim: 'attack', sfx: 'hit-heavy', desc: '' },
  pounce: { name: 'Tiger Roar', target: 'self', radius: 2, hits: 'enemy', range: 0, stat: 'str', power: 3, effect: { type: 'slow', turns: 1 }, cooldown: 3, anim: 'ability', sfx: 'roar', desc: '' },
  trident: { name: 'Three-Pronged Trident', target: 'enemy', range: 2, stat: 'str', power: 10, anim: 'attack', sfx: 'hit-heavy', desc: '' },
  samadhi: { name: 'Samadhi Wind', target: 'self', range: 0, gust: true, cooldown: 4, anim: 'ability', sfx: 'wind', desc: '' },
  dragonstaff: { name: 'Flying Dragon Staff', target: 'enemy', range: 3, stat: 'mag', power: 5, anim: 'attack', sfx: 'magic', art: 'skythrow', desc: 'A staff that turns into a dragon and bites.', use: 'Nobody needs help.' },
  dew: { name: 'Sumeru Dew', target: 'ally', range: 3, heal: 16, cooldown: 1, anim: 'ability', sfx: 'heal', art: 'heal', desc: 'Restores health to a hero.', use: 'A hero is below half health.' },
  stillpearl: { name: 'Wind-Stopping Pearl', target: 'self', range: 0, calm: true, cooldown: 4, anim: 'ability', sfx: 'heaven', art: 'bell', desc: 'Stops the wind for a while.', use: 'A great gust is coming.' },
  sumeru: { name: 'Sumeru Seal', target: 'ally', range: 3, shield: 18, cooldown: 2, anim: 'ability', sfx: 'heal', art: 'ward', desc: 'Shields a hero.', use: 'A hero stands close to the demons.' },
};

export const WONDERS = Object.keys(ABILITIES).filter((id) => ABILITIES[id].wonder);
export const POTIONS = Object.keys(ABILITIES).filter((id) => ABILITIES[id].potion && !ABILITIES[id].wonder);
// Everything that can be used from the bar in a fight.
export const CONSUMABLES = [...POTIONS, ...WONDERS];
// What the party sets out with.
export const STARTING_PACK = { red_elixir: 2, tiger_wine: 1, mud_jar: 1 };

// How many abilities a hero takes into a fight. The first is always their weapon.
export const ABILITY_SLOTS = 4;

// How a hero fills the favour bar. It carries over from fight to fight.
export const FAVOUR = { full: 100, hit: 10, help: 10, defeat: 12, hurt: 10 };

// What anyone can do instead of attacking or using an ability. Like those, each one ends the turn.
export const REST_FRACTION = 0.2;
export const BASICS = {
  again: { name: 'Move again', sfx: 'step', desc: 'Walk a second full move instead of attacking.',
    use: 'You need to cross the cave, or get someone out of danger.' },
  rest: { name: 'Rest', sfx: 'heal', desc: 'Recover a fifth of full health, and shake off poison and slowness.',
    use: 'A hero is hurt and nobody can heal them.' },
  fortify: { name: 'Fortify', sfx: 'hit-light', desc: '+8 Defence and Spirit until the end of your next turn.',
    use: 'Demons are about to reach you, or you are holding a narrow spot.' },
};

// The id is also the unit's name in art/manifest.json.
export const UNITS = {
  'monkey_king': { name: 'Monkey King', role: 'Fighter', side: 'hero', hp: 92, str: 18, mag: 14, def: 12, spi: 9, spd: 14, move: 5, crit: 0.25,
    abilities: ['staff', 'sweep', 'somersault', 'clone'], blessing: 'thunder' },
  tripitaka: { name: 'Tripitaka', role: 'Healer', side: 'hero', hp: 66, str: 6, mag: 16, def: 8, spi: 13, spd: 10, move: 4, crit: 0.1,
    abilities: ['sutra', 'heal', 'binding'], blessing: 'mercy' },
  pigsy: { name: 'Pigsy', role: 'Tank', side: 'hero', hp: 110, str: 16, mag: 8, def: 16, spi: 11, spd: 8, move: 4, crit: 0.15,
    abilities: ['rake', 'charge', 'boast'], blessing: 'march' },
  'white_dragon_horse': { name: 'White Dragon Horse', role: 'Mage', side: 'hero', hp: 72, str: 10, mag: 19, def: 9, spi: 14, spd: 10, move: 5, crit: 0.15,
    abilities: ['water', 'dragonfire', 'current'], blessing: 'flood' },
  sandy: { name: 'Sandy', role: 'Support', side: 'hero', hp: 96, str: 15, mag: 14, def: 10, spi: 13, spd: 9, move: 4, crit: 0.15,
    abilities: ['spade', 'ward', 'quicksand'], blessing: 'curtain' },
  clone: { name: 'Hair Clone', role: 'Summoned', side: 'hero', summoned: true, art: 'monkey_king', hp: 28, str: 16, mag: 6, def: 8, spi: 8, spd: 12, move: 5, crit: 0.15,
    abilities: ['staff'] },

  wolf_demon: { name: 'Wolf Demon', role: 'Minion', side: 'demon', hp: 44, str: 20, mag: 5, def: 9, spi: 7, spd: 11, move: 4, crit: 0.1, mind: 'pack',
    abilities: ['bite'] },
  snake_demon: { name: 'Snake Demon', role: 'Minion', side: 'demon', hp: 36, str: 8, mag: 20, def: 7, spi: 10, spd: 9, move: 3, crit: 0.1, mind: 'sniper',
    abilities: ['spit'] },
  'grey_wolf_taoist': { name: 'Grey Wolf Taoist', role: 'Lieutenant', side: 'demon', hp: 92, str: 14, mag: 23, def: 11, spi: 14, spd: 10, move: 4, crit: 0.1, mind: 'sniper',
    abilities: ['cinder', 'elixir'] },
  'white_snake_scholar': { name: 'White Snake Scholar', role: 'Lieutenant', side: 'demon', hp: 98, str: 14, mag: 24, def: 11, spi: 14, spd: 12, move: 4, crit: 0.15, mind: 'cunning',
    abilities: ['fan', 'venom'] },
  'black_wind_demon': { name: 'Black Wind Demon', role: 'Boss', side: 'demon', boss: true, hp: 300, str: 27, mag: 22, def: 14, spi: 12, spd: 11, move: 4, crit: 0.15, mind: 'proud',
    abilities: ['spear', 'blackwind'], enrage: { below: 0.5, summons: ['wolf_demon', 'wolf_demon'] } },

  // Yellow Wind Ridge. skin: the first time it would fall, it leaves an empty skin and gets away with this share of its health.
  weasel_scout: { name: 'Weasel Scout', role: 'Minion', side: 'demon', hp: 40, str: 20, mag: 6, def: 8, spi: 9, spd: 12, move: 4, crit: 0.1, mind: 'sniper',
    abilities: ['javelin'] },
  tiger_soldier: { name: 'Tiger Soldier', role: 'Minion', side: 'demon', hp: 54, str: 23, mag: 5, def: 11, spi: 9, spd: 10, move: 4, crit: 0.1, mind: 'pack',
    abilities: ['cleaver'] },
  tiger_vanguard: { name: 'Tiger Vanguard', role: 'Lieutenant', side: 'demon', hp: 105, str: 25, mag: 10, def: 12, spi: 11, spd: 12, move: 5, crit: 0.15, mind: 'pack', skin: 0.5,
    abilities: ['twinsabres', 'pounce'] },
  yellow_wind_demon: { name: 'Yellow Wind Demon', role: 'Boss', side: 'demon', boss: true, hp: 300, str: 27, mag: 26, def: 14, spi: 15, spd: 12, move: 4, crit: 0.15, mind: 'proud',
    abilities: ['trident', 'samadhi'], enrage: { below: 0.5, summons: ['weasel_scout', 'weasel_scout'] } },
  // White Tiger Ridge. A sample: stats are a first guess, and the special rules in the Act 3 write-up aren't built.
  skeleton_soldier: { name: 'Skeleton Soldier', role: 'Minion', side: 'demon', hp: 52, str: 26, mag: 4, def: 13, spi: 7, spd: 9, move: 4, crit: 0.1, mind: 'pack', abilities: ['cleaver'] },
  skeleton_archer: { name: 'Skeleton Archer', role: 'Minion', side: 'demon', hp: 40, str: 24, mag: 4, def: 8, spi: 8, spd: 11, move: 4, crit: 0.15, mind: 'sniper', abilities: ['javelin'] },
  hungry_ghost: { name: 'Hungry Ghost', role: 'Minion', side: 'demon', hp: 46, str: 8, mag: 25, def: 7, spi: 14, spd: 12, move: 5, crit: 0.1, mind: 'cunning', abilities: ['spit'] },
  bone_general: { name: 'Bone General', role: 'Lieutenant', side: 'demon', hp: 130, str: 28, mag: 8, def: 16, spi: 11, spd: 8, move: 4, crit: 0.15, mind: 'pack', abilities: ['twinsabres', 'pounce'] },
  white_bone_demon: { name: 'White Bone Demon', role: 'Boss', side: 'demon', boss: true, hp: 330, str: 22, mag: 30, def: 13, spi: 17, spd: 13, move: 5, crit: 0.15, mind: 'proud', abilities: ['trident', 'venom'] },
  village_girl: { name: 'Village Girl', role: 'Disguise', side: 'demon', hp: 60, str: 8, mag: 20, def: 8, spi: 12, spd: 12, move: 4, crit: 0.1, mind: 'cunning', abilities: ['fan'] },
  old_mother: { name: 'Old Mother', role: 'Disguise', side: 'demon', hp: 60, str: 8, mag: 22, def: 8, spi: 12, spd: 10, move: 3, crit: 0.1, mind: 'cunning', abilities: ['fan'] },
  old_father: { name: 'Old Father', role: 'Disguise', side: 'demon', hp: 60, str: 8, mag: 24, def: 9, spi: 13, spd: 9, move: 3, crit: 0.1, mind: 'cunning', abilities: ['fan'] },
  // guest: fights beside the heroes, but the game decides what it does. It has no gear, levels or items.
  lingji: { name: 'Bodhisattva Lingji', role: 'Guest', side: 'hero', guest: true, hp: 90, str: 8, mag: 20, def: 12, spi: 16, spd: 10, move: 4, crit: 0.1,
    abilities: ['dragonstaff', 'dew', 'stillpearl', 'sumeru'] },
};

// Loot lies on a hex until a hero walks over it. Chests are hidden at random when a battle starts,
// and demons sometimes drop a pouch. The numbers after each find are its odds. treasure is a piece of gear, and wonder a one-use treasure.
export const CHESTS = 9;
export const DROP_CHANCE = 0.3;
export const LOOT = {
  chest: { name: 'Chest', odds: {
    treasure: 35, wonder: 5, red_elixir: 9, peach: 8, tea: 4, tiger_wine: 4, turtle_soup: 4, incense: 2, viper_jar: 2, mud_jar: 2,
    common_scroll: 5, uncommon_scroll: 4, rare_scroll: 3, epic_scroll: 2, heavenly_scroll: 1,
    blood_scroll: 3, gate_scroll: 3, mountain_scroll: 2, ghost_scroll: 1.5, bone_scroll: 0.5 } },
  pouch: { name: 'Pouch', odds: {
    treasure: 20, wonder: 2, red_elixir: 20, peach: 8, tea: 8, tiger_wine: 6, turtle_soup: 6, incense: 4, viper_jar: 4, mud_jar: 4,
    common_scroll: 4, uncommon_scroll: 3, rare_scroll: 2, epic_scroll: 1.3, heavenly_scroll: 0.7,
    blood_scroll: 2.2, gate_scroll: 2, mountain_scroll: 1.5, ghost_scroll: 0.9, bone_scroll: 0.4 } },
};

// Scrolls strengthen a hero's weapon for good, if they work. A rarer one is likelier to work, and adds more.
// One that fails is used up, and the weapon is unharmed.
// A cursed scroll adds more, but its curse stays with the weapon too. Each curse can be on a weapon only once.
// stats: what the curse takes away. drain: health lost at the start of each turn. healing: the share of healing that still works.
export const SCROLL_CHANCE = { common: 0.1, uncommon: 0.25, rare: 0.4, epic: 0.6, heavenly: 0.75 };
export const SCROLLS = {
  common_scroll: { name: 'Common Weapon Scroll', rarity: 'common', amount: 2, desc: 'Careful, ordinary handwriting.' },
  uncommon_scroll: { name: 'Uncommon Weapon Scroll', rarity: 'uncommon', amount: 3, desc: 'The ink is still arguing with itself.' },
  rare_scroll: { name: 'Rare Weapon Scroll', rarity: 'rare', amount: 4, desc: 'Read it aloud, and stand well clear.' },
  epic_scroll: { name: 'Epic Weapon Scroll', rarity: 'epic', amount: 6, desc: 'It hums, and it does not always like the reader.' },
  heavenly_scroll: { name: 'Heavenly Weapon Scroll', rarity: 'heavenly', amount: 9, desc: 'Written by someone who has never had to try twice.' },
  blood_scroll: { name: 'Blood Oath Scroll', rarity: 'common', amount: 4, desc: 'Sign at the bottom. No, not with ink.',
    curse: { words: '-10 maximum health', stats: { hp: -10 } } },
  gate_scroll: { name: 'Open Gate Scroll', rarity: 'uncommon', amount: 5, desc: 'All attack. It says nothing at all about ducking.',
    curse: { words: '-3 Defence and -3 Spirit', stats: { def: -3, spi: -3 } } },
  mountain_scroll: { name: 'Five Elements Scroll', rarity: 'rare', amount: 7, desc: 'As heavy as the mountain that held Monkey King for five hundred years.',
    curse: { words: '-1 Move', stats: { move: -1 } } },
  ghost_scroll: { name: 'Hungry Ghost Scroll', rarity: 'epic', amount: 9, desc: 'Something in it has not eaten for a very long time.',
    curse: { words: 'lose 5 health at the start of each turn in a fight, though never the last point', drain: 5 } },
  bone_scroll: { name: 'White Bone Scroll', rarity: 'heavenly', amount: 13, desc: 'She wrote it herself, with a finger. Not her own.',
    curse: { words: 'healing works only half as well on this hero', healing: 0.5 } },
};

// Each hero has their own merit, and spends it on skills, which are in skills.js.
// Merit comes from levelling up, one for each level, and levels come from experience.
export const STARTING_MERIT = 1;
export const EXPERIENCE = {
  demon: { Minion: 10, Lieutenant: 30, Boss: 100 }, // to every hero still standing
  lastBlow: 10, // more, to whoever landed it
  help: 6, // for each teammate healed, cured, shielded, strengthened or raised, and each demon weakened
  camp: 25, // to every hero, fallen or not
  stage: 100, // the same, for winning the battle
};
export const HELPS = 3; // how often the same help to the same unit counts in one fight, for half as much each time
// Each level takes more than the last, and by more each time: 45, 80, 125, 180, 245 and so on.
export const toNextLevel = (level) => 20 + 20 * level + 5 * level ** 2;

// What everything costs in gold at the tavern, which isn't built yet. Selling brings SELL_SHARE of it. See prices.js.
export const SELL_SHARE = 0.5;
export const PRICES = {
  gear: { common: 60, uncommon: 110, rare: 200, epic: 360, heavenly: 640 },
  scroll: { common: 20, uncommon: 50, rare: 110, epic: 240, heavenly: 440 },
  cursed: { common: 30, uncommon: 60, rare: 130, epic: 260, heavenly: 480 },
  consumable: { red_elixir: 24, tea: 20, mud_jar: 26, tiger_wine: 50, turtle_soup: 44, incense: 80, viper_jar: 90, peach: 130 },
  wonder: { rare: 300, epic: 480, heavenly: 800 },
};

// The party shares its gold. It is for the tavern, which isn't built yet. Beaten demons pay nothing themselves, since they drop pouches.
export const GOLD = {
  camp: 30, stage: 100,
  chest: [25, 45], pouch: [6, 14], // the least and the most, on top of whatever else is inside
};

export const HEROES = ['monkey_king', 'tripitaka', 'pigsy', 'white_dragon_horse', 'sandy'];

// What each kind of ground does. walk: can be stood on, with cost the movement it takes to enter.
// sight: false stops ranged attacks. turn: what happens to a hero who starts a turn there.
// burn: what anyone loses by stopping there, and again for each turn started there. inflict: the status that comes with it.
// into: how the hint names it when a demon is about to be put there.
export const GROUND = {
  '.': { walk: true },
  '=': { walk: true, name: 'Bridge', desc: 'The only way across, so a good place to hold.' },
  ',': { walk: true, cost: 2, name: 'Rubble', desc: 'Takes 2 movement to climb over.' },
  m: { walk: true, turn: 8, name: 'Healing lotus', desc: 'A hero who starts a turn here recovers 8 health.' },
  v: { walk: true, turn: -6, name: 'Black wind', desc: 'A hero who starts a turn here loses 6 health. Demons are used to it.' },
  l: { walk: true, burn: 20, name: 'Burning coals', into: 'on the coals', desc: 'Burns anyone who stops here or starts a turn here for 20 health, heroes and demons alike.' },
  '~': { name: 'Lava stream', desc: "Can't be crossed on foot, but you can attack over it." },
  o: { name: 'Chasm', desc: "Can't be crossed on foot, but you can attack over it." },
  '#': { sight: false },
  '^': { sight: false },
  I: { sight: false },
  b: { sight: false },
  f: { sight: false },
  ' ': {},
  // Yellow Wind Ridge.
  L: { name: 'Far cliff', desc: "Nobody can climb up there, but you can attack over it." },
  p: { sight: false },
  T: { sight: false },
  q: { walk: true, cost: 2, burn: 8, inflict: { type: 'slow', turns: 2 }, name: 'Quicksand', into: 'in the quicksand', desc: 'Whoever stops here or starts a turn here sinks: 8 damage, and half speed for 2 turns. Heroes and demons alike.' },
  k: { walk: true, burn: 16, name: 'Cactus', into: 'on the cactus', desc: 'Pricks whoever stops here or starts a turn here for 16 damage, heroes and demons alike.' },
  // White Tiger Ridge. A sample: these say what they will do, but the rules for x, r and g aren't built yet.
  d: { sight: false },
  R: { sight: false },
  G: { sight: false },
  n: { sight: false },
  S: { sight: false },
  x: { walk: true, name: 'Brittle bone', desc: 'Cracks under the first one to stop here. It breaks under the second.' },
  r: { walk: true, name: 'Red spider lilies', desc: 'Whoever stands here deals 25% more damage, and can\'t be healed.' },
  g: { walk: true, name: 'Grave mist', desc: 'Whoever stands here can only be aimed at from the next hex.' },
  s: { walk: true, burn: 4, inflict: { type: 'poison', turns: 3 }, name: 'Scorpion nest', into: 'in the scorpion nest', desc: 'Whoever stops here or starts a turn here is stung: 4 damage, and poison for 3 turns. Heroes and demons alike.' },
};

// The cave as it looks on screen. Each hex is a letter for its ground and a number for its height, and
// units can step up or down one height at a time. A hex touches the ones directly above and below it
// (two lines away) and the four diagonal ones. Blank space is empty darkness.
// # cave wall   ^ stalagmite   I pillar   b brazier   f furnace   and the ground listed above
// Healing lotuses (m) lie where a fight happens, one for each camp. A test checks it.
const CAVE = [
  '                                                        #7',
  '                                              #8  #7  #8  #8  #9',
  '                                            #7  #7  .6  .6  #9  #8  #8  #7',
  '                                          #8  .6  .6  .7  f7  .6  #8  #7  #8',
  '                                        #8  .6  ^6  b7  .7  .7  b6  .6  .6',
  '                                      #7  .6  m6  .6  .7  .7  .6  .6  .6',
  '                                        .6  .6  .6  .7  l7  l7  v6  I6  .6',
  '                                          .6  I6  .6  .7  .7  .6  .6  .6',
  '                                #6  #7      .6  .6  .6  .6  .6  .6  .6',
  '                                  #7  .5      .6  .6  l6  l6  l6  .6',
  '                            #6  .5  b5  .5  .5  .6                  .6',
  '                          #6  .5  .5  .5  .5  .6  .6          .3  .5      #6',
  '                    #5  #7  .5  .5  .5  l5  .5  .6          .3      .5  #5  #5',
  '          #7  #6  #6  #7  .5  .5  ^5  .5  .5  ,5  .5  .3  .3  .3  .3  .4  .3  #5',
  '        #6  #7  .4  .4      .5  .5  .5  l5  ^5  .5  b3  .3  .3  .3  ,3  ^3  .3',
  '          .4  .4  .4  .4  v4  .5  .5  .5  .5  .5  v3  .3  o3  .3  o3  .3  .3',
  '    #7  .5  .4  .4  .4  .4  .4  .5  .5  .5  .4  .3  .3  o3  o3  o3  .3  .3  .4  #7',
  '      .5  .5  .4  .4  .4  .4  .4  .5  .5  .5  .4  .3  ^3  o3  =3  o3  .3  .3  .4  #6',
  '        .5  .4  .4  ^4  .4  .4          .4  .5  .3  .3  .3  o3  o3  .3  .3  I3  .3',
  '      .4  .4  ,4  .4  .4  .4              .4  .3  m3  ,3  o3  .3  o3  v3  .3  .3',
  '            .4  .4  .4  .4  .4                  .3  .3  .3  l3  .3  ^3  .3',
  '          .4  .4  .4  .4          #3              .3  .3  .3  .3  .3  .3  .3',
  '            .4                  #3  .1  .1  .1  m1  v2  .3  l3  .3      .2  .2      #3',
  '          .2              .1  #2  ~1  .1  I1  .1  .1  .2              .2  .2  .2  .2  #3',
  '    #3  .1  .1  .1  .1  .1  .1  ~1  ~1  .1  .1  .1  .1  .1  .1  .2  .2  .2  .2  .2  .2',
  '  #2      .1  .1  .1  ,1  .1  ~1  .1  .1  .1  .2  .1  ,1  .1      .2  .2  l2  .2  .2',
  '    .1  .1  .1  ^1  .1  .1  .1  .1  .1  .1  .1  ^1  .1  .1  .1  m2  .2  ,2  l2  b3  .2  #5',
  '      .1  .1  .1  .1  .1  .1  =1  .1  ,1  .1  .1  .1  .1  .1  .2  .2  .2  .2  .3  .3  .2',
  '    .1  .1  .1  .1  .1  .1  .1  ~1  .1  .1  l2  .1  .1  .1  .1  .2  ^2  .2  ^2  .3  .2',
  '      .1  .1  ^1  .1  .1  .1  m1  ~1  .1  ^2  .2  ,1  .1  ^1  .1  .2  .2  .2  .2',
  '    .1  .1  b1  .1  .1  .1  .1  =1  .1  .1  .2  .1  .1  v1  .1      .2  .2  .2',
  '      .1  .1  .1  .1  .1  .1  ~1  .1  .1  .1  .1  .1  .1',
  '                .1  .1  .1  #2  #2              .1',
  '              .1      .1      #2',
];

const { map, heights, spot } = layout(CAVE);
export const MAP = map;
export const HEIGHTS = heights;

export const HERO_START = {
  monkey_king: spot(7, 27),
  pigsy: spot(8, 28),
  sandy: spot(6, 28),
  white_dragon_horse: spot(5, 27),
  tripitaka: spot(4, 28),
};

// The cave is dark until a hero has been within SEE hexes.
export const SEE = 8;

// Where the demons wait. They notice the party when a hero comes within SIGHT steps of anyone in the camp.
// found: the gear left behind when it is beaten. wonder: it guards a one-use treasure too. seal: its leader holds the black wind shut across
// the way to the throne.
export const SIGHT = 6;
// Before a fight, heroes may be placed this many steps from the party and no closer than this to a demon.
export const PLACE_STEPS = 2;
export const PLACE_GAP = 3;
export const CAMP_FINDS = 1; // gear from the pool, on top of what the camp guards
// Every camp also gives one random reward. How rare it is comes first, with the odds in RARITY (gear.js), then
// what kind of thing it is, with these odds. A kind that has nothing of that rarity is out of the running.
export const CAMP_REWARD = { gear: 50, scroll: 20, consumable: 30, wonder: 25 };
export const CAMP_GROWTH = { hp: 0.25, power: 4 }; // added for each camp already beaten
export const CAMPS = [
  { id: 'gate', name: 'The gate guards', found: 'wolf_fang', units: [['wolf_demon', spot(19, 25)], ['wolf_demon', spot(20, 28)], ['wolf_demon', spot(19, 31)], ['snake_demon', spot(23, 27)]] },
  { id: 'nest', name: 'The snake nest', found: 'snakeskin_boots', wonder: true, optional: true, units: [['snake_demon', spot(39, 25)], ['snake_demon', spot(37, 27)], ['wolf_demon', spot(36, 24)]] },
  { id: 'taoist', name: 'The Grey Wolf Taoist', found: 'elixir_gourd', seal: true, units: [['grey_wolf_taoist', spot(31, 21)], ['wolf_demon', spot(28, 20)], ['wolf_demon', spot(28, 22)], ['snake_demon', spot(33, 21)]] },
  { id: 'scholar', name: 'The White Snake Scholar', found: 'scholars_fan', seal: true, units: [['white_snake_scholar', spot(19, 13)], ['snake_demon', spot(21, 11)], ['wolf_demon', spot(18, 16)], ['wolf_demon', spot(21, 15)]] },
  { id: 'throne', name: 'The Black Wind Demon', boss: true, units: [['black_wind_demon', spot(29, 5)], ['wolf_demon', spot(26, 8)], ['wolf_demon', spot(32, 8)], ['snake_demon', spot(27, 7)], ['snake_demon', spot(31, 7)]] },
];

// A wall of black wind stands on these hexes until every leader with a seal is beaten.
export const BARRIER = [spot(22, 8), spot(23, 9), spot(23, 11), spot(24, 12), spot(25, 11), spot(33, 9), spot(34, 10)];

// The hero whose class an item suits, as in "Pigsy (Tank)".
export const heroFor = (role) => HEROES.find((id) => UNITS[id].role === role);
export const suits = (role) => `${UNITS[heroFor(role)].name} (${role})`;

// The wind on Yellow Wind Ridge. every: how much time passes between gusts, where 100 is one turn at speed 10.
// push and great: how many hexes an ordinary gust and a great one carry anyone without a rock behind them.
// fall: what clinging to the edge costs whoever is too big to be blown off it. drop: damage for each level fallen.
// back: what attacks along the wind gain.
export const WIND = { every: 230, warning: 110, calm: 330, push: 2, great: 4, sting: 10, fall: 20, drop: 8, back: 0.15 };
