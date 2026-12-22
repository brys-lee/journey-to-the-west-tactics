// Building blocks for the sounds: oscillators, noise, filters, instruments and an echoing room.
// Everything returns plain samples at RATE a second. Times are in seconds, pitches in hertz.
export const RATE = 44100;
const TAU = Math.PI * 2;
export const hz = (note) => 440 * 2 ** ((note - 69) / 12); // note 69 is the A above middle C
const at = (v, t) => (typeof v === 'function' ? v(t) : v);
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

// The same "random" numbers every time, so that a sound never changes between runs.
export function random(seed) {
  let s = (seed * 7919 + 17) % 2147483647;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}
export const fill = (seconds, f) => Float32Array.from({ length: Math.ceil(seconds * RATE) }, (_, i) => f(i / RATE, i));

// ---- envelopes ----
// Rises for `attack`, then dies away; `fall` is the time it takes to drop to about a third.
export const hit = (attack, fall) => (t) => Math.min(1, t / attack) * Math.exp(-Math.max(0, t - attack) / fall);
// Straight lines between [time, level] points.
export const line = (...pts) => (t) => {
  if (t <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (t < pts[i][0]) { const [a, x] = pts[i - 1], [b, y] = pts[i]; return x + (y - x) * (t - a) / (b - a); }
  return pts.at(-1)[1];
};

// ---- sources ----
const SHAPES = { sine: (p) => Math.sin(TAU * p), saw: (p) => 2 * (p % 1) - 1, tri: (p) => 4 * Math.abs((p % 1) - 0.5) - 1 };
export function tone(seconds, pitch, env = 1, shape = 'sine') {
  let p = 0;
  return fill(seconds, (t) => { p += at(pitch, t) / RATE; return SHAPES[shape](p) * at(env, t); });
}
export function noise(seconds, env = 1, seed = 1) { const r = random(seed); return fill(seconds, (t) => (r() * 2 - 1) * at(env, t)); }
// A wandering value between 0 and 1 that changes `speed` times a second.
export function drift(speed, seed) {
  const r = random(seed), v = Array.from({ length: 400 }, r);
  return (t) => { const x = t * speed, i = Math.floor(x), k = x - i, s = k * k * (3 - 2 * k); return v[i % 400] * (1 - s) + v[(i + 1) % 400] * s; };
}

// ---- shaping ----
// A filter whose cutoff can move. type: low | high | band. A small q is gentle, a large q rings.
export function filter(x, type, cutoff, q = 0.7) {
  let a = 0, b = 0;
  return x.map((v, i) => {
    const g = Math.tan(Math.PI * Math.min(at(cutoff, i / RATE), RATE * 0.45) / RATE), k = 1 / q;
    const h = (v - (g + k) * a - b) / (1 + g * (g + k)), m = g * h + a, l = g * m + b;
    a = g * h + m; b = g * m + l;
    return type === 'low' ? l : type === 'high' ? h : m * k;
  });
}
export const gain = (x, env) => x.map((v, i) => v * at(env, i / RATE));
export const drive = (x, amount) => x.map((v) => Math.tanh(v * amount));
export function level(x, peak = 1) { let m = 0; for (const v of x) m = Math.max(m, Math.abs(v)); return m ? x.map((v) => v * peak / m) : x; }

// Layers of [samples, start time, loudness]. With `wrap`, tails run on into the start, so that a loop has no gap.
export function mix(seconds, layers, wrap = false) {
  const out = new Float32Array(Math.round(seconds * RATE));
  for (const [x, from = 0, loud = 1] of layers) {
    const s = Math.round(from * RATE);
    for (let i = 0; i < x.length; i++) { const j = s + i; if (j < out.length) out[j] += x[i] * loud; else if (wrap) out[j % out.length] += x[i] * loud; else break; }
  }
  return out;
}

// A stone room: eight echoes that feed each other and lose their brightness.
export function room(x, { wet = 0.25, tail = 0.8, dark = 0.4, extra = 0, wrap = false } = {}) {
  const sizes = [1423, 1613, 1789, 1979, 2141, 2311, 2473, 2671], lines = sizes.map((n) => new Float32Array(n)), low = sizes.map(() => 0);
  const fb = sizes.map((n) => 10 ** (-3 * n / RATE / tail));
  const n = x.length, out = new Float32Array(n + Math.ceil(extra * RATE));
  const run = (from, to, write) => {
    for (let i = from; i < to; i++) {
      const v = wrap ? x[i % n] : x[i] ?? 0, got = lines.map((l, k) => l[i % sizes[k]]);
      const sum = got.reduce((a, b) => a + b, 0) / 4;
      lines.forEach((l, k) => { low[k] += (got[k] - sum - low[k]) * (1 - dark); l[i % sizes[k]] = v * 0.35 + low[k] * fb[k]; });
      if (write) out[i % out.length] = v + wet * sum * 2;
    }
  };
  if (wrap) { run(0, n, false); run(n, 2 * n, true); } else run(0, out.length, true);
  return out;
}

// ---- instruments and materials ----
// A plucked silk string, like a guzheng.
export function pluck(note, seconds = 1.8, bright = 0.6) {
  const f = hz(note), period = Math.max(2, Math.round(RATE / f + 0.5)), speed = f * (period - 0.5) / RATE, r = random(note + 3);
  const s = new Float32Array(period); let soft = 0, mean = 0;
  for (let i = 0; i < period; i++) { const x = i / period; soft += (r() * 2 - 1 - soft) * bright * 0.6; s[i] = (x < 0.2 ? x / 0.2 : (1 - x) / 0.8) + soft * 0.4; mean += s[i] / period; }
  const raw = new Float32Array(Math.ceil(seconds * RATE * speed) + 2);
  for (let i = 0; i < raw.length; i++) { const a = i % period; raw[i] = s[a] - mean; s[a] = (s[a] + s[(a + 1) % period]) * 0.498 + mean * 0.004; }
  return level(fill(seconds, (t, i) => { const p = i * speed, k = Math.floor(p); return (raw[k] + (raw[k + 1] - raw[k]) * (p - k)) * Math.min(1, t / 0.002) * Math.min(1, (seconds - t) / (seconds * 0.3)); }));
}
// A breathy bamboo flute.
export function flute(note, seconds) {
  const breath = filter(noise(seconds, 1, note), 'band', hz(note) * 2, 1.5);
  const body = tone(seconds, (t) => hz(note) * (1 + 0.006 * Math.sin(TAU * 5 * t) * Math.min(1, t / 0.4)));
  return fill(seconds, (t, i) => (body[i] + 0.25 * Math.sin(2 * TAU * hz(note) * t) + breath[i] * 0.25) * Math.min(1, t / 0.07) * Math.min(1, (seconds - t) / 0.15) * 0.7);
}
// Struck metal: overtones that don't line up, each fading at its own speed.
export const metal = (f, seconds, parts = [1, 1.52, 2.03, 2.74, 3.41, 4.2]) => level(fill(seconds, (t) => parts.reduce((s, p, n) => s + Math.sin(TAU * f * p * t + n) / (n + 1) * Math.exp(-t * (4 + n * 2) / seconds), 0) * Math.min(1, t * 300)));
// A rubbed or tapped singing bowl: two almost equal pitches that beat against each other.
export const bowl = (f, seconds, attack = 0.02) => level(fill(seconds, (t) => [[1, 1], [2.71, 0.45], [5.15, 0.16]].reduce((s, [p, a]) => s + a * (Math.sin(TAU * f * p * t) + Math.sin(TAU * (f * p + 3.2) * t)) * Math.exp(-t * p * 0.9 / seconds), 0) * Math.min(1, t / attack) * Math.min(1, (seconds - t) / 0.2)));
// A drum skin: a falling tone with a slap on the front.
export const drum = (from, to, fall, slap = 0.3, seed = 2) => mix(fall * 5, [[tone(fall * 5, (t) => to + (from - to) * Math.exp(-t * 28), hit(0.002, fall))], [filter(noise(0.06, hit(0.001, 0.012), seed), 'band', from * 7, 0.8), 0, slap * 2]]);
// Hollow wood or bone.
export const knock = (f, fall = 0.03) => tone(fall * 6, (t) => f * (1 + 0.25 * Math.exp(-t * 200)), hit(0.0008, fall));
// One bubble: a tiny chirp that rises as it nears the surface.
export const bubble = (f, fall = 0.03, rise = 6) => tone(fall * 5, (t) => f * (1 + rise * t), hit(0.003, fall));
export function bubbles(seconds, count, low, high, seed, env = () => 1) {
  const r = random(seed);
  return mix(seconds, Array.from({ length: count }, () => { const t = r() * seconds * 0.92, f = low * (high / low) ** r(); return [bubble(f, 0.012 + 14 / f, 4 + r() * 8), t, (0.3 + r() * 0.7) * env(t)]; }));
}
// Snaps and pops of burning wood: a few loud, many quiet.
export function crackle(seconds, count, seed, env = () => 1) {
  const r = random(seed), out = [];
  for (let i = 0; i < count; i++) {
    const t = r() * seconds * 0.96, big = r() ** 4, f = 900 + r() * 4200 * (1 - big * 0.7), fall = 0.0008 + r() * 0.002 + big * 0.006;
    out.push([filter(noise(fall * 8, hit(0.0002, fall), i + seed * 100), 'band', f, 1.6), t, (0.25 + big * 1.6) * env(t)]);
    if (big > 0.4) out.push([tone(0.05, (u) => 260 - 1500 * u, hit(0.0006, 0.009)), t, big * 0.7 * env(t)]);
  }
  return mix(seconds, out);
}
// Rushing air whose pitch moves.
export const air = (seconds, cutoff, env, q = 1.2, seed = 5) => gain(filter(noise(seconds, 1, seed), 'band', cutoff, q), env);
// A throat: rough low tones and breath pushed through the resonances of a mouth.
export function throat(seconds, pitch, mouth, { voices = 5, spread = 0.09, breath = 0.6, rough = 1.4, env = 1, seed = 9 } = {}) {
  const r = random(seed), out = noise(seconds, breath, seed);
  for (let v = 0; v < voices; v++) {
    const off = 1 + (r() - 0.5) * 2 * spread, wander = drift(9 + r() * 7, seed + v), buzz = tone(seconds, (t) => at(pitch, t) * off * (0.93 + 0.14 * wander(t)), 1 / Math.sqrt(voices), 'saw');
    for (let i = 0; i < out.length; i++) out[i] += buzz[i];
  }
  const parts = mouth.map(([f, q, loud]) => [filter(out, 'band', f, q), 0, loud]);
  return level(gain(drive(level(mix(seconds, parts), 1), rough), env));
}
