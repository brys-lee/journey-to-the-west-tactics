import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sounds } from '../tools/sounds.mjs';

test('the list of sounds matches the sound folder', () => {
  const listed = JSON.parse(readFileSync(new URL('../../sound/list.json', import.meta.url), 'utf8'));
  assert.deepEqual(listed, sounds(), 'sounds have been added or removed. GitHub lists them once they are in main; to do it now, run: npm run sounds');
});
