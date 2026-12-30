// The town: warm, slow and a little wistful, because players come back to it often. It plays indoors and out.
// Same five notes as the battle music, but at home on F instead of D.
// The third part, the reprise, remembers the last boss the party beat: that boss's tune, slowed to a walk.
// For a new boss, add its tune to REPRISES and save it in make.mjs as music/town-<boss>.
import { RATE, drum, filter, bowl, gain, hz, line, mix, random, room } from './kit.mjs';
import { cloudGong, dizi, fish, harmonic, pipa, qin, roll, sheng, sweep, zheng } from './chinese.mjs';

const TEMPO = 72, HALF = 30 / TEMPO, BAR = 8 * HALF;
// One number per half beat, 0 for a rest. Eight to a bar, eight bars to a part.
const HOME = [
  69, 0, 0, 72, 74, 0, 72, 0, 69, 0, 67, 0, 65, 0, 0, 0, 67, 0, 0, 69, 72, 0, 69, 0, 67, 0, 0, 0, 0, 0, 65, 67,
  69, 0, 0, 72, 74, 0, 77, 0, 74, 0, 72, 0, 69, 0, 0, 0, 67, 0, 69, 0, 65, 0, 62, 0, 65, 0, 0, 0, 0, 0, 0, 0,
];
const FLUTE = [
  72, 0, 0, 0, 74, 72, 69, 0, 72, 0, 0, 0, 0, 0, 69, 67, 65, 0, 67, 0, 69, 0, 72, 69, 67, 0, 0, 0, 0, 0, 0, 0,
  72, 0, 0, 0, 74, 0, 77, 0, 79, 0, 77, 74, 72, 0, 0, 0, 74, 0, 72, 69, 67, 0, 69, 0, 65, 0, 0, 0, 0, 0, 0, 0,
];
// Eight bars and eight chords each. `breath` makes the flute breathe every two bars; `heart` puts a far-off war drum
// under it, `wind` a hand circling the zither.
const REPRISE_BATTLE = [
  62, 0, 69, 0, 67, 69, 65, 0, 62, 0, 0, 60, 62, 0, 0, 0, 65, 0, 67, 69, 72, 0, 69, 67, 69, 0, 0, 0, 0, 0, 0, 0,
  74, 0, 72, 69, 0, 0, 67, 69, 67, 0, 65, 62, 0, 0, 60, 0, 62, 0, 65, 0, 67, 0, 69, 0, 67, 0, 0, 0, 0, 0, 0, 0,
];
// The Black Wind Demon's tune, bars 1 to 4 and 9 to 12, an octave up and at half the speed.
const REPRISE_BEAR = [
  62, 0, 0, 62, 65, 0, 62, 0, 67, 0, 65, 62, 0, 0, 60, 0, 62, 0, 0, 62, 65, 0, 69, 0, 72, 0, 69, 67, 69, 0, 0, 0,
  74, 0, 77, 74, 0, 72, 74, 0, 79, 0, 77, 74, 72, 0, 69, 0, 74, 0, 77, 79, 81, 0, 79, 77, 79, 0, 74, 0, 77, 0, 0, 0,
];
// The Yellow Wind Demon's tune, then the second half of its storm theme, at half the speed. The flat second (E flat) is the desert.
const REPRISE_WIND = [
  62, 0, 62, 63, 62, 0, 60, 62, 65, 0, 63, 62, 0, 0, 62, 0, 67, 0, 69, 70, 69, 67, 65, 63, 62, 0, 63, 0, 62, 0, 0, 0,
  74, 0, 75, 74, 77, 0, 75, 74, 72, 0, 70, 0, 69, 0, 67, 69, 70, 69, 67, 65, 67, 65, 63, 62, 63, 0, 62, 0, 62, 0, 0, 0,
];
// Open chords, low to high.
const F = [41, 48, 53, 57, 60], D = [38, 45, 50, 53, 57], C = [36, 43, 48, 55, 60], G = [43, 50, 55, 60, 62];
const GM = [43, 50, 55, 58, 62], BB = [46, 53, 58, 62, 65], EB = [39, 46, 51, 55, 58]; // only for the Yellow Wind Demon
const REPRISES = {
  battle: { tune: REPRISE_BATTLE, chords: [D, D, F, F, D, G, D, C] }, // before any boss is beaten
  black_wind_demon: { tune: REPRISE_BEAR, chords: [D, G, D, F, D, G, F, D], breath: true, heart: true },
  yellow_wind_demon: { tune: REPRISE_WIND, chords: [D, BB, GM, D, BB, F, EB, D], breath: true, wind: true },
};
const chordsWith = (reprise) => [
  F, D, C, C, F, D, C, F,
  F, F, D, C, F, G, C, F,
  ...reprise,
  F, D, C, C, F, D, C, F,
];

export function town(boss = 'battle') {
  const { tune: reprise, chords, breath = false, heart = false, wind = false } = REPRISES[boss];
  const r = random(41), layers = [], memo = new Map();
  const once = (key, make) => { if (!memo.has(key)) memo.set(key, make()); return memo.get(key); };
  // Hands are never exact: a few thousandths late, a little louder or softer.
  const play = (x, t, loud) => layers.push([x, t + r() * 0.018, loud * (0.86 + r() * 0.24)]);
  const string = (n, s, press = 0) => once(`z${n}/${s}/${press}`, () => filter(zheng(n, s, press), 'low', 3600));
  const long = (tune, i) => tune.slice(i + 1, i + 4).every((m) => !m);

  const zither = (tune, part, loud) => tune.forEach((n, i) => {
    if (!n) return;
    const t = (part * 64 + i) * HALF;
    play(string(n, 2.4, long(tune, i) ? -2 : 0), t, loud); // held notes are pressed up into pitch
    if (long(tune, i)) play(string(n - 12, 2.4), t + 0.03, loud * 0.4);
  });
  // The flute breathes wherever the tune rests for two beats.
  const pipe = (tune, part, loud, breath = false) => {
    let phrase = [], from = 0;
    const end = (i) => {
      if (!phrase.length) return;
      const s = (i - from) * HALF - 0.1;
      layers.push([gain(filter(dizi(phrase, s, { soft: true }), 'low', 3000), line([0, 0.6], [Math.min(0.9, s * 0.4), 1], [s * 0.75, 0.85], [s, 0.25])), (part * 64 + from) * HALF + 0.02, loud]);
      phrase = [];
    };
    tune.forEach((n, i) => {
      if (n && phrase.length && (phrase.at(-1)[1] === n || (breath && i % 16 === 0))) end(i); // tongue a repeated note
      if (n) { if (!phrase.length) from = i; phrase.push([(i - from) * HALF, n]); }
      else if (phrase.length && tune.slice(i - 2, i + 1).every((m) => !m) && i % 8 >= 6) end(i);
    });
    end(63);
  };

  // Left hand of the zither: a broken chord that rolls up and falls back, sparser in the first part.
  chordsWith(chords).forEach((c, bar) => {
    const part = bar >> 3, t = bar * BAR;
    play(once(`q${c[0]}`, () => gain(qin(c[0], c[0], 4.2), (u) => Math.exp(-u / 1.5))), t, 0.4); // rings into the next bar
    const hand = part === 0 ? [0, 0, 1, 0, 2, 0, 3, 0] : part === 2 ? [0, 0, 1, 2, 0, 0, 3, 0] : [0, 1, 2, 3, 4, 3, 2, 1];
    hand.forEach((k, i) => { if (k) play(string(c[k], 2), t + i * HALF, 0.17); });
    layers.push([once(`s${c[0]}`, () => filter(sheng([c[2], c[3], c[4]], BAR + 0.8, line([0, 0], [1.2, 1], [BAR - 0.6, 0.9], [BAR + 0.8, 0])), 'low', 900)), t, part === 0 ? 0.045 : 0.075]);
  });

  zither(HOME, 0, 0.42);
  pipe(FLUTE, 1, 0.2);
  pipe(reprise, 2, 0.21, breath);
  zither(HOME, 3, 0.4);

  // Pipa: small answers in the gaps, never over the tune. [bar, half beat, notes]
  for (const [bar, i, notes] of [[9, 3, [77, 74, 72]], [11, 3, [72, 74, 72, 69]], [15, 2, [69, 72, 74, 72]], [25, 5, [72, 74, 77]], [27, 2, [72, 74, 72]], [29, 5, [77, 74, 72]]])
    notes.forEach((n, k) => play(once(`p${n}`, () => filter(pipa(n, 0.9), 'low', 4200)), bar * BAR + (i + k) * HALF, 0.13));
  layers.push([filter(roll(69, 2 * HALF * 2, 11, line([0, 0.2], [0.8, 0.7], [1.6, 0.1])), 'low', 3500), 19 * BAR + 3 * HALF, 0.07]);

  // Someone keeping time at the next table: a soft hand drum and a wooden fish, only when the tune is full.
  const pat = filter(drum(150, 88, 0.12, 0.12, 8), 'low', 900), tap = filter(fish(430), 'low', 1800);
  for (const part of [1, 3]) for (let b = 0; b < 8; b++) {
    const t = (part * 8 + b) * BAR;
    if (part === 3 && b === 7) break;
    play(pat, t, 0.22); play(pat, t + 5 * HALF, 0.12); play(tap, t + 4 * HALF, 0.05); if (b % 2) play(tap, t + 7 * HALF, 0.03);
  }
  if (heart) for (let b = 16; b < 24; b++) { play(pat, b * BAR, 0.2); play(pat, b * BAR + 3 * HALF, 0.11); }
  if (wind) for (const [bar, from] of [[17.5, 50], [19.4, 55], [21.5, 50], [23.4, 53]]) {
    const up = [0, 3, 5, 7, 10, 12, 15, 17].map((k) => from + k).map((n) => ([52, 64].includes(n) ? n + 1 : n));
    layers.push([filter(sweep([...up, ...up.slice(1, -1).reverse()], 0.12, 1.4), 'low', 2600), bar * BAR, 0.09]);
  }
  // A bowl opens each part, and clear overtones lead the end back to the start.
  for (let p = 0; p < 4; p++) layers.push([bowl(hz(p === 2 ? 50 : 53), 6, 0.05), p * 8 * BAR, 0.07]);
  [[3, 72], [4, 77], [5, 81], [6, 84]].forEach(([i, n]) => { for (const bar of [7, 31]) play(harmonic(n, 2.4), bar * BAR + i * HALF, 0.07); });
  for (const [bar, n] of [[16, 86], [20, 81], [23, 84]]) play(filter(cloudGong(n, 2), 'low', 4000), bar * BAR + 6 * HALF, 0.035);

  // A small wooden room. Set quieter than the battle music, and the end runs into the start.
  const wet = room(mix(32 * BAR, layers, true), { wet: 0.2, tail: 1.3, dark: 0.6, wrap: true });
  let sum = 0; for (const v of wet) sum += v * v;
  const k = 0.115 / Math.sqrt(sum / wet.length);
  return wet.map((v) => 0.9 * Math.tanh(v * k / 0.9));
}
export { RATE };
