// Act 2, Yellow Wind Ridge: a bare ridge of yellow stone under the open sky, with a side valley to Lingji's temple.
import { layout } from './layout.js';

// The start is at the bottom. Right and up is the way to the cave, and left and up the valley to the temple.
// ^ boulder   I broken pillar   b brazier   p the post Tripitaka is tied to   L a cliff nobody can reach
// T Lingji's temple, which covers all of these
// The rest is in GROUND (data.js). layout.js says how to read the drawing.
// Healing lotuses (m) lie where a fight happens, one for each camp the heroes can reach. A test checks it.
// Leave at least three hexes on every way through, so that nobody plugs it. A test checks for single ones.
const RIDGE = [
  '                                        .6  .7  .7',
  '                                      .6  I6  .7  I7',
  '                                    .6  .6  .7  .7  .6',
  '                                      s6  .6  .6  .6  p6',
  '            T4                      .6  .6  b6  b6  .6  .7',
  '                                      .6  ^6  .6  .6  .7  .6',
  '        T4  T4                      .6  .7  .6  q6  .7  .7  .6',
  '          T4  T4                      .7  .7  q6  .6  .7  .6  .6',
  '            T4  I4                  .7  ^7  .6  ,6  .7  .6  .6  .6',
  '          .4  .4  .3                  ,7  .7  ^6  .6  .7  .6  m6  .6',
  '        .4  .4  .4  .3              .6  .7  .6  .5  ^6  .6  .6  .6  .5',
  '          .4  .4  .3  .3              .6  .6  .5  .5  .6  .6  .6  .6  .5',
  '        .4  .4  .4  .3              .6  .6  .6  s5  .6  .6  .6  .6  q5  .5',
  '          .3  =4  .3  .3  .3          k6  .6  .5  .5  .6  .6  .6  q5  .5',
  '        .3  .3  .3  .3  .3          L4  .6  .6  .5  .6      .5  .5  .5  .5',
  '          .3  .3  .3  .3  .3          L4  .6  .6  .6      .5  .5  ^5  .5  .5',
  '        .3  .4  .3  ^3  .3          L4  L4  .6  .6      .5  .5  .5  .5  .6',
  '      .3  .3  s3  q3  .3          L4  L4      .6          .5  ^6  .5  .6  .6',
  '        .3  ^3  .3  .4  .3      L4  L4  L4              .5  .6  .6  .5  .6',
  '          .3  ,3  .3  .4          L4  L4                  .5  ,6  .5  .5  .5',
  '        .2  .3  m3  k4  .3      L4  L4  L4          .3  .3  .5  ^5  .5  .5  .5',
  '          .2  .3  .3  .3  .3      L4  L4          .3  .3      .5  .5  .5  .5',
  '        .2  ^2  .3  .3  .3          L4          .3  s3  .3  .5  .4  k4  .5',
  '          .2  ,2  .3  .3                          .3  .3  k3  .5  ,4  .5  .5',
  '        .2  .2  .2  .3                  .2  .2  .3  .3  .3  .3  .4  .4  .5',
  '          .2  .2  .2  .2              .2  .2  .2  .3  .3  .4  .4  m4  s4',
  '            .2  .2  .2      .1      .2  .2  .2  .3  ^3  .4  .4  .4  .4  .4',
  '          .2  .2  .2  .1  .1  .1  .2  m2  .2  .2  .3  .3  .4  .4  .4  .4',
  '            .2  .2  .1  .1  .1  .2  .2  .2  .2  .2  .3  .4  .4  .4  .4',
  '          .2  .2  .1  .1  .1  .1  .2  .2  ^2  .2  .3  .3  .4  .3',
  '            .2  .2  .1  .1  .1  .2  .2  k2  .2  .2  .3  ^3  .3',
  '          .1  .2  .1  .1  .1  .1  .2  .2  .3  .2  .3  ,3  .3  .3',
  '        .1  .1  .1  .1  ^1  .1  .2  .2  .3  ,3  .2  q3  .3  .3',
  '          .1  .1  .1  .1  .1  .1  .2  .2  .3  .2  .2  q3  .3',
  '        .1  .1  .1  .1  .1  .1  .2  .2  .3  .2  .2  .3  .3',
  '      .1  .1  .1  .1  ^1  .1  .1  .2  .2  .2  .2  .2  .3',
  '        .1  .1  .2  .1  .1                  .2      .3',
  '      .1  .1  .2  ^2  .1',
  '        .1  .1  .2  .1  .1',
  '      .1  .1  .1  .1  .1',
  '        .1  .1  .1  .1',
  '          .1  .1  .1  .1',
];
const { map, heights, spot } = layout(RIDGE);

const LEDGE = map.flatMap((line, r) => [...line].flatMap((ch, c) => (ch === 'L' ? [{ c, r }] : [])));

export const RIDGE_PLACE = {
  id: 'yellow-wind-ridge',
  name: 'Yellow Wind Ridge',
  look: 'ridge',
  map,
  heights,
  // Tripitaka has been carried off.
  heroes: ['monkey_king', 'pigsy', 'white_dragon_horse', 'sandy'],
  level: 5, // for a party that didn't come from the last battle
  start: { monkey_king: spot(10, 36), pigsy: spot(12, 36), sandy: spot(10, 38), white_dragon_horse: spot(8, 38) },
  blinded: ['monkey_king'], // until a camp marked `eyes` is beaten
  windy: true,
  barrier: [],
  known: LEDGE, // the soldiers up there can be seen from the start
  captive: { id: 'tripitaka', pos: spot(27, 3) },
  // Who joins once a camp is beaten, and which soldiers leave their post because of it.
  // prison: the hex his temple stands on, where he is locked up until then.
  guest: { id: 'lingji', camp: 'temple', pos: spot(6, 10), prison: spot(6, 8) },
  muster: { from: 'cliff', to: 'cave', at: [spot(21, 9), spot(25, 9)] },
  solo: { gold: 150 }, // for winning without the guest, with a one-use treasure
  camps: [
    { id: 'scouts', name: 'The weasel scouts', found: 'tiger_claws', units: [['weasel_scout', spot(27, 25)], ['weasel_scout', spot(30, 26)], ['tiger_soldier', spot(24, 28)]] },
    { id: 'temple', name: "The guards at Lingji's temple", found: 'prayer_ring', optional: true, eyes: true, units: [['tiger_soldier', spot(4, 10)], ['tiger_soldier', spot(8, 10)], ['weasel_scout', spot(8, 14)]] },
    { id: 'tiger', name: 'The Tiger Vanguard', found: 'tiger_kilt', eyes: true, units: [['tiger_vanguard', spot(33, 19)], ['tiger_soldier', spot(31, 19)], ['weasel_scout', spot(31, 15)], ['weasel_scout', spot(36, 18)]] },
    { id: 'cliff', name: 'The soldiers on the cliff', far: true, units: [['tiger_soldier', spot(18, 18)], ['weasel_scout', spot(17, 19)]] },
    { id: 'cave', name: 'The Yellow Wind Demon', boss: true, units: [['yellow_wind_demon', spot(23, 3)], ['tiger_soldier', spot(20, 6)], ['tiger_soldier', spot(26, 6)], ['weasel_scout', spot(21, 3)], ['weasel_scout', spot(25, 3)]] },
  ],
};
