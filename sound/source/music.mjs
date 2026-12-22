// The battle and boss music. The tunes are the ones the game already had; the drums, pace and backing are new.
import { RATE, clamp, drum, filter, flute, gain, hit, hz, knock, level, line, metal, mix, noise, pluck, room, tone } from './kit.mjs';

// One number per half beat, 0 for a rest. Eight to a bar.
const BATTLE = {
  tempo: 116,
  tune: [
    62, 0, 69, 0, 67, 69, 65, 0, 62, 0, 0, 60, 62, 0, 0, 0, 65, 0, 67, 69, 72, 0, 69, 67, 69, 0, 0, 0, 0, 0, 67, 65,
    74, 0, 72, 69, 0, 67, 69, 0, 67, 0, 65, 62, 0, 0, 60, 0, 62, 65, 67, 0, 65, 62, 60, 0, 62, 0, 0, 0, 0, 0, 0, 0,
    62, 0, 65, 0, 67, 0, 69, 72, 74, 0, 0, 72, 69, 0, 0, 0, 77, 0, 74, 72, 74, 0, 69, 0, 72, 0, 69, 67, 69, 0, 0, 0,
    69, 0, 67, 65, 67, 0, 62, 0, 65, 0, 62, 60, 57, 0, 0, 0, 60, 62, 65, 0, 67, 65, 60, 0, 62, 0, 0, 0, 0, 0, 0, 0,
  ],
  bass: [38, 38, 41, 45, 38, 43, 36, 38, 38, 38, 41, 45, 43, 45, 36, 38],
  flute: [[8, 74, 8], [9, 69, 8], [10, 77, 6], [11, 72, 8], [12, 69, 8], [13, 65, 6], [14, 67, 8], [15, 62, 8]],
};
const BOSS = {
  tempo: 148,
  tune: [
    50, 0, 0, 50, 53, 0, 50, 0, 55, 0, 53, 50, 0, 0, 48, 0, 50, 0, 0, 50, 53, 0, 57, 0, 60, 0, 57, 55, 57, 0, 0, 0,
    62, 0, 62, 60, 0, 57, 60, 0, 57, 0, 55, 53, 0, 50, 53, 0, 55, 57, 60, 0, 62, 60, 57, 55, 57, 0, 53, 0, 50, 0, 0, 0,
    62, 0, 65, 62, 0, 60, 62, 0, 67, 0, 65, 62, 60, 0, 57, 0, 62, 0, 65, 67, 69, 0, 67, 65, 67, 0, 62, 0, 65, 0, 0, 0,
    69, 67, 65, 62, 65, 62, 60, 57, 60, 57, 55, 53, 55, 53, 50, 48, 50, 0, 53, 0, 55, 0, 57, 0, 50, 0, 50, 0, 50, 0, 0, 0,
  ],
  bass: [38, 38, 38, 41, 38, 41, 43, 38, 38, 43, 45, 43, 45, 41, 36, 38],
  flute: [[8, 62, 8], [9, 67, 8], [10, 69, 8], [11, 65, 8]],
};

// ---- the drum kit ----
const great = drum(120, 46, 0.24, 0.35, 3), middle = drum(210, 92, 0.13, 0.4, 4), small = drum(430, 300, 0.035, 0.7, 5), rim = knock(1150, 0.014), wood = knock(780, 0.03);
const cymbal = level(gain(filter(noise(0.5, 1, 6), 'high', 5200), hit(0.001, 0.09)));
const gong = level(mix(3.5, [[metal(82, 3.5, [1, 1.48, 1.97, 2.63, 3.3, 4.4, 5.7])], [gain(filter(noise(2.5, 1, 7), 'band', 900, 0.8), line([0, 0], [0.25, 1], [2.5, 0])), 0, 0.25]]));

// A bar is 16 characters: X loud, x normal, o soft. Returns layers for that bar.
const LOUD = { X: 1, x: 0.7, o: 0.38 };
const beat = (pattern, sound, start, step, loud) => [...pattern].flatMap((c, i) => (LOUD[c] ? [[sound, start + i * step, LOUD[c] * loud]] : []));

function strings({ tune, bass, flute: airs }, half, { drive: busy, tuneLoud, bassLoud }) {
  const out = [], memo = new Map(), string = (n, s = 1.8, b = 0.6) => { const k = `${n}/${s}/${b}`; if (!memo.has(k)) memo.set(k, pluck(n, s, b)); return memo.get(k); };
  tune.forEach((n, i) => {
    if (!n) return;
    out.push([string(n), i * half, tuneLoud]);
    if (i >= 64) out.push([string(n + 12, 1, 0.8), i * half, tuneLoud * 0.35]); // the second half is doubled above
    if (tune.slice(i + 1, i + 4).every((m) => m === 0) && i + 3 < tune.length) for (let k = 1; k < 7; k++) out.push([string(n), (i + k / 2) * half, tuneLoud * (0.48 - k * 0.05)]);
  });
  bass.forEach((n, bar) => [...busy].forEach((c, i) => { if (LOUD[c]) out.push([string(n + (i % 8 === 6 ? 7 : 0), 0.9, 0.5), (bar * 8 + i / 2) * half, bassLoud * LOUD[c]]); }));
  for (const [bar, n, length] of airs) out.push([flute(n, length * half), bar * 8 * half, 0.17]);
  return out;
}

export function battle() {
  const half = 30 / BATTLE.tempo, step = half / 2, length = 128 * half, layers = strings(BATTLE, half, { drive: 'X...x.x.X...x.x.', tuneLoud: 0.5, bassLoud: 0.42 });
  for (let b = 0; b < 16; b++) {
    const t = b * 8 * half, late = b >= 8, fill = b % 4 === 3;
    layers.push(...beat(fill ? 'X..x..X.X.x.X.X.' : 'X..x..x.X..x..x.', great, t, step, 0.75));
    layers.push(...beat(fill ? '....x...xxoxXXXX' : '....X..o....X.oo', middle, t, step, 0.5));
    layers.push(...beat(late ? 'oxoXoxoxoxoXoxox' : '..x...x...x...xo', small, t, step, 0.3));
    layers.push(...beat('x...x.x...x.x...', wood, t, step, 0.16));
    if (late) layers.push(...beat('....x.......x...', cymbal, t, step, 0.22));
    if (b % 8 === 0) layers.push([cymbal, t, 0.4], [gong, t, 0.22]);
  }
  return finish(mix(length, layers, true));
}

export function boss() {
  const half = 30 / BOSS.tempo, step = half / 2, length = 128 * half, layers = strings(BOSS, half, { drive: 'XoxoXoxoXoxoXoxo', tuneLoud: 0.52, bassLoud: 0.36 });
  // A low horn that leans on the note a half step above home, which never sounds safe.
  const horn = (n, s) => filter(tone(s, (t) => hz(n) * (1 - 0.03 * Math.exp(-t * 12)), line([0, 0], [0.05, 1], [s - 0.15, 0.8], [s, 0]), 'saw'), 'low', (t) => 260 + 900 * clamp(t / (s * 0.8)), 1);
  for (let b = 0; b < 16; b++) {
    const t = b * 8 * half, late = b >= 8, fill = b % 4 === 3, roll = b % 8 === 7;
    layers.push(...beat(fill ? 'X.xxX.xxX.X.X.X.' : 'X..xX.x.X..xX.xx', great, t, step, 0.85));
    layers.push(...beat(roll ? 'ooooxxxxxxxxXXXX' : fill ? 'x.xxX.xxxxxxXXXX' : '..x.X..x..x.X.xx', middle, t, step, 0.55));
    layers.push(...beat(late ? 'XoxoXoxoXoxoXoxx' : 'xoooxoooxoooxoox', small, t, step, 0.32));
    layers.push(...beat('..x..x....x..x..', rim, t, step, 0.22));
    layers.push(...beat(late ? 'x...x...x...x...' : '....x.......x...', cymbal, t, step, 0.2));
    if (b % 4 === 0) layers.push([gong, t, b % 8 ? 0.3 : 0.5], [cymbal, t, 0.4]);
    if (fill) layers.push([horn(39, 4 * half), t, 0.26], [horn(38, 4 * half), t + 4 * half, 0.28], [horn(46, 4 * half), t, 0.12], [horn(45, 4 * half), t + 4 * half, 0.13]);
    else if (b % 2 === 0) layers.push([horn(26, 14 * half), t, 0.3]);
  }
  return finish(mix(length, layers, true));
}
// Sets the drums in a stone hall, and rounds off the loudest moments. The end still runs into the start.
function finish(x) {
  const wet = room(x, { wet: 0.12, tail: 0.8, dark: 0.5, wrap: true });
  let sum = 0; for (const v of wet) sum += v * v;
  const k = 0.2 / Math.sqrt(sum / wet.length);
  return wet.map((v) => 0.9 * Math.tanh(v * k / 0.9));
}
export { RATE };
