// Everything about the battle that you might want to tune: heroes, demons, abilities, map, demon camps.

// Damage = (Strength or Magic) + power - (Defence or Spirit), then flanking, high ground and critical hits.
export const CRIT_MULTIPLIER = 1.5;
export const FLANK_MULTIPLIER = 1.25;
export const BEHIND_MULTIPLIER = 1.5;
export const HIGH_GROUND_MULTIPLIER = 1.15;
export const REVIVE_FRACTION = 0.5;
export const REGROUP_FRACTION = 0.4;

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
    desc: 'A shield of water that soaks up damage.',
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

// What anyone can do instead of attacking or using an ability. Like those, each one ends the turn.
export const REST_FRACTION = 0.2;
export const BASICS = {
  again: { name: 'Move again', key: 'Q', sfx: 'step', desc: 'Move a second time instead of attacking.',
    use: 'You need to cross the cave, or get someone out of danger.' },
  rest: { name: 'Rest', key: 'R', sfx: 'heal', desc: 'Recover a fifth of full health, and shake off poison and slowness.',
    use: 'A hero is hurt and nobody can heal them.' },
  fortify: { name: 'Fortify', key: 'F', sfx: 'hit-light', desc: '+8 Defence and Spirit until the end of your next turn.',
    use: 'Demons are about to reach you, or you are holding a narrow spot.' },
};

// The id is also the unit's name in art/manifest.json.
export const UNITS = {
  'monkey_king': { name: 'Monkey King', role: 'Fighter', side: 'hero', hp: 92, str: 18, mag: 14, def: 12, spi: 9, spd: 14, move: 5, crit: 0.25,
    abilities: ['staff', 'sweep', 'somersault', 'clone'] },
  tripitaka: { name: 'Tripitaka', role: 'Healer', side: 'hero', hp: 66, str: 6, mag: 16, def: 8, spi: 13, spd: 10, move: 4, crit: 0.1,
    abilities: ['sutra', 'heal', 'binding'] },
  pigsy: { name: 'Pigsy', role: 'Tank', side: 'hero', hp: 110, str: 16, mag: 8, def: 16, spi: 11, spd: 8, move: 4, crit: 0.15,
    abilities: ['rake', 'charge', 'boast'] },
  'white_dragon_horse': { name: 'White Dragon Horse', role: 'Mage', side: 'hero', hp: 72, str: 10, mag: 19, def: 9, spi: 14, spd: 10, move: 5, crit: 0.15,
    abilities: ['water', 'dragonfire'] },
  sandy: { name: 'Sandy', role: 'Support', side: 'hero', hp: 96, str: 15, mag: 14, def: 10, spi: 13, spd: 9, move: 4, crit: 0.15,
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

// Weapons belong to one hero. Treasures can be worn by anyone, two each.
// Heroes' stats above are without their items.
export const ITEMS = {
  golden_staff: { name: 'As-You-Will Golden Staff', kind: 'weapon', stats: { str: 6 }, desc: 'The pillar that once measured the sea.' },
  nine_ring_staff: { name: 'Nine-Ring Staff', kind: 'weapon', stats: { mag: 4 }, desc: 'A gift from Guanyin. Its rings warn off evil.' },
  nine_tooth_rake: { name: 'Nine-Tooth Rake', kind: 'weapon', stats: { str: 5 }, desc: 'Forged in Heaven, now mostly smells of supper.' },
  dragon_pearl: { name: 'Dragon Pearl', kind: 'weapon', stats: { mag: 5 }, desc: "The Dragon Prince's own power, held under the tongue." },
  crescent_spade: { name: 'Crescent Spade', kind: 'weapon', stats: { str: 4 }, desc: 'A long staff with a moon-shaped blade.' },

  golden_fillet: { name: 'Golden Fillet', kind: 'treasure', stats: { spi: 3 }, desc: 'It tightens when Tripitaka prays. It does focus the mind.' },
  rosary: { name: 'Sandalwood Rosary', kind: 'treasure', stats: { spi: 3 }, desc: 'Worn smooth by a thousand li of prayer.' },
  belly_sash: { name: 'Iron Belly Sash', kind: 'treasure', stats: { hp: 14 }, desc: 'Holds everything in.' },
  jade_bridle: { name: 'Jade Bridle', kind: 'treasure', stats: { spd: 1 }, desc: 'Light as river mist.' },
  skull_necklace: { name: 'Skull Necklace', kind: 'treasure', stats: { def: 3 }, desc: 'Nine reminders of who Sandy used to be.' },

  wolf_fang: { name: 'Wolf-Fang Charm', kind: 'treasure', stats: { str: 3 }, desc: 'Taken from the gate guards.' },
  elixir_gourd: { name: "Taoist's Elixir Gourd", kind: 'treasure', stats: { hp: 15, mag: 2 }, desc: 'Still half full.' },
  snakeskin_boots: { name: 'Snakeskin Boots', kind: 'treasure', stats: { spd: 2 }, desc: 'The Scholar will not be needing these.' },
  scholars_fan: { name: "Scholar's Fan", kind: 'treasure', stats: { mag: 2, spi: 2 }, desc: 'One wave of it clears a room, or an argument.' },

  // Only found in chests and dropped by demons.
  tiger_sash: { name: 'Tiger-Skin Sash', kind: 'treasure', stats: { def: 3, str: 1 }, desc: 'Still smells of tiger.' },
  cloud_boots: { name: 'Cloud-Silk Boots', kind: 'treasure', stats: { move: 1 }, desc: 'Each step lands a little further than it should.' },
  bronze_mirror: { name: 'Demon-Showing Mirror', kind: 'treasure', stats: { spi: 4 }, desc: 'Demons do not care for what they see in it.' },
  lucky_coin: { name: 'Temple Coin', kind: 'treasure', stats: { crit: 0.1 }, desc: 'It always lands the right way up.' },
  cinnabar_brush: { name: 'Cinnabar Brush', kind: 'treasure', stats: { mag: 3 }, desc: 'Writes charms that dry instantly.' },
  jade_amulet: { name: 'Jade Amulet', kind: 'treasure', stats: { hp: 18 }, desc: 'Warm to the touch.' },
  thunder_drum: { name: 'Thunder Drum', kind: 'treasure', stats: { str: 2, spd: 1 }, desc: 'Borrowed from the Lord of Thunder, who may want it back.' },
};
export const FINDABLE = ['tiger_sash', 'cloud_boots', 'bronze_mirror', 'lucky_coin', 'cinnabar_brush', 'jade_amulet', 'thunder_drum'];

// Loot lies on a hex until a hero walks over it. Chests are hidden at random when a battle starts,
// and demons sometimes drop a pouch. The numbers after each find are its odds.
export const CHESTS = 9;
export const DROP_CHANCE = 0.3;
export const LOOT = {
  chest: { name: 'Chest', odds: { treasure: 50, iron: 25, peach: 15, merit: 10 } },
  pouch: { name: 'Pouch', odds: { elixir: 50, merit: 30, treasure: 20 } },
};
export const FINDS = {
  iron: { name: 'Star Iron', amount: 2 }, // added to the finder's weapon
  peach: { name: 'Peach of Immortality', amount: 10 }, // more maximum health
  elixir: { name: 'Elixir', amount: 25 }, // health back
  merit: { name: 'Merit', amount: 1 },
};

export const STARTING_ITEMS = {
  monkey_king: ['golden_staff', 'golden_fillet'],
  tripitaka: ['nine_ring_staff', 'rosary'],
  pigsy: ['nine_tooth_rake', 'belly_sash'],
  white_dragon_horse: ['dragon_pearl', 'jade_bridle'],
  sandy: ['crescent_spade', 'skull_necklace'],
};

// Merit is shared by the party and spent on skills. Each skill costs 1.
export const STARTING_MERIT = 2;
export const MERIT_PER_CAMP = 3;

// Two paths for each hero. A skill needs the one before it on the same path.
// stats adds to the hero; ability adds to one of the hero's abilities (a minus cooldown is faster).
export const SKILLS = {
  monkey_king: [
    { name: 'Way of the Staff', skills: [
      { id: 'heavy_staff', name: 'Heavier Staff', desc: 'Golden Staff does 3 more damage.', ability: { staff: { power: 3 } } },
      { id: 'quick_sweep', name: 'Quick Sweep', desc: 'Staff Sweep recovers 1 turn sooner.', ability: { sweep: { cooldown: -1 } } },
      { id: 'fiery_eyes', name: 'Fiery Eyes', desc: '+15% chance of a critical hit.', stats: { crit: 0.15 } },
    ] },
    { name: 'Way of the Cloud', skills: [
      { id: 'cloud_step', name: 'Cloud Step', desc: 'Moves 1 hex further.', stats: { move: 1 } },
      { id: 'thunder_landing', name: 'Thunder Landing', desc: 'Cloud Somersault does 5 more damage.', ability: { somersault: { power: 5 } } },
      { id: 'many_hairs', name: 'Many Hairs', desc: 'Hair Clone recovers 2 turns sooner.', ability: { clone: { cooldown: -2 } } },
    ] },
  ],
  tripitaka: [
    { name: 'Path of Mercy', skills: [
      { id: 'deep_prayer', name: 'Deeper Prayer', desc: 'Healing Prayer restores 8 more health.', ability: { heal: { heal: 8 } } },
      { id: 'far_blessing', name: 'Far Blessing', desc: 'Healing Prayer reaches 2 hexes further.', ability: { heal: { range: 2 } } },
      { id: 'serenity', name: 'Serenity', desc: '+12 Health and +3 Spirit.', stats: { hp: 12, spi: 3 } },
    ] },
    { name: 'Path of Scripture', skills: [
      { id: 'bright_sutra', name: 'Brighter Sutra', desc: 'Sutra Light does 4 more damage.', ability: { sutra: { power: 4 } } },
      { id: 'firm_binding', name: 'Firm Binding', desc: 'Binding Sutra recovers 1 turn sooner.', ability: { binding: { cooldown: -1 } } },
      { id: 'swift_reading', name: 'Swift Reading', desc: '+2 Speed.', stats: { spd: 2 } },
    ] },
  ],
  pigsy: [
    { name: 'Path of Appetite', skills: [
      { id: 'thick_hide', name: 'Thick Hide', desc: '+3 Defence.', stats: { def: 3 } },
      { id: 'second_helping', name: 'Second Helping', desc: '+25 Health.', stats: { hp: 25 } },
      { id: 'louder_boast', name: 'Louder Boast', desc: "Marshal's Boast recovers 1 turn sooner.", ability: { boast: { cooldown: -1 } } },
    ] },
    { name: 'Path of the Marshal', skills: [
      { id: 'sharp_teeth', name: 'Sharpened Teeth', desc: 'Nine-Tooth Rake does 4 more damage.', ability: { rake: { power: 4 } } },
      { id: 'deep_furrow', name: 'Deeper Furrow', desc: 'Furrow the Earth does 8 more damage.', ability: { charge: { power: 8 } } },
      { id: 'heavenly_drill', name: 'Heavenly Drill', desc: '+2 Speed.', stats: { spd: 2 } },
    ] },
  ],
  white_dragon_horse: [
    { name: 'Path of the River', skills: [
      { id: 'strong_current', name: 'Strong Current', desc: 'Water Bolt does 4 more damage.', ability: { water: { power: 4 } } },
      { id: 'long_reach', name: 'Long Reach', desc: 'Water Bolt reaches 1 hex further.', ability: { water: { range: 1 } } },
      { id: 'swift_hooves', name: 'Swift Hooves', desc: 'Moves 1 hex further.', stats: { move: 1 } },
    ] },
    { name: 'Path of the Flame', skills: [
      { id: 'hot_flame', name: 'Hotter Flame', desc: 'Dragon Fire does 4 more damage.', ability: { dragonfire: { power: 4 } } },
      { id: 'deep_breath', name: 'Deep Breath', desc: 'Dragon Fire recovers 1 turn sooner.', ability: { dragonfire: { cooldown: -1 } } },
      { id: 'true_dragon', name: 'True Dragon', desc: '+4 Magic.', stats: { mag: 4 } },
    ] },
  ],
  sandy: [
    { name: 'Path of the River Guard', skills: [
      { id: 'deep_ward', name: 'Deeper Ward', desc: 'River Ward blocks 10 more damage.', ability: { ward: { shield: 10 } } },
      { id: 'flowing_ward', name: 'Flowing Ward', desc: 'River Ward recovers 1 turn sooner.', ability: { ward: { cooldown: -1 } } },
      { id: 'river_skin', name: 'River Skin', desc: '+3 Defence and +3 Spirit.', stats: { def: 3, spi: 3 } },
    ] },
    { name: 'Path of the Sands', skills: [
      { id: 'keen_crescent', name: 'Keen Crescent', desc: 'Crescent Spade does 4 more damage.', ability: { spade: { power: 4 } } },
      { id: 'grinding_sand', name: 'Grinding Sand', desc: 'Flowing Sand does 6 more damage.', ability: { quicksand: { power: 6 } } },
      { id: 'shifting_dunes', name: 'Shifting Dunes', desc: 'Flowing Sand recovers 1 turn sooner.', ability: { quicksand: { cooldown: -1 } } },
    ] },
  ],
};

export const HEROES = ['monkey_king', 'tripitaka', 'pigsy', 'white_dragon_horse', 'sandy'];

// What each kind of ground does. walk: can be stood on, with cost the movement it takes to enter.
// sight: false stops ranged attacks. turn: what happens to a hero who starts a turn there.
export const GROUND = {
  '.': { walk: true },
  '=': { walk: true, name: 'Bridge', desc: 'The only way across, so a good place to hold.' },
  ',': { walk: true, cost: 2, name: 'Rubble', desc: 'Takes 2 movement to climb over.' },
  m: { walk: true, turn: 8, name: 'Glowing mushrooms', desc: 'A hero who starts a turn here recovers 8 health.' },
  v: { walk: true, turn: -6, name: 'Black wind', desc: 'A hero who starts a turn here loses 6 health. Demons are used to it.' },
  '~': { name: 'Stream', desc: "Can't be crossed on foot, but you can attack over it." },
  o: { name: 'Chasm', desc: "Can't be crossed on foot, but you can attack over it." },
  '#': { sight: false },
  '^': { sight: false },
  I: { sight: false },
  b: { sight: false },
  f: { sight: false },
  ' ': {},
};

// The cave as it looks on screen. Each hex is a letter for its ground and a number for its height, and
// units can step up or down one height at a time. A hex touches the ones directly above and below it
// (two lines away) and the four diagonal ones. Blank space is empty darkness.
// # cave wall   ^ stalagmite   I pillar   b brazier   f furnace   and the ground listed above
const CAVE = [
  '                                                        #7',
  '                                              #8  #7  #8  #8  #9',
  '                                            #7  #7  .6  .6  #9  #8  #8  #7',
  '                                          #8  .6  .6  .7  f7  .6  #8  #7  #8',
  '                                        #8  .6  ^6  b7  .7  .7  b6  .6  .6',
  '                                      #7  .6  .6  .6  .7  .7  .6  .6  .6',
  '                                        .6  .6  .6  .7  .7  .7  v6  I6  .6',
  '                                          .6  I6  .6  .7  .7  .6  .6  .6',
  '                                #6  #7      .6  .6  .6  .6  .6  .6  .6',
  '                                  #7  .5      .6  .6  .6  .6  .6  .6',
  '                            #6  .5  b5  m5  .5  .6                  .6',
  '                          #6  .5  .5  .5  .5  .6  .6          .3  .5      #6',
  '                    #5  #7  .5  .5  .5  .5  .5  .6          .3      .5  #5  #5',
  '          #7  #6  #6  #7  .5  .5  ^5  .5  .5  ,5  .5  .3  .3  .3  .3  .4  .3  #5',
  '        #6  #7  .4  .4      .5  .5  .5  .5  ^5  .5  b3  .3  .3  .3  ,3  ^3  .3',
  '          .4  .4  .4  .4  v4  .5  .5  .5  .5  .5  v3  .3  o3  .3  o3  .3  m3',
  '    #7  .5  .4  .4  .4  .4  .4  .5  .5  .5  .4  .3  .3  o3  o3  o3  .3  .3  .4  #7',
  '      .5  .5  .4  .4  .4  .4  .4  .5  .5  .5  .4  .3  ^3  o3  =3  o3  .3  .3  .4  #6',
  '        m5  .4  .4  ^4  .4  .4          .4  .5  .3  .3  .3  o3  o3  .3  .3  I3  .3',
  '      .4  .4  ,4  .4  .4  .4  ~4          .4  .3  .3  ,3  o3  .3  o3  v3  .3  .3',
  '            .4  .4  .4  .4  .4  ~3              .3  .3  .3  .3  .3  ^3  .3',
  '          .4  .4  .4  .4          ~2              .3  .3  .3  .3  .3  .3  .3',
  '            .4                      .1  .1  .1  .1  v2  .3  .3  .3      .2  .2      #3',
  '          .2              .1      ~1  .1  I1  .1  .1  .2              .2  .2  m2  .2  #3',
  '    #3  .1  .1  .1  .1  .1  .1  ~1  ~1  .1  .1  .1  .1  .1  .1  .2  .2  .2  .2  .2  .2',
  '  #2      .1  .1  .1  ,1  .1  ~1  .1  .1  .1  .2  .1  ,1  .1      .2  .2  .2  .2  .2',
  '    .1  .1  .1  ^1  .1  .1  .1  .1  .1  .1  .1  ^1  .1  .1  .1  .2  .2  ,2  .2  b3  .2  #5',
  '      .1  .1  .1  .1  .1  .1  =1  .1  ,1  .1  .1  .1  .1  .1  .2  .2  .2  .2  .3  .3  .2',
  '    .1  .1  .1  .1  .1  .1  .1  ~1  .1  .1  .2  .1  .1  .1  .1  .2  ^2  .2  ^2  .3  .2',
  '      .1  .1  ^1  .1  .1  .1  .1  ~1  .1  ^2  .2  ,1  .1  ^1  .1  .2  .2  .2  .2',
  '    .1  .1  b1  .1  .1  .1  .1  =1  .1  .1  .2  .1  .1  v1  .1      .2  .2  .2',
  '      .1  .1  .1  .1  .1  .1  ~1  .1  .1  .1  .1  .1  .1',
  '                .1  .1  m1  ~1                  .1',
  '              .1      .1  ~1',
];

// A place in the drawing: the line, counting from 0, and how many hex columns in (two letters each).
const places = CAVE.flatMap((line, row) => (line.match(/../g) ?? []).flatMap((cell, col) => (cell.trim() ? [{ cell, col, row }] : [])));
const firstC = Math.min(...places.map((p) => (p.row + p.col) / 2));
const firstR = Math.min(...places.map((p) => (p.row - p.col) / 2));
const spot = (col, row) => ({ c: (row + col) / 2 - firstC, r: (row - col) / 2 - firstR });

// The same cave as rows of { c, r } hexes, which is how the rules see it. See hex.js.
const across = Math.max(...places.map((p) => spot(p.col, p.row).c)) + 1;
const down = Math.max(...places.map((p) => spot(p.col, p.row).r)) + 1;
const layer = (blank, letter) => {
  const out = Array.from({ length: down }, () => Array(across).fill(blank));
  for (const p of places) out[spot(p.col, p.row).r][spot(p.col, p.row).c] = p.cell[letter];
  return out.map((l) => l.join(''));
};
export const MAP = layer(' ', 0);
export const HEIGHTS = layer('0', 1);

export const HERO_START = {
  monkey_king: spot(7, 27),
  pigsy: spot(8, 28),
  sandy: spot(6, 28),
  white_dragon_horse: spot(5, 27),
  tripitaka: spot(4, 28),
};

// Where the demons wait. A camp stays hidden until a hero comes within SIGHT steps of anyone in it.
// found: the treasure left behind when it is beaten. seal: its leader holds the black wind shut across
// the way to the throne. scene: the dialogue that plays when the camp is found.
export const SIGHT = 6;
export const CAMPS = [
  { id: 'gate', name: 'The gate guards', found: 'wolf_fang', units: [['wolf_demon', spot(19, 25)], ['wolf_demon', spot(20, 28)], ['wolf_demon', spot(19, 31)], ['snake_demon', spot(23, 27)]] },
  { id: 'nest', name: 'The snake nest', found: 'snakeskin_boots', optional: true, units: [['snake_demon', spot(39, 25)], ['snake_demon', spot(37, 27)], ['wolf_demon', spot(36, 24)]] },
  { id: 'taoist', name: 'The Grey Wolf Taoist', found: 'elixir_gourd', seal: true, scene: 'wave2', units: [['grey_wolf_taoist', spot(31, 21)], ['wolf_demon', spot(28, 20)], ['wolf_demon', spot(28, 22)], ['snake_demon', spot(33, 21)]] },
  { id: 'scholar', name: 'The White Snake Scholar', found: 'scholars_fan', seal: true, scene: 'wave3', units: [['white_snake_scholar', spot(19, 13)], ['snake_demon', spot(21, 11)], ['wolf_demon', spot(18, 16)], ['wolf_demon', spot(21, 15)]] },
  { id: 'throne', name: 'The Black Wind Demon', boss: true, scene: 'boss', units: [['black_wind_demon', spot(29, 5)], ['wolf_demon', spot(26, 8)], ['wolf_demon', spot(32, 8)], ['snake_demon', spot(27, 7)]] },
];

// A wall of black wind stands on these hexes until every leader with a seal is beaten.
export const BARRIER = [spot(22, 8), spot(23, 9), spot(23, 11), spot(24, 12), spot(25, 11), spot(33, 9), spot(34, 10)];
