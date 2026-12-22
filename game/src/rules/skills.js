// Each hero's skill web. Four paths grow out from the middle, and side skills join each path to the next.
//
// Slots on a path, from the middle out:     5   6    two masteries, of which a hero can only ever take one
//                                            \ /
//                                             4     a great skill, reached from either 2 or 3
//                                            / \
//                                           2   3   side skills join 3 to 2 on the next path round
//                                            \ /
//                                             1     joined to the middle
//
// A skill is [name, what it does]. What it can do:
//   a stat           str, mag, def, spi, spd, move, crit, hp
//   an ability's id  { power, range, cooldown, radius, heal, shield } added to it, or { also: 'slow' } to cause a status
//   teach            a new ability
//   a perk           see PERKS
import { ABILITIES, STATUS } from './data.js';

const pc = (v) => `${Math.round(v * 100)}%`;

// What each perk means to the player. The rules for them are in battle.js.
export const PERKS = {
  lifesteal: (v) => `Recovers ${pc(v)} of the damage dealt.`,
  counter: (v) => `Strikes back at anyone who hits from the next hex, for ${pc(v)} damage.`,
  thorns: (v) => `Anyone who hits from the next hex takes ${v} damage.`,
  execute: (v) => `Does ${pc(v)} more damage to demons at half health or less.`,
  opener: (v) => `Does ${pc(v)} more damage to demons at full health.`,
  splash: (v) => `The first attack also hits demons beside the target, for ${pc(v)} damage.`,
  killheal: (v) => `Recovers ${v} health for each demon beaten.`,
  tempo: (v) => `After beating a demon, the next turn comes ${pc(v)} sooner.`,
  regen: (v) => `Recovers ${v} health at the start of each turn.`,
  height: (v) => `Striking from high ground does another ${pc(v)} more damage.`,
  flanks: (v) => `Flanking and hitting from behind do another ${pc(v)} more damage.`,
  critpower: (v) => `Critical hits do another ${pc(v)} more damage.`,
  laststand: () => 'Once in each fight, a blow that should fell this hero leaves them with 1 health.',
  slip: () => 'Walks past demons without being stopped, and over rubble at full speed.',
  screen: (v) => `Starts each fight behind a shield that blocks ${v} damage.`,
  lifeflask: (v) => `Once in each fight, at a third of full health or less, drinks itself and recovers ${v} health.`,
  spiritflask: (v) => `${v === 1 ? 'Once' : 'Twice'} in each fight, an ability that needs turns to recover is ready again at once.`,
  aura: (v) => `Heroes in the next hex have +${v} Defence and Spirit.`,
};

const WEBS = {
  monkey_king: {
    paths: [
      ['The Iron Staff', [
        ['Heavier Staff', { staff: { power: 3 } }],
        ['Wide Arc', { sweep: { power: 4 } }],
        ['Thrown Staff', { teach: 'skythrow' }],
        ['Sea-Pillar Swing', { splash: 0.5 }],
        ['It Grows as I Will', { staff: { range: 1 }, str: 2 }],
        ['Pillar of Heaven', { staff: { power: 8 }, sweep: { radius: 1 } }]]],
      ['Seventy-Two Changes', [
        ['Loose Hair', { clone: { cooldown: -1 } }],
        ['Fixing Spell', { teach: 'fixing' }],
        ['Quick Pluck', { clone: { cooldown: -1 }, hp: 8 }],
        ['Born of Stone', { counter: 0.6 }],
        ['Three Heads, Six Arms', { teach: 'sixarms' }],
        ['Struck from the Book of Death', { laststand: 1, regen: 6 }]]],
      ['The Cloud Road', [
        ['Cloud Step', { move: 1 }],
        ['Falling Star', { somersault: { power: 5 } }],
        ['Second Wind', { somersault: { cooldown: -1 } }],
        ['Never Where You Look', { slip: 1, spd: 1 }],
        ['A Thousand Li', { somersault: { cooldown: -1, power: 6, range: 3 } }],
        ['King of the High Peaks', { height: 0.35, move: 1 }]]],
      ['Fiery Golden Eyes', [
        ['Keen Eye', { crit: 0.08 }],
        ['Find the Gap', { flanks: 0.15 }],
        ['First Blood', { opener: 0.2 }],
        ['Furnace-Forged Sight', { critpower: 0.5 }],
        ['See Through Lies', { crit: 0.2 }],
        ['Havoc in Heaven', { tempo: 0.6, killheal: 12 }]]],
    ],
    sides: [['Monkey Fist', { str: 1, spd: 1 }], ['Mist Body', { spi: 3 }], ['Hawk Dive', { height: 0.1, crit: 0.05 }], ['Battle Joy', { lifesteal: 0.1 }]],
  },
  tripitaka: {
    paths: [
      ['Mercy', [
        ['Deeper Prayer', { heal: { heal: 6 } }],
        ['Far Blessing', { heal: { range: 2 } }],
        ['Kind Heart', { mag: 2 }],
        ['Unbroken Chant', { heal: { cooldown: -1 } }],
        ['Compassion Without End', { teach: 'mantra' }],
        ['Miracle', { heal: { heal: 18, range: 1 } }]]],
      ['Scripture', [
        ['Brighter Sutra', { sutra: { power: 3 } }],
        ['Long Verse', { sutra: { range: 1 } }],
        ['Golden Bell', { teach: 'bell' }],
        ['Burning Page', { splash: 0.6 }],
        ['Word That Stills', { sutra: { also: 'slow' } }],
        ['Diamond Sutra', { sutra: { power: 8 }, mag: 2 }]]],
      ['The Tightening Spell', [
        ['Firm Binding', { binding: { cooldown: -1 } }],
        ['Far Binding', { binding: { range: 2 } }],
        ['Painful Lesson', { binding: { power: 8 } }],
        ['Net of Heaven', { binding: { radius: 1 } }],
        ['No Escape', { binding: { cooldown: -1, power: 4 } }],
        ['Judgement', { execute: 0.5, mag: 2 }]]],
      ['The Cassock', [
        ['Plain Living', { hp: 12 }],
        ['Calm Mind', { spi: 3 }],
        ['Lotus Step', { teach: 'lotus' }],
        ['Circle of Peace', { aura: 3 }],
        ['Guanyin Watches', { laststand: 1, screen: 20 }],
        ['Ten Lives of Virtue', { regen: 8, aura: 3 }]]],
    ],
    sides: [['Bell and Bowl', { heal: { heal: 3 }, sutra: { power: 2 } }], ['Steady Voice', { spd: 1 }], ['Sandalwood', { spi: 2, hp: 8 }], ['Open Hands', { regen: 3 }]],
  },
  pigsy: {
    paths: [
      ['Appetite', [
        ['Second Helping', { hp: 15 }],
        ['Third Helping', { hp: 15 }],
        ['Strong Stomach', { regen: 4 }],
        ['Never Full', { lifesteal: 0.25 }],
        ['A Feast for One', { teach: 'feast' }],
        ['Bottomless', { hp: 40, killheal: 15 }]]],
      ['Marshal of Heaven', [
        ['Louder Boast', { boast: { radius: 1 } }],
        ['Parade Ground', { boast: { cooldown: -1 } }],
        ['Old Armour', { def: 3 }],
        ['Hold the River', { aura: 3 }],
        ['Eighty Thousand Sailors', { screen: 30, def: 2 }],
        ['Come and Try It', { counter: 0.8 }]]],
      ['The Nine-Tooth Rake', [
        ['Sharpened Teeth', { rake: { power: 3 } }],
        ['Deeper Furrow', { charge: { power: 6 } }],
        ['Shoulder Barge', { teach: 'barge' }],
        ['Reap the Row', { splash: 0.6 }],
        ['Plough Through', { charge: { cooldown: -1, power: 8 } }],
        ['Broken Ground', { rake: { also: 'slow' }, str: 2 }]]],
      ['Thick Hide', [
        ['Mud Bath', { spi: 3 }],
        ['Bristles', { thorns: 5 }],
        ['Mudslide', { teach: 'stamp' }],
        ['Immovable', { thorns: 6, def: 2 }],
        ['Too Stubborn to Die', { laststand: 1, regen: 5 }],
        ['Boar Charge', { move: 1, spd: 2, opener: 0.25 }]]],
    ],
    sides: [['Belly Laugh', { hp: 10, spi: 1 }], ['Drill Sergeant', { str: 1, def: 1 }], ['Rooting', { killheal: 8 }], ['Nap Between Blows', { regen: 3 }]],
  },
  white_dragon_horse: {
    paths: [
      ['The River', [
        ['Strong Current', { water: { power: 3 } }],
        ['Long Reach', { water: { range: 1 } }],
        ['Deep Water', { mag: 2 }],
        ['Flood', { splash: 0.6 }],
        ['Tidal Wave', { teach: 'tidalwave' }],
        ['Drowning Cold', { water: { also: 'slow', power: 3 } }]]],
      ['Dragon Fire', [
        ['Hotter Flame', { dragonfire: { power: 4 } }],
        ['Deep Breath', { dragonfire: { cooldown: -1 } }],
        ['Far Breath', { dragonfire: { range: 1 } }],
        ['Wildfire', { dragonfire: { radius: 1 } }],
        ['Heart of the Furnace', { dragonfire: { power: 10 } }],
        ['Endless Flame', { dragonfire: { cooldown: -1 }, mag: 2 }]]],
      ['Swift Hooves', [
        ['Canter', { move: 1 }],
        ['Gallop', { spd: 2 }],
        ['Dragon Leap', { teach: 'dragonleap' }],
        ['Unbridled', { slip: 1, move: 1 }],
        ['Wind at My Back', { spd: 3 }],
        ['Lightning Mane', { tempo: 0.7, crit: 0.1 }]]],
      ['Prince of the West Sea', [
        ['Pearl Scales', { def: 3 }],
        ['Sea Prince', { hp: 14 }],
        ['Sea Mist', { teach: 'mist' }],
        ['Pearl Light', { screen: 22 }],
        ['True Dragon', { mag: 6 }],
        ['Pardoned by Guanyin', { regen: 7, spi: 4 }]]],
    ],
    sides: [['Steam', { water: { power: 2 }, dragonfire: { power: 2 } }], ['Fire on the Wind', { crit: 0.08 }], ['Tide Runner', { spd: 1, def: 1 }], ['Moon Pool', { killheal: 10 }]],
  },
  sandy: {
    paths: [
      ['River Guard', [
        ['Deeper Ward', { ward: { shield: 8 } }],
        ['Flowing Ward', { ward: { cooldown: -1 } }],
        ['Far Shore', { ward: { range: 2 } }],
        ['Still Water', { aura: 3 }],
        ['Wall of the River', { ward: { shield: 22 } }],
        ['Everyone Behind Me', { aura: 4, counter: 0.5 }]]],
      ['Flowing Sands', [
        ['Grinding Sand', { quicksand: { power: 5 } }],
        ['Shifting Dunes', { quicksand: { cooldown: -1 } }],
        ['Whirlpool', { teach: 'whirlpool' }],
        ['Sea of Sand', { quicksand: { radius: 1 } }],
        ['Swallowed Whole', { quicksand: { power: 10 } }],
        ['Desert Without End', { quicksand: { cooldown: -1, also: 'bind' } }]]],
      ['Crescent Moon', [
        ['Keen Crescent', { spade: { power: 3 } }],
        ['Moon Edge', { crit: 0.1 }],
        ['River Chant', { teach: 'chant' }],
        ['Half-Moon Cut', { splash: 0.6 }],
        ['Poisoned Tide', { spade: { also: 'poison' }, str: 2 }],
        ['Harvest Moon', { execute: 0.5, spade: { power: 3 } }]]],
      ['Nine Skulls', [
        ['Grim Trophy', { hp: 12 }],
        ['Old Hunger', { lifesteal: 0.15 }],
        ['Bone Charm', { spi: 3, def: 1 }],
        ['What the River Took', { killheal: 16 }],
        ['Storm of Skulls', { teach: 'skullstorm' }],
        ['Curtain-Lifting General', { str: 3, def: 3, spd: 1 }]]],
    ],
    sides: [['Undertow', { spd: 1 }], ['Silt', { mag: 2 }], ['Silent Oar', { flanks: 0.15 }], ['Penance', { regen: 4 }]],
  },
};

const STAT_NAMES = { hp: 'Health', str: 'Strength', mag: 'Magic', def: 'Defence', spi: 'Spirit', spd: 'Speed', move: 'Move' };
const more = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

// Says what a skill or an item does, in words.
export function describe(does) {
  const out = [];
  for (const [k, v] of Object.entries(does)) {
    if (k === 'crit') out.push(`+${pc(v)} chance of a critical hit.`);
    else if (STAT_NAMES[k]) out.push(`+${v} ${STAT_NAMES[k]}.`);
    else if (k === 'teach') out.push(`New ability: ${ABILITIES[v].name}. ${ABILITIES[v].desc}`);
    else if (typeof v !== 'object') out.push(PERKS[k](v));
    else {
      const parts = [
        v.power && `does ${v.power} more damage`,
        v.heal && `heals ${v.heal} more`,
        v.shield && `blocks ${v.shield} more damage`,
        v.range && `reaches ${more(v.range, 'hex', 'hexes')} further`,
        v.radius && `covers a circle ${more(v.radius, 'hex', 'hexes')} wider`,
        v.cooldown && `recovers ${more(-v.cooldown, 'turn')} sooner`,
        v.also && `also leaves the target ${STATUS[v.also].name.toLowerCase()} for a turn`,
      ].filter(Boolean);
      const last = parts.pop();
      out.push(`${ABILITIES[k].name} ${parts.length ? `${parts.join(', ')} and ${last}` : last}.`);
    }
  }
  return out.join(' ');
}

// Splits what a skill does into the parts the rules use.
export function sort(does) {
  const out = { stats: {}, ability: {}, perks: {} };
  for (const [k, v] of Object.entries(does)) {
    if (k === 'crit' || STAT_NAMES[k]) out.stats[k] = v;
    else if (k === 'teach') out.teach = v;
    else if (typeof v === 'object') out.ability[k] = v;
    else out.perks[k] = v;
  }
  return out;
}

// Builds a web as a list of { id, name, desc, kind, path, cost, links, rival, x, y, stats, ability, perks, teach }.
// x and y run from -1 to 1, for drawing. A link to 'start' joins the middle.
function build(hero, { paths, sides }) {
  const place = (turn, far) => ({ x: Math.sin(turn * Math.PI * 2) * far, y: -Math.cos(turn * Math.PI * 2) * far });
  const node = (id, [name, does], more_) => ({ id: `${hero}-${id}`, name, desc: describe(does), cost: 1, ...sort(does), ...more_ });
  const at = (p, s) => `${hero}-${(p + 4) % 4}${s}`;
  const out = [];
  paths.forEach(([path, skills], p) => {
    const mid = p / 4 + 1 / 8;
    const shape = [
      { kind: 'small', links: ['start'], ...place(mid, 0.27) },
      { kind: 'small', links: [at(p, 1)], ...place(mid - 0.055, 0.5) },
      { kind: 'small', links: [at(p, 1)], ...place(mid + 0.055, 0.5) },
      { kind: 'great', links: [at(p, 2), at(p, 3)], ...place(mid, 0.7) },
      { kind: 'mastery', cost: 2, links: [at(p, 4)], rival: at(p, 6), ...place(mid - 0.036, 0.92) },
      { kind: 'mastery', cost: 2, links: [at(p, 4)], rival: at(p, 5), ...place(mid + 0.036, 0.92) },
    ];
    skills.forEach((s, i) => out.push(node(`${p}${i + 1}`, s, { path, arm: p, ...shape[i] })));
    out.push(node(`side${p}`, sides[p], { path: 'Between paths', arm: p, kind: 'small', links: [at(p, 3), at(p + 1, 2)], ...place((p + 1) / 4, 0.55) }));
  });
  // Links work both ways.
  for (const a of out) for (const l of a.links) out.find((b) => b.id === l && !b.links.includes(a.id))?.links.push(a.id);
  return out;
}

export const SKILLS = Object.fromEntries(Object.entries(WEBS).map(([id, w]) => [id, build(id, w)]));
