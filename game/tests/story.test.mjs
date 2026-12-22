import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { combine, pages, scenesAt } from '../src/story/script.js';
import { CAMPS, UNITS } from '../src/rules/data.js';

const read = async (file) => JSON.parse(await readFile(new URL(`../../${file}`, import.meta.url), 'utf8'));
const sample = await read('game/src/story/black-wind-mountain.sample.json');
// Josh's own story file, once there is one.
const own = await read('story/black-wind-mountain.json').catch((err) => {
  if (err.code === 'ENOENT') return {};
  throw err;
});
const faces = (who) => !!UNITS[who];

test('every moment is one the game has, and every scene in it is written', () => {
  const known = ['opening', 'start', 'wall-falls', 'enrage', 'victory', 'defeat', ...CAMPS.flatMap((c) => [`camp:${c.id}`, `beaten:${c.id}`])];
  const { moments, scenes } = combine(sample, own);
  for (const [moment, names] of Object.entries(moments)) {
    assert.ok(known.includes(moment), `${moment} never happens`);
    for (const name of [names].flat()) assert.ok(scenes[name], `${moment} plays ${name}, which doesn't exist`);
  }
  const placed = Object.values(moments).flat();
  for (const name of Object.keys(scenes)) assert.ok(placed.includes(name), `${name} is never played`);
});

test('every line has words that fit, and a speaker with a name', () => {
  for (const [name, scene] of Object.entries(combine(sample, own).scenes)) {
    for (const line of scene.lines) {
      assert.ok(line.text && line.text.length <= 200, `${name}: ${line.text}`);
      assert.ok(!line.who || UNITS[line.who] || line.name, `${name}: who is ${line.who}?`);
    }
  }
});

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
