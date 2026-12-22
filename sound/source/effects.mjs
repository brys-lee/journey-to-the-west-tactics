// Every effect Claude has made for the sound folder. Each returns samples and is saved under its own name.
import { air, bowl, bubble, bubbles, clamp, crackle, drift, drive, drum, filter, gain, hit, hz, knock, level, line, metal, mix, noise, pluck, RATE, random, room, throat, tone } from './kit.mjs';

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
  // ---- Monkey King ----
  // A hair is plucked, blown on, and bursts into a second monkey: everything after the puff comes in pairs.
  clone: () => cave(mix(1.1, [
    [pluck(86, 0.25, 0.9), 0, 0.5], [air(0.22, line([0, 1400], [0.2, 2600]), line([0, 0], [0.12, 1], [0.22, 0]), 1), 0.08, 0.5],
    [gain(filter(noise(0.45, 1, 8), 'low', (t) => 2600 * Math.exp(-t * 7) + 200), hit(0.008, 0.1)), 0.3, 1.5], [boom(170, 70, 0.06), 0.3, 0.6],
    [pluck(74, 0.4, 0.7), 0.42, 0.45], [pluck(74.18, 0.4, 0.7), 0.5, 0.45], [pluck(81, 0.5, 0.7), 0.6, 0.45], [pluck(81.18, 0.5, 0.7), 0.68, 0.45],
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

  // ---- Tripitaka ----
  // A small temple bell, then a beam of light: a chord that opens upwards.
  sutra: () => cave(mix(1.3, [
    [bowl(1174.7, 0.9, 0.003), 0, 0.5], ...[74, 81, 86, 90].map((n, i) => [tone(0.75, hz(n), line([0, 0], [0.12, 1], [0.3, 0.7], [0.75, 0])), 0.2 + i * 0.07, 0.24]),
    [air(0.7, line([0, 4000], [0.25, 8500], [0.7, 6000]), line([0, 0], [0.24, 1], [0.7, 0]), 2), 0.22, 0.35],
  ]), { wet: 0.4, tail: 1.3, dark: 0.15 }),
  // Prayer slips flutter out, a wooden fish taps faster and faster, and the seal snaps shut.
  binding: () => cave(mix(1.2, [
    [gain(filter(noise(0.5, 1, 19), 'high', 2600), (t) => (Math.sin(t * 6.283 * (22 + 40 * t)) > 0.2 ? 1 : 0.08) * line([0, 0], [0.05, 1], [0.5, 0.5])(t)), 0, 0.3],
    ...[0, 0.17, 0.3, 0.39, 0.45].map((t) => [knock(610, 0.035), t, 0.6]),
    [metal(740, 0.5, [1, 1.41, 2.3, 3.6]), 0.52, 0.6], [metal(988, 0.4, [1, 1.7, 2.9]), 0.57, 0.35], [boom(140, 60, 0.09), 0.52, 1],
  ])),
  // A singing bowl and a warm voice underneath, rising as the wound closes.
  heal: () => cave(mix(1.45, [
    [bowl(293.7, 1.4, 0.05), 0, 0.7], ...[62, 66, 69, 74].map((n, i) => [tone(1, hz(n), line([0, 0], [0.25, 1], [1, 0]), 'tri'), 0.1 + i * 0.12, 0.16]),
    ...[86, 90, 93].map((n, i) => [bowl(hz(n), 0.6, 0.004), 0.42 + i * 0.12, 0.16]),
  ]), { wet: 0.4, tail: 1.3, dark: 0.3 }),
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
  // Three big bites, a gulp, and a contented pat on the belly.
  feast: () => {
    const bite = (seed) => mix(0.16, [[crackle(0.13, 26, seed, (t) => Math.exp(-t * 14)), 0, 1.3], [gain(filter(noise(0.14, 1, seed), 'band', 1100, 0.8), hit(0.003, 0.03)), 0, 0.7], [knock(210, 0.02), 0, 0.5]]);
    return cave(mix(1.4, [[bite(3), 0, 1], [bite(4), 0.2, 0.9], [bite(5), 0.4, 1], [tone(0.2, line([0, 300], [0.07, 150], [0.2, 330]), line([0, 0], [0.03, 1], [0.12, 0.7], [0.2, 0])), 0.64, 0.8],
      [boom(150, 88, 0.07), 0.9, 0.9], [boom(150, 88, 0.07), 1.04, 0.7], [pluck(62, 0.5, 0.4), 0.88, 0.35], [pluck(69, 0.5, 0.4), 1.02, 0.35]]), { wet: 0.12 });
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
  // Nine hollow skulls, one after another, on a moaning wind, then the burst of venom at 0.75 seconds.
  skullstorm: () => cave(mix(1.5, [
    ...Array.from({ length: 9 }, (_, i) => { const t = 0.14 + i * 0.064, f = [520, 690, 450, 760, 580, 840, 490, 640, 390][i]; return [mix(0.3, [[knock(f, 0.03)], [knock(f * 1.63, 0.018), 0.004, 0.6], [knock(f * 1.1, 0.015), 0.035, 0.45]]), t, 0.8]; }),
    ...[[262, 0], [277, 0.1], [370, 0.18]].map(([f, t], i) => [air(1.2, (u) => f * (1 + 0.16 * Math.sin(u * 5 + i * 2)), line([0, 0], [0.35, 1], [1.2, 0]), 14, 50 + i), t, 0.55]),
    [air(0.9, line([0, 500], [0.45, 1900], [0.9, 500]), line([0, 0], [0.4, 1], [0.9, 0]), 1, 54), 0, 0.5],
    [boom(140, 52, 0.08), 0.75, 0.9], [splash(0.5, 55, 2200), 0.75, 0.9], [bubbles(0.6, 20, 300, 1100, 56, (t) => Math.exp(-t * 3)), 0.78, 0.7],
  ]), { wet: 0.35, tail: 1.1 }),

  // ---- demons ----
  // A sharp hiss, a wet splat, and acid eating in.
  spit: () => cave(mix(1.15, [
    [gain(filter(noise(0.3, 1, 61), 'high', 4800), line([0, 0], [0.18, 0.8], [0.27, 1], [0.3, 0])), 0, 0.45], [knock(900, 0.012), 0.26, 0.6],
    [gain(filter(noise(0.2, 1, 62), 'low', (t) => 2600 * Math.exp(-t * 18) + 300), hit(0.003, 0.035)), 0.46, 1.6], [bubble(230, 0.06, 5), 0.47, 0.8],
    [gain(filter(noise(0.6, 1, 63), 'high', 3400), (t) => Math.exp(-t * 4) * drift(45, 64)(t) ** 2), 0.5, 0.6], [bubbles(0.6, 24, 700, 2200, 65, (t) => Math.exp(-t * 3)), 0.5, 0.5],
  ]), { wet: 0.12 }),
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
  // A long body sliding round and round, tighter each time, then the squeeze.
  venom: () => cave(mix(1.45, [
    [gain(filter(noise(0.75, 1, 72), 'band', (t) => 3800 - 1500 * t, 1), (t) => (0.25 + 0.75 * Math.sin(3.1416 * (3 * t + 7 * t * t)) ** 2) * line([0, 0], [0.1, 1], [0.6, 1], [0.75, 0])(t)), 0, 0.8],
    [boom(110, 42, 0.12), 0.52, 1.1], [drive(tone(0.55, (t) => 95 + 30 * drift(30, 73)(t), line([0, 0], [0.15, 1], [0.55, 0]), 'saw').map((v) => v * 0.6), 1.5), 0.56, 0.22],
    ...[50, 51, 56].map((n, i) => [tone(0.8, hz(n), line([0, 0], [0.15, 1], [0.8, 0]), 'tri'), 0.55 + i * 0.02, 0.28]), [bubbles(0.7, 12, 300, 900, 74), 0.65, 0.4],
  ]), { wet: 0.28 }),
  // The boss's own weather: a howl with no top to it, and something heavy moving inside.
  blackwind: () => cave(mix(1.8, [
    ...[[150, 9, 1], [226, 12, 0.8], [318, 14, 0.5]].map(([f, q, loud], i) => [air(1.75, (t) => f * (1 + 0.32 * Math.sin(3.6 * t + i * 1.4) * clamp(t * 2)), line([0, 0], [0.4, 1], [1.1, 0.9], [1.75, 0]), q, 80 + i), 0, loud * 1.4]),
    [gain(filter(noise(1.75, 1, 84), 'low', (t) => 260 + 420 * Math.sin(1.8 * t) ** 2), line([0, 0], [0.32, 1], [1.75, 0])), 0, 1.2], [tone(1.6, line([0, 52], [0.4, 40], [1.6, 30]), line([0, 0], [0.3, 1], [1.6, 0])), 0, 0.8],
  ]), { wet: 0.4, tail: 1.3, dark: 0.6 }),
};
// Evens out loudness by the busiest fifth of a second, rounds off stray peaks, and fades the ends.
// Bass sounds quieter than it measures, so most of it is left out of the measurement.
export function finish(x, loud = 0.16) {
  const heard = filter(x, 'high', 95), w = Math.round(0.2 * RATE);
  let sum = 0, most = 0;
  for (let i = 0; i < heard.length; i++) { sum += heard[i] ** 2 - (i >= w ? heard[i - w] ** 2 : 0); most = Math.max(most, sum); }
  const k = loud / Math.sqrt(most / w), n = x.length;
  return x.map((v, i) => 0.85 * Math.tanh(v * k / 0.85) * Math.min(1, i / 60, (n - i) / (0.03 * RATE)));
}
