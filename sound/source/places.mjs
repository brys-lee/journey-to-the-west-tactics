// Music for each town and each act. Tunes are written one phrase to a line; a bar is 8 half beats, 0 is a rest.
import { clamp, drift, drum, filter, gain, hz, knock, level, line, mix, noise, pluck, random, room, tone } from './kit.mjs';
import { cloudGong, cymbals, dizi, fish, pipa, qin, roll, sheng, sweep, warGong, zheng } from './chinese.mjs';

// ---- helpers ----
const once = (make) => { const kept = new Map(); return (...a) => { const k = a.join('/'); if (!kept.has(k)) kept.set(k, make(...a)); return kept.get(k); }; };
const string = once((n, s = 1.8, b = 0.6) => pluck(n, s, b)), guzheng = once((n, s = 1.8, p = 0) => zheng(n, s, p)), lute = once((n, s = 0.5) => pipa(n, s)), low = once((n, to = n, s = 2) => qin(n, to, s));
const LOUD = { X: 1, x: 0.7, o: 0.38 };
const beat = (pattern, sound, start, step, loud) => [...pattern].flatMap((c, i) => (LOUD[c] ? [[sound, start + i * step, LOUD[c] * loud]] : []));
const plucked = (tune, half, sound, loud, start = 0) => tune.flatMap((n, i) => (n ? [[sound(n), start + i * half, loud * (i % 8 === 0 ? 1 : i % 2 ? 0.75 : 0.88)]] : []));
// Joins notes into breaths, so that a flute slides between them. A gap of three or more half beats is a new breath.
function blown(tune, half, loud, start = 0, options = { soft: true }) {
  const out = []; let from = -1, last = 0, notes = [];
  const breathe = (end) => { if (notes.length) out.push([dizi(notes, (Math.min(end, last + 4) - from) * half - 0.04, options), start + from * half, loud]); notes = []; };
  tune.forEach((n, i) => { if (!n) return; if (notes.length && i - last > 3) breathe(i); if (!notes.length) from = i; notes.push([(i - from) * half, n]); last = i; });
  breathe(tune.length);
  return out;
}
// Wind sits far behind the music and never whistles. Four kinds, so that no two passes sound alike.
const swell = (seconds, peak) => (t) => (t < peak ? Math.sin(Math.PI / 2 * clamp(t / peak)) ** 2 : Math.cos(Math.PI / 2 * clamp((t - peak) / (seconds - peak))) ** 2);
const WIND = {
  // Low air moving over the ridge: felt more than heard.
  low: (s, seed) => { const w = drift(0.7, seed); return level(gain(filter(filter(noise(s, 1, seed), 'low', (t) => 170 + 190 * w(t)), 'low', 520), swell(s, s * 0.55))); },
  // A soft breath that comes quickly and leaves slowly.
  breath: (s, seed) => { const w = drift(1.1, seed); return level(gain(filter(filter(noise(s, 1, seed), 'low', (t) => 420 + 380 * w(t)), 'high', 140), swell(s, s * 0.25))); },
  // Dry sand running over stone, in little flurries.
  sand: (s, seed) => { const w = drift(5, seed), e = swell(s, s * 0.4); return level(gain(filter(filter(noise(s, 1, seed), 'high', 2300), 'low', 5200), (t) => e(t) * w(t) ** 2)); },
  // Air across the mouth of a cave, tuned to the music's own low D and A.
  hollow: (s, seed) => { const e = swell(s, s * 0.45), n = noise(s, 1, seed); return level(gain(mix(s, [[filter(n, 'band', hz(50), 5)], [filter(n, 'band', hz(57), 5), 0, 0.6]]), e)); },
};
const windy = (list, bar, loud) => list.map(([kind, at, s, k = 1], i) => [WIND[kind](s, 20 + i * 7), at * bar, loud * k]);
// Wind played on strings: a hand circling up and down the zither.
const swirl = once((from, gap, down = 0) => { const n = [0, 2, 3, 5, 7, 10, 12, 14, 15, 17, 19].map((k) => from + k); return sweep(down ? n.reverse() : [...n, ...n.slice(2, -1).reverse()], gap, 1.1); });

// ---- the large voices, for the demon ----
// A choir singing "ah": many slightly different voices through the shape of an open mouth.
const choir = once((notes, seconds, seed = 1) => {
  const r = random(seed), parts = [];
  for (const n of notes.split(' ').map(Number)) for (let v = 0; v < 4; v++) { const off = 1 + (r() - 0.5) * 0.014, sp = 4.6 + r() * 1.2, ph = r() * 6; parts.push([tone(seconds, (t) => hz(n) * off * (1 + 0.005 * Math.sin(6.2832 * sp * t + ph)), 1, 'saw'), 0, 1]); }
  const x = mix(seconds, parts), mouth = mix(seconds, [[filter(x, 'low', 420), 0, 0.5], [filter(x, 'band', 700, 4), 0, 1], [filter(x, 'band', 1150, 5), 0, 0.6], [filter(x, 'band', 2700, 5), 0, 0.16]]);
  return level(gain(mouth, (t) => clamp(t / 0.22) * clamp((seconds - t) / 0.35)));
});
// Horns together. They brighten as each note opens.
const brass = once((n, seconds) => level(gain(filter(mix(seconds, [0.996, 1, 1.005].map((d) => [tone(seconds, hz(n) * d, 1, 'saw')])), 'low', (t) => hz(n) * (1.6 + 3.2 * clamp(t / 0.12) * Math.exp(-t * 0.8)), 0.8), (t) => clamp(t / 0.05) * (0.75 + 0.25 * Math.exp(-t * 3)) * clamp((seconds - t) / 0.12))));
const horns = (tune, half, loud, start) => tune.flatMap((n, i) => { if (!n) return []; let k = 1; while (i + k < tune.length && !tune[i + k] && k < 6) k++; return [[brass(n, k * half * 0.96), start + i * half, loud]]; });

function finish(x, { wet = 0.14, tail = 1, loud = 0.16, dark = 0.45 } = {}) {
  const y = room(x, { wet, tail, dark, wrap: true });
  let sum = 0; for (const v of y) sum += v * v;
  const k = loud / Math.sqrt(sum / y.length);
  return y.map((v) => 0.9 * Math.tanh(v * k / 0.9));
}

// ---- Gao Village: warm and unhurried, with a waddle in the bass for Pigsy ----
const GAO = {
  tempo: 88,
  a: [72, 0, 69, 72, 74, 0, 72, 0, 69, 0, 67, 69, 65, 0, 0, 0, 67, 0, 69, 72, 69, 67, 65, 67, 62, 0, 0, 0, 0, 0, 60, 62,
    65, 0, 67, 69, 72, 0, 74, 72, 69, 0, 72, 0, 67, 0, 0, 0, 69, 67, 65, 0, 62, 0, 65, 67, 65, 0, 0, 0, 0, 0, 0, 0],
  b: [77, 0, 74, 77, 79, 0, 77, 74, 72, 0, 74, 0, 69, 0, 0, 0, 74, 0, 72, 69, 67, 0, 69, 72, 74, 0, 0, 0, 0, 0, 72, 74,
    77, 0, 79, 0, 81, 0, 79, 77, 74, 0, 77, 0, 72, 0, 0, 0, 69, 0, 72, 74, 72, 69, 67, 69, 67, 0, 0, 0, 0, 0, 0, 0],
  // the notes of each bar's chord, low to high
  A: [[41, 53, 57, 60], [41, 53, 57, 60], [36, 52, 55, 60], [38, 53, 57, 62], [41, 53, 57, 60], [36, 52, 55, 60], [46, 53, 58, 62], [41, 53, 57, 60]],
  B: [[38, 53, 57, 62], [41, 53, 57, 60], [36, 52, 55, 60], [38, 53, 57, 62], [46, 53, 58, 62], [41, 53, 57, 60], [38, 53, 57, 62], [36, 52, 55, 60]],
};
export function gaoVillage() {
  const half = 30 / GAO.tempo, bar = 8 * half, layers = [], wood = fish(520), tick = fish(780), skin = drum(150, 78, 0.12, 0.2, 3), chime = once((n) => cloudGong(n, 1.4));
  const parts = [['a', 'A'], ['a', 'A'], ['b', 'B'], ['a', 'A']];
  parts.forEach(([tune, chords], part) => {
    const t0 = part * 8 * bar, notes = GAO[tune];
    if (part !== 2) layers.push(...plucked(notes, half, (n) => guzheng(n, 1.8), part === 0 ? 0.62 : 0.4, t0));
    if (part > 0) layers.push(...blown(notes, half, part === 2 ? 0.27 : 0.23, t0));
    GAO[chords].forEach((c, b) => {
      const t = t0 + b * bar, [root, x, y, z] = c;
      // The waddle: a low note, then a lighter one, never quite in a hurry.
      layers.push([string(root, 1.4, 0.4), t, 0.5], [string(root + 12, 0.7, 0.4), t + 3 * half, 0.2], [string(root + 7 > 48 ? root - 5 : root + 7, 1.2, 0.4), t + 4 * half, 0.36], [string(root + 12, 0.7, 0.4), t + 7 * half, 0.17]);
      (part === 2 ? [x, y, z, y, x + 12, z, y, z] : [0, x, y, z, 0, y, z, y]).forEach((n, i) => n && layers.push([string(n, 1.3, 0.45), t + i * half, 0.17]));
      if (part > 0) layers.push(...beat('x..o..x.', wood, t, half, 0.11), ...beat('..o...oo', tick, t, half, 0.07));
      if (part > 1) layers.push(...beat('x.....o.', skin, t, half, 0.24));
      // A pipa answers wherever the tune rests.
      if (part === 1 || part === 3) { if (b === 3) [74, 72, 69, 72].forEach((n, i) => layers.push([lute(n, 0.4), t + (2 + i / 2) * half, 0.17])); if (b === 7) [65, 69, 72, 77].forEach((n, i) => layers.push([lute(n, 0.5), t + (2 + i) * half, 0.17])); }
      if (part === 2 && b % 4 === 3) [81, 79, 77, 74].forEach((n, i) => layers.push([lute(n, 0.4), t + (1 + i) * half, 0.15]));
      if (b % 4 === 0) layers.push([chime(part === 2 ? 86 : 84), t, 0.045]);
    });
    if (part === 1) layers.push([sweep([60, 62, 65, 67, 69, 72, 74, 77], half / 4, 1.2), t0 + 8 * bar - 2 * half, 0.14]);
  });
  return finish(mix(32 * bar, layers, true), { wet: 0.13, tail: 0.9, loud: 0.13 });
}

// ---- Yellow Wind Ridge: a dry, high place. The flat second (E flat) gives it the desert ----
const RIDGE = [
  62, 0, 0, 0, 0, 63, 62, 0, 60, 0, 0, 0, 62, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  69, 0, 0, 0, 0, 70, 69, 67, 65, 0, 0, 0, 67, 0, 63, 0, 62, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  74, 0, 0, 0, 0, 75, 74, 72, 69, 0, 0, 0, 72, 0, 70, 69, 67, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  69, 0, 70, 0, 69, 67, 65, 0, 63, 0, 0, 0, 65, 0, 63, 0, 62, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
];
export function ridgeExplore(wind = 1) {
  const half = 30 / 76, bar = 8 * half, bars = 24, layers = [], step = drum(118, 58, 0.17, 0.12, 3), tap = drum(320, 210, 0.04, 0.5, 5), r = random(41);
  // Sixteen bars of tune, then eight with the wind and the strings alone.
  layers.push(...blown(RIDGE, half, 0.3, 2 * bar, { soft: true }));
  const roots = [38, 38, 36, 38, 38, 39, 36, 38];
  for (let b = 0; b < bars; b++) {
    const t = b * bar, root = roots[b % 8];
    layers.push([low(root, root, 3), t, 0.42], ...beat('X..o..x.', step, t, half, 0.4), ...beat(b % 4 === 3 ? '..o.o.oo' : '..o...o.', tap, t, half, 0.13));
    [root + 12, root + 19, root + 24].forEach((n, i) => layers.push([string(n, 1.8, 0.4), t + (2 + i * 2) * half, 0.14]));
    // Camel bells, far off and out of step.
    if (b % 2) layers.push([cloudGong(r() < 0.5 ? 86 : 81, 1.2), t + r() * 6 * half, 0.035]);
    // The strings answer each breath of the flute, bending the flat second down to home.
    if (b >= 2 && b < 18 && (b - 2) % 4 === 3) [[69, 0], [67, 1], [63, 2], [62, 3]].forEach(([n, i]) => layers.push([guzheng(n, 1.8, i === 2 ? 1 : 0), t + i * half, 0.27]));
    if (b >= 18 || b < 2) [62, 0, 63, 0, 62, 60, 0, 57].forEach((n, i) => n && (b % 2 ? i > 3 : i < 4) && layers.push([guzheng(n, 2, n === 63 ? 0.9 : 0), t + i * half, 0.3]));
    if (b % 4 === 0) layers.push([sheng([38, 45, 50], 4 * bar, (u) => Math.sin(Math.PI * clamp(u / (4 * bar))) ** 0.7), t, 0.09]);
  }
  layers.push(...windy([['low', 0.5, 9], ['sand', 4.2, 4, 0.5], ['hollow', 7.6, 8, 0.9], ['breath', 12.3, 6, 0.8], ['sand', 15.1, 5, 0.4], ['low', 17.4, 10], ['hollow', 21.6, 6, 0.8]], bar, 0.12 * wind));
  // The strings carry the wind instead.
  layers.push([swirl(50, 0.13), 5.5 * bar, 0.13], [swirl(57, 0.15, 1), 13.5 * bar, 0.11], [swirl(50, 0.11), 21.5 * bar, 0.13]);
  return finish(mix(bars * bar, layers, true), { wet: 0.2, tail: 1.6, loud: 0.12 });
}

const HUNT = [
  62, 0, 62, 63, 62, 0, 60, 0, 62, 0, 65, 0, 63, 62, 0, 0, 67, 0, 67, 69, 67, 65, 63, 0, 62, 0, 0, 0, 0, 0, 57, 60,
  62, 0, 62, 63, 62, 0, 65, 0, 69, 0, 67, 65, 67, 0, 0, 0, 70, 0, 69, 67, 65, 0, 63, 65, 62, 0, 0, 0, 0, 0, 0, 0,
];
const CHASE = [
  74, 0, 0, 75, 74, 0, 72, 0, 69, 0, 72, 0, 74, 0, 0, 0, 70, 0, 0, 72, 70, 69, 67, 0, 69, 0, 0, 0, 0, 0, 67, 69,
  70, 0, 0, 69, 67, 0, 65, 0, 67, 0, 63, 0, 65, 0, 0, 0, 63, 0, 65, 67, 69, 67, 65, 63, 62, 0, 0, 0, 0, 0, 0, 0,
];
export function ridgeBattle(wind = 1) {
  const half = 30 / 126, step = half / 2, bar = 8 * half, bars = 32, layers = [];
  const great = drum(125, 50, 0.2, 0.35, 3), dum = drum(230, 105, 0.12, 0.4, 4), tek = drum(520, 390, 0.03, 0.8, 5), rim = knock(1250, 0.012), clash = cymbals(0.08);
  const roots = [38, 38, 43, 38, 38, 41, 39, 38], high = [38, 41, 46, 45, 46, 43, 39, 38];
  for (let b = 0; b < bars; b++) {
    const part = Math.floor(b / 8), t = b * bar, last = b % 8 === 7, root = (part === 1 || part === 3 ? high : roots)[b % 8];
    // A galloping hand drum, like riders on hard ground.
    layers.push(...beat(last ? 'X..xX.x.X.X.XXXX' : 'X..x..x.X..x.xx.', dum, t, step, 0.46), ...beat(last ? '..xx.xxxoxxxXXXX' : '..xo.xo...xo.oxo', tek, t, step, 0.3));
    if (part !== 2 || b % 8 > 3) layers.push(...beat('X.....x.X.......', great, t, step, 0.68), ...beat('....x.......x...', rim, t, step, 0.18));
    [...'X.xoX.xoX.xoX.xx'].forEach((c, i) => LOUD[c] && layers.push([string(root + (i % 8 === 6 ? 12 : i % 8 === 3 ? 7 : 0), 0.7, 0.6), t + i * step, 0.3 * LOUD[c]]));
    if (b % 8 === 0) layers.push([clash, t, 0.3], [warGong(2.2), t, 0.13]);
  }
  for (const [part, tune] of [[0, HUNT], [1, CHASE], [2, HUNT], [3, CHASE]]) {
    const t = part * 8 * bar;
    layers.push(...plucked(tune, half, (n) => lute(n, 0.5), 0.5, t));
    if (part % 2) layers.push(...blown(tune, half, 0.19, t, {}), ...plucked(tune, half, (n) => string(n - 12, 1, 0.7), 0.26, t));
    // Long notes shiver under a five-finger roll.
    tune.forEach((n, i) => { if (n && i + 3 < 64 && !tune[i + 1] && !tune[i + 2] && !tune[i + 3]) layers.push([roll(n, 3 * half, 13, (u) => clamp(1 - u / (4 * half))), t + (i + 1) * half, 0.24]); });
  }
  // Zither runs lift each part into the next, and horns join for the last one.
  layers.push([swirl(50, half / 6), 7 * bar, 0.24], [swirl(57, half / 5, 1), 15.25 * bar, 0.2], [swirl(50, half / 6), 23 * bar, 0.24], [swirl(62, half / 5, 1), 31.25 * bar, 0.18]);
  [50, 46, 43, 45, 46, 43, 51, 50].forEach((n, b) => layers.push([brass(n, 7 * half), (24 + b) * bar, 0.26], [brass(n + 7, 7 * half), (24 + b) * bar, 0.16]));
  layers.push(...windy([['breath', 6.6, 3], ['sand', 16.2, 3.5, 0.6], ['low', 21.5, 5]], bar, 0.1 * wind));
  return finish(mix(bars * bar, layers, true), { wet: 0.11, tail: 0.8, loud: 0.19 });
}

const DEMON = [
  50, 0, 50, 51, 50, 0, 48, 50, 53, 0, 51, 50, 0, 0, 50, 0, 50, 0, 50, 51, 50, 0, 55, 0, 57, 0, 55, 53, 51, 0, 50, 0,
  62, 0, 62, 63, 62, 0, 60, 62, 65, 0, 63, 62, 0, 0, 62, 0, 67, 0, 69, 70, 69, 67, 65, 63, 62, 0, 63, 0, 62, 0, 0, 0,
];
const STORM = [
  74, 0, 75, 74, 72, 0, 74, 0, 70, 0, 72, 70, 69, 0, 0, 0, 67, 0, 69, 70, 72, 0, 70, 69, 67, 0, 69, 0, 63, 0, 0, 0,
  74, 0, 75, 74, 77, 0, 75, 74, 72, 0, 70, 0, 69, 0, 67, 69, 70, 69, 67, 65, 67, 65, 63, 62, 63, 0, 62, 0, 62, 0, 0, 0,
];
export function ridgeBoss(wind = 1) {
  const half = 30 / 152, step = half / 2, bar = 8 * half, bars = 40, layers = [];
  const great = drum(118, 44, 0.24, 0.4, 3), dum = drum(220, 96, 0.12, 0.45, 4), tek = drum(480, 340, 0.03, 0.8, 5), clash = cymbals(0.1), gong = warGong(3);
  const horn = (n, s) => filter(tone(s, (t) => hz(n) * (1 - 0.03 * Math.exp(-t * 12)), line([0, 0], [0.05, 1], [s - 0.15, 0.8], [s, 0]), 'saw'), 'low', (t) => 260 + 900 * clamp(t / (s * 0.8)), 1);
  // Bars 24 to 31: the storm gathers. The beat drops to half speed under choir and horns, then climbs into the last part.
  const calm = (b) => b >= 24 && b < 28;
  const roots = [38, 38, 39, 38, 38, 43, 41, 39], high = [38, 46, 43, 39, 38, 45, 46, 39];
  for (let b = 0; b < bars; b++) {
    const t = b * bar, loud = (b >= 8 && b < 24) || b >= 32, last = b % 8 === 7, root = (loud ? high : roots)[b % 8];
    if (calm(b)) {
      layers.push(...beat(b < 26 ? 'X.....x.X.......' : 'X.....x.X...x.x.', great, t, step, 0.95), ...beat(b < 26 ? '............o.x.' : '....x...x.x.xxxx', dum, t, step, 0.42), [gong, t, b % 2 ? 0.16 : 0.34], [clash, t, 0.26]);
      [0, 2, 4, 6].forEach((i) => layers.push([string([38, 46, 43, 45][b - 24], 1.2, 0.5), t + i * half, 0.34]));
      continue;
    }
    layers.push(...beat(last ? 'X.xxX.xxX.X.X.X.' : 'X..xX..xX.x.X..x', great, t, step, 0.78), ...beat(last ? 'xxxxxxxxXXXXXXXX' : '..x.X.x...xxX.xx', dum, t, step, 0.48), ...beat(loud ? 'XoxoXoxxXoxoXoxx' : 'x.oxx.oxx.oxx.ox', tek, t, step, 0.28));
    [...'XoxoXoxoXoxoXoxo'].forEach((c, i) => layers.push([string(root + (i % 8 === 6 ? 13 : 0), 0.6, 0.6), t + i * step, 0.26 * LOUD[c]]));
    if (loud) layers.push(...beat('x.......x.......', clash, t, step, 0.2));
    if (b % 4 === 0) layers.push([gong, t, b % 8 ? 0.18 : 0.32], [clash, t, 0.35]);
    if (b % 4 === 3) layers.push([horn(39, 4 * half), t, 0.24], [horn(38, 4 * half), t + 4 * half, 0.26]); else if (b % 2 === 0) layers.push([horn(26, 14 * half), t, 0.26]);
  }
  for (const [start, tune] of [[0, DEMON], [8, STORM], [16, STORM], [32, STORM]]) {
    const t = start * bar;
    layers.push(...plucked(tune, half, (n) => lute(n, 0.45), 0.5, t), ...plucked(tune, half, (n) => string(n > 60 ? n - 12 : n, 0.9, 0.7), 0.34, t));
    if (start > 8) layers.push(...blown(tune, half, 0.2, t, {}));
  }
  layers.push(...plucked(DEMON.slice(32), half, (n) => lute(n, 0.45), 0.5, 28 * bar), ...plucked(DEMON.slice(32), half, (n) => string(n - 12, 0.9, 0.7), 0.36, 28 * bar));
  // The storm theme, slow and wide: horns call, the choir answers, and the zither swirls between them.
  layers.push(...horns([62, 0, 0, 0, 69, 0, 0, 67, 70, 0, 0, 0, 69, 0, 65, 0, 67, 0, 0, 0, 74, 0, 0, 72, 73, 0, 0, 0, 0, 0, 0, 0], half, 0.6, 24 * bar));
  layers.push(...horns([50, 0, 0, 0, 57, 0, 0, 55, 58, 0, 0, 0, 57, 0, 53, 0, 55, 0, 0, 0, 62, 0, 0, 60, 61, 0, 0, 0, 0, 0, 0, 0], half, 0.48, 24 * bar));
  ['50 57 62 65', '46 58 62 65', '43 58 62 67', '45 57 61 64'].forEach((c, k) => layers.push([choir(c, 8 * half + 0.2, k + 1), (24 + k) * bar, 0.55 + k * 0.05]));
  [[24.5, 50, 0], [25.5, 58, 1], [26.5, 55, 0]].forEach(([b, n, d]) => layers.push([swirl(n, half / 5, d), b * bar, 0.2]));
  // Four bars of climbing horns over the full beat.
  layers.push(...horns([62, 0, 0, 62, 63, 0, 0, 0, 65, 0, 0, 65, 67, 0, 0, 0, 69, 0, 0, 69, 70, 0, 0, 0, 72, 0, 0, 72, 73, 0, 73, 73], half, 0.46, 28 * bar));
  ['50 57 62', '53 58 65', '55 62 67', '57 61 64 69'].forEach((c, k) => layers.push([choir(c, 8 * half + 0.1, k + 6), (28 + k) * bar, 0.42 + k * 0.07]));
  // The last part has everything: choir on every bar and horns under the tune.
  const chords = ['50 57 62 65', '46 58 62 65', '43 55 62 70', '51 55 58 67', '50 57 65 69', '45 53 60 69', '46 58 62 65', '51 55 58 63'];
  chords.forEach((c, k) => layers.push([choir(c, 8 * half + 0.1, k + 11), (32 + k) * bar, 0.62], [brass(+c.split(' ')[0], 7.6 * half), (32 + k) * bar, 0.38], [brass(+c.split(' ')[1], 7.6 * half), (32 + k) * bar, 0.28]));
  chords.forEach((c, k) => layers.push([choir(c.split(' ').slice(0, 2).join(' '), 8 * half + 0.1, k + 21), (16 + k) * bar, 0.28]));
  layers.push([swirl(50, half / 6), 15 * bar, 0.2], [swirl(50, half / 6), 31 * bar, 0.26], [swirl(62, half / 5, 1), 39.2 * bar, 0.18]);
  layers.push(...windy([['low', 7, 4], ['breath', 23.4, 5], ['sand', 29.5, 3, 0.5]], bar, 0.12 * wind));
  // It starts held back and ends at full height, then drops as it comes round again.
  const height = line([0, 0.74], [8 * bar, 0.8], [23.5 * bar, 0.86], [28 * bar, 0.92], [32 * bar, 1.15], [39.5 * bar, 1.18], [40 * bar, 0.74]);
  return finish(gain(mix(bars * bar, layers, true), height), { wet: 0.14, tail: 1.1, loud: 0.2 });
}

export const PLACES = { gao_village: gaoVillage, yellow_wind_explore: ridgeExplore, yellow_wind_battle: ridgeBattle, yellow_wind_boss: ridgeBoss };
