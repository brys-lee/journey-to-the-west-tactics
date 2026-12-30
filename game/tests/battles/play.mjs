// Plays whole battles with the computer on both sides. A hundred take a while, so they are shared out between
// the test files beside this one, which run at the same time.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Battle } from '../../src/rules/battle.js';
import { chooseTurn, chooseWay, spend } from '../../src/rules/ai.js';
import { CAVE_PLACE } from '../../src/rules/places.js';
import { key } from '../../src/rules/hex.js';

// skip: camps the party walks past.
export function playBattles(first, last, place = CAVE_PLACE, skip = []) {
  test(`${place.name}${skip.length ? ` without the ${skip}` : ''}: computer-played battles ${first} to ${last} all finish, with no two units on one hex`, () => {
    let wins = 0;
    for (let seed = first; seed <= last; seed++) {
      const b = new Battle(seed, place);
      b.prepareParty();
      b.start();
      for (let n = 0; !b.result; n++) {
        assert.ok(n < 1000, `seed ${seed} never ends`);
        spend(b);
        if (b.exploring) {
          b.travel(chooseWay(b, skip));
          if (b.placing) b.begin();
          continue;
        }
        const plan = chooseTurn(b);
        if (plan.move) b.move(plan.move);
        if (plan.ability) b.act(plan.ability, plan.hex, plan.to);
        const spots = b.alive().map((u) => key(u.pos));
        assert.equal(new Set(spots).size, spots.length);
        assert.ok(b.alive().every((u) => b.walkable(u.pos)));
        b.endTurn();
      }
      if (b.result === 'victory') wins++;
    }
    // Easy difficulty: even the computer's simple play should usually win.
    assert.ok(wins >= (last - first + 1) * (place === CAVE_PLACE ? 0.75 : 0.6), `won ${wins}`);
  });
}
