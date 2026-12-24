// The colours of the bars, cards and buttons on the battle screen. They follow whoever is acting.
// The frames are drawn here pixel by pixel, one set for each theme, and handed to game/hud.css as variables.

// deep: behind everything. mid: cards and buttons. edge and light: frames, lit from the top. glow: numbers and names.
export const THEMES = {
  // Crimson cape and flame.
  monkey_king: { deep: '#2c0b10', mid: '#7a1d1d', edge: '#cf4527', light: '#ff9350', glow: '#ffbe85', trim: 'cloud' },
  // A saffron robe with white, over lotus petals.
  tripitaka: { deep: '#331c08', mid: '#85490f', edge: '#cdb795', light: '#fff4dc', glow: '#ffd592', trim: 'lotus' },
  // Plum and rose, with the teeth of the rake.
  pigsy: { deep: '#28102b', mid: '#6a2857', edge: '#c9628f', light: '#ffa9c6', glow: '#ffbdd3', trim: 'rake' },
  // Pale blue and pearl, over the sea.
  white_dragon_horse: { deep: '#0a2036', mid: '#1c557f', edge: '#66b2dc', light: '#dcf5ff', glow: '#aee6ff', trim: 'wave' },
  // River teal and sand, with the skulls from the necklace.
  sandy: { deep: '#0a2625', mid: '#1a5b53', edge: '#4aa793', light: '#ead7a4', glow: '#a5ecd0', trim: 'skull' },
  // Black wind and embers.
  demon: { deep: '#170c20', mid: '#43194a', edge: '#b3342b', light: '#ff7a4c', glow: '#ffa488', trim: 'ember' },
};
export const themeOf = (u) => (u.side === 'hero' && THEMES[u.art] ? u.art : 'demon');

const BLACK = '#07060d';
const SCALE = 2; // screen pixels to each pixel drawn here

// o: black, l: light, e: edge, m: mid, d: deep, h: mid but brighter, s: mid but darker, g: gray, k: darker gray. Anything else is clear.
const FRAME = [
  '..oooooo',
  '.ollllll',
  'olleeeee',
  'oleooooo',
  'oleoeeeo',
  'oleoeoeo',
  'oleoeeeo',
  'oleooood',
];
// The same frame around see-through glass, for boxes that lie over the map. v: deep, but the map shows through it.
const GLASS = [
  '..oooooo',
  '.ollllll',
  'olleeeee',
  'oleovvvv',
  'oleveeev',
  'olevevev',
  'oleveeev',
  'olevvvvv',
];
const button = (body, top, low) => ['.ooo', `o${top.repeat(3)}`, `o${top}${body.repeat(2)}`, `o${top}${body.repeat(2)}`, `o${low}${body.repeat(2)}`, `o${low.repeat(3)}`, '.ooo'];
const TRIMS = {
  cloud: ['.....lll........', '....leeel...ll..', '...leellel.leel.', '..leeleleleeeeel', '.leeeelleeeellee', 'leellleeeeelelee', 'eeeeeeeeeeeellee', 'ssssssssssssssss'],
  lotus: ['.......ll.......', '......leel......', '..l..leeeel..l..', '.lel.leeeel.lel.', 'leeelleeeelleeel', 'leeeeleeeeleeeel', '.leeeleeeeleeel.', 'ssssssssssssssss'],
  rake: ['..l...l...l...l.', '..le..le..le..le', '..le..le..le..le', '..le..le..le..le', '.lleellleellleel', 'llllllllllllllll', 'eeeeeeeeeeeeeeee', 'ssssssssssssssss'],
  wave: ['....llll........', '..lleeeell......', '.leeell.eel.....', 'leeel....l.....l', 'eeel.........lle', 'eeeel......lleee', 'eeeeellllleeeeee', 'ssssssssssssssss'],
  skull: ['..lllll.........', '.lllllll........', '.loolool....e...', '.lllolll...eee..', '..lllll...eeeee.', 'e.l.l.l.e..eee..', 'eeeeeeeeeeeeeeee', 'ssssssssssssssss'],
  ember: ['..e.......l.....', '..ee..l...ee....', '.eel..ee.eel..e.', '.elee.ele.ele.ee', 'eeleeeeleeeleeel', 'elleleelleellell', 'eeeeeeeeeeeeeeee', 'ssssssssssssssss'],
};
const COIN = ['...oooo...', '..ollggo..', '.olgggggo.', 'olggddgggo', 'olgdoodggo', 'olgdoodgso', 'olggddggso', '.oggggsso.', '..oggsso..', '...oooo...'];
// A quiet lattice, like carved window screens.
const LATTICE = ['m.......', '.m.....m', '..m...m.', '...m.m..', '....m...', '...m.m..', '..m...m.', '.m.....m'];

const mix = (a, b, t) => `#${[1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('')}`;

function draw(rows, colours) {
  const canvas = document.createElement('canvas');
  canvas.width = rows[0].length * SCALE;
  canvas.height = rows.length * SCALE;
  const g = canvas.getContext('2d');
  rows.forEach((row, y) => [...row].forEach((c, x) => {
    if (!colours[c]) return;
    g.fillStyle = colours[c];
    g.fillRect(x * SCALE, y * SCALE, SCALE, SCALE);
  }));
  return `url(${canvas.toDataURL()})`;
}

// Turns a top left corner into a whole frame, with one stretchable pixel in the middle each way.
const mirror = (row) => row + row.at(-1) + [...row].reverse().join('');
const whole = (corner) => {
  const rows = corner.map(mirror);
  return [...rows, rows.at(-1), ...rows.toReversed()];
};
// Buttons are lit from above, so their lower half isn't a copy of the upper one.
const plate = (body, top, low) => button(body, top, low).map((row) => row + row.at(-1) + [...row].reverse().join(''));

// Writes the variables for every theme into the page.
export function paintThemes() {
  const css = Object.entries(THEMES).map(([id, t]) => {
    const colours = { o: BLACK, l: t.light, e: t.edge, m: t.mid, d: t.deep, v: `${mix(t.deep, BLACK, 0.5)}a0`, s: mix(t.edge, BLACK, 0.45), t: mix(t.mid, t.light, 0.4), u: mix(t.mid, BLACK, 0.45), g: mix(t.deep, '#5a5668', 0.3), k: mix(t.deep, BLACK, 0.35) };
    const values = {
      deep: t.deep, mid: t.mid, edge: t.edge, light: t.light, glow: t.glow,
      frame: draw(whole(FRAME), colours),
      glass: draw(whole(GLASS), colours),
      plate: draw(plate('m', 't', 'u'), colours),
      'plate-over': draw(plate('m', 'l', 'l'), colours),
      'plate-on': draw(plate('l', 'l', 'e'), colours),
      'plate-off': draw(plate('g', 'g', 'k'), colours),
      trim: draw(TRIMS[t.trim], colours),
      lattice: draw(LATTICE, { m: mix(t.deep, t.mid, 0.28) }),
    };
    return `[data-theme="${id}"] { ${Object.entries(values).map(([k, v]) => `--${k}: ${v};`).join(' ')} }`;
  });
  css.push(`:root { --coin: ${draw(COIN, { o: BLACK, l: '#fff3b8', g: '#f5bd3c', s: '#b9791c', d: '#c98a24' })}; }`);
  document.head.append(Object.assign(document.createElement('style'), { textContent: css.join('\n') }));
}
