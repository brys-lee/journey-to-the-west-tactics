// Instruments of old China, for abilities that should sound like its music.
// Pitches are note numbers. Tunes keep to D F G A C, the five notes of the game's own music.
import { RATE, clamp, fill, filter, gain, hit, hz, knock, level, line, mix, noise, pluck, tone } from './kit.mjs';

// Plays samples back at a changing speed, which bends the pitch like a finger pushing the string.
const bend = (x, seconds, by) => { let p = 0; return fill(seconds, (t) => { const k = Math.floor(p), v = k + 1 < x.length ? x[k] + (x[k + 1] - x[k]) * (p - k) : 0; p += 2 ** (by(t) / 12); return v; }); };
const body = (x, ...parts) => level(mix(x.length / RATE, [[x, 0, 0.6], ...parts.map(([f, q, loud]) => [filter(x, 'band', f, q), 0, loud])]));

// Pipa: a short, bright lute note with the click of the nail.
export const pipa = (n, seconds = 0.5) => level(mix(seconds, [[gain(body(pluck(n, seconds, 1), [620, 2, 0.7], [1900, 2, 0.8], [3400, 2, 0.5]), hit(0.001, seconds * 0.32))], [filter(noise(0.012, hit(0.0004, 0.002), n), 'high', 2500), 0, 0.7]]));
// The five-finger roll of a pipa: one note struck again and again.
export const roll = (n, seconds, rate, env) => { const count = Math.floor(seconds * rate), one = pipa(n, 0.16); return mix(seconds + 0.2, Array.from({ length: count }, (_, i) => [one, i / rate + (i % 5 === 4 ? 0.004 : 0), env(i / rate) * (i % 5 ? 0.8 : 1)])); };
// Guzheng: a long, ringing zither note, pressed so that it wavers and settles.
export const zheng = (n, seconds = 1.2, press = 0) => bend(pluck(n, seconds, 0.75), seconds, (t) => press * Math.exp(-t * 7) + 0.18 * Math.sin(t * 34) * clamp(t * 4 - 0.6) * Math.exp(-t * 2));
// A hand swept across the zither strings.
export const sweep = (notes, gap, seconds = 1) => mix(notes.length * gap + seconds, notes.map((n, i) => [zheng(n, seconds), i * gap, 0.45 + 0.55 * i / notes.length]));
// Guqin: the scholars' zither, low and dark, sliding from one note to another with a rub of the finger.
export const qin = (n, to, seconds = 1.2, wait = 0.12) => { const by = line([0, 0], [wait, 0], [wait + 0.16, to - n], [9, to - n]); return level(mix(seconds, [[body(bend(pluck(n, seconds * 1.3, 0.3), seconds, by), [210, 2, 0.8], [480, 2, 0.4]).map((v, i) => v * clamp((seconds - i / RATE) / 0.08)), 0, 1], [filter(noise(0.18, line([0, 0], [0.08, 1], [0.18, 0]), 3), 'band', 1500, 1), wait, 0.05]])); };
// A touched string that gives only its clear overtone.
export const harmonic = (n, seconds = 1.2) => fill(seconds, (t) => (Math.sin(6.2832 * hz(n) * t) + 0.35 * Math.sin(6.2832 * hz(n) * 2 * t) * Math.exp(-t * 5)) * hit(0.002, seconds * 0.35)(t) * clamp((seconds - t) / 0.1));

const struck = (f, seconds, parts, glide = 0, speed = 9) => { const ph = parts.map(() => 0); return level(fill(seconds, (t) => { const g = 1 + glide * (1 - Math.exp(-t * speed)); return parts.reduce((s, [p, a, d], i) => { ph[i] += f * p * g / RATE; return s + a * Math.sin(6.2832 * ph[i] + i) * Math.exp(-t / (seconds * d)); }, 0) * clamp(t * 900) * clamp((seconds - t) / 0.05); })); };
// Bianzhong: the bronze chime bells of the royal courts.
export const bronze = (n, seconds = 1.4) => struck(hz(n), seconds, [[0.5, 0.35, 0.4], [1, 1, 0.32], [1.19, 0.3, 0.2], [2.41, 0.5, 0.14], [3.05, 0.25, 0.1], [4.6, 0.18, 0.05]]);
// Qing: a hanging stone, struck. Hard, clear and quickly gone.
export const stone = (n, seconds = 0.7) => struck(hz(n), seconds, [[1, 1, 0.25], [1.58, 0.45, 0.16], [2.76, 0.3, 0.08], [5.2, 0.2, 0.03]]);
// Yunluo: a frame of small tuned gongs.
export const cloudGong = (n, seconds = 1.1) => struck(hz(n), seconds, [[1, 1, 0.35], [2.02, 0.3, 0.2], [2.93, 0.28, 0.14], [4.17, 0.12, 0.08]], 0.004);
// The opera's gongs. The small one jumps up in pitch, the large one falls.
export const smallGong = (seconds = 0.6) => struck(640, seconds, [[1, 1, 0.3], [1.47, 0.6, 0.25], [2.09, 0.6, 0.2], [2.66, 0.4, 0.16], [3.71, 0.3, 0.1], [5.3, 0.25, 0.06]], 0.13);
export const largeGong = (seconds = 1.2) => struck(330, seconds, [[0.5, 0.4, 0.4], [1, 1, 0.3], [1.51, 0.7, 0.26], [2.13, 0.5, 0.2], [2.9, 0.4, 0.14], [4.3, 0.3, 0.08]], -0.16, 6);
// The war gong: huge and low. It keeps growling and swelling after it is struck, and its edge blooms late.
export const warGong = (seconds = 2.4, f = 73) => level(fill(seconds, (t) => [[1, 1, 0], [1.03, 0.8, 0], [1.98, 0.9, 0.02], [2.07, 0.7, 0.05], [2.83, 0.7, 0.08], [3.17, 0.55, 0.12], [4.31, 0.5, 0.16], [5.43, 0.42, 0.2], [6.79, 0.34, 0.24], [8.21, 0.26, 0.28], [10.6, 0.18, 0.32]].reduce((s, [p, a, late], i) => s + a * Math.sin(6.2832 * f * p * (t + 0.012 * Math.exp(-t * 5)) + i * 1.7) * Math.min(1, t / (0.004 + late)) * Math.exp(-t * (1.2 + p * 0.28) * 2 / seconds), 0) * clamp((seconds - t) / 0.2)).map((v) => Math.tanh(v * 0.55)));
// A pair of small cymbals, clapped and caught.
export const cymbals = (fall = 0.05) => level(mix(fall * 8, [[gain(filter(noise(fall * 8, 1, 6), 'high', 4300), hit(0.001, fall))], [struck(1870, fall * 8, [[1, 1, 0.2], [1.41, 0.8, 0.2], [1.93, 0.7, 0.16]]), 0, 0.35]]));
// Ban: hardwood clappers. Muyu: the hollow wooden fish that keeps time for prayers.
export const clapper = () => level(mix(0.12, [[knock(1650, 0.008)], [knock(2480, 0.006), 0, 0.7], [knock(1590, 0.008), 0.011, 0.5]]));
export const fish = (f = 560) => level(mix(0.25, [[knock(f, 0.032)], [knock(f * 1.52, 0.016), 0, 0.45], [knock(f * 2.9, 0.005), 0, 0.3]]));

// Dizi: a bright bamboo flute whose paper-thin skin buzzes. Notes are [start, note]; it slides between them.
export function dizi(notes, seconds, { trill = 0, soft = false } = {}) {
  const pitch = (t) => { let n = notes[0][1]; for (const [at, to] of notes) if (t >= at) n += (to - n) * clamp((t - at) / 0.025); return hz(n + (trill && Math.sin(t * 6.2832 * 13) > 0 ? trill : 0)) * (1 + 0.007 * Math.sin(t * 33) * clamp(t * 4)); };
  const harmonics = soft ? [1, 0.22, 0.06] : [1, 0.75, 0.5, 0.22, 0.16], env = line([0, 0], [0.04, 1], [seconds - 0.12, 0.85], [seconds, 0]);
  let p = 0; const tube = fill(seconds, (t) => { p += pitch(t) / RATE; return harmonics.reduce((s, a, i) => s + a * Math.sin(6.2832 * p * (i + 1)), 0); });
  return level(mix(seconds, [[gain(tube, env)], [gain(filter(tube.map((v) => Math.tanh(v * 3)), 'high', 3200), env), 0, soft ? 0 : 0.35], [gain(filter(noise(seconds, 1, 9), 'band', pitch, 3), env), 0, soft ? 0.5 : 0.25]]));
}
// Sheng: a mouth organ of reeds, always sounding in open chords.
export const sheng = (notes, seconds, env) => level(gain(mix(seconds, notes.map((n) => [filter(tone(seconds, hz(n), (t) => 0.85 + 0.15 * Math.sin(t * 40), 'saw'), 'band', hz(n) * 2.2, 0.8)])), env));
