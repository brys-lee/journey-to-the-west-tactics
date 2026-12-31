// Act 3, White Tiger Ridge: a SAMPLE of the White Bone Demon's mountain, for looking at. Its rules aren't built yet.
import { layout } from './layout.js';

// The start is at the bottom. ^-like things that block: d dead tree, R great ribs, G grave, n bone lantern, S the giant skull.
// x brittle bone   r red spider lilies   g grave mist   m healing lotus
const BONES = [
  '                            d7  .7  .7  .7  d7',
  '                          .7  .7  S7  .7  .7  m7',
  '                        n6  .7  .7  .7  .7  .7  .6',
  '                      .6  .6  .7  .7  .7  n6  .6  .6',
  '                    G6  .6  .6  .6  .6  .6  .6  r6  .6',
  '                  .6  x6  .6  .6  r6  r6  .6  x6  .6  G5',
  '                R5  .5  x5  x5  .6  .6  r6  .6  x5  .5  .5',
  '              .5  .5  .5  ,5  .5  .5  .5  .5  .5  .5  R5',
  '            .4  .5  .5  .5  .5  x5  x5  .5  .5  .5  .5',
  '          .4  .4  m4  .5  .5  x5  x5      .5  ,5  .4  .4',
  '        g4  .4  m4  .4  .5      x4  x4      .4  .4  g4  .4',
  '      g4  g4  .4  .4          x4  x4      .4  g4  g4  .4',
  '    G4  g4  .4  .3  .3  .3  .4  .4  .4  m4  g4  .4  d4  .4',
  '      g3  .3  .3  .3  .3  .4  .4  r4  .4  .4  .4  .4',
  '    .3  .3  .3  .3  .3  .3  r3  r3  r3  .4  .4  .3',
  '  .2  .3  .3  .2  .3  .3  .3  r3  .3  .3  .3  .3',
  '    .2  .2  .2  .2  .2  .3  .3  .3  x3  x3  .3  .3',
  '  .1  .2  ,2  .2  .2  .2  .2  .3  x3  x3  .3  .3',
  '    .1  .1  .2  R2  .2  .2  .2  x3  x3      .2  .2',
  '      .1  .1  .1  .2  .2  .2  .2  .3  .2  .2  .2',
  '    d1  .1  .1  .1  .1  .1  .2  .2  .2  .2  R2',
  '      .1  .1  .1  .1  .1  .1  .1  .2  .2  .2',
  '        .1  .1  .1  .1  .1  .1  .1  .1  .2',
  '          .1  .1  n1  .1  .1  .1  .1  .1',
];
const { map, heights, spot } = layout(BONES);

export const BONES_PLACE = {
  id: 'white-tiger-ridge',
  name: 'White Tiger Ridge',
  look: 'bones',
  map,
  heights,
  level: 7,
  start: { monkey_king: spot(11, 21), pigsy: spot(12, 22), sandy: spot(10, 22), white_dragon_horse: spot(13, 23), tripitaka: spot(11, 23) },
  barrier: [],
  camps: [
    { id: 'lilies', name: 'The Village Girl', units: [['village_girl', spot(17, 13)]] },
    { id: 'graves', name: 'The misty graveyard', optional: true, units: [['hungry_ghost', spot(6, 10)], ['skeleton_archer', spot(4, 12)], ['skeleton_soldier', spot(5, 13)]] },
    { id: 'bridge', name: 'The Bone General', units: [['bone_general', spot(15, 7)], ['skeleton_soldier', spot(11, 7)], ['skeleton_archer', spot(22, 6)], ['old_mother', spot(16, 8)]] },
    { id: 'demon', name: 'The White Bone Demon', boss: true, units: [['white_bone_demon', spot(15, 3)], ['old_father', spot(20, 4)]] },
  ],
};
