// Everything about the battle that you might want to tune: heroes, demons, abilities, map, waves.

// Damage = (Strength or Magic) + power - (Defence or Spirit), then flanking, high ground and critical hits.
export const CRIT_MULTIPLIER = 1.5;
export const FLANK_MULTIPLIER = 1.25;
export const BEHIND_MULTIPLIER = 1.5;
export const HIGH_GROUND_MULTIPLIER = 1.15;
export const REVIVE_FRACTION = 0.5;
export const WAVE_HEAL_FRACTION = 0.2;

export const STATUS = {
  bind: { name: 'Bound', desc: "Can't move" },
  slow: { name: 'Slowed', desc: 'Half speed' },
  taunt: { name: 'Taunted', desc: 'Must attack Pigsy if it can' },
  guard: { name: 'Guarded', desc: '+8 Defence and Spirit' },
  frenzy: { name: 'Frenzied', desc: '+6 Strength and Magic' },
  poison: { name: 'Poisoned', desc: 'Loses 6 health each turn' },
};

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
    use: 'You want someone on the far side of a demon, so that your next attacks hit from behind.' },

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

  spade: { name: 'Crescent Spade', target: 'enemy', range: 1, stat: 'str', power: 8, anim: 'attack', sfx: 'hit-light',
    desc: 'A cut from the crescent blade.',
    use: 'You want steady damage every turn.' },
  ward: { name: 'River Ward', target: 'ally', range: 3, shield: 24, cooldown: 2, anim: 'ability', sfx: 'heal',
    desc: 'A shield of water that soaks up 24 damage.',
    use: 'A hero is about to be attacked. Use it before the damage, not after.' },
  quicksand: { name: 'Flowing Sand', target: 'enemy', range: 3, radius: 1, hits: 'enemy', stat: 'mag', power: 2, effect: { type: 'slow', turns: 2 }, cooldown: 3, anim: 'ability', sfx: 'magic',
    desc: 'Slows the target and every demon beside it for 2 turns.',
    use: 'You want the demons to act half as often, above all the boss.' },

  bite: { name: 'Bite', target: 'enemy', range: 1, stat: 'str', power: 5, anim: 'attack', sfx: 'hit-light', desc: '' },
  spit: { name: 'Venom Spit', target: 'enemy', range: 3, stat: 'mag', power: 5, anim: 'attack', sfx: 'magic', desc: '' },
  cinder: { name: 'Cinder Talisman', target: 'enemy', range: 4, stat: 'mag', power: 7, anim: 'attack', sfx: 'fire', desc: '' },
  elixir: { name: 'Elixir of Frenzy', target: 'ally', range: 4, heal: 8, effect: { type: 'frenzy', turns: 2 }, cooldown: 2, anim: 'ability', sfx: 'magic', desc: '' },
  fan: { name: 'Bone Fan', target: 'enemy', range: 2, stat: 'mag', power: 8, anim: 'attack', sfx: 'hit-light', desc: '' },
  venom: { name: 'White Snake Coil', target: 'enemy', range: 3, stat: 'mag', power: 4, effects: [{ type: 'bind', turns: 1 }, { type: 'poison', turns: 2 }], cooldown: 2, anim: 'ability', sfx: 'magic', desc: '' },
  spear: { name: 'Black-Tassel Spear', target: 'enemy', range: 2, stat: 'str', power: 10, anim: 'attack', sfx: 'hit-heavy', desc: '' },
  blackwind: { name: 'Black Wind', target: 'self', radius: 2, hits: 'enemy', range: 0, stat: 'mag', power: 9, effect: { type: 'slow', turns: 1 }, cooldown: 2, anim: 'ability', sfx: 'wind', desc: '' },
};

// The id is also the unit's name in art/manifest.json.
export const UNITS = {
  'monkey_king': { name: 'Monkey King', role: 'Fighter', side: 'hero', hp: 92, str: 24, mag: 14, def: 12, spi: 12, spd: 14, move: 5, crit: 0.25,
    abilities: ['staff', 'sweep', 'somersault', 'clone'] },
  tripitaka: { name: 'Tripitaka', role: 'Healer', side: 'hero', hp: 66, str: 6, mag: 20, def: 8, spi: 16, spd: 10, move: 4, crit: 0.1,
    abilities: ['sutra', 'heal', 'binding'] },
  pigsy: { name: 'Pigsy', role: 'Tank', side: 'hero', hp: 124, str: 21, mag: 8, def: 16, spi: 11, spd: 8, move: 4, crit: 0.15,
    abilities: ['rake', 'charge', 'boast'] },
  'white_dragon_horse': { name: 'White Dragon Horse', role: 'Mage', side: 'hero', hp: 72, str: 10, mag: 24, def: 9, spi: 14, spd: 11, move: 5, crit: 0.15,
    abilities: ['water', 'dragonfire'] },
  sandy: { name: 'Sandy', role: 'Support', side: 'hero', hp: 96, str: 19, mag: 14, def: 13, spi: 13, spd: 9, move: 4, crit: 0.15,
    abilities: ['spade', 'ward', 'quicksand'] },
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
};

export const HEROES = ['monkey_king', 'tripitaka', 'pigsy', 'white_dragon_horse', 'sandy'];

// The map is a diamond. The first letter of the first row is the back corner, rows run down to the
// left, and letters within a row run down to the right.
// . floor   ~ water (blocks movement only)
// These block movement and sight: # cave wall   ^ stalagmite   I pillar   b brazier   f furnace
export const MAP = [
  '#############',
  '#f..b...I....',
  '#............',
  '#..........^.',
  '#b...........',
  '#.......~~...',
  '#..^...~~~...',
  '#......~.....',
  '#I....^......',
  '#.........^..',
  '#...^........',
  '#..........^.',
];

// How high each hex stands. Units can step up or down one level at a time.
export const HEIGHTS = [
  '7766665565555',
  '6444321112222',
  '7444321111222',
  '6444221001112',
  '6332211000011',
  '6222110000000',
  '5111100000000',
  '5110000000000',
  '5211000000000',
  '5221000000000',
  '5321100000000',
  '5322100000000',
];

export const HERO_START = {
  monkey_king: { c: 8, r: 8 },
  pigsy: { c: 6, r: 9 },
  sandy: { c: 10, r: 7 },
  white_dragon_horse: { c: 11, r: 9 },
  tripitaka: { c: 8, r: 10 },
};

export const WAVES = [
  { name: 'The gate guards', units: [['wolf_demon', 3, 5], ['wolf_demon', 5, 3], ['wolf_demon', 4, 4], ['snake_demon', 3, 2]] },
  { name: 'The Grey Wolf Taoist', units: [['grey_wolf_taoist', 3, 3], ['wolf_demon', 3, 5], ['wolf_demon', 6, 3], ['snake_demon', 4, 2]] },
  { name: 'The White Snake Scholar', units: [['white_snake_scholar', 3, 2], ['snake_demon', 2, 4], ['snake_demon', 4, 2], ['wolf_demon', 4, 5], ['wolf_demon', 5, 4]] },
  { name: 'The Black Wind Demon', boss: true, units: [['black_wind_demon', 2, 2], ['wolf_demon', 3, 4], ['wolf_demon', 5, 2]] },
];
