import test from 'node:test';
import assert from 'node:assert/strict';
import { Battle } from '../src/rules/battle.js';
import { chooseTurn } from '../src/rules/ai.js';
import { ABILITIES, UNITS, MAP, HEIGHTS, WAVES, HERO_START } from '../src/rules/data.js';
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
  assert.ok([...MAP, ...HEIGHTS].every((l) => l.length === MAP[0].length));
  assert.equal(HEIGHTS.length, MAP.length);
  const b = new Battle(1);
  const seen = new Set([key(HERO_START.tripitaka)]);
  const queue = [HERO_START.tripitaka];
  while (queue.length) {
    for (const n of b.stepsFrom(queue.shift())) {
      if (!seen.has(key(n))) {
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
  assert.equal(b.active.id, 'monkey_king');
  const order = b.order(60).map((u) => u.id);
  const turns = (id) => order.filter((x) => x === id).length;
  assert.ok(turns('monkey_king') > turns('pigsy'));
});

test('stepping next to an enemy ends the move', () => {
  const [b, hero] = arena(['monkey_king', 2, 5], ['wolf_demon', 4, 5]);
  const moves = b.moves(hero);
  for (const m of moves.values()) {
    const path = b.path(hero, m.hex);
    assert.ok(path.slice(0, -1).every((h) => distance(h, { c: 4, r: 5 }) > 1));
  }
  assert.ok(!moves.has('4,5'));
});

test('a bound unit cannot move but can act', () => {
  const [b, hero, wolf] = arena(['monkey_king', 3, 5], ['wolf_demon', 4, 5]);
  hero.status.bind = { turns: 1 };
  assert.equal(b.moves(hero).size, 0);
  assert.equal(b.blocked(hero, 'staff', wolf.pos), null);
});

test('an ally on the opposite side gives +50%, at an angle +25%', () => {
  const target = { c: 8, r: 9 };
  const ring = neighbours(target);
  const damage = (allySide) => {
    const [b, hero, wolf] = arena(['monkey_king', ring[0].c, ring[0].r], ['wolf_demon', 8, 9], ['sandy', ring[allySide].c, ring[allySide].r]);
    return b.preview(hero, 'staff', wolf.pos)[0];
  };
  const base = damage(1);
  assert.equal(base.flank, 'none');
  assert.equal(damage(2).damage, Math.round(base.damage * 1.25));
  assert.equal(damage(3).damage, Math.round(base.damage * 1.5));
});

test('the preview is what happens', () => {
  for (let seed = 1; seed < 40; seed++) {
    const [b, , wolf] = arena(['monkey_king', 3, 5], ['wolf_demon', 4, 5], ['snake_demon', 11, 5]);
    b.random = () => seed / 40;
    const [p] = b.preview(b.active, 'staff', wolf.pos);
    const hit = b.act('staff', wolf.pos).find((e) => e.t === 'damage');
    assert.equal(hit.amount, hit.crit ? p.critDamage : p.damage);
  }
});

test('rock blocks a ranged attack', () => {
  const [b, hero, wolf] = arena(['white_dragon_horse', 5, 8], ['wolf_demon', 8, 8]);
  assert.equal(b.blocked(hero, 'water', wolf.pos), 'Something solid is in the way');
});

test('units cannot climb two levels at once, and hit harder from above', () => {
  // The platform edge: 3,3 is level 4 and 4,3 is level 2.
  const [b, hero, wolf] = arena(['monkey_king', 4, 3], ['wolf_demon', 9, 9]);
  assert.ok(!b.stepsFrom(hero.pos).some((n) => key(n) === '3,3'));
  wolf.pos = { c: 5, r: 3 };
  const level = b.preview(hero, 'staff', wolf.pos)[0];
  assert.equal(level.high, false);
  wolf.pos = { c: 5, r: 4 };
  assert.equal(b.preview(hero, 'staff', wolf.pos)[0].damage, Math.round(level.damage * 1.15));
});

test('a unit can move and then attack, but not attack and then move', () => {
  const [b, , wolf] = arena(['monkey_king', 6, 9], ['wolf_demon', 8, 9], ['snake_demon', 11, 5]);
  b.move({ c: 7, r: 9 });
  b.act('staff', wolf.pos);
  const [b2, , wolf2] = arena(['monkey_king', 7, 9], ['wolf_demon', 8, 9], ['snake_demon', 11, 5]);
  b2.act('staff', wolf2.pos);
  assert.throws(() => b2.move({ c: 6, r: 9 }));
});

test('every hero ability says what it does and when to use it', () => {
  for (const u of Object.values(UNITS).filter((x) => x.side === 'hero')) {
    for (const a of u.abilities) assert.ok(ABILITIES[a].desc && ABILITIES[a].use, a);
  }
});

test('a shield soaks damage before health', () => {
  const [b, hero] = arena(['sandy', 3, 5], ['wolf_demon', 9, 5]);
  hero.shield = 10;
  b.hurt(hero, 15);
  assert.equal(hero.hp, hero.maxHp - 5);
  assert.equal(hero.shield, 0);
});

test('clearing a wave brings the next one and revives the fallen at half health', () => {
  const [b, , pigsy, wolf] = arena(['monkey_king', 3, 5], ['pigsy', 2, 4], ['wolf_demon', 4, 5]);
  b.hurt(pigsy, 999);
  wolf.hp = 1;
  const events = b.act('staff', wolf.pos);
  assert.ok(events.some((e) => e.t === 'wave' && e.index === 1));
  assert.equal(pigsy.hp, pigsy.maxHp / 2);
  assert.equal(b.alive('demon').length, WAVES[1].units.length);
});

test('beating the boss wins even with minions left; losing all heroes loses even with a clone left', () => {
  const [b, , boss] = arena(['monkey_king', 3, 5], ['black_wind_demon', 4, 5], ['wolf_demon', 9, 5]);
  boss.hp = 1;
  assert.deepEqual(b.act('staff', boss.pos).at(-1), { t: 'end', result: 'victory' });

  const [b2, hero] = arena(['tripitaka', 3, 5], ['clone', 2, 5], ['wolf_demon', 4, 5]);
  b2.hurt(hero, 999);
  assert.deepEqual(b2.settle(), [{ t: 'end', result: 'defeat' }]);
});

test('the boss enrages once at half health and calls two wolves', () => {
  const [b, , boss] = arena(['monkey_king', 3, 5], ['black_wind_demon', 6, 6]);
  b.hurt(boss, 160);
  b.hurt(boss, 10);
  assert.equal(b.alive('demon').filter((u) => u.id === 'wolf_demon').length, 2);
  assert.ok(boss.status.frenzy);
});

test('a taunted demon goes for Pigsy instead of an easier target', () => {
  const [b, wolf, , pigsy] = arena(['wolf_demon', 5, 6], ['tripitaka', 4, 5], ['pigsy', 6, 6]);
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
