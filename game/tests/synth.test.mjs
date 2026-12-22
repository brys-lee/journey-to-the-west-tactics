import test from 'node:test';
import assert from 'node:assert/strict';
import { ABILITIES } from '../src/rules/data.js';
import { RATE, EFFECT_NAMES, MUSIC_NAMES, effect, music, pluck } from '../src/view/synth.js';

const loudest = (s) => s.reduce((m, v) => Math.max(m, Math.abs(v)), 0);

test('every ability and event has a stand-in sound that can be heard and does not clip', () => {
  const needed = [...Object.values(ABILITIES).map((a) => a.sfx), 'crit', 'hurt', 'defeat', 'step', 'wave', 'click', 'chest'];
  for (const n of needed) assert.ok(EFFECT_NAMES.includes(n), n);
  for (const n of EFFECT_NAMES) {
    const s = effect(n);
    assert.ok(s.every(Number.isFinite), n);
    assert.ok(loudest(s) > 0.2 && loudest(s) <= 1, n);
    assert.ok(s.length < RATE * 3.1, n);
  }
});

test('music plays throughout, and loops without a click', () => {
  for (const n of MUSIC_NAMES) {
    const s = music(n);
    assert.ok(s.every(Number.isFinite), n);
    assert.ok(loudest(s) <= 1, n);
  }
  for (const n of ['explore', 'battle', 'boss']) {
    const s = music(n);
    assert.ok(s.length > RATE * 25);
    for (let i = 0; i + RATE * 2 <= s.length; i += RATE * 2) assert.ok(loudest(s.subarray(i, i + RATE * 2)) > 0.1, `${n} is silent at ${i / RATE}s`);
    assert.ok(Math.abs(s[0] - s.at(-1)) < 0.15, `${n} jumps at the loop`);
  }
});

test('strings are in tune', () => {
  for (const note of [50, 62, 69, 72, 77]) {
    const s = pluck(note).subarray(4000, 16000);
    const want = 440 * 2 ** ((note - 69) / 12);
    // How strongly the sound contains a pitch, at the note and a quarter tone either side.
    const strength = (f) => {
      let a = 0;
      let b = 0;
      s.forEach((v, i) => {
        a += v * Math.cos((2 * Math.PI * f * i) / RATE);
        b += v * Math.sin((2 * Math.PI * f * i) / RATE);
      });
      return Math.hypot(a, b);
    };
    assert.ok(strength(want) > 2 * strength(want * 1.0293) && strength(want) > 2 * strength(want / 1.0293), String(note));
  }
});
