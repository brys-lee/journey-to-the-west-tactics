// Developer mode's jumps: every camp in the game can be reached, saved and fought from where the party is put.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Battle } from '../src/rules/battle.js';
import { key } from '../src/rules/hex.js';
import { jump, lose, stops, winBattle, winFight } from '../src/rules/jump.js';
import { PLACES } from '../src/rules/places.js';

for (const place of Object.values(PLACES)) {
  for (const extras of [false, true]) {
    for (const { id, name } of stops(place)) {
      test(`${place.name}: jump to ${name}${extras ? ' with the optional camps beaten' : ''}`, () => {
        const b = Battle.load(jump(place, id, { extras }).save(), place);
        assert.ok(b, 'the jump can be saved and opened');
        assert.ok(b.exploring);
        const heroes = b.alive('hero');
        assert.equal(new Set(heroes.map((u) => key(u.pos))).size, heroes.length);
        assert.ok(heroes.every((u) => b.walkable(u.pos) && !b.alarm().has(key(u.pos))));
        const camp = b.camps.find((c) => c.id === id);
        for (let i = 0; i < 4 && b.exploring; i++) b.travel(b.waiting.find((u) => u.camp === id).pos);
        assert.equal(camp.state, 'awake', 'walking on starts the fight');
        winFight(b);
        if (camp.boss) assert.equal(b.result, 'victory');
        else assert.equal(camp.state, 'beaten');
      });
    }
  }
  test(`${place.name}: the act can be won or lost from the start`, () => {
    const won = jump(place);
    winBattle(won);
    assert.equal(won.result, 'victory');
    const lost = jump(place);
    lose(lost);
    assert.equal(lost.result, 'defeat');
  });
}
