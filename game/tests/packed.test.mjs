import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const file = (name) => new URL(`../../art/${name}`, import.meta.url);
const digest = (name) => createHash('sha256').update(readFileSync(file(name))).digest('hex').slice(0, 12);
const packed = JSON.parse(readFileSync(file('packed.json'), 'utf8'));
const manifest = JSON.parse(readFileSync(file('manifest.json'), 'utf8'));

test('the packed pictures match the ones they were made from', () => {
  const old = Object.keys(packed.files).filter((name) => digest(name) !== packed.files[name].from);
  assert.deepEqual(old, [], 'these have changed since. GitHub packs them once they are in main; to do it now, run: python art/source/pack.py');
  for (const [name, hash] of Object.entries(packed.sheets)) assert.equal(digest(`packed/${name}.webp`), hash, `${name} is not the sheet packed.json describes`);
});

test('portraits and backdrops have an up to date smaller copy', () => {
  const files = [...Object.values(manifest.units).map((u) => u.portrait), ...Object.values(manifest.backdrops ?? {}).map((b) => b.file)].filter(Boolean);
  const old = files.filter((name) => digest(name) !== packed.paintings[name]?.from);
  assert.deepEqual(old, [], 'these are new or have changed. GitHub packs them once they are in main; to do it now, run: python art/source/pack.py');
  for (const { to, is } of Object.values(packed.paintings)) assert.equal(digest(to), is, `${to} is not the copy packed.json describes`);
});

test('every moving picture in the manifest is packed, with all of its frames', () => {
  const { frames, rows } = manifest.animation;
  const strips = [
    ...Object.values(manifest.units).flatMap(({ sheets: s }) => [
      ...Object.values(s?.views ?? {}).map((f) => [f, s.size, frames * rows.length]),
      ...Object.values(s?.moves ?? {}).flatMap((m) => Object.values(m).map((f) => [f, s.size, frames]))]),
    ...[...Object.values(manifest.effects), ...Object.values(manifest.projectiles)].map((e) => [e.file, e.size, 6]),
    ...Object.values(manifest.statuses).flatMap((s) => [s.normal, s.boss].map((e) => [e.file, e.size, 12])),
  ];
  for (const [name, size, count] of strips) {
    assert.deepEqual(packed.files[name]?.size, size, `${name} is not packed, so run: python art/source/pack.py`);
    assert.equal(packed.files[name].frames.length, count, name);
  }
});
