// The badges of skills that teach an ability: a picture of the ability on enamel, in an ornate gold frame.
// Everything is drawn around 0, 0. A frame reaches about 50 out and its enamel about 33.

const INK = '#140d1c';
const f = (n) => n.toFixed(2);
const at = (deg, r) => `${f(Math.sin((deg * Math.PI) / 180) * r)} ${f(-Math.cos((deg * Math.PI) / 180) * r)}`;
const round = (n, draw) => Array.from({ length: n }, (_, i) => draw((i * 360) / n, i)).join('');
const ngon = (n, r, turn = 0) => `M${Array.from({ length: n }, (_, i) => at((i * 360) / n + turn, r)).join('L')}z`;
const turned = (deg, inside) => `<g transform="rotate(${f(deg)})">${inside}</g>`;

// a: ivory. g: gold. t: the tint of the path. s: shadow. w: shine. l: a fine dark line.
const p = (kind, d, more = '') => `<path class="b-${kind}" d="${d}" ${more}/>`;
const c = (kind, x, y, r) => `<circle class="b-${kind}" cx="${f(x)}" cy="${f(y)}" r="${f(r)}"/>`;
// A thick stroke with a dark edge, for limbs, ropes and waves.
const rope = (d, width, kind = 'a') => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${width + 4}" stroke-linecap="round" stroke-linejoin="round"/><path class="b-r${kind}" d="${d}" stroke-width="${width}"/>`;
const skull = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})">${p('a', 'M0-17c-12 0-17 8-17 16 0 6 3 9 6 11v7h22v-7c3-2 6-5 6-11C17-9 12-17 0-17z')}${p('s', 'M-12-1a5 5.500 0 1010 0 5 5.500 0 10-10 0zM2-1a5 5.500 0 1010 0 5 5.500 0 10-10 0zM0 5l-3 5h6zM-5 13v5M0 13v5M5 13v5')}<path d="M-5 12v5M0 12v5M5 12v5" stroke="${INK}" stroke-width="1.800"/></g>`;
const petal = (deg, long, wide, base = 12, kind = 't') => turned(deg, p(kind, `M0 ${base}C${-wide * 1.3} ${base - long * 0.35} ${-wide} ${base - long * 0.75} 0 ${base - long}C${wide} ${base - long * 0.75} ${wide * 1.3} ${base - long * 0.35} 0 ${base}z`));

const PICTURES = {
  // The staff, turning as it flies.
  skythrow: () => p('t', 'M-27 5C-27-14-13-27 5-27c-13 5-22 15-24 32zM27-5C27 14 13 27-5 27c13-5 22-15 24-32z')
    + turned(45, p('a', 'M-4-24h8v48h-8z') + p('s', 'M1-15h3v30H1z') + p('g', 'M-6-31H6v13H-6zM-6 18H6v13H-6z') + p('w', 'M-4-29h3v9h-3zM-4 20h3v9h-3z')),
  // A paper charm, holding fast with chains.
  fixing: () => [-1, 1].map((x) => [28, 17].map((d) => `<ellipse cx="${x * d}" cy="0" rx="7.500" ry="5" fill="none" stroke="${INK}" stroke-width="7"/><ellipse cx="${x * d}" cy="0" rx="7.500" ry="5" fill="none" class="b-ra" stroke-width="3.500"/>`).join('')).join('')
    + p('a', 'M-13-29h26v58l-6.500-5L0 29l-6.500-5-6.500 5z') + p('red', 'M-8-24H8v3H-8zM-1.700-19h3.400v35h-3.400zM-8-14H8v3H-8zM-7-6H7v3H-7zM-8 2l5 4-5 5-2-2 3-3-3-2zM8 2L3 6l5 5 2-2-3-3 3-2z'),
  // Three heads, and six arms ready to strike.
  sixarms: () => rope('M-5 4C-18 2-23-8-21-21M5 4C18 2 23-8 21-21M-6 8C-18 11-26 6-29-3M6 8C18 11 26 6 29-3M-6 13C-15 20-22 20-27 15M6 13C15 20 22 20 27 15', 5)
    + [[-21, -23], [21, -23], [-29, -5], [29, -5], [-28, 14], [28, 14]].map(([x, y]) => c('g', x, y, 4.6)).join('')
    + p('t', 'M-10 0h20l4 28h-28z') + p('g', 'M-12 15h24v5h-24z') + c('a', -9, -10, 6.5) + c('a', 9, -10, 6.5) + c('a', 0, -14, 9) + p('g', 'M-9-17C-7-29 7-29 9-17c-6-3-12-3-18 0z') + p('g', 'M-1.200-18a1.200 2 0 102.400 0 1.200 2 0 10-2.400 0z') + `<path d="M-6.500-13.500q2.500 2 5 0M1.500-13.500q2.500 2 5 0M-2.500-8.500q2.500 1.500 5 0" fill="none" stroke="${INK}" stroke-width="1.500"/>`,
  // Prayer beads around a kind heart.
  mantra: () => round(14, (d) => { const [x, y] = at(d, 25).split(' ').map(Number); return c(d ? 'a' : 'g', x, y, d ? 5 : 7); })
    + p('red', 'M0 15C-17 4-17-6-13-10c4-5 11-3 13 3 2-6 9-8 13-3 4 4 4 14-13 25z') + p('w', 'M-10-6c2-3 5-3 7-1-3 0-5 2-6 5z'),
  bell: () => p('g', 'M-5-31a5 5 0 0110 0v5H-5z') + c('a', 0, 25, 6) + p('g', 'M-5-25C-19-22-18-4-20 10l-6 10v3h52v-3l-6-10C18-4 19-22 5-25z') + p('s', 'M8-23C17-18 16-3 18 10l5 8H13C10 3 12-12 8-23z')
    + p('t', 'M-18.500-3h37l1 5h-39z') + p('w', 'M-9-20c-5 5-5 12-6 15h4c0-6 1-11 5-15zM-16 6l-3 8h4l3-8z') + p('l', 'M-23 15h46'),
  lotus: () => petal(-62, 34, 8, 14) + petal(62, 34, 8, 14) + petal(-36, 39, 10, 15) + petal(36, 39, 10, 15) + petal(-15, 41, 9, 15, 'a') + petal(15, 41, 9, 15, 'a') + petal(0, 38, 9, 17, 'a')
    + p('g', 'M-22 17c8 9 36 9 44 0-6-3-14-3-22 1-8-4-16-4-22-1z') + p('w', 'M0-17c-3 7-4 14-2 22 2-7 3-14 2-22z'),
  feast: () => rope('M4-9L26-29M10-6L30-22', 2.5, 'g') + c('a', -9, -8, 9) + c('a', 9, -8, 9) + c('a', 0, -14, 10) + p('red', 'M-26-3h52C26 14 16 24 9 25v4H-9v-4C-16 24-26 14-26-3z') + p('g', 'M-28-6h56v6h-56zM-9 24H9v5H-9z')
    + p('s', 'M12 2h12c-1 10-7 18-14 21 3-6 4-13 2-21z') + p('g', 'M-3 6h-9v9h9v-3h-5V9h5zM3 6h9v9H3v-3h5V9H3z') + p('w', 'M-6-20c3-3 8-3 10 0-4-1-7-1-10 0z'),
  // A charging boar.
  barge: () => p('t', 'M-29-25C-17-27-10-22-7-15H7c3-7 10-12 22-10-1 11-6 17-11 19 3 8 1 15-5 21C8 25 5 27 0 27S-8 25-13 15c-6-6-8-13-5-21-5-2-10-8-11-19z') + p('s', 'M-25-22c7 0 11 3 13 8-3 1-5 3-6 5-4-3-6-7-7-13zM25-22c-7 0-11 3-13 8 3 1 5 3 6 5 4-3 6-7 7-13z')
    + p('a', 'M-9 15c-9 1-15-4-15-14 3 5 7 7 12 6zM9 15c9 1 15-4 15-14-3 5-7 7-12 6z') + `<ellipse class="b-red" cx="0" cy="14" rx="10" ry="7.500"/>` + p('s', 'M-6 14a2.200 3 0 104.400 0 2.200 3 0 10-4.400 0zM1.600 14a2.200 3 0 104.400 0 2.200 3 0 10-4.400 0z') + p('g', 'M-14-5l10 4-7 3zM14-5L4-1l7 3z'),
  stamp: () => p('t', 'M-31 19c4-5 8-3 11-7l5 5 4-9 6 8 6-9 4 8 6-5c3 5 8 3 12 9-3 10-51 10-54 0z') + c('t', -25, 3, 3.5) + c('t', 27, 4, 3) + c('t', -29, -7, 2.3) + c('t', 24, -7, 2.3)
    + p('a', 'M-11-30H8v24c5 5 14 5 15 13v6h-34z') + p('red', 'M-13-31H10v9h-23z') + p('s', 'M2-22h6v16c5 5 14 5 15 13H8C2 1 2-8 2-22z') + p('g', 'M-13 10h37v6h-37z'),
  tidalwave: () => p('t', 'M-31 25C-31-6-14-28 9-28c13 0 21 9 20 20-4-7-10-9-15-6-8 5-3 17 8 20 4 1 7 1 10 0-1 9-5 15-10 19z') + p('s', 'M-24 25c0-22 8-38 23-42-7 9-8 21-1 31 4 5 9 9 14 11z')
    + p('a', 'M-31 25C-31-6-14-28 9-28c13 0 21 9 20 20-3-8-9-13-18-12C-8-19-21-2-23 25z') + [[29, -7, 5], [22, -12, 4.500], [14, -14, 5], [27, 1, 3], [18, -4, 2.600]].map((v) => c('a', ...v)).join('') + rope('M-10 24c4-5 8-5 12 0s8 5 12 0 6-4 9-2', 2.5),
  dragonleap: () => rope('M-26 25C-30 6-16 5-8 11S12 21 14 7C15-2 3-3 4-13', 11, 't') + rope('M-26 25C-30 6-16 5-8 11S12 21 14 7C15-2 3-3 4-13', 2.5) + p('g', 'M-22 6l-6-7 10 2zM-8 7l1-9 6 9zM15 12l9 1-7 6zM14 0l8-5-3 9z')
    + p('g', 'M1-24l-9-8 14 4zM8-25l2-8 6 8z') + p('a', 'M-5-14c0-8 6-13 14-12l16 7c2 3 1 5-2 6l-8 1 7 4c-4 5-13 6-19 3-5-2-8-5-8-9z') + c('s', 9, -19, 2.4) + p('red', 'M13-12l9 3-5 2z') + rope('M23-18c6-1 7 5 3 8', 1.6, 'g'),
  mist: () => c('g', 9, -11, 15) + c('w', 5, -15, 5) + p('a', 'M-20 9a10 10 0 01-1-20 13 13 0 0124-3 11 11 0 0115 9 8 8 0 012 14z') + p('l', 'M-14 2a5 5 0 105-6M4 2a5 5 0 105-6') + p('t', 'M-29 14h34a4 4 0 010 8h-26zM-6 22h32a4 4 0 010 7H2z'),
  whirlpool: () => [0, 120, 240].map((d) => turned(d, p('t', 'M0-4C-4-18 8-31 23-24 31-17 32-6 29 3 27-8 19-15 11-13 4-11 3-5 6 2z') + p('a', 'M23-24C31-17 32-6 29 3 28-9 21-18 12-18 5-18 1-13 0-8-2-20 10-31 23-24z'))).join('') + c('s', 0, 0, 6),
  // An oar, and the song that keeps time with it.
  chant: () => turned(38, p('g', 'M-2.800-31h5.600V6h-5.600z') + p('a', 'M-8 2C-4-3 4-3 8 2v21c-2 9-14 9-16 0z') + p('s', 'M2-1c3 0 5 1 6 3v21c-1 4-3 6-6 7z') + p('red', 'M-8 8H8v5H-8z')) + rope('M-9-18c-7 4-10 10-9 17M-17-26c-10 6-14 15-13 25M13 4c6-3 9-1 12 1M10 15c7-3 12-1 17 2', 3, 't'),
  skullstorm: () => rope('M-29 6C-30-14-14-29 6-29M29-3C30 15 16 28-2 29', 3.5, 't') + skull(-17, -13, 0.62) + skull(19, -11, 0.62) + skull(0, 6, 1.12),
};

// Each frame draws what lies behind the enamel, and then what goes over its edge. `hole` is the shape of the enamel.
export const FRAMES = {
  lotus: {
    name: 'Lotus',
    hole: `M0-33a33 33 0 100 66 33 33 0 100-66z`,
    under: () => round(8, (d) => turned(d + 22.5, p('pd', 'M-13-26C-19-38-9-46 0-54C9-46 19-38 13-26z'))) + round(8, (d) => turned(d, p('pt', 'M-14-28C-20-38-10-45 0-52C10-45 20-38 14-28z') + p('shine', 'M0-49C-8-44-12-39-10-33L0-34z'))),
    over: () => `<circle r="34.500" class="b-ring" stroke-width="5"/><circle r="36.500" class="b-rim"/><circle r="32" class="b-rim"/>` + round(16, (d) => { const [x, y] = at(d + 11.25, 34.5).split(' ').map(Number); return c('bead', x, y, 1.7); }),
  },
  mirror: {
    name: 'Bronze mirror',
    hole: ngon(8, 34, 22.5),
    under: () => p('metal', ngon(8, 51, 22.5)) + p('band', ngon(8, 46.5, 22.5)) + round(8, (d, i) => turned(d, [0, 1, 2].map((n) => (((i * 3 + 5) >> n) & 1 ? `<path class="b-tri" d="M-9.500 ${-41.300 + n * 2.700}h19"/>` : `<path class="b-tri" d="M-9.500 ${-41.300 + n * 2.700}h7.500m4 0h7.500"/>`)).join('')))
      + round(8, (d) => { const [x, y] = at(d + 22.5, 47).split(' ').map(Number); return c('gem', x, y, 4); }),
    over: () => `<path d="${ngon(8, 34, 22.5)}" class="b-ring" stroke-width="3.500"/>`,
  },
  cloud: {
    name: 'Cloud plaque',
    hole: 'M-23-33h46a10 10 0 0010 10v46a10 10 0 00-10 10h-46a10 10 0 00-10-10v-46a10 10 0 0010-10z',
    under: () => [45, 135, 225, 315].map((d) => turned(d, p('metal', 'M0-59c7 0 10 5 9 9 6-2 11 2 11 7 0 6-5 9-10 9L0-26l-10-8c-5 0-10-3-10-9 0-5 5-9 11-7-1-4 2-9 9-9z') + p('l', 'M-11-41a4 4 0 11-3-4M11-41a4 4 0 103-4M0-54v7'))).join('')
      + p('metal', 'M-27-39h54a12 12 0 0012 12v54a12 12 0 00-12 12h-54a12 12 0 00-12-12v-54a12 12 0 0012-12z') + [0, 90, 180, 270].map((d) => turned(d, p('gem', 'M0-46l8 7-8 5-8-5z') + p('shine', 'M0-44l-5 5 5 1z'))).join(''),
    over: () => `<path d="M-23-33h46a10 10 0 0010 10v46a10 10 0 00-10 10h-46a10 10 0 00-10-10v-46a10 10 0 0010-10z" class="b-ring" stroke-width="2.500"/>`,
  },
  flame: {
    name: 'Flame halo',
    hole: `M0-33a33 33 0 100 66 33 33 0 100-66z`,
    under: () => round(9, (d) => turned(d + 20, p('pd', 'M-15-27C-20-40-9-45-12-59C1-52 1-45 4-41C8-44 9-48 7-53C17-46 17-35 14-27z'))) + round(9, (d) => turned(d, p('pt', 'M-10-29C-14-39-5-43-7-54C3-48 3-42 5-39C8-41 8-44 7-47C13-41 12-34 10-29z') + p('shine', 'M-6-32C-8-39-2-43-3-49C2-43 0-38 3-34z'))),
    over: () => `<circle r="34.500" class="b-ring" stroke-width="5.500"/><circle r="37" class="b-rim"/><circle r="31.800" class="b-rim"/><circle r="34.500" class="b-dots"/>`,
  },
};

// The paints every badge on a page shares. Goes in the drawing's <defs>.
export const paints = (colours) => `
  <linearGradient id="b-gold" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="#fff6cf"/><stop offset=".3" stop-color="#f4cd66"/><stop offset=".62" stop-color="#b87a26"/><stop offset=".82" stop-color="#7a4718"/><stop offset="1" stop-color="#d9a445"/></linearGradient>
  <linearGradient id="b-ivory" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffdf3"/><stop offset="1" stop-color="#d9c6a4"/></linearGradient>
  <linearGradient id="b-red" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff6a4a"/><stop offset="1" stop-color="#a81f22"/></linearGradient>
  ${colours.map((k, i) => `<radialGradient id="b-dim${i}" cx=".5" cy=".38" r=".7"><stop offset="0" style="stop-color:color-mix(in srgb, ${k} 50%, #17102a)"/><stop offset="1" style="stop-color:color-mix(in srgb, ${k} 12%, #0d0914)"/></radialGradient>
  <radialGradient id="b-lit${i}" cx=".5" cy=".38" r=".7"><stop offset="0" style="stop-color:color-mix(in srgb, ${k} 70%, #fff)"/><stop offset=".55" stop-color="${k}"/><stop offset="1" style="stop-color:color-mix(in srgb, ${k} 45%, #0d0914)"/></radialGradient>
  <linearGradient id="b-tint${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:color-mix(in srgb, ${k} 55%, #fff)"/><stop offset="1" style="stop-color:color-mix(in srgb, ${k} 85%, #000)"/></linearGradient>`).join('')}`;

// The badge of one ability. path: which of the four paths it is on. lit: whether it is learned.
export function badge(id, path, lit, style) {
  const frame = FRAMES[style];
  return `<g class="badge" style="--tint:url(#b-tint${path})">${frame.under()}<path d="${frame.hole}" fill="url(#b-${lit ? 'lit' : 'dim'}${path})"/><g transform="scale(.82)">${PICTURES[id]()}</g>${frame.over()}</g>`;
}
