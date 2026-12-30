import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { combine, pages, scenesAt } from '../src/story/script.js';
import { UNITS } from '../src/rules/data.js';
import { PLACES } from '../src/rules/places.js';
import { clearGround } from '../src/view/cutout.js';

const read = async (file) => JSON.parse(await readFile(new URL(`../../${file}`, import.meta.url), 'utf8'));
// Each battle's sample story, and Josh's own story file once there is one.
const stories = await Promise.all(Object.values(PLACES).map(async (place) => ({
  place,
  sample: await read(`game/src/story/${place.id}.sample.json`),
  own: await read(`story/${place.id}.json`).catch((err) => {
    if (err.code === 'ENOENT') return {};
    throw err;
  }),
})));
const faces = (who) => !!UNITS[who];

for (const { place, sample, own } of stories) {
  test(`${place.name}: every moment is one the game has, and every scene in it is written`, () => {
    const known = ['opening', 'start', 'wall-falls', 'enrage', 'victory', 'defeat', ...place.camps.flatMap((c) => [`camp:${c.id}`, `beaten:${c.id}`]), ...(place.guest ? ['shed', 'eyes', 'guest', 'muster'] : [])];
    const { moments, scenes } = combine(sample, own);
    for (const [moment, names] of Object.entries(moments)) {
      assert.ok(known.includes(moment), `${moment} never happens`);
      for (const name of [names].flat()) assert.ok(scenes[name], `${moment} plays ${name}, which doesn't exist`);
    }
    const placed = Object.values(moments).flat();
    for (const name of Object.keys(scenes)) assert.ok(placed.includes(name), `${name} is never played`);
  });

  test(`${place.name}: every line has words that fit, and a speaker with a name`, () => {
    for (const [name, scene] of Object.entries(combine(sample, own).scenes)) {
      for (const line of scene.lines ?? scene) {
        assert.ok(line.text && line.text.length <= 200, `${name}: ${line.text}`);
        assert.ok(!line.who || UNITS[line.who] || line.name, `${name}: who is ${line.who}?`);
      }
    }
  });
}

test("Josh's file replaces the sample one scene and one moment at a time", () => {
  const story = combine(
    { moments: { start: ['a'], victory: ['b'] }, scenes: { a: { backdrop: 'dawn', lines: [{ text: 'old' }] }, b: [{ text: 'kept' }] } },
    { moments: { victory: ['b', 'c'] }, scenes: { a: [{ text: 'new' }], c: [] } },
  );
  assert.deepEqual(story.scenes.a, { backdrop: 'dawn', lines: [{ text: 'new' }] });
  assert.equal(story.scenes.b.lines[0].text, 'kept');
  assert.deepEqual(scenesAt(story, 'start'), ['a']);
  assert.deepEqual(scenesAt(story, 'victory'), ['b'], 'an empty scene is left out');
  assert.deepEqual(scenesAt(story, 'enrage'), []);
});

test('demons face heroes, heroes alone talk across, and narration has no speaker', () => {
  const say = (...who) => pages({ lines: who.map((w) => ({ who: w, text: 'x' })) }, faces).map((p) => [p.left, p.right, p.side]);
  assert.deepEqual(say('pigsy', 'wolf_demon', 'sandy'), [['pigsy', null, 'left'], ['pigsy', 'wolf_demon', 'right'], ['sandy', 'wolf_demon', 'left']]);
  assert.deepEqual(say('pigsy', 'sandy', 'pigsy', 'tripitaka'), [['pigsy', null, 'left'], ['pigsy', 'sandy', 'right'], ['pigsy', 'sandy', 'left'], ['pigsy', 'tripitaka', 'right']]);
  assert.deepEqual(say(undefined, 'guanyin').map((p) => p[2]), [null, null]);
  assert.deepEqual(pages({ title: 'T', goal: 'G', lines: [{ text: 'x' }] }, faces).map((p) => p.kind), ['title', 'narration', 'goal']);
});

// A 12 x 12 picture: ground everywhere, but for a bright box with a ground-coloured patch inside it.
function portrait(ground) {
  const data = new Uint8ClampedArray(12 * 12 * 4);
  for (let i = 0; i < 144; i++) {
    const [x, y] = [i % 12, Math.floor(i / 12)];
    const box = x >= 3 && x <= 8 && y >= 4;
    const patch = x >= 5 && x <= 6 && y >= 6;
    data.set(box && !patch ? [200, 90, 40, 255] : ground(x, y), i * 4);
  }
  return data;
}
const alpha = (data, x, y) => data[(y * 12 + x) * 4 + 3];

test('a portrait loses its plain background, but not dark clothes of the same colour', () => {
  const data = portrait((x) => [20 + (x % 2), 19, 19, 255]);
  assert.equal(clearGround(data, 12, 12), true);
  assert.equal(alpha(data, 0, 0), 0);
  assert.equal(alpha(data, 10, 11), 0);
  assert.equal(alpha(data, 4, 8), 255);
  assert.equal(alpha(data, 5, 11), 255);
});

test('a portrait that is already cut out, or has a painted scene behind it, is left alone', () => {
  for (const ground of [() => [0, 0, 0, 0], (x, y) => [x * 20, y * 20, 90, 255]]) {
    const data = portrait(ground);
    const before = data.slice();
    assert.equal(clearGround(data, 12, 12), false);
    assert.deepEqual(data, before);
  }
});
