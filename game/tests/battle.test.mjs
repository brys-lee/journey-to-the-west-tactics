import test from 'node:test';
import assert from 'node:assert/strict';
import { Battle } from '../src/rules/battle.js';
import { chooseTurn } from '../src/rules/ai.js';
import { ABILITIES, UNITS, MAP, WAVES, HERO_START } from '../src/rules/data.js';
import { key, neighbours, distance, direction } from '../src/rules/hex.js';

// A battle holding only the units a test needs, with the first one about to act.
function arena(...units) {
  const b = new Battle(1);
  b.units = [];
  b.wave = 0;
  const made = units.map(([id, c, r]) => b.add(id, { c, r }));
  b.active = made[0];
  b.moved = b.acted = false;
  return [b, ...made];
}

test('every hex has six neighbours one step away, and opposite sides are three apart', () => {
  for (const h of [{ c: 4, r: 4 }, { c: 5, r: 4 }]) {
    const ring = neighbours(h);
    assert.equal(new Set(ring.map(key)).size, 6);
    ring.forEach((n, i) => {
      assert.equal(distance(h, n), 1);
      assert.equal(direction(h, n), i);
      assert.equal(direction(n, h), (i + 3) % 6);
    });
  }
});

test('the map is a full rectangle and every unit starts on floor it can walk from', () => {
  assert.ok(MAP.every((l) => l.length === MAP[0].length));
  const b = new Battle(1);
  const seen = new Set([key(HERO_START.tripitaka)]);
  const queue = [HERO_START.tripitaka];
  while (queue.length) {
    for (const n of neighbours(queue.shift())) {
      if (b.walkable(n) && !seen.has(key(n))) {
        seen.add(key(n));
        queue.push(n);
      }
    }
  }
  const starts = [...Object.values(HERO_START), ...WAVES.flatMap((w) => w.units.map(([, c, r]) => ({ c, r })))];
  for (const s of starts) assert.ok(seen.has(key(s)), key(s));
});

test('every unit only has abilities that exist', () => {
  for (const u of Object.values(UNITS)) for (const a of u.abilities) assert.ok(ABILITIES[a], a);
});

test('the fastest unit acts first and fast units act more often', () => {
  const b = new Battle(1);
  b.start();
  assert.equal(b.active.id, 'monkey-king');
  const order = b.order(60).map((u) => u.id);
  const turns = (id) => order.filter((x) => x === id).length;
  assert.ok(turns('monkey-king') > turns('pigsy'));
});

test('stepping next to an enemy ends the move', () => {
  const [b, hero] = arena(['monkey-king', 2, 5], ['wolf', 4, 5]);
  const moves = b.moves(hero);
  for (const m of moves.values()) {
    const path = b.path(hero, m.hex);
    assert.ok(path.slice(0, -1).every((h) => distance(h, { c: 4, r: 5 }) > 1));
  }
  assert.ok(!moves.has('4,5'));
});

test('a bound unit cannot move but can act', () => {
  const [b, hero, wolf] = arena(['monkey-king', 3, 5], ['wolf', 4, 5]);
  hero.status.bind = { turns: 1 };
  assert.equal(b.moves(hero).size, 0);
  assert.equal(b.blocked(hero, 'staff', wolf.pos), null);
});

test('an ally on the opposite side gives +50%, at an angle +25%', () => {
  const target = { c: 4, r: 5 };
  const ring = neighbours(target);
  const damage = (allySide) => {
    const [b, hero, wolf] = arena(['monkey-king', ring[0].c, ring[0].r], ['wolf', 4, 5], ['sandy', ring[allySide].c, ring[allySide].r]);
    return b.preview(hero, 'staff', wolf.pos)[0];
  };
  const base = damage(1);
  assert.equal(base.flank, 'none');
  assert.equal(damage(2).damage, Math.round(base.damage * 1.25));
  assert.equal(damage(3).damage, Math.round(base.damage * 1.5));
});

test('the preview is what happens', () => {
  for (let seed = 1; seed < 40; seed++) {
    const [b, , wolf] = arena(['monkey-king', 3, 5], ['wolf', 4, 5], ['snake', 11, 5]);
    b.random = () => seed / 40;
    const [p] = b.preview(b.active, 'staff', wolf.pos);
    const hit = b.act('staff', wolf.pos).find((e) => e.t === 'damage');
    assert.equal(hit.amount, hit.crit ? p.critDamage : p.damage);
  }
});

test('rock blocks a ranged attack', () => {
  const [b, hero, wolf] = arena(['dragon-horse', 7, 5], ['wolf', 7, 8]);
  assert.equal(b.blocked(hero, 'water', wolf.pos), 'Rock is in the way');
});

test('a shield soaks damage before health', () => {
  const [b, hero] = arena(['sandy', 3, 5], ['wolf', 9, 5]);
  hero.shield = 10;
  b.hurt(hero, 15);
  assert.equal(hero.hp, hero.maxHp - 5);
  assert.equal(hero.shield, 0);
});

test('clearing a wave brings the next one and revives the fallen at half health', () => {
  const [b, , pigsy, wolf] = arena(['monkey-king', 3, 5], ['pigsy', 2, 4], ['wolf', 4, 5]);
  b.hurt(pigsy, 999);
  wolf.hp = 1;
  const events = b.act('staff', wolf.pos);
  assert.ok(events.some((e) => e.t === 'wave' && e.index === 1));
  assert.equal(pigsy.hp, pigsy.maxHp / 2);
  assert.equal(b.alive('demon').length, WAVES[1].units.length);
});

test('beating the boss wins even with minions left; losing all heroes loses even with a clone left', () => {
  const [b, , boss] = arena(['monkey-king', 3, 5], ['black-wind-demon', 4, 5], ['wolf', 9, 5]);
  boss.hp = 1;
  assert.deepEqual(b.act('staff', boss.pos).at(-1), { t: 'end', result: 'victory' });

  const [b2, hero] = arena(['tripitaka', 3, 5], ['clone', 2, 5], ['wolf', 4, 5]);
  b2.hurt(hero, 999);
  assert.deepEqual(b2.settle(), [{ t: 'end', result: 'defeat' }]);
});

test('the boss enrages once at half health and calls two wolves', () => {
  const [b, , boss] = arena(['monkey-king', 3, 5], ['black-wind-demon', 6, 6]);
  b.hurt(boss, 160);
  b.hurt(boss, 10);
  assert.equal(b.alive('demon').filter((u) => u.id === 'wolf').length, 2);
  assert.ok(boss.status.frenzy);
});

test('a taunted demon goes for Pigsy instead of an easier target', () => {
  const [b, wolf, , pigsy] = arena(['wolf', 5, 6], ['tripitaka', 4, 5], ['pigsy', 6, 6]);
  assert.deepEqual(chooseTurn(b).hex, { c: 4, r: 5 });
  wolf.status.taunt = { turns: 1, by: pigsy.uid };
  assert.deepEqual(chooseTurn(b).hex, pigsy.pos);
});

test('a hundred computer-played battles all finish, with no two units on one hex', () => {
  let wins = 0;
  for (let seed = 1; seed <= 100; seed++) {
    const b = new Battle(seed);
    b.start();
    for (let n = 0; !b.result; n++) {
      assert.ok(n < 1000, `seed ${seed} never ends`);
      const plan = chooseTurn(b);
      if (plan.move) b.move(plan.move);
      if (plan.ability) b.act(plan.ability, plan.hex);
      const spots = b.alive().map((u) => key(u.pos));
      assert.equal(new Set(spots).size, spots.length);
      assert.ok(b.alive().every((u) => b.walkable(u.pos)));
      b.endTurn();
    }
    if (b.result === 'victory') wins++;
  }
  // Easy difficulty: even the computer's simple play should usually win.
  assert.ok(wins >= 75, `won ${wins}`);
});
