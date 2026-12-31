// Yellow Wind Ridge: the wind, the tiger's empty skin, sand in the eyes, and the guest.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Battle } from '../src/rules/battle.js';
import { chooseTurn } from '../src/rules/ai.js';
import { ABILITIES, GROUND, UNITS, WIND } from '../src/rules/data.js';
import { PLACES } from '../src/rules/places.js';
import { RIDGE_PLACE as RIDGE } from '../src/rules/ridge.js';
import { distance, key, neighbours } from '../src/rules/hex.js';

const SIZE = 15;
// Flat ground with one hero and one far-off demon in a fight. put: letters to set down, by "c,r". levels: heights, the same way.
function field({ put = {}, levels = {}, hero = { c: 7, r: 7 } } = {}) {
  const rows = (blank, some) => Array.from({ length: SIZE }, (_, r) => Array.from({ length: SIZE }, (__, c) => some[`${c},${r}`] ?? blank).join(''));
  const place = { ...RIDGE, map: rows('.', put), heights: rows('3', levels), heroes: ['pigsy'], start: { pigsy: hero }, blinded: [], known: [], guest: null, muster: null,
    camps: [{ id: 'cave', name: 'Test', units: [['tiger_soldier', { c: 1, r: 1 }]] }] };
  const b = new Battle(1, place);
  b.camps[0].state = 'awake';
  b.units.push(...b.waiting.splice(0));
  b.wind = { way: 3, at: 50, great: false }; // straight down the screen
  return [b, b.unit(b.units[0].uid), b.units[1]];
}
const down = (h, n) => (n ? down(neighbours(h)[3], n - 1) : h);

test('the ridge: every letter is known, and everyone who should be reachable is', () => {
  for (const ch of RIDGE.map.join('')) assert.ok(GROUND[ch], ch);
  const b = new Battle(1, RIDGE);
  const steps = b.stepsTo([RIDGE.start.monkey_king]);
  const near = [...Object.values(RIDGE.start), RIDGE.guest.pos, ...RIDGE.muster.at, ...RIDGE.camps.filter((c) => !c.far).flatMap((c) => c.units.map(([, pos]) => pos))];
  for (const h of near) assert.ok(steps.has(key(h)), key(h));
  for (const c of RIDGE.camps.filter((x) => x.far)) for (const [, pos] of c.units) assert.ok(!steps.has(key(pos)) && !b.walkable(pos));
  const taken = [...near.map(key)];
  assert.equal(new Set(taken).size, taken.length);
});

test('a gust carries everyone two hexes, and a rock within two hexes stops it', () => {
  const [b, u] = field();
  const from = u.pos;
  b.gust();
  assert.deepEqual(u.pos, down(from, WIND.push));
  assert.equal(u.hp, u.maxHp);
  for (const n of [1, 2]) {
    const [b2, u2] = field({ put: { [key(neighbours({ c: 7, r: 7 })[0])]: n === 1 ? '^' : '.', [key({ c: 5, r: 5 })]: n === 2 ? '^' : '.' } });
    b2.gust();
    assert.deepEqual(u2.pos, { c: 7, r: 7 });
  }
});

test('heroes hold on at the edge, small demons are gone, and a drop hurts', () => {
  const edge = { c: 8, r: 8 };
  const [b, u, soldier] = field({ put: { [key(edge)]: ' ' } });
  b.gust();
  assert.deepEqual(u.pos, { c: 7, r: 7 });
  assert.equal(u.hp, u.maxHp - WIND.fall);
  const [b2, , s2] = field({ put: { '2,2': ' ' } });
  const events = b2.gust();
  assert.equal(s2.hp, 0);
  assert.ok(events.some((e) => e.t === 'edge' && e.gone));
  const [b3, u3] = field({ levels: { [key(edge)]: '1' } });
  b3.gust();
  assert.deepEqual(u3.pos, edge);
  assert.equal(u3.hp, u3.maxHp - 2 * WIND.drop);
  assert.ok(soldier);
});

test('what the arrows show is what the gust does', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const [b, u] = field({ put: { '9,9': seed % 2 ? '^' : ' ' } });
    b.wind = { way: seed - 1, at: 0, great: seed > 3 };
    const go = b.blown(u);
    b.gust();
    assert.deepEqual(u.pos, go?.path.at(-1) ?? { c: 7, r: 7 });
  }
});

test('a great gust comes with a warning, and Lingji can stop it', () => {
  const [b] = field();
  b.now = 0;
  assert.equal(b.summonGust().t, 'warning');
  assert.equal(b.wind.at, WIND.warning);
  const lingji = b.add('lingji', { c: 9, r: 9 });
  b.active = lingji;
  b.acted = false;
  const plan = chooseTurn(b);
  assert.equal(plan.ability, 'stillpearl');
  if (plan.move) b.move(plan.move);
  b.act(plan.ability, plan.hex);
  assert.ok(!b.wind.great && b.wind.at >= WIND.calm);
});

test('Lingji heals before anything else, and has no levels, gear or items', () => {
  const [b, u] = field();
  const lingji = b.add('lingji', { c: 9, r: 7 });
  u.hp = 20;
  b.wind.great = true;
  b.active = lingji;
  b.acted = false;
  assert.equal(chooseTurn(b).ability, 'dew');
  assert.deepEqual(b.earn(lingji, 50), []);
  assert.ok(!b.party.includes(lingji));
  assert.ok(!b.ready(lingji, 'red_elixir'));
});

test('the tiger leaves an empty skin once, then can be beaten', () => {
  const [b, u] = field();
  const tiger = b.add('tiger_vanguard', { c: 8, r: 7 });
  const events = b.hurt(tiger, 999, { by: u });
  assert.ok(events.some((e) => e.t === 'shed') && !events.some((e) => e.t === 'defeat'));
  assert.equal(tiger.hp, Math.round(UNITS.tiger_vanguard.hp * UNITS.tiger_vanguard.skin));
  assert.ok(b.hurt(tiger, 999, { by: u }).some((e) => e.t === 'defeat'));
});

test('a blinded hero aims only at what is near, or beside a friend', () => {
  const [b, u] = field();
  const horse = b.add('white_dragon_horse', { c: 7, r: 9 });
  const demon = b.add('weasel_scout', { c: 10, r: 9 });
  assert.equal(b.blocked(horse, 'water', demon.pos), null);
  horse.status.blind = { turns: Infinity };
  assert.match(b.blocked(horse, 'water', demon.pos), /Blinded/);
  u.pos = { c: 10, r: 8 };
  assert.equal(b.blocked(horse, 'water', demon.pos), null);
  assert.ok(ABILITIES.water.range >= 3);
});

test('freeing Lingji clears the eyes and sends the soldiers on the cliff to the cave, and skipping him does not', () => {
  const b = new Battle(3, RIDGE);
  b.start();
  const monkey = b.units.find((u) => u.id === 'monkey_king');
  assert.equal(monkey.status.blind.turns, Infinity);
  const saved = Battle.load(b.save(), RIDGE);
  assert.equal(saved.units[0].status.blind.turns, Infinity);
  const guards = b.waiting.filter((u) => u.camp === 'cliff');
  assert.equal(guards.length, RIDGE.muster.at.length);
  const camp = b.camps.find((c) => c.id === 'temple');
  b.waiting = b.waiting.filter((u) => u.camp !== 'temple');
  const events = b.beat(camp).map((e) => e.t);
  for (const t of ['eyes', 'guest', 'muster']) assert.ok(events.includes(t), t);
  assert.ok(!monkey.status.blind);
  assert.ok(guards.every((u) => u.camp === 'cave'));
  const alone = new Battle(3, RIDGE);
  alone.start();
  alone.units.push({ ...alone.make('yellow_wind_demon', { c: 0, r: 0 }), hp: 0 });
  assert.ok(alone.settle().find((e) => e.t === 'end').treasure);
});

test('the party carries what it has into the next battle', () => {
  const cave = new Battle(5);
  const [monkey, tripitaka] = cave.units;
  Object.assign(monkey, { level: 4, merit: 2 });
  tripitaka.level = 3;
  cave.gold = 77;
  const next = new Battle(5, RIDGE);
  next.bring(cave.carry());
  assert.equal(next.units[0].level, 4);
  assert.equal(next.gold, 77);
  const after = JSON.parse(next.carry());
  assert.equal(after.heroes.tripitaka.level, 3, 'whoever sits a battle out is not forgotten');
});

test('every map: each fight has one healing lotus where it happens, and there are none anywhere else', () => {
  for (const place of Object.values(PLACES)) {
    const b = new Battle(1, place);
    const lotuses = place.map.flatMap((line, r) => [...line].flatMap((ch, c) => (ch === 'm' ? [{ c, r }] : [])));
    const camps = place.camps.filter((c) => !c.far);
    assert.equal(lotuses.length, camps.length, place.id);
    const away = (steps, camp) => Math.min(...camp.units.map(([, pos]) => steps.get(key(pos)) ?? Infinity));
    const from = lotuses.map((h) => b.stepsTo([h]));
    from.forEach((steps, i) => {
      const first = Math.min(...camps.map((c) => away(steps, c)));
      assert.ok(first >= 2 && first <= 5, `${place.id} ${key(lotuses[i])}: ${first} steps from a demon`);
      for (const pos of Object.values(place.start)) assert.ok((steps.get(key(pos)) ?? Infinity) > 6, `${place.id} ${key(lotuses[i])} is at the start`);
    });
    for (const c of camps) assert.ok(from.some((steps) => away(steps, c) <= 5), `${place.id}: ${c.id} has none`);
  }
});

test('the temple: seen as soon as its guards are, solid, and the guest comes out at its door', () => {
  const { prison, pos, camp } = RIDGE.guest;
  assert.equal(RIDGE.map[prison.r][prison.c], 'T');
  assert.equal(distance(prison, pos), 1);
  const b = new Battle(1, RIDGE);
  assert.ok(!b.known.has(`${prison.c},${prison.r}`));
  const events = b.see([RIDGE.camps.find((c) => c.id === camp).units.at(-1)[1]]);
  assert.ok(events.some((e) => e.t === 'spotted' && e.id === camp));
  assert.ok(b.known.has(`${prison.c},${prison.r}`));
});

test('the traps: each hurts heroes and demons who stop there, never blocks the way, and is near a fight', () => {
  const traps = RIDGE.map.flatMap((line, r) => [...line].flatMap((ch, c) => ('qks'.includes(ch) ? [{ c, r, ch }] : [])));
  for (const ch of 'qks') assert.ok(traps.some((t) => t.ch === ch), ch);
  const b = new Battle(1, RIDGE);
  const safe = new Set([key(RIDGE.start.monkey_king)]);
  const queue = [RIDGE.start.monkey_king];
  while (queue.length) for (const n of b.stepsFrom(queue.shift())) if (!safe.has(key(n)) && !b.burn(n)) queue.push(n), safe.add(key(n));
  for (const k of b.stepsTo([RIDGE.start.monkey_king]).keys()) assert.ok(safe.has(k) || traps.some((t) => key(t) === k), `${k} is cut off`);
  for (const t of traps) assert.ok(RIDGE.camps.some((c) => c.units.some(([, pos]) => distance(pos, t) >= 2 && distance(pos, t) <= 4)), key(t));
  for (const [ch, status] of [['q', 'slow'], ['k', null], ['s', 'poison']]) {
    for (const u of [b.party[0], b.waiting[0]]) {
      u.status = {};
      u.shield = 0;
      u.hp = u.maxHp;
      u.pos = traps.find((t) => t.ch === ch);
      const events = b.scorch(u);
      assert.equal(u.hp, u.maxHp - GROUND[ch].burn);
      assert.ok(events.some((e) => e.t === 'damage' && e.on === ch));
      assert.equal(!!u.status[status], !!status);
    }
  }
});

test('no piece of gear turns up twice on the ridge, even one that a camp guards', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const b = new Battle(seed, RIDGE);
    for (const camp of b.camps.filter((c) => c.found)) {
      for (const u of b.waiting.filter((w) => w.camp === camp.id)) u.hp = 0;
      b.beat(camp);
    }
    assert.equal(new Set(b.bag).size, b.bag.length, `seed ${seed}: ${b.bag}`);
  }
});

test('chests keep clear of traps, so that none looks as if it lies in one', () => {
  for (let seed = 1; seed <= 100; seed++) {
    const b = new Battle(seed, RIDGE);
    b.start();
    assert.equal(b.loot.length, 9, `seed ${seed}`);
    for (const l of b.loot) {
      assert.ok(![l.pos, ...neighbours(l.pos)].some((h) => RIDGE.map[h.r]?.[h.c] && b.burn(h)), `seed ${seed}: ${key(l.pos)}`);
    }
  }
});

test('every map: no single hex is the only way on, so one fighter can never plug the road to a camp', () => {
  for (const place of Object.values(PLACES)) {
    const b = new Battle(1, { ...place, barrier: [] });
    const start = Object.values(place.start)[0];
    const goals = place.camps.filter((c) => !c.far).map((c) => c.units[0][1]);
    const ends = new Set([start, ...goals].map(key));
    const open = [...b.stepsTo([start]).keys()];
    for (const plug of open.filter((k) => !ends.has(k))) {
      const seen = new Set([key(start), plug]);
      const queue = [start];
      while (queue.length) for (const n of b.stepsFrom(queue.pop())) if (!seen.has(key(n))) seen.add(key(n)), queue.push(n);
      for (const g of goals) assert.ok(seen.has(key(g)), `${place.id}: ${plug} is the only way to ${key(g)}`);
    }
  }
});
