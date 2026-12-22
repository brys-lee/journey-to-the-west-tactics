// Every effect Claude has made for the sound folder. Each returns samples and is saved under its own name.
import { air, bowl, bubble, bubbles, clamp, crackle, drift, drive, drum, fill, filter, gain, hit, hz, knock, level, line, metal, mix, noise, RATE, random, room, throat, tone } from './kit.mjs';
import { bronze, clapper, cloudGong, cymbals, dizi, fish, harmonic, largeGong, pipa, qin, roll, sheng, smallGong, stone, sweep, warGong, zheng } from './chinese.mjs';

const cave = (x, o) => room(x, { wet: 0.22, tail: 0.7, extra: 0.25, ...o });
const boom = (from, to, fall, seed) => drum(from, to, fall, 0.35, seed);
const splash = (seconds, seed, bright = 5000) => mix(seconds, [
  [gain(filter(filter(noise(seconds, 1, seed), 'low', (t) => 900 + bright * Math.exp(-t * 6)), 'high', 350), hit(0.006, seconds * 0.22))],
  [bubbles(seconds, 26, 500, 2600, seed, (t) => Math.exp(-t * 3)), 0.03, 0.35],
]);
const flames = (seconds, env, seed, low = 240) => {
  const flick = drift(17, seed), lick = drift(7, seed + 1);
  return mix(seconds, [
    [gain(filter(noise(seconds, 1, seed), 'low', (t) => low + 260 * lick(t), 0.8), (t) => env(t) * (0.45 + 0.75 * lick(t))), 0, 2.2],
    [gain(filter(noise(seconds, 1, seed + 2), 'band', (t) => 1300 + 1400 * flick(t), 0.8), (t) => env(t) * flick(t) ** 2), 0, 0.55],
  ]);
};
// Acid at work: a steady fizz made of thousands of tiny snaps, with a harsh frying edge and no bubbles.
const acid = (seconds, seed, env, low = 3200) => {
  const r = random(seed), flutter = drift(60, seed + 1), surge = drift(8, seed + 2);
  return level(mix(seconds, [
    [filter(fill(seconds, () => (r() < 0.035 ? (r() * 2 - 1) * (0.5 + 1.6 * r() ** 6) : 0)), 'high', low), 0, 1.5],
    [gain(filter(noise(seconds, 1, seed + 3), 'high', low + 1500), (t) => 0.2 + 0.5 * flutter(t) ** 2 * (0.4 + surge(t))), 0, 0.7],
    [gain(filter(noise(seconds, 1, seed + 4), 'band', 1500, 1), (t) => flutter(t + 1) ** 4), 0, 0.5],
  ]).map((v, i) => v * env(i / RATE)));
};
// A stamp or a great drum with real weight. It is pushed hard, so the bass is still there on small speakers.
const stomp = (seconds = 1, deep = 44) => level(drive(mix(seconds, [[boom(170, deep + 12, seconds * 0.2)], [tone(seconds, (t) => deep + 45 * Math.exp(-t * 14), hit(0.004, seconds * 0.32)), 0, 1.1], [gain(filter(noise(0.2, 1, 11), 'low', 260), hit(0.002, 0.05)), 0, 1.4]]), 2.4)).map((v, i) => v * clamp((seconds - i / RATE) / (seconds * 0.4)));
// A dragon's shriek: a torn, rising scream that breaks at the top and rasps on the way down.
const shriek = (seconds, seed, high = 1) => {
  const pitch = line([0, 420 * high], [seconds * 0.22, 1050 * high], [seconds * 0.45, 1240 * high], [seconds * 0.7, 900 * high], [seconds, 430 * high]), tear = drift(55, seed), env = line([0, 0], [seconds * 0.1, 0.8], [seconds * 0.4, 1], [seconds * 0.75, 0.6], [seconds, 0]);
  const cords = mix(seconds, [[tone(seconds, (t) => pitch(t) * (0.94 + 0.12 * tear(t)), 1, 'saw')], [tone(seconds, (t) => pitch(t) * 0.503 * (0.95 + 0.1 * tear(t + 2)), 1, 'saw'), 0, 0.8], [tone(seconds, (t) => pitch(t) * 1.49, 1, 'saw'), 0, 0.35], [noise(seconds, 1, seed), 0, 0.7]]);
  const mouth = mix(seconds, [[filter(cords, 'band', (t) => pitch(t) * 1.3, 1.6)], [filter(cords, 'band', 2300, 2.5), 0, 0.8], [filter(cords, 'band', 3500, 3), 0, 0.45]]);
  return level(gain(drive(level(mouth), 2.2), (t) => env(t) * (0.55 + 0.45 * Math.sin(6.2832 * 74 * t) * (0.4 + 0.6 * tear(t + 4)))));
};
// A choir of many voices on an open "ah".
const choir = (notes, seconds, env, seed) => mix(seconds, notes.map((n, i) => [throat(seconds, (t) => hz(n) * (1 + 0.005 * Math.sin(t * 32 + i)), [[700, 3, 1], [1150, 4, 0.6], [2800, 5, 0.18]], { voices: 6, spread: 0.009, breath: 0.14, rough: 0.8, seed: seed + i, env }), 0, 1 / Math.sqrt(notes.length)]));

// Shared sounds, under the names that the game already uses.
export const SHARED = {
  // Lights with a thump, then flickers, snaps and pops. Wind is smooth; this never is.
  fire: () => cave(mix(1.35, [
    [gain(filter(noise(0.3, 1, 4), 'low', (t) => 1500 * Math.exp(-t * 9) + 150), hit(0.012, 0.09)), 0, 2.4], [boom(130, 48, 0.09), 0, 0.7],
    [flames(1.35, line([0, 0], [0.05, 1], [0.6, 0.7], [1.3, 0]), 12), 0, 0.8], [crackle(1.3, 95, 7, line([0, 0.3], [0.08, 1], [0.8, 0.9], [1.3, 0.35])), 0.03, 1.3],
  ]), { wet: 0.1, extra: 0.1 }),
  // A huge bear: chest first, throat second, nothing up in the nose.
  roar: () => cave(mix(1.7, [
    [filter(throat(1.6, line([0, 62], [0.35, 96], [0.8, 84], [1.6, 44]), [[170, 1.2, 1], [360, 1.6, 0.8], [720, 2, 0.28]], { voices: 7, spread: 0.16, breath: 1.5, rough: 2.2, env: line([0, 0], [0.14, 0.8], [0.4, 1], [0.9, 0.75], [1.6, 0]) }), 'low', 1100), 0, 1],
    [tone(1.6, line([0, 40], [0.35, 58], [1.6, 32]), line([0, 0], [0.12, 1], [0.8, 0.8], [1.6, 0])), 0, 0.75],
    [gain(filter(noise(1.6, 1, 31), 'low', 320), (t) => line([0, 0], [0.3, 1], [1.5, 0])(t) * (0.5 + drift(13, 3)(t))), 0, 1.1],
  ]), { wet: 0.35, tail: 1.1, dark: 0.6, extra: 0.3 }),
};

// One for each magical or special ability, named after it.
export const ABILITIES = {
  // A single pipa string for the hair, a trill on the breath, and an opera gong for the puff.
  // Then one pipa plays a phrase and its double plays it straight back.
  clone: () => cave(mix(1.35, [
    [pipa(86, 0.3), 0, 0.7], [dizi([[0, 81], [0.12, 84]], 0.24, { trill: 2 }), 0.07, 0.28], [smallGong(0.6), 0.3, 0.75], [clapper(), 0.3, 0.6],
    [gain(filter(noise(0.35, 1, 8), 'low', (t) => 2200 * Math.exp(-t * 8) + 200), hit(0.008, 0.07)), 0.3, 0.8],
    ...[74, 77, 79, 81].flatMap((n, i) => [[pipa(n, 0.4), 0.42 + i * 0.07, 0.75], [pipa(n + 12, 0.4), 0.76 + i * 0.07, 0.5]]),
  ])),
  // Up on a whistle of cloud, down with a thud at 0.43 seconds.
  somersault: () => cave(mix(1.05, [
    [air(0.45, line([0, 500], [0.24, 3400], [0.43, 900]), line([0, 0], [0.2, 1], [0.43, 0.3], [0.45, 0]), 1.6), 0, 0.9],
    [tone(0.42, line([0, 520], [0.22, 1500], [0.42, 620]), line([0, 0], [0.06, 0.6], [0.36, 0.5], [0.42, 0])), 0, 0.22],
    [boom(150, 46, 0.11), 0.43, 1.2], [gain(filter(noise(0.5, 1, 14), 'low', 1300), hit(0.01, 0.12)), 0.43, 0.8],
  ])),
  // Three voices on one breath, then six quick arms.
  sixarms: () => cave(mix(1.35, [
    ...[[50, 0], [57, 0.03], [62, 0.06]].map(([n, t]) => [throat(0.9, line([0, hz(n) * 0.9], [0.15, hz(n)], [0.9, hz(n) * 0.94]), [[420, 2, 1], [820, 3, 0.6], [2300, 4, 0.12]], { voices: 3, spread: 0.02, breath: 0.35, rough: 1.4, seed: n, env: line([0, 0], [0.09, 1], [0.5, 0.7], [0.9, 0]) }), t, 0.42]),
    ...[0, 1, 2, 3, 4, 5].flatMap((i) => [[air(0.13, line([0, 900 + i * 180], [0.12, 2600 + i * 220]), line([0, 0], [0.07, 1], [0.13, 0]), 1.5, 40 + i), 0.24 + i * 0.075, 0.7], [knock(420 + (i % 3) * 90, 0.03), 0.33 + i * 0.075, 0.4]]),
    [metal(196, 0.8), 0.3, 0.3], [boom(120, 42, 0.14), 0.3, 0.9],
  ])),

  // A bronze court bell, a hand swept up the zither, and light breaking as a mouth organ chord with cloud gongs.
  sutra: () => cave(mix(1.6, [
    [bronze(62, 1.4), 0, 0.8], [sweep([62, 65, 67, 69, 72, 74, 77, 79, 81, 84], 0.04, 0.8), 0.08, 0.6],
    [sheng([74, 81, 86], 0.95, line([0, 0], [0.09, 1], [0.45, 0.7], [0.95, 0])), 0.45, 0.42], [cloudGong(86), 0.47, 0.5], [cloudGong(93, 0.9), 0.55, 0.3], [cloudGong(98, 0.8), 0.63, 0.18],
  ]), { wet: 0.38, tail: 1.3, dark: 0.2 }),
  // The wooden fish quickens under a pipa roll that climbs and climbs, then cymbals clap shut,
  // the great gong falls, and a low string is stopped dead.
  binding: () => cave(mix(1.4, [
    ...[0, 0.15, 0.27, 0.36, 0.42, 0.47].map((t, i) => [fish(540 + i * 12), t, 0.5 + i * 0.07]),
    [roll(69, 0.2, 26, () => 0.6), 0, 0.5], [roll(72, 0.16, 28, () => 0.8), 0.2, 0.5], [roll(75, 0.15, 30, () => 1), 0.36, 0.55],
    [cymbals(0.035), 0.52, 0.8], [largeGong(0.85), 0.52, 0.6], [clapper(), 0.52, 0.6], [qin(50, 45, 0.7, 0.03), 0.53, 0.9],
  ])),
  // Slow and kind: a sliding guqin note, clear overtones, and a soft bamboo flute that rises and rests. A stone chime closes it.
  heal: () => cave(mix(1.75, [
    [qin(48, 50, 1.5, 0.08), 0, 0.8], ...[[0.12, 74], [0.24, 77], [0.36, 81]].map(([t, n]) => [harmonic(n, 1.1), t, 0.28]),
    [dizi([[0, 69], [0.22, 72], [0.42, 74]], 1.05, { soft: true }), 0.3, 0.42], [zheng(62, 1.2, -1.5), 0.32, 0.35], [zheng(69, 1.1), 0.4, 0.28], [stone(86, 0.7), 0.95, 0.3],
  ]), { wet: 0.4, tail: 1.4, dark: 0.35 }),
  // Monks chanting one long low note, with a bell to open it.
  mantra: () => cave(mix(1.65, [
    ...[38, 45, 50, 57].map((n, i) => [throat(1.55, hz(n), [[line([0, 320], [0.6, 480], [1.5, 300]), 4, 1], [line([0, 800], [0.6, 950], [1.5, 700]), 6, 0.45], [2500, 6, 0.06]], { voices: 3, spread: 0.008, breath: 0.12, rough: 0.8, seed: n, env: line([0, 0], [0.2, 1], [1, 0.8], [1.55, 0]) }), i * 0.02, 0.36 - i * 0.04]),
    [bowl(587.3, 1.5, 0.004), 0, 0.4],
  ]), { wet: 0.45, tail: 1.5, dark: 0.35, extra: 0.15 }),

  // ---- Pigsy ----
  // Two thumps on the chest and a war horn.
  boast: () => cave(mix(1.45, [
    [boom(130, 58, 0.09), 0, 1.1], [boom(130, 58, 0.09), 0.17, 1.2],
    ...[[38, 0.6], [45, 0.42], [50, 0.25]].map(([n, loud]) => [filter(tone(1.05, line([0, hz(n) * 0.94], [0.1, hz(n)], [0.7, hz(n)], [1.05, hz(n) * 0.97]), line([0, 0], [0.09, 1], [0.7, 0.85], [1.05, 0]), 'saw'), 'low', line([0, 200], [0.22, 950], [0.75, 800], [1.05, 220]), 1), 0.32, loud]),
    [boom(110, 44, 0.16), 0.34, 0.9],
  ]), { wet: 0.32, tail: 1 }),
  // The clown's music from the opera: clappers for the bites, a sliding string for the gulp,
  // a cheeky pipa tune, and the small gong with two pats on a drum.
  feast: () => {
    const bite = (seed) => mix(0.16, [[clapper(), 0, 0.9], [crackle(0.12, 22, seed, (t) => Math.exp(-t * 16)), 0.005, 0.9]]);
    return cave(mix(1.55, [[bite(3), 0.03, 1], [bite(4), 0.18, 0.85], [bite(5), 0.33, 1], [smallGong(0.45), 0.33, 0.35], [qin(57, 50, 0.4, 0.02), 0.5, 0.9],
      ...[[0.7, 74], [0.78, 77], [0.86, 79], [0.94, 77], [1.02, 81]].map(([t, n]) => [pipa(n, 0.35), t, 0.7]), [boom(170, 98, 0.06), 1.1, 0.8], [boom(170, 98, 0.06), 1.2, 0.8], [smallGong(0.45), 1.2, 0.6]]), { wet: 0.14 });
  },

  // ---- White Dragon Horse ----
  // Drops gather, shoot, and burst on the target.
  water: () => cave(mix(1.15, [
    [bubbles(0.28, 12, 500, 1500, 21), 0, 0.6], [air(0.3, line([0, 600], [0.28, 2400]), line([0, 0], [0.22, 1], [0.3, 0]), 1.6), 0.18, 0.6], [splash(0.65, 22), 0.46, 1.5], [boom(180, 80, 0.05), 0.46, 0.5],
  ])),
  // A coil of river turning underneath, climbing as it lifts.
  current: () => cave(mix(1.5, [
    [gain(filter(noise(1.45, 1, 23), 'band', (t) => (300 + 650 * t) * (1 + 0.45 * Math.sin(6.283 * (2.2 * t + 1.6 * t * t))), 2.6), line([0, 0], [0.25, 1], [1.05, 0.9], [1.45, 0])), 0, 1.6],
    [bubbles(1.35, 46, 260, 1300, 24, (t) => 0.4 + 0.6 * t), 0, 0.5], [tone(1.35, (t) => 90 * 2 ** (t * 0.9), line([0, 0], [0.2, 1], [1, 0.8], [1.35, 0])), 0, 0.45],
  ])),
  // The sea draws itself up, then comes down on everybody.
  tidalwave: () => cave(mix(1.95, [
    [gain(filter(noise(0.62, 1, 25), 'low', line([0, 180], [0.5, 1500], [0.62, 2400])), line([0, 0], [0.5, 0.9], [0.62, 0.4])), 0, 1.1],
    [gain(filter(noise(1.35, 1, 26), 'low', (t) => 5200 * Math.exp(-t * 2.6) + 350), hit(0.02, 0.38)), 0.52, 1.7], [boom(95, 33, 0.24), 0.52, 1.7],
    [gain(filter(noise(1.3, 1, 27), 'high', 4200), line([0, 0], [0.25, 0.6], [1.3, 0])), 0.6, 0.35], [bubbles(1.2, 40, 350, 1800, 28, (t) => Math.exp(-t * 1.5)), 0.65, 0.5],
  ]), { wet: 0.3, tail: 1.1 }),
  // The dragon draws breath, and breathes out fire.
  dragonfire: () => cave(mix(1.75, [
    [air(0.34, line([0, 700], [0.32, 260]), line([0, 0], [0.26, 1], [0.34, 0]), 1.2, 33), 0, 0.7],
    [filter(throat(1, line([0, 90], [0.2, 130], [1, 62]), [[240, 1.4, 1], [560, 2, 0.6], [1100, 2, 0.2]], { voices: 6, spread: 0.13, breath: 1.4, rough: 2, seed: 35, env: line([0, 0], [0.08, 1], [0.5, 0.6], [1, 0]) }), 'low', 1700), 0.3, 0.8],
    [flames(1.35, line([0, 0], [0.12, 1], [0.6, 0.85], [1.3, 0]), 36, 300), 0.32, 1.1], [boom(105, 36, 0.2), 0.5, 1.4], [crackle(1.15, 120, 37, line([0, 1], [0.6, 0.8], [1.15, 0.3])), 0.52, 1.5],
  ]), { wet: 0.2 }),

  // ---- Sandy ----
  // A dome of river water closes with a glassy ring.
  ward: () => cave(mix(1.4, [
    [bubbles(0.35, 16, 380, 1200, 41, (t) => t * 3), 0, 0.6], [tone(1.05, line([0, 110], [0.12, 165], [1.05, 147]), line([0, 0], [0.05, 1], [1.05, 0])), 0.28, 0.75],
    ...[[523, 0], [784, 0.05], [1175, 0.1]].map(([f, t]) => [bowl(f, 1, 0.03), 0.3 + t, 0.32]), [air(0.5, line([0, 900], [0.3, 3200]), line([0, 0], [0.2, 1], [0.5, 0]), 2, 42), 0.15, 0.35],
  ]), { wet: 0.35, tail: 1.1 }),
  // Dry sand running, faster and lower, until the floor sinks.
  quicksand: () => { const r = random(44), grains = Array.from({ length: 1500 }, () => { const t = r() ** 0.8 * 1.25; return [t, 0.2 + r() * 0.8, r()]; });
    return cave(mix(1.45, [
      [mix(1.4, grains.map(([t, a, f], i) => [filter(noise(0.006, hit(0.0004, 0.0013), i), 'band', 2200 + f * 4200 - t * 1300, 1.1), t, a * line([0, 0.2], [0.35, 1], [1, 0.8], [1.25, 0.1])(t)])), 0, 0.9],
      [gain(filter(noise(1.4, 1, 45), 'low', line([0, 500], [1.3, 130])), line([0, 0], [0.5, 1], [1.4, 0])), 0, 1.3], [tone(0.9, line([0, 120], [0.9, 38]), line([0, 0], [0.12, 1], [0.9, 0])), 0.48, 0.8],
    ]), { wet: 0.12 }); },
  // Nothing but dry bone, low and hollow. Skulls knock past in no fixed time, heap into one another at 0.75 seconds, and the loose ones roll to a stop.
  skullstorm: () => { const r = random(57), bone = (f, loud) => mix(0.16, [[knock(f, 0.017), 0, loud], [knock(f * 1.47, 0.011), 0, loud * 0.7], [knock(f * 2.26, 0.006), 0, loud * 0.35], [filter(noise(0.01, hit(0.0003, 0.002), Math.round(f)), 'band', 1500, 0.9), 0, loud * 0.9]]);
    const rattle = (f, loud) => { let t = 0; return mix(0.3, Array.from({ length: 4 }, (_, i) => { const at = t; t += 0.018 + r() * 0.03; return [bone(f * (0.82 + r() * 0.4), loud * (1 - i * 0.2)), at]; })); };
    return cave(mix(1.55, [
      ...Array.from({ length: 9 }, (_, i) => [rattle([330, 260, 410, 290, 370, 240, 440, 310, 270][i], 1), 0.08 + i * 0.068 + r() * 0.03, 0.55 + i * 0.03]),
      ...Array.from({ length: 9 }, (_, i) => [bone(210 + r() * 260, 1), 0.745 + i * 0.009, 0.8]), [boom(150, 85, 0.04), 0.745, 0.6],
      ...Array.from({ length: 30 }, () => { const t = r() ** 1.5 * 0.62; return [bone(230 + r() * 330, 1), 0.82 + t, 0.62 * Math.exp(-t * 3)]; }),
    ]), { wet: 0.06, tail: 0.3 }); },
  // A sharp hiss, a spatter, and acid eating into whatever it hit.
  spit: () => cave(mix(1.45, [
    [gain(filter(noise(0.3, 1, 61), 'high', 4800), line([0, 0], [0.18, 0.8], [0.27, 1], [0.3, 0])), 0, 0.28], [gain(filter(noise(0.1, 1, 62), 'band', 1700, 0.7), hit(0.001, 0.016)), 0.46, 1.4],
    [acid(0.95, 63, line([0, 1], [0.12, 0.9], [0.5, 0.55], [0.95, 0])), 0.46, 1.9],
  ]), { wet: 0.06 }),
  // A cork pops, three gulps go down, and a heart starts to race.
  elixir: () => cave(mix(1.55, [
    [knock(480, 0.02), 0, 0.9], [gain(filter(noise(0.05, 1, 66), 'band', 1800, 1), hit(0.001, 0.008)), 0, 0.7],
    ...[[0.14, 330], [0.29, 290], [0.44, 250]].map(([t, f]) => [mix(0.16, [[bubble(f, 0.035, 9)], [bubble(f * 1.5, 0.02, 9), 0.05, 0.5]]), t, 1]),
    ...[0.66, 0.78, 0.98, 1.08, 1.23, 1.31].map((t, i) => [boom(100, 48, 0.055), t, 0.8 + i * 0.12]),
    [filter(tone(0.95, line([0, 73], [0.95, 110]), line([0, 0], [0.8, 1], [0.95, 0]), 'saw'), 'low', line([0, 200], [0.9, 1100])), 0.55, 0.4],
  ]), { wet: 0.15 }),
  // Two talisman papers scrape, catch, and pop.
  cinder: () => cave(mix(1.05, [
    [gain(filter(noise(0.2, 1, 67), 'band', line([0, 2400], [0.2, 4600]), 1.2), (t) => (0.4 + 0.6 * drift(90, 68)(t)) * line([0, 0], [0.03, 1], [0.2, 0.2])(t)), 0, 0.8],
    [flames(0.45, line([0, 0], [0.1, 0.6], [0.45, 0.2]), 69, 420), 0.12, 0.5], [boom(230, 85, 0.05), 0.46, 1.1], [gain(filter(noise(0.25, 1, 70), 'low', (t) => 3200 * Math.exp(-t * 14) + 250), hit(0.003, 0.05)), 0.46, 1.5],
    [crackle(0.55, 60, 71, (t) => Math.exp(-t * 3.2)), 0.47, 1.6],
  ]), { wet: 0.12 }),
  // Scales slide round and round, tighter each time. Then the squeeze, and venom burning in.
  venom: () => cave(mix(1.7, [
    [gain(filter(noise(0.6, 1, 72), 'band', (t) => 3800 - 1500 * t, 1), (t) => (0.2 + 0.8 * Math.sin(3.1416 * (3 * t + 7 * t * t)) ** 2) * line([0, 0], [0.1, 1], [0.5, 1], [0.6, 0])(t)), 0, 0.45],
    [boom(110, 42, 0.1), 0.52, 0.9], [acid(1.15, 74, line([0, 0.3], [0.1, 1], [0.6, 0.65], [1.15, 0]), 2600), 0.54, 1.9],
  ]), { wet: 0.08 }),
  // The boss's own weather: a deep howl, and the bear's roar over the top of it.
  blackwind: () => cave(mix(2, [
    ...[[150, 9, 1], [226, 12, 0.8], [318, 14, 0.5]].map(([f, q, loud], i) => [air(1.95, (t) => f * (1 + 0.32 * Math.sin(3.6 * t + i * 1.4) * clamp(t * 2)), line([0, 0], [0.3, 1], [1.2, 0.8], [1.95, 0]), q, 80 + i), 0, loud * 0.6]),
    [gain(filter(noise(1.95, 1, 84), 'band', (t) => 500 + 500 * Math.sin(1.8 * t) ** 2, 0.8), line([0, 0], [0.3, 1], [1.95, 0])), 0, 0.5],
    [filter(throat(1.5, line([0, 66], [0.3, 108], [0.8, 92], [1.5, 48]), [[210, 1.2, 1], [430, 1.5, 0.95], [850, 1.8, 0.45]], { voices: 7, spread: 0.16, breath: 1.4, rough: 2.4, seed: 86, env: line([0, 0], [0.12, 0.85], [0.35, 1], [0.85, 0.8], [1.5, 0]) }), 'low', 1700), 0.25, 1.25],
    [tone(1.5, line([0, 42], [0.35, 58], [1.5, 34]), line([0, 0], [0.15, 1], [0.8, 0.8], [1.5, 0])), 0.25, 0.5],
  ]), { wet: 0.32, tail: 1.1, dark: 0.6 }),

  // ---- learned from the skill webs ----
  // One word, a bell struck and choked, and then nothing moves.
  fixing: () => cave(mix(1.35, [
    [fish(500), 0, 0.5], [fish(500), 0.16, 0.6], [roll(74, 0.2, 30, (t) => 0.4 + 3 * t), 0.28, 0.4],
    [throat(0.42, line([0, 175], [0.08, 196], [0.42, 150]), [[line([0, 330], [0.2, 300]), 3, 1], [line([0, 2100], [0.18, 1300]), 5, 0.35], [820, 3, 0.35]], { voices: 3, spread: 0.02, breath: 0.25, rough: 1.2, seed: 91, env: line([0, 0], [0.02, 1], [0.2, 0.7], [0.42, 0]) }), 0.5, 0.7],
    [gain(bronze(62, 0.5), line([0, 1], [0.12, 0.9], [0.17, 0])), 0.51, 0.9], [clapper(), 0.51, 0.7], [boom(130, 60, 0.07), 0.51, 0.8], [harmonic(93, 0.7), 0.68, 0.22],
  ]), { wet: 0.25 }),
  // Petals open one by one, and somebody is lifted off the ground.
  lotus: () => cave(mix(1.6, [
    [sweep([62, 65, 69, 72, 74, 77], 0.06, 1), 0.02, 0.7], ...[81, 84, 89].map((n, i) => [stone(n, 0.8), 0.3 + i * 0.1, 0.35]),
    [sheng([69, 74, 77], 1.1, line([0, 0], [0.35, 1], [0.7, 0.7], [1.1, 0])), 0.25, 0.35], [air(0.8, line([0, 700], [0.7, 2400]), line([0, 0], [0.4, 1], [0.8, 0]), 1.5, 92), 0.3, 0.25],
  ]), { wet: 0.38, tail: 1.2, dark: 0.3 }),
  // The great temple bell, struck once with a swinging beam.
  bell: () => cave(mix(1.95, [[knock(150, 0.05), 0.29, 0.7], [bronze(45, 1.65), 0.3, 1], [bronze(57, 1.6), 0.3, 0.5], [cloudGong(81, 1.2), 0.34, 0.22], [zheng(69, 0.5), 0, 0.35], [zheng(74, 0.5), 0.12, 0.4]]), { wet: 0.42, tail: 1.6, dark: 0.35 }),
  // Two stamps that shake the floor, the second one enormous, and the ground turns to slow, heavy mud.
  stamp: () => cave(mix(1.8, [
    [stomp(0.4, 52), 0.08, 0.6], [stomp(1.3, 40), 0.3, 1.5],
    [gain(filter(noise(1.35, 1, 93), 'low', (t) => 380 * Math.exp(-t * 1.6) + 90), (t) => line([0, 0], [0.05, 1], [0.6, 0.7], [1.35, 0])(t) * (0.45 + 0.75 * drift(9, 94)(t))), 0.34, 1.5],
    ...[[0.55, 130], [0.75, 110], [0.98, 92]].map(([t, f]) => [gain(filter(noise(0.18, 1, f), 'band', line([0, f * 2], [0.18, f * 5]), 3), line([0, 0], [0.1, 1], [0.18, 0])), t, 0.7]),
  ]), { wet: 0.12, dark: 0.7 }),
  // The dragon springs with a shriek that hangs over the cave, and lands in a burst of scalding steam at 0.43 seconds.
  dragonleap: () => cave(mix(1.75, [
    [shriek(0.95, 96), 0.02, 1.15], [throat(0.8, line([0, 110], [0.25, 190], [0.8, 95]), [[320, 1.6, 1], [760, 2, 0.6]], { voices: 5, spread: 0.1, breath: 0.8, rough: 2, seed: 97, env: line([0, 0], [0.08, 1], [0.45, 0.7], [0.8, 0]) }), 0.02, 0.5],
    [air(0.45, line([0, 600], [0.24, 2600], [0.43, 900]), line([0, 0], [0.2, 1], [0.45, 0]), 1.6, 95), 0, 0.4],
    [splash(0.6, 97), 0.43, 0.9], [stomp(0.6, 48), 0.43, 0.9], [gain(filter(noise(1, 1, 98), 'high', 3000), line([0, 0], [0.05, 1], [0.3, 0.45], [1, 0])), 0.46, 0.22],
  ]), { wet: 0.32, tail: 1.1 }),
  // A low bamboo flute, far off in the fog.
  mist: () => cave(mix(1.8, [
    [dizi([[0, 62], [0.4, 65], [0.62, 60], [0.8, 62]], 1.5, { soft: true }), 0.1, 0.6], [gain(filter(noise(1.75, 1, 99), 'low', line([0, 500], [0.8, 1500], [1.75, 500])), line([0, 0], [0.7, 1], [1.75, 0])), 0, 0.8],
    [cloudGong(74, 1.3), 0.32, 0.22], [qin(38, 38, 1.3), 0.3, 0.35],
  ]), { wet: 0.55, tail: 1.7, dark: 0.45 }),
  // A hand runs down the zither in circles while the water drags everything round.
  whirlpool: () => cave(mix(1.75, [
    ...[0, 1, 2].flatMap((k) => [81, 77, 74, 72, 69].map((n, i) => [zheng(n - k * 5, 0.6), 0.02 + k * 0.33 + i * (0.066 - k * 0.006), 0.4])),
    [gain(filter(noise(1.65, 1, 101), 'band', (t) => (900 - 380 * t) * (1 + 0.5 * Math.sin(6.283 * (1.8 * t + 1.1 * t * t))), 2.2), line([0, 0], [0.45, 1], [1.2, 0.9], [1.65, 0])), 0, 1.5],
    [tone(1.3, line([0, 130], [1.3, 48]), line([0, 0], [0.25, 1], [1.3, 0])), 0.3, 0.5],
  ]), { wet: 0.25 }),
  // Boatmen pulling together: a call, an answer, and a stamp on every stroke that you feel in your feet.
  chant: () => {
    const men = (n, seconds, seed, open) => throat(seconds, line([0, hz(n) * 0.92], [0.07, hz(n)], [seconds, hz(n) * 0.96]), [[open ? 620 : 420, 3, 1], [open ? 1050 : 800, 4, 0.55], [2500, 5, 0.1]], { voices: 5, spread: 0.018, breath: 0.2, rough: 1.1, seed, env: line([0, 0], [0.05, 1], [seconds * 0.6, 0.8], [seconds, 0]) });
    return cave(mix(1.9, [
      [men(50, 0.34, 102, true), 0.05, 0.45], [men(57, 0.34, 103, true), 0.05, 0.26], [men(53, 0.3, 104, false), 0.45, 0.45], [men(60, 0.3, 105, false), 0.45, 0.26], [men(50, 0.8, 106, false), 0.82, 0.52], [men(57, 0.8, 107, false), 0.82, 0.34], [men(45, 0.8, 108, false), 0.82, 0.34],
      [stomp(0.55, 46), 0.03, 1.15], [stomp(0.55, 46), 0.43, 1.25], [stomp(1.05, 40), 0.8, 1.6],
    ]), { wet: 0.22, dark: 0.6 });
  },
  // ---- heavenly favours: the sky darkens for a third of a second, then the god answers ----
  // The Duke of Thunder beats his drums, and three bolts fall.
  thunder: () => {
    const crack = (seed) => mix(0.5, [[gain(filter(noise(0.5, 1, seed), 'high', 900), (t) => Math.exp(-t * 26) + 0.35 * Math.exp(-t * 9) * drift(70, seed)(t) ** 2), 0, 1.4], [boom(210, 45, 0.07), 0, 1]]);
    return cave(mix(2.6, [
      ...[0, 0.09, 0.17, 0.24, 0.3].map((t, i) => [boom(130, 55, 0.08), t, 0.4 + i * 0.12]), [crack(111), 0.35, 1.2], [crack(112), 0.47, 1.3], [crack(113), 0.59, 1.5], [largeGong(1.6), 0.59, 0.5],
      [gain(filter(noise(2, 1, 114), 'low', (t) => 420 * Math.exp(-t * 1.3) + 70), (t) => Math.exp(-t * 1.3) * (0.3 + 1.1 * drift(7, 115)(t))), 0.6, 2.6], [boom(70, 28, 0.35), 0.6, 1.4],
    ]), { wet: 0.3, tail: 1.6, dark: 0.5 });
  },
  // The sky opens: a great bell and a drum, court bells pouring down, and a choir that keeps climbing until it fills the cave.
  mercy: () => cave(mix(3.3, [
    [gain(filter(noise(0.6, 1, 119), 'band', line([0, 400], [0.6, 3500]), 0.8), line([0, 0], [0.55, 1], [0.6, 0])), 0, 0.3],
    [bronze(38, 2.6), 0.3, 0.8], [bronze(50, 2.4), 0.3, 0.6], [stomp(1.4, 44), 0.6, 0.8], [warGong(2.6, 73.4), 0.6, 0.45],
    ...[86, 81, 77, 74, 69, 74, 77, 81, 86, 89, 93].map((n, i) => [bronze(n, 1.4), 0.3 + i * 0.11, 0.2 + i * 0.008]),
    [choir([50, 57, 62, 65], 1.3, line([0, 0], [0.4, 0.8], [0.8, 0.8], [1.3, 0]), 120), 0.25, 0.7], [choir([50, 57, 62, 69, 74, 77, 81], 2.1, line([0, 0], [0.35, 0.75], [0.95, 1], [1.4, 0.8], [2.1, 0]), 130), 0.95, 1.25],
    [sheng([62, 69, 74, 81], 2, line([0, 0], [0.6, 1], [1.2, 0.8], [2, 0])), 1, 0.35], [cymbals(0.3), 1.45, 0.16], [stomp(1.2, 44), 1.45, 0.65], [bronze(50, 1.8), 1.45, 0.5],
  ]), { wet: 0.5, tail: 2.2, dark: 0.3 }),
  // War drums, a low horn that growls and bends, and wooden spears raining down to stick in the dirt.
  march: () => {
    const growl = drift(26, 128), horn = (n, seconds) => tone(seconds, (t) => hz(n) * line([0, 0.87], [0.22, 1], [seconds * 0.7, 1], [seconds, 0.9])(t) * (0.988 + 0.024 * growl(t)), 1, 'saw');
    const blow = (seconds) => { const all = mix(seconds, [[horn(26, seconds), 0, 0.8], [horn(38, seconds), 0, 1], [horn(38.18, seconds), 0, 0.8], [horn(45, seconds), 0, 0.5], [horn(50.12, seconds), 0, 0.35]]); return level(gain(drive(level(filter(all, 'low', line([0, 180], [seconds * 0.35, 1500], [seconds * 0.7, 1100], [seconds, 220]), 1.2)), 3), (t) => line([0, 0], [0.12, 0.8], [seconds * 0.4, 1], [seconds * 0.75, 0.8], [seconds, 0])(t) * (0.7 + 0.3 * Math.sin(6.2832 * 27 * t)))); };
    // A soft rush of air with no note in it, the knock of a wooden shaft, a thud and a spray of soil, then the shaft rattling to a stop.
    const wood = (f, loud) => mix(0.3, [[knock(f, 0.032), 0, loud], [knock(f * 2.57, 0.016), 0, loud * 0.6], [knock(f * 4.9, 0.006), 0, loud * 0.35]]);
    const spear = (i) => { const f = 205 + (i * 37) % 90; return mix(0.6, [
      [gain(filter(filter(noise(0.17, 1, 130 + i), 'low', 1500), 'high', 350), line([0, 0], [0.13, 0.6], [0.165, 1], [0.17, 0])), 0, 0.55],
      [wood(f, 1), 0.165, 1.25], [gain(filter(noise(0.02, 1, 150 + i), 'band', 1900, 0.8), hit(0.0005, 0.004)), 0.165, 0.9],
      [tone(0.2, 72, hit(0.002, 0.045)), 0.165, 1], [gain(filter(noise(0.25, 1, 170 + i), 'low', 620), hit(0.002, 0.045)), 0.167, 2.2], [crackle(0.2, 9, 190 + i, (t) => Math.exp(-t * 16)), 0.19, 0.22],
      ...[0.05, 0.092, 0.13, 0.165, 0.197].map((t, k) => [wood(f * (k % 2 ? 1.06 : 0.97), 1), 0.165 + t, 0.34 * 0.68 ** k]),
    ]); };
    return cave(mix(2.8, [
      ...[0, 0.12, 0.24, 0.35, 0.47].map((t, i) => [stomp(0.45, i % 2 ? 60 : 46), t, i % 2 ? 0.45 : 0.85]), ...[0.83, 1.07, 1.31].map((t) => [stomp(0.4, 46), t, 0.5]), [stomp(1.2, 38), 1.55, 1.1], [warGong(1.24, 69), 1.55, 0.55],
      [blow(1.6), 0.02, 1.25], ...Array.from({ length: 13 }, (_, i) => [spear(i), 0.42 + i * 0.075 + (i * 7 % 5) * 0.011, 0.75 + (i * 3 % 4) * 0.1]),
    ]), { wet: 0.2, tail: 1 });
  },
  // A war gong like a threat, the Dragon King's roar, and under it the low rumble of a wave as tall as a mountain.
  flood: () => {
    const heave = drift(6, 145), swell = line([0, 0], [0.55, 0.8], [1, 1], [2, 0.75], [3.3, 0]);
    return cave(mix(3.4, [
      [warGong(2.8, 65), 0, 1.55], [stomp(1.2, 38), 0, 0.9],
      [filter(throat(1.75, line([0, 58], [0.35, 118], [0.8, 104], [1.75, 46]), [[200, 1.2, 1], [470, 1.6, 0.9], [980, 1.9, 0.45], [1900, 2.5, 0.15]], { voices: 8, spread: 0.15, breath: 1.2, rough: 2.6, seed: 140, env: line([0, 0], [0.15, 0.85], [0.4, 1], [1, 0.8], [1.75, 0]) }), 'low', 2600), 0.14, 1.7], [shriek(1.2, 146, 0.5), 0.2, 0.42],
      [gain(filter(noise(3.35, 1, 141), 'low', 150, 1), (t) => swell(t) * (0.45 + 0.9 * heave(t))), 0, 5], [gain(filter(noise(3.35, 1, 147), 'low', 330), (t) => swell(t) * (0.4 + 0.7 * heave(t + 3))), 0, 1.5], [tone(3.2, (t) => 47 + 6 * heave(t + 7), swell), 0, 0.55],
      [gain(filter(noise(2.3, 1, 142), 'low', (t) => 3400 * Math.exp(-t * 1.7) + 240), hit(0.16, 0.6)), 0.95, 1.8], [stomp(1.6, 36), 1.02, 1.3], [gain(filter(noise(1.6, 1, 143), 'high', 3600), line([0, 0], [0.35, 0.7], [1.6, 0])), 1.1, 0.16],
    ]), { wet: 0.3, tail: 1.7, dark: 0.55 });
  },
  // The court of heaven rises: drums, horns and a war gong, then a wall of jade beads crashes down and locks shut.
  curtain: () => {
    const r = random(150), scale = [74, 77, 79, 81, 84, 86, 89, 91, 93, 96, 98];
    const beads = Array.from({ length: 64 }, (_, i) => [stone(scale[Math.floor((1 - i / 64 * 0.8) * 10.9 * (0.75 + 0.25 * r()))], 0.6), 0.5 + (i / 64) ** 1.2 * 0.95 + r() * 0.03, 0.1 + 0.13 * r()]);
    const horns = (notes, seconds) => level(filter(mix(seconds, notes.flatMap((n) => [[tone(seconds, hz(n), 1, 'saw')], [tone(seconds, hz(n) * 1.004, 1, 'saw')]])), 'low', line([0, 250], [0.18, 1700], [seconds * 0.6, 1200], [seconds, 250]), 0.9)).map((v, i) => v * line([0, 0], [0.06, 1], [seconds * 0.6, 0.8], [seconds, 0])(i / RATE));
    return cave(mix(3.2, [
      ...[0, 0.1, 0.19, 0.27, 0.34, 0.4, 0.45, 0.5].map((t, i) => [stomp(0.35, 54), t, 0.25 + i * 0.08]), [stomp(1.4, 40), 0.6, 1.2], [warGong(2.4, 73.4), 0.6, 0.6], [bronze(38, 2.4), 0.6, 0.8],
      [horns([50, 57, 62], 0.42), 0.6, 0.85], [horns([53, 60, 65], 0.38), 0.98, 0.85], [horns([50, 57, 62, 69, 74], 1.5), 1.5, 1.05], [choir([50, 57, 62, 69, 74], 1.6, line([0, 0], [0.12, 1], [0.8, 0.8], [1.6, 0]), 155), 1.5, 0.7],
      ...beads, [stomp(1.4, 38), 1.5, 1.4], [clapper(), 1.5, 0.5], [cymbals(0.25), 1.5, 0.3], [bronze(50, 1.6), 1.5, 0.7],
    ]), { wet: 0.42, tail: 2, dark: 0.25 });
  },
};
// Evens out loudness by the busiest fifth of a second, rounds off stray peaks, and fades the ends.
// Bass sounds quieter than it measures, so most of it is left out of the measurement.
// The boss and the gods are allowed to be louder than everybody else.
const LOUD = 0.16, LOUDER = { stamp: 0.2, chant: 0.18, dragonleap: 0.19, blackwind: 0.22, thunder: 0.24, march: 0.24, flood: 0.26, mercy: 0.22, curtain: 0.24 };
export function finish(x, name) {
  const loud = LOUDER[name] ?? LOUD;
  const heard = filter(x, 'high', 95), w = Math.round(0.2 * RATE);
  let sum = 0, most = 0;
  for (let i = 0; i < heard.length; i++) { sum += heard[i] ** 2 - (i >= w ? heard[i - w] ** 2 : 0); most = Math.max(most, sum); }
  const k = loud / Math.sqrt(most / w), n = x.length;
  return x.map((v, i) => 0.85 * Math.tanh(v * k / 0.85) * Math.min(1, i / 60, (n - i) / (0.03 * RATE)));
}
