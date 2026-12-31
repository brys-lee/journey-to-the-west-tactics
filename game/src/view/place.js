// Which battle this page is playing, and how it looks and reads. It is settled once, as the page opens, so going on to
// another battle opens the page again: ?battle=yellow-wind-ridge, or whichever was played last, or the first one.
import { PLACES, CAVE_PLACE } from '../rules/places.js';

const query = new URLSearchParams(globalThis.location?.search ?? '');
// Developer mode, from ?dev in the address. See dev.js.
export const DEV = query.has('dev');

const STORE = DEV ? 'jttw-dev-save' : 'jttw-save'; // the first battle's save. The others add their own id
export const storeOf = (id) => (id === CAVE_PLACE.id ? STORE : `${STORE}-${id}`);

const savedAt = (id) => {
  try {
    return JSON.parse(localStorage.getItem(storeOf(id)))?.at ?? 0;
  } catch {
    return 0;
  }
};
export const ASKED = PLACES[query.get('battle')];
const latest = () => Object.values(PLACES).reduce((a, b) => (savedAt(b.id) > savedAt(a.id) ? b : a));

export const PLACE = ASKED ?? latest();

const all = Object.values(PLACES);
export const NEXT = all[all.indexOf(PLACE) + 1] ?? null;

export function goTo(place) {
  const url = new URL(location.href);
  url.searchParams.set('battle', place.id);
  location.href = url.href;
}

// The ground. face: the three rock faces, lit from the left. deep: what rock fades into, far below.
// low and high: laid over ground below and above the middle, stronger the further away. rim: the lit back edges.
const LOOKS = {
  cave: {
    face: [[52, 48, 72], [40, 37, 57], [27, 25, 40]], deep: [0, 0, 0],
    low: [4, 5, 14, 0.11], high: [176, 166, 214, 0.045], top: [223, 230, 255, 0.075], edge: '244, 246, 255', rim: 'rgba(150, 140, 190, 0.33)',
    plain: ['cave_floor_1', 'cave_floor_2', 'cave_floor_3', 'cave_floor_4'],
    decorated: ['cave_floor_cracked', 'cave_bones'],
    special: { ',': ['cave_rubble', 'rubble'], m: ['cave_moss', 'moss'], v: ['cave_wind_vent', 'vent'], '=': ['cave_bridge', 'bridge'], l: ['cave_lava', 'lava'] },
    props: { v: ['cave_wind'], l: ['cave_lava_glow'], '^': ['cave_stalagmite_1', 'cave_stalagmite_2'], I: ['cave_pillar'], b: ['cave_brazier'], f: ['cave_furnace'] },
    boss: ['cave_dais'],
    map: (v) => `rgb(${v}, ${v - 4}, ${v + 20})`,
  },
  ridge: {
    range: 0x8a4dff, // gold would be lost on yellow rock
    music: 'yellow_wind', // sound/music/yellow_wind_explore.mp3 and so on
    face: [[142, 104, 58], [112, 79, 44], [78, 54, 33]], deep: [176, 131, 66],
    low: [52, 28, 14, 0.07], high: [255, 238, 186, 0.03], top: [255, 244, 206, 0.03], edge: '255, 246, 214', rim: 'rgba(255, 236, 180, 0.3)',
    plain: ['ridge_floor_1', 'ridge_floor_2', 'ridge_floor_3', 'ridge_floor_4', 'ridge_floor_5'],
    decorated: ['ridge_sand'],
    special: { ',': ['ridge_rubble', 'rubble'], m: ['ridge_spring', 'moss'], '=': ['ridge_bridge', 'bridge'], q: ['ridge_quicksand', 'rubble'], k: ['ridge_cactus', 'moss'], s: ['ridge_scorpions', 'rubble'] },
    props: { '^': ['ridge_boulder_1', 'ridge_boulder_2', 'ridge_boulder_3'], I: ['ridge_pillar'], b: ['cave_brazier'], p: ['ridge_post'] },
    boss: ['ridge_paving'],
    map: (v) => `rgb(${v + 62}, ${v + 34}, ${v - 8})`,
  },
};
LOOKS.bones = {
  range: 0xffb03a,
  music: 'white_bone',
  buried: [186, 194, 174], // old bones show in the cliffs
  face: [[66, 90, 90], [47, 68, 71], [29, 46, 52]], deep: [14, 42, 48],
  low: [4, 16, 22, 0.06], high: [214, 240, 228, 0.03], top: [222, 246, 232, 0.02], edge: '226, 255, 240', rim: 'rgba(190, 230, 214, 0.22)',
  plain: ['bone_floor_1', 'bone_floor_2', 'bone_floor_3', 'bone_floor_4', 'bone_floor_5'],
  decorated: ['bone_remains'],
  special: { ',': ['bone_rubble', 'rubble'], m: ['ridge_spring', 'moss'], x: ['bone_brittle', 'bridge'], r: ['bone_lilies', 'moss'], g: ['bone_mist', 'vent'] },
  props: { g: ['bone_mist_glow'], d: ['bone_tree'], R: ['bone_ribs'], G: ['bone_grave'], n: ['bone_lantern'], S: ['bone_skull'] },
  boss: ['bone_dais'],
  map: (v) => `rgb(${v + 20}, ${v + 38}, ${v + 34})`,
};
export const LOOK = LOOKS[PLACE.look];

const beaten = (battle, id) => battle.camps.find((c) => c.id === id).state === 'beaten';

// What the bars, panels and notes say in each battle.
const WORDS = {
  'black-wind-mountain': {
    exploring: 'Exploring the cave',
    dark: 'Dark. Walk closer to see what is there.',
    tooDark: "It's too dark to see that far. Walk closer first.",
    goals: (battle) => {
      const seals = battle.camps.filter((c) => c.seal);
      return [
        [`Find and beat the seal keepers (${seals.length - battle.sealsLeft} of ${seals.length})`, !battle.sealsLeft],
        [battle.sealsLeft ? 'Break through the black wind to the throne' : 'Take the cassock back from the Black Wind Demon', battle.result === 'victory'],
        ...battle.camps.filter((c) => c.optional && c.spotted).map((c) => [`Extra: clear ${c.name[0].toLowerCase()}${c.name.slice(1)}`, c.state === 'beaten']),
      ];
    },
    about: "The Black Wind Demon has stolen Tripitaka's cassock and carried it into this cave. Explore the cave, deal with its followers, then take it back.",
    unseen: 'The cave is dark until you come near.',
    rules: ['Two seal keepers hold a wall of black wind across the way to the throne. Find and beat both to get through.'],
    ground: 'such as a lotus or burning coals, to see what it does. The White Dragon Horse can drop a demon on the coals.',
    party: 'five',
    enter: 'Enter the cave',
    victory: { title: 'The cassock is yours', text: 'The Black Wind Demon has fallen, and the road west is open again.', gold: 'out of the cave' },
    defeat: 'The Black Wind Demon keeps the cassock. Heal early, and let Pigsy take the blows.',
    enrage: 'It roars, and its strength rises',
  },
  'yellow-wind-ridge': {
    exploring: 'Climbing the ridge',
    dark: 'Lost in the sand. Walk closer to see what is there.',
    tooDark: "The sand is too thick to see that far. Walk closer first.",
    goals: (battle) => [
      ['Beat the Tiger Vanguard, who took Tripitaka', beaten(battle, 'tiger')],
      ['Free Tripitaka from the Yellow Wind Demon', battle.result === 'victory'],
      ["Extra: find Lingji's temple, up the valley on the left", beaten(battle, 'temple')],
    ],
    about: 'The Yellow Wind Demon has Tripitaka tied up outside its cave, at the top of this ridge. Go right and climb with four heroes, or go up the valley on the left first to look for Bodhisattva Lingji, who can stop the wind.',
    unseen: 'Blowing sand hides the ridge until you come near.',
    rules: [
      'The wind blows every few turns. The box under the objectives shows which way and how soon. It carries anyone without a rock behind them two hexes, heroes and demons alike. Small demons blown over the edge are gone. Heroes hold on, and lose 20 health.',
      'White dots on the ground show where the next gust would carry the hero whose turn it is. Point at anyone else to see theirs. Red dots end at the edge, in a fall or in a trap. Boulders, pillars and cliffs shelter whoever stands within two hexes of them, on the side away from the wind.',
      "The ground has traps that hurt heroes and demons alike. Quicksand slows whoever stops in it, a cactus pricks hard, and a scorpion nest poisons. Walking over them without stopping is safe. The wind can blow demons into them, and so can the White Dragon Horse.",
      "Attacks that go the same way as the wind do 15% more damage.",
      "The Yellow Wind Demon can call a great gust. It carries everyone four hexes, hurts heroes and blinds them for a turn. You get a warning, so find a rock.",
      "A blinded hero can only aim at demons within two hexes, or at any demon with a teammate beside it. The Monkey King starts out blinded. Beating the Tiger Vanguard or the guards at Lingji's temple brings the cure.",
      "If you free Lingji, he fights beside you but decides for himself. He heals whoever is worst hurt, stops great gusts, and shields whoever is closest to the demons. But when he leaves his temple, the soldiers on the far cliff go to guard the cave. Win without him and you find more treasure.",
    ],
    ground: 'such as a lotus, quicksand or a cactus, to see what it does.',
    party: 'four',
    enter: 'Climb the ridge',
    victory: { title: 'Tripitaka is free', text: 'The wind has dropped, and the sky over the road west is blue again.', gold: 'down from the ridge' },
    defeat: 'The Yellow Wind Demon still has Tripitaka. Stay behind the rocks when the wind blows, or look for help up the valley on the left.',
    enrage: 'It howls, and more weasels come running',
  },
};
WORDS['white-tiger-ridge'] = {
  ...WORDS['black-wind-mountain'],
  exploring: 'Climbing the bones',
  goals: (battle) => [['Defeat the White Bone Demon', battle.result === 'victory']],
};
export const WORD = WORDS[PLACE.id];
