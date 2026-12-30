// Stand-in music and effects, made from maths so that nothing has to be downloaded or licensed.
// Each is used only while its real file is missing from the sound folder.
// Everything here returns plain samples between -1 and 1, at RATE samples a second.

export const RATE = 22050;
const TAU = Math.PI * 2;
const pitch = (note) => 440 * 2 ** ((note - 69) / 12); // note 69 is the A above middle C

// The same "random" noise every time, so a sound never changes between loads.
function noiseFrom(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s / 2147483647) * 2 - 1;
  };
}

const blank = (seconds) => new Float32Array(Math.ceil(seconds * RATE));

// Adds samples into a track. Tails that run past the end wrap round, so loops have no gap.
function mix(track, part, at = 0, gain = 1, wrap = false) {
  const start = Math.round(at * RATE);
  for (let i = 0; i < part.length; i++) {
    const j = start + i;
    if (j < track.length) track[j] += part[i] * gain;
    else if (wrap) track[j % track.length] += part[i] * gain;
    else break;
  }
  return track;
}

function level(track, peak) {
  let max = 0;
  for (const v of track) max = Math.max(max, Math.abs(v));
  if (max) for (let i = 0; i < track.length; i++) track[i] *= peak / max;
  return track;
}

// ---- instruments ----

// A plucked silk string, like a guzheng (the Karplus-Strong method).
export function pluck(note, seconds = 1.8, bright = 0.6) {
  const out = blank(seconds);
  // A string can only be a whole number of samples long, so it is read back at
  // a slightly different speed to land exactly on the note.
  const period = Math.max(2, Math.round(RATE / pitch(note) + 0.5));
  const speed = (pitch(note) * (period - 0.5)) / RATE;
  const rnd = noiseFrom(note * 7919 + 1);
  const string = new Float32Array(period);
  let soft = 0;
  // Pulled to a point a fifth of the way along, with some roughness from the fingertip.
  for (let i = 0; i < period; i++) {
    const x = i / period;
    soft += (rnd() - soft) * bright;
    string[i] = (x < 0.2 ? x / 0.2 : (1 - x) / 0.8) + soft * 0.4;
  }
  const mean = string.reduce((a, b) => a + b, 0) / period;
  const raw = new Float32Array(Math.ceil(out.length * speed) + 2);
  for (let i = 0; i < raw.length; i++) {
    const a = i % period;
    raw[i] = string[a] - mean;
    string[a] = (string[a] + string[(a + 1) % period]) * 0.498 + mean * 0.004;
  }
  const attack = RATE * 0.002;
  const fadeFrom = out.length * 0.7;
  for (let i = 0; i < out.length; i++) {
    const at = i * speed;
    const k = Math.floor(at);
    const fade = i > fadeFrom ? (out.length - i) / (out.length - fadeFrom) : Math.min(1, i / attack);
    out[i] = (raw[k] + (raw[k + 1] - raw[k]) * (at - k)) * fade;
  }
  return level(out, 1);
}

// A breathy bamboo flute.
function flute(note, seconds) {
  const out = blank(seconds);
  const rnd = noiseFrom(note + 5);
  let phase = 0;
  let breath = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / RATE;
    const vibrato = 1 + 0.006 * Math.sin(TAU * 5 * t) * Math.min(1, t / 0.4);
    phase += (TAU * pitch(note) * vibrato) / RATE;
    breath += (rnd() - breath) * 0.3;
    const shape = Math.min(1, t / 0.09) * Math.min(1, (seconds - t) / 0.18);
    out[i] = (Math.sin(phase) + 0.25 * Math.sin(2 * phase) + 0.1 * breath) * shape * 0.7;
  }
  return out;
}

// A falling tone that dies away: drums, thuds and blocks.
function thump(from, to, seconds, drop = 18) {
  const out = blank(seconds);
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / RATE;
    phase += (TAU * (to + (from - to) * Math.exp(-t * drop))) / RATE;
    out[i] = Math.sin(phase) * Math.exp((-t * 5) / seconds) * Math.min(1, t * 800);
  }
  return out;
}

// Rushing air: noise through a filter that moves from one pitch to another.
function air(seconds, from, to, seed, swell = 0.3) {
  const out = blank(seconds);
  const rnd = noiseFrom(seed);
  let low = 0;
  let band = 0;
  for (let i = 0; i < out.length; i++) {
    const x = i / out.length;
    const f = 2 * Math.sin((Math.PI * (from + (to - from) * x)) / RATE);
    low += f * band;
    band += f * (rnd() - low - 0.6 * band);
    out[i] = band * (x < swell ? x / swell : ((1 - x) / (1 - swell)) ** 1.5);
  }
  return level(out, 1);
}

// Struck metal: overtones that don't line up, each fading at its own speed.
function metal(base, seconds, parts = [1, 1.52, 2.03, 2.74, 3.41, 4.2]) {
  const out = blank(seconds);
  parts.forEach((p, n) => {
    for (let i = 0; i < out.length; i++) {
      const t = i / RATE;
      out[i] += (Math.sin(TAU * base * p * t + n) / (n + 1)) * Math.exp((-t * (4 + n * 2)) / seconds) * Math.min(1, t * 200);
    }
  });
  return level(out, 1);
}

function growl(seconds) {
  const out = blank(seconds);
  const rnd = noiseFrom(77);
  let phase = 0;
  let low = 0;
  for (let i = 0; i < out.length; i++) {
    const x = i / out.length;
    phase += (62 + 34 * Math.sin(Math.PI * x) + 9 * rnd()) / RATE;
    const throat = ((phase % 1) * 2 - 1) * (0.7 + 0.3 * Math.sin(TAU * 27 * (i / RATE))) + rnd() * 0.25;
    low += (Math.tanh(throat * 2.5) - low) * 0.16;
    out[i] = low * Math.min(1, x * 9) * (1 - x) ** 0.8;
  }
  return level(out, 1);
}

// ---- effects ----

// Each effect is a length, then layers of [samples, start time, loudness].
const layers = (seconds, ...parts) => parts.reduce((t, [s, at, gain]) => mix(t, s, at, gain), blank(seconds));

const EFFECTS = {
  'hit-light': () => layers(0.35, [air(0.16, 1200, 3600, 3), 0, 0.5], [thump(300, 120, 0.15), 0.12, 0.7]),
  'hit-heavy': () => layers(0.5, [air(0.22, 500, 2200, 9), 0, 0.6], [thump(190, 60, 0.3), 0.16, 1]),
  hurt: () => layers(0.3, [thump(160, 55, 0.25), 0, 1], [air(0.09, 1800, 500, 5, 0.05), 0, 0.5]),
  crit: () => layers(0.9, [thump(210, 45, 0.4), 0, 1], [metal(520, 0.8), 0, 0.45], [air(0.14, 3000, 700, 6, 0.05), 0, 0.6]),
  magic: () => layers(1, ...[74, 77, 81, 84, 89].map((n, i) => [pluck(n, 0.7, 0.9), i * 0.055, 0.5]), [air(0.6, 1500, 4500, 21, 0.5), 0, 0.15]),
  heal: () => layers(1.3, ...[69, 72, 74, 77].map((n, i) => [pluck(n, 0.9, 0.4), i * 0.11, 0.5]), [flute(81, 0.8), 0.35, 0.3]),
  fire: () => layers(0.9, [air(0.85, 300, 1300, 31, 0.25), 0, 1], [thump(120, 40, 0.5), 0.1, 0.7]),
  wind: () => layers(1.4, [air(1.35, 160, 480, 41, 0.6), 0, 1], [air(1.1, 420, 220, 43, 0.5), 0.15, 0.35], [thump(80, 40, 0.5), 0.1, 0.5]),
  leap: () => layers(0.6, [air(0.5, 400, 3200, 51, 0.6), 0, 0.8], [flute(86, 0.25), 0.05, 0.12]),
  roar: () => layers(1.2, [growl(1.15), 0, 1]),
  thunder: () => layers(1.5, [air(0.12, 4000, 1500, 71, 0.05), 0, 0.8], [thump(140, 28, 1.1, 5), 0.05, 1], [air(1.3, 700, 120, 73, 0.12), 0.08, 0.9]),
  heaven: () => layers(1.5, [metal(262, 1.5), 0, 0.5], ...[62, 69, 74, 81].map((n, i) => [pluck(n, 1.2, 0.5), 0.08 + i * 0.06, 0.4]), [flute(86, 1), 0.35, 0.25]),
  step: () => layers(0.09, [thump(150, 80, 0.07), 0, 0.7], [air(0.05, 900, 400, 61, 0.1), 0, 0.4]),
  defeat: () => layers(1.1, ...[69, 65, 62, 57].map((n, i) => [pluck(n, 0.8, 0.5), i * 0.12, 0.5]), [thump(110, 35, 0.6), 0.45, 0.9]),
  wave: () => layers(3, [metal(98, 3), 0, 1], [thump(90, 45, 0.6), 0, 0.6]),
  chest: () => layers(1.2, [thump(180, 90, 0.12, 14), 0, 0.6], ...[74, 78, 81, 86].map((n, i) => [pluck(n, 0.8, 0.3), 0.12 + i * 0.07, 0.5])),
  click: () => layers(0.08, [thump(950, 700, 0.07, 40), 0, 0.8]),
};
const LOUDNESS = { chest: 0.55, step: 0.22, click: 0.3, wave: 0.75, 'hit-light': 0.45, hurt: 0.6, wind: 0.35, magic: 0.55, heal: 0.55 };

export const effect = (name) => level(EFFECTS[name](), LOUDNESS[name] ?? 0.7);
export const EFFECT_NAMES = Object.keys(EFFECTS);

// ---- music: five-note scales, one number per half beat, 0 for a rest ----

const TUNES = {
  explore: {
    tempo: 66, loop: true,
    tune: [
      62, 0, 0, 0, 69, 0, 0, 0, 67, 0, 65, 0, 62, 0, 0, 0, 60, 0, 0, 0, 65, 0, 0, 0, 62, 0, 0, 0, 0, 0, 0, 0,
      69, 0, 0, 0, 72, 0, 0, 0, 74, 0, 72, 0, 69, 0, 0, 0, 67, 0, 0, 0, 65, 0, 67, 0, 62, 0, 0, 0, 0, 0, 0, 0,
    ],
    bass: [38, 38, 36, 38, 41, 38, 43, 38],
    drum: [0.35, 0, 0, 0, 0, 0, 0, 0],
    flute: [[2, 72, 6], [3, 69, 8], [6, 74, 6], [7, 69, 8]],
  },
  battle: {
    tempo: 92, loop: true,
    tune: [
      62, 0, 69, 0, 67, 69, 65, 0, 62, 0, 0, 60, 62, 0, 0, 0, 65, 0, 67, 69, 72, 0, 69, 67, 69, 0, 0, 0, 0, 0, 67, 65,
      74, 0, 72, 69, 0, 67, 69, 0, 67, 0, 65, 62, 0, 0, 60, 0, 62, 65, 67, 0, 65, 62, 60, 0, 62, 0, 0, 0, 0, 0, 0, 0,
      62, 0, 65, 0, 67, 0, 69, 72, 74, 0, 0, 72, 69, 0, 0, 0, 77, 0, 74, 72, 74, 0, 69, 0, 72, 0, 69, 67, 69, 0, 0, 0,
      69, 0, 67, 65, 67, 0, 62, 0, 65, 0, 62, 60, 57, 0, 0, 0, 60, 62, 65, 0, 67, 65, 60, 0, 62, 0, 0, 0, 0, 0, 0, 0,
    ],
    bass: [38, 38, 41, 45, 38, 43, 36, 38, 38, 38, 41, 45, 43, 45, 36, 38],
    drum: [1, 0, 0, 0, 0, 0.4, 0, 0.3],
    // The flute joins for the second half: [bar, note, length in half beats].
    flute: [[8, 74, 8], [9, 69, 8], [10, 77, 6], [11, 72, 8], [12, 69, 8], [13, 65, 6], [14, 67, 8], [15, 62, 8]],
  },
  boss: {
    tempo: 132, loop: true,
    tune: [
      50, 0, 0, 50, 53, 0, 50, 0, 55, 0, 53, 50, 0, 0, 48, 0, 50, 0, 0, 50, 53, 0, 57, 0, 60, 0, 57, 55, 57, 0, 0, 0,
      62, 0, 62, 60, 0, 57, 60, 0, 57, 0, 55, 53, 0, 50, 53, 0, 55, 57, 60, 0, 62, 60, 57, 55, 57, 0, 53, 0, 50, 0, 0, 0,
      62, 0, 65, 62, 0, 60, 62, 0, 67, 0, 65, 62, 60, 0, 57, 0, 62, 0, 65, 67, 69, 0, 67, 65, 67, 0, 62, 0, 65, 0, 0, 0,
      69, 67, 65, 62, 65, 62, 60, 57, 60, 57, 55, 53, 55, 53, 50, 48, 50, 0, 53, 0, 55, 0, 57, 0, 50, 0, 50, 0, 50, 0, 0, 0,
    ],
    bass: [38, 38, 38, 41, 38, 41, 43, 38, 38, 43, 45, 43, 45, 41, 36, 38],
    drum: [1, 0, 0.4, 0.8, 0, 0.4, 0.9, 0.4],
    block: [0, 0.5, 0.5, 0, 0.5, 0, 0.5, 0.5],
    flute: [[8, 62, 8], [9, 67, 8], [10, 69, 8], [11, 65, 8]],
  },
  victory: { tempo: 116, tune: [62, 65, 67, 69, 74, 0, 72, 74, 77, 0, 74, 72, 74, 0, 0, 0], bass: [38, 45], drum: [1, 0, 0.5, 0, 1, 0, 0, 0], flute: [[1, 81, 8]], tail: 2 },
  defeat: { tempo: 66, tune: [69, 0, 67, 65, 62, 0, 60, 0, 57, 0, 0, 0, 50, 0, 0, 0], bass: [38, 36], drum: [0.8, 0, 0, 0, 0, 0, 0, 0], flute: [[0, 69, 6]], tail: 3 },
};
export const MUSIC_NAMES = Object.keys(TUNES);

export function music(name) {
  const { tempo, loop = false, tune, bass, drum, block, flute: line, tail = 0 } = TUNES[name];
  const half = 30 / tempo;
  const track = blank(tune.length * half + tail);
  const strings = new Map();
  const string = (note) => {
    if (!strings.has(note)) strings.set(note, pluck(note));
    return strings.get(note);
  };
  const boom = thump(130, 48, 0.5);
  const wood = thump(820, 640, 0.07, 40);
  tune.forEach((note, i) => {
    const at = i * half;
    if (note) {
      mix(track, string(note), at, 0.5, loop);
      // Notes with room to ring get a quick, quiet repeat, as a lute player would.
      if (tune.slice(i + 1, i + 4).every((n) => n === 0) && i + 3 < tune.length) {
        for (let k = 1; k < 7; k++) mix(track, string(note), at + (k * half) / 2, 0.24 - k * 0.025, loop);
      }
    }
    if (drum[i % 8]) mix(track, boom, at, drum[i % 8] * 0.6, loop);
    if (block?.[i % 8]) mix(track, wood, at, block[i % 8] * 0.3, loop);
    if (i % 8 === 0) mix(track, string(bass[i / 8]), at, 0.55, loop);
    if (i % 8 === 5) mix(track, string(bass[(i - 5) / 8] + 7), at, 0.3, loop);
  });
  for (const [bar, note, length] of line) mix(track, flute(note, length * half), bar * 8 * half, 0.16, loop);
  return level(track, 0.8);
}
