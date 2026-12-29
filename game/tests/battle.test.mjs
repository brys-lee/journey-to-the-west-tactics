import test from 'node:test';
import assert from 'node:assert/strict';
import { Battle } from '../src/rules/battle.js';
import { chooseTurn, chooseWay, spend } from '../src/rules/ai.js';
import { SKILLS, PERKS } from '../src/rules/skills.js';
import { ABILITIES, UNITS, MAP, HEIGHTS, CAMPS, BARRIER, HERO_START } from '../src/rules/data.js';
import { CAMP_REWARD, EXPERIENCE, GOLD, GROUND, FAVOUR, HELPS, HEROES, toNextLevel, LOOT, POTIONS, SCROLLS, WONDERS, CONSUMABLES } from '../src/rules/data.js';
import { ITEMS, SLOTS, RARITY, FINDABLE, STARTING_ITEMS } from '../src/rules/gear.js';
import { price } from '../src/rules/prices.js';
import { key, same, neighbours, distance, direction } from '../src/rules/hex.js';

// A small place to try the rules in, so that redrawing the cave doesn't change these tests.
const YARD = {
  map: [
    '#############',
    '#f..b...I....',
    '#............',
    '#..........^.',
    '#b...........',
    '#.......~~...',
    '#..^...~~~...',
    '#......~.....',
    '#I....^......',
    '#.........^..',
    '#...^........',
    '#..........^.',
  ],
  heights: [
    '7766665565555',
    '6444321112222',
    '7444321111222',
    '6444221001112',
    '6332211000011',
    '6222110000000',
    '5111100000000',
    '5110000000000',
    '5211000000000',
    '5221000000000',
    '5321100000000',
    '5322100000000',
  ],
  start: Object.fromEntries(Object.keys(HERO_START).map((id) => [id, { c: 8, r: 8 }])),
  camps: [
    { id: 'here', name: 'Here', found: 'wolf_fang', units: [] },
    { id: 'there', name: 'There', seal: true, units: [['wolf_demon', { c: 11, r: 10 }]] },
  ],
  barrier: [],
};

// A battle holding only the units a test needs, with the first one about to act.
function arena(...units) {
  const b = new Battle(1, YARD);
  b.units = [];
  b.waiting = [];
  const made = units.map(([id, c, r]) => b.add(id, { c, r }));
  b.camps[0].state = 'awake';
  for (const u of made) if (u.side === 'demon') u.camp = 'here';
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

test('every letter on the map is known, and every unit starts on floor it can walk from', () => {
  assert.ok([...MAP, ...HEIGHTS].every((l) => l.length === MAP[0].length));
  assert.equal(HEIGHTS.length, MAP.length);
  for (const ch of MAP.join('')) assert.ok(GROUND[ch], ch);
  const b = new Battle(1);
  b.barrier.clear();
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
  const starts = [...Object.values(HERO_START), ...CAMPS.flatMap((w) => w.units.map(([, pos]) => pos))];
  for (const s of starts) assert.ok(seen.has(key(s)), key(s));
});

test('every unit only has abilities that exist', () => {
  for (const u of Object.values(UNITS)) for (const a of u.abilities) assert.ok(ABILITIES[a], a);
});

test('the fastest unit acts first and fast units act more often', () => {
  const b = new Battle(1);
  b.start();
  while (b.exploring) b.travel(chooseWay(b));
  b.begin();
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

test('an ally on the far side gives +25%, three characters around the target +50%', () => {
  const target = { c: 8, r: 9 };
  const ring = neighbours(target);
  const damage = (...sides) => {
    const allies = sides.map((s, i) => [['sandy', 'pigsy', 'tripitaka'][i], ring[s].c, ring[s].r]);
    const [b, hero, wolf] = arena(['monkey_king', ring[0].c, ring[0].r], ['wolf_demon', 8, 9], ...allies);
    return b.preview(hero, 'staff', wolf.pos)[0];
  };
  const base = damage(1);
  assert.equal(base.flank, 'none');
  assert.equal(damage(2).damage, Math.round(base.damage * 1.25));
  assert.equal(damage(3).damage, Math.round(base.damage * 1.25));
  assert.equal(damage(1, 5).flank, 'surrounded');
  assert.equal(damage(1, 2).damage, Math.round(base.damage * 1.5));
  assert.deepEqual(damage(1, 2).why, [{ name: 'Surrounded', by: '+50%', good: true }]);
});

test('someone attacking from afar counts for surrounding only when next to the target', () => {
  const ring = neighbours({ c: 8, r: 9 });
  const from = (...sides) => {
    const allies = sides.map((s, i) => [['sandy', 'pigsy', 'tripitaka'][i], ring[s].c, ring[s].r]);
    const [b, , wolf] = arena(['white_dragon_horse', 8, 12], ['wolf_demon', 8, 9], ...allies);
    return b.flank(b.active, wolf);
  };
  assert.notEqual(from(1, 5), 'surrounded');
  assert.equal(from(1, 3, 5), 'surrounded');
});

test('a guarded target shows what it takes off', () => {
  const [b, hero, wolf] = arena(['monkey_king', 3, 5], ['wolf_demon', 4, 5]);
  const before = b.preview(hero, 'staff', wolf.pos)[0].damage;
  wolf.status.guard = { turns: 1 };
  const hit = b.preview(hero, 'staff', wolf.pos)[0];
  assert.ok(before - hit.damage >= 8);
  assert.deepEqual(hit.why.at(-1), { name: 'Guarded', by: `-${before - hit.damage}`, good: false });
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

test('a unit can walk in several goes, up to its full movement', () => {
  const [b, hero, wolf] = arena(['monkey_king', 7, 9], ['wolf_demon', 1, 5]);
  const full = b.moves(hero);
  let used = 0;
  while (b.moves(hero).size) {
    const step = [...b.moves(hero).values()].find((m) => m.cost === 1) ?? [...b.moves(hero).values()][0];
    used += step.cost;
    b.move(step.hex);
    assert.equal(b.left(hero), hero.move - used);
  }
  assert.equal(used, hero.move);
  assert.ok(full.has(key(hero.pos)) || same(hero.pos, { c: 7, r: 9 }), 'no farther than one walk could reach');
  assert.equal(b.basicBlocked('again'), null);

  // Stopping beside a demon ends the walk, however short it was.
  const [b2, hero2, wolf2] = arena(['monkey_king', 6, 9], ['wolf_demon', 8, 9]);
  b2.move({ c: 7, r: 9 });
  assert.equal(b2.moves(hero2).size, 0);
  assert.throws(() => b2.move({ c: 6, r: 9 }), /out of reach/);
  b2.act('staff', wolf2.pos);
  // The next turn starts with full movement again.
  b2.nextTurn();
  assert.equal(b2.left(b2.active), b2.active.move);
});

test('instead of attacking, a unit can move again, rest or fortify', () => {
  const setup = () => arena(['monkey_king', 7, 9], ['wolf_demon', 1, 5]);
  const [b, hero, wolf] = setup();
  assert.throws(() => b.basic('again', { c: 6, r: 9 }), /Move once first/);
  b.move({ c: 7, r: 10 });
  assert.throws(() => b.basic('again', wolf.pos));
  assert.equal(b.acted, false, 'a refused move costs nothing');
  b.basic('again', { c: 7, r: 9 });
  assert.deepEqual(hero.pos, { c: 7, r: 9 });
  assert.throws(() => b.move({ c: 6, r: 9 }));
  assert.throws(() => b.basic('rest'));

  const [b2, hero2] = setup();
  assert.throws(() => b2.basic('rest'), /full health/);
  hero2.hp = 40;
  hero2.status.poison = { turns: 2 };
  b2.basic('rest');
  assert.equal(hero2.hp, 40 + Math.round(hero2.maxHp * 0.2));
  assert.ok(!hero2.status.poison);

  const [b3, hero3] = setup();
  const def = b3.stat(hero3, 'def');
  b3.basic('fortify');
  b3.endTurn();
  assert.equal(b3.stat(hero3, 'def'), def + 8, 'still up while the demons act');
});

test('chests are hidden all over the cave until someone comes near', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const b = new Battle(seed);
    const events = b.start();
    assert.equal(b.loot.length, 9);
    for (const l of b.loot) assert.equal(l.hidden, !events.some((e) => e.t === 'loot' && e.id === l.id));
    const chest = b.loot.find((l) => l.hidden);
    assert.ok(b.walkable(chest.pos) && b.stepsFrom(chest.pos).length > 0);
    assert.equal(b.lootAt(chest.pos), undefined);
    assert.ok(b.uncover([chest.pos]).some((e) => e.t === 'loot' && e.id === chest.id));
    assert.equal(b.lootAt(chest.pos), chest);
  }
});

test('the party walks together until it finds a camp, and then a fight starts', () => {
  const b = new Battle(1);
  b.start();
  assert.ok(b.exploring);
  const start = b.active.pos;
  const calm = b.stepsFrom(start).at(-1);
  b.travel(calm);
  assert.deepEqual(b.active.pos, calm);
  for (const u of b.alive('hero')) assert.ok(distance(u.pos, calm) <= 3, u.id);
  assert.ok(b.exploring);
  // Demons are standing there all along. The party stops when it first sees them, and again when they notice it.
  const goal = b.camps[0].units[0][1];
  assert.equal(b.waiting.length, CAMPS.flatMap((c) => c.units).length);
  assert.ok(!b.known.has(key(goal)));
  const first = b.travel(goal);
  assert.ok(first.some((e) => e.t === 'spotted' && e.id === 'gate'));
  assert.ok(b.exploring && b.known.has(key(goal)) && b.waitingAt(goal));
  const events = b.travel(goal);
  assert.ok(events.some((e) => e.t === 'camp' && e.id === 'gate'));
  assert.equal(b.alive('demon').length, CAMPS[0].units.length);
  assert.ok(!b.exploring);
  assert.throws(() => b.travel(start));
  // Before the first turn, heroes can take their places, but not beside a demon or again and again closer.
  assert.ok(b.placing);
  const pigsy = b.alive('hero').find((u) => u.id === 'pigsy');
  const free = b.free.map(key);
  const [spot] = b.free;
  const before = pigsy.pos;
  assert.deepEqual(b.station(pigsy, spot)[0].walks[0].path.at(-1), spot);
  assert.deepEqual(pigsy.pos, spot);
  assert.ok(b.free.every((h) => free.includes(key(h)) || same(h, before)));
  for (const h of b.free) assert.ok(b.alive('demon').every((d) => distance(d.pos, h) >= 3) || same(h, before));
  assert.throws(() => b.station(pigsy, b.alive('demon')[0].pos));
  b.begin();
  assert.ok(!b.placing);
  assert.throws(() => b.station(pigsy, before));
});

test('black wind bars the throne until both seals are broken', () => {
  const b = new Battle(1);
  b.start();
  const throne = CAMPS.at(-1).units[0][1];
  const reach = () => b.stepsTo([b.active.pos]).has(key(throne));
  assert.ok(BARRIER.length && !reach());
  const seals = b.camps.filter((c) => c.seal);
  assert.equal(seals.length, 2);
  assert.ok(!b.beat(seals[0]).some((e) => e.t === 'open'));
  assert.ok(!reach());
  assert.ok(b.beat(seals[1]).some((e) => e.t === 'open'));
  assert.ok(reach());
});

test('heroes pick up what they walk over, and nothing found makes a hero stronger by itself', () => {
  const seen = new Set();
  for (let seed = 1; seed <= 60; seed++) {
    const [b, hero] = arena(['monkey_king', 7, 9], ['wolf_demon', 1, 5]);
    for (let i = 0; i < seed; i++) b.random();
    b.loot = [];
    b.leave(seed % 2 ? 'chest' : 'pouch', { c: 7, r: 10 });
    hero.hp = 40;
    const { merit, xp, str, maxHp } = hero;
    const pack = { ...b.pack };
    const { find, gold, kind } = b.move({ c: 7, r: 10 }).find((e) => e.t === 'found');
    seen.add(find);
    assert.equal(b.loot.length, 0);
    assert.equal(b.bag.length, find === 'treasure' ? 1 : 0);
    assert.deepEqual([hero.merit, hero.xp], [merit, xp]);
    assert.ok(gold >= GOLD[kind][0] && gold <= GOLD[kind][1]);
    assert.equal(b.gold, gold);
    if (find !== 'treasure') assert.equal(b.pack[find], (pack[find] ?? 0) + 1);
    assert.deepEqual([hero.str, hero.maxHp, hero.hp], [str, maxHp, 40]);
  }
  assert.ok(seen.size > 5);
  const [b] = arena(['monkey_king', 7, 9]);
  for (let i = 0; i < 5000; i++) b.open('chest');
  for (const id of [...CONSUMABLES, ...Object.keys(SCROLLS)]) assert.ok(b.pack[id] > 0, id);
  for (const id of WONDERS) assert.equal(b.pack[id], 1, `there is only one ${id}`);
});

test('chests and pouches never hold merit, even when every item has been found', () => {
  for (const { odds } of Object.values(LOOT)) assert.ok(!('merit' in odds));
  const [b] = arena(['monkey_king', 7, 9]);
  b.unfound = [];
  b.random = () => 0;
  assert.equal(b.open('chest').find, 'red_elixir');
});

test('a hero trades places with an ally in reach, for the price of the walk', () => {
  const [b, pigsy, monkey] = arena(['pigsy', 7, 9], ['monkey_king', 6, 9], ['wolf_demon', 7, 5]);
  const start = { ...pigsy.pos };
  const there = { ...monkey.pos };
  const left = b.left(pigsy);
  const { cost } = b.swaps(pigsy).get(key(there));
  assert.ok(!b.moves(pigsy).has(key(there)), 'still not a hex to stand on beside the ally');
  const [walk] = b.move(there);
  assert.deepEqual([pigsy.pos, monkey.pos], [there, start]);
  assert.deepEqual(walk.walks.map((w) => w.path.at(-1)), [there, start]);
  assert.equal(b.left(pigsy), left - cost);
  b.basic('fortify');
  assert.throws(() => b.move(start), /out of reach/, 'not after acting');
});

test('an ally walked into from further off steps back one hex, not to where the walk began', () => {
  const [b, pigsy, monkey] = arena(['pigsy', 7, 9], ['monkey_king', 5, 9], ['wolf_demon', 7, 5]);
  const start = { ...pigsy.pos };
  const there = { ...monkey.pos };
  const path = b.path(pigsy, there);
  assert.equal(path.length, 2);
  const [walk] = b.move(there);
  assert.deepEqual([pigsy.pos, monkey.pos], [there, path[0]]);
  assert.deepEqual(walk.walks[1].path, [path[0]]);
  assert.ok(!b.unitAt(start));
});

test('an ally stepping back goes past a teammate in the way', () => {
  const [b, pigsy, monkey, sandy] = arena(['pigsy', 7, 10], ['monkey_king', 7, 7], ['sandy', 1, 1], ['wolf_demon', 7, 1]);
  const start = { ...pigsy.pos };
  const path = b.path(pigsy, monkey.pos);
  sandy.pos = { ...path.at(-2) };
  b.move(monkey.pos);
  assert.notDeepEqual(monkey.pos, sandy.pos);
  assert.ok([...path.slice(0, -2), start].some((h) => h.c === monkey.pos.c && h.r === monkey.pos.r));
});

test('nobody trades places with a demon, or with a teammate who is bound', () => {
  const [b, pigsy, monkey, wolf] = arena(['pigsy', 7, 9], ['monkey_king', 6, 9], ['wolf_demon', 7, 7]);
  monkey.status.bind = 2;
  assert.equal(b.swaps(pigsy).size, 0);
  assert.equal(b.path(pigsy, wolf.pos), null);
});

test('a potion takes the place of an attack, is used up, and works the same for everyone', () => {
  const [b, pigsy, wolf, snake] = arena(['pigsy', 7, 9], ['wolf_demon', 7, 7], ['snake_demon', 7, 6]);
  b.pack = { red_elixir: 1, peach: 1, tea: 1, mud_jar: 1, turtle_soup: 1 };
  pigsy.hp = 20;
  b.act('red_elixir', pigsy.pos);
  assert.equal(pigsy.hp, 45);
  assert.equal(b.pack.red_elixir, 0);
  assert.throws(() => b.act('peach', pigsy.pos), /Already acted/);
  b.acted = false;
  assert.throws(() => b.act('red_elixir', pigsy.pos), /None left/);
  b.act('peach', pigsy.pos);
  assert.equal(pigsy.hp, 45 + Math.round(pigsy.maxHp / 2));
  b.acted = false;
  pigsy.status.poison = { turns: 2 };
  b.act('tea', pigsy.pos);
  assert.ok(!pigsy.status.poison);
  b.acted = false;
  b.act('mud_jar', wolf.pos);
  assert.ok(wolf.status.slow && snake.status.slow);
  assert.throws(() => b.drink(pigsy, 'red_elixir'));
  assert.ok(!b.ready(wolf, 'turtle_soup'), 'demons have no potions');
});

test('a scroll strengthens a weapon if it works, and is lost if it fails', () => {
  const b = new Battle(1);
  const monk = b.units.find((u) => u.id === 'monkey_king');
  const { str } = monk;
  b.pack = { common_scroll: 1, uncommon_scroll: 1, heavenly_scroll: 1 };
  b.random = () => 0.09;
  assert.ok(b.read(monk, 'common_scroll'));
  assert.ok(b.read(monk, 'uncommon_scroll'));
  b.random = () => 0.75;
  assert.ok(!b.read(monk, 'heavenly_scroll'));
  assert.equal(monk.str, str + 5);
  assert.deepEqual(Object.values(b.pack), [0, 0, 0]);
  assert.throws(() => b.read(monk, 'common_scroll'), /None left/);
});

test('a rarer scroll is likelier to work, cursed or not, up to 75%', () => {
  const b = new Battle(1);
  const [monk] = b.units;
  for (const [rarity, chance] of [['common', 0.1], ['uncommon', 0.25], ['rare', 0.4], ['epic', 0.6], ['heavenly', 0.75]]) {
    const ids = Object.keys(SCROLLS).filter((id) => SCROLLS[id].rarity === rarity);
    assert.equal(ids.length, 3, 'one plain, one cursed and one with an effect');
    for (const id of ids) {
      b.pack[id] = 2;
      b.random = () => chance;
      assert.ok(!b.read(monk, id));
      b.random = () => chance - 0.01;
      assert.ok(b.read(monk, id));
    }
  }
});

test('a cursed scroll adds more, and its curse comes only if it works', () => {
  const b = new Battle(1);
  b.start();
  const [monk, , , horse] = b.units;
  const before = { ...monk };
  b.pack = { blood_scroll: 3, gate_scroll: 1, mountain_scroll: 1, ghost_scroll: 1, bone_scroll: 1 };
  b.random = () => 0.9;
  assert.ok(!b.read(monk, 'blood_scroll'));
  assert.deepEqual([monk.str, monk.maxHp, monk.curses], [before.str, before.maxHp, []]);
  b.random = () => 0;
  assert.ok(b.read(monk, 'blood_scroll'));
  assert.deepEqual([monk.str, monk.maxHp, monk.hp], [before.str + 4, before.maxHp - 10, before.maxHp - 10]);
  assert.throws(() => b.read(monk, 'blood_scroll'), /already has this curse/);
  assert.equal(b.pack.blood_scroll, 1);
  assert.ok(b.read(horse, 'blood_scroll'), 'another hero can still take it');
  b.read(monk, 'gate_scroll');
  b.read(monk, 'mountain_scroll');
  assert.deepEqual([monk.def, monk.spi, monk.move], [before.def - 3, before.spi - 3, before.move - 1]);
  const back = Battle.load(b.save());
  assert.deepEqual(back.units[0].curses, monk.curses);
  // White Bone: potions, rest and other healing all count for half.
  b.read(monk, 'bone_scroll');
  monk.hp = 10;
  b.pack.red_elixir = 1;
  b.drink(monk, 'red_elixir');
  assert.equal(monk.hp, 23);
});

test('an effect scroll adds no stats, and can be in a weapon only once', () => {
  const b = new Battle(1);
  b.start();
  const [monk] = b.units;
  const { str, mag } = monk;
  b.pack = { hoop_scroll: 3, sting_scroll: 1 };
  b.random = () => 0.9;
  assert.ok(!b.read(monk, 'hoop_scroll'));
  assert.deepEqual(monk.inflicts, []);
  b.random = () => 0;
  assert.ok(b.read(monk, 'hoop_scroll'));
  assert.ok(b.read(monk, 'sting_scroll'), 'different effects can share a weapon');
  assert.deepEqual([monk.str, monk.mag, monk.forged], [str, mag, 0]);
  assert.throws(() => b.read(monk, 'hoop_scroll'), /already has this effect/);
  assert.equal(b.pack.hoop_scroll, 1);
  const save = JSON.parse(b.save());
  assert.deepEqual(Battle.load(JSON.stringify(save)).units[0].inflicts, ['hoop_scroll', 'sting_scroll']);
  for (const u of [...save.rest.units, ...save.rest.waiting]) delete u.inflicts;
  assert.deepEqual(Battle.load(JSON.stringify(save)).units[0].inflicts, [], 'a game saved before there were any');
});

test('a weapon with effect scrolls can leave its target under each of them, and other abilities never do', () => {
  const ids = Object.keys(SCROLLS).filter((id) => SCROLLS[id].inflict);
  for (const id of ids) {
    const { type, turns, chance } = SCROLLS[id].inflict;
    const [b, monkey, wolf] = arena(['monkey_king', 7, 9], ['wolf_demon', 8, 9]);
    wolf.hp = wolf.maxHp = 9999;
    monkey.inflicts.push(id);
    monkey.crit = 0;
    b.random = () => chance;
    b.act('staff', wolf.pos);
    assert.ok(!wolf.status[type], `${id} fails`);
    b.acted = false;
    b.random = () => chance - 0.01;
    b.act('sweep', monkey.pos);
    assert.ok(!wolf.status[type], 'only the weapon itself');
    b.acted = false;
    assert.deepEqual(b.preview(monkey, 'staff', wolf.pos)[0].chances, [SCROLLS[id].inflict]);
    assert.ok(b.act('staff', wolf.pos).some((e) => e.t === 'status' && e.uid === wolf.uid && e.type === type), `${id} works`);
    assert.equal(wolf.status[type].turns, turns);
    b.acted = false;
    assert.ok(!b.act('staff', wolf.pos).some((e) => e.t === 'status'), 'not twice at once');
  }
});

test('a stunned demon misses one turn, and a weakened one hits less hard', () => {
  const [b, monkey, wolf] = arena(['monkey_king', 7, 9], ['wolf_demon', 8, 9]);
  const hit = b.baseDamage(wolf, 'bite', monkey);
  wolf.status.weak = { turns: 2 };
  assert.equal(b.baseDamage(wolf, 'bite', monkey), hit - 6);
  wolf.status.stun = { turns: 1 };
  let missed = 0;
  for (let i = 0; i < 6 && b.active !== wolf; i++) missed += b.endTurn().filter((e) => e.t === 'asleep' && e.type === 'stun').length;
  assert.equal(missed, 1);
  assert.equal(b.active, wolf);
  assert.ok(!wolf.status.stun);
});

test('the Hungry Ghost curse takes health each turn in a fight, but never the last point', () => {
  const [b, hero, wolf] = arena(['sandy', 7, 9], ['wolf_demon', 1, 5]);
  wolf.next = Infinity;
  hero.curses.push('ghost_scroll');
  hero.hp = 8;
  assert.ok(b.endTurn().some((e) => e.t === 'damage' && e.curse && e.amount === 5));
  assert.equal(hero.hp, 3);
  b.endTurn();
  assert.equal(hero.hp, 1);
  assert.ok(!b.endTurn().some((e) => e.curse));
  assert.equal(hero.hp, 1);
});

test('the finds in chests and pouches add up to 100', () => {
  for (const { odds } of Object.values(LOOT)) assert.equal(Math.round(Object.values(odds).reduce((t, n) => t + n, 0) * 10), 1000);
});

test('a healing potion can be drunk while exploring', () => {
  const b = new Battle(1);
  const [u] = b.units;
  assert.throws(() => b.drink(u, 'red_elixir'), /full health/);
  u.hp = 10;
  b.drink(u, 'red_elixir');
  assert.equal(u.hp, 35);
  assert.throws(() => b.drink(u, 'tiger_wine'), /fight/);
});

test('rubble is slow, mushrooms heal, black wind hurts heroes only', () => {
  const [b, hero, wolf] = arena(['sandy', 7, 9], ['wolf_demon', 1, 5]);
  const flat = { ...YARD, heights: YARD.heights.map((l) => l.replace(/./g, '1')) };
  const near = { c: 7, r: 10 };
  b.place = { ...flat, map: YARD.map.map((l, r) => (r === near.r ? `${l.slice(0, near.c)},${l.slice(near.c + 1)}` : l)) };
  assert.equal(b.moves(hero).get(key(near)).cost, 2);

  const under = (ch, u) => { b.place = { ...flat, map: YARD.map.map((l, r) => (r === u.pos.r ? l.slice(0, u.pos.c) + ch + l.slice(u.pos.c + 1) : l)) }; };
  const turnOf = (u) => { b.units.forEach((x) => { x.next = b.now + (x === u ? 1 : 500); }); b.nextTurn(); assert.equal(b.active, u); };
  hero.hp = 40;
  under('m', hero);
  turnOf(hero);
  assert.equal(hero.hp, 48);
  under('v', hero);
  turnOf(hero);
  assert.equal(hero.hp, 42);
  under('v', wolf);
  turnOf(wolf);
  assert.equal(wolf.hp, wolf.maxHp);
});

test('demons walk past loot and leave it there', () => {
  const [b, wolf] = arena(['wolf_demon', 7, 9], ['monkey_king', 1, 5]);
  b.loot = [];
  b.leave('chest', { c: 7, r: 10 });
  b.move({ c: 7, r: 10 });
  assert.equal(b.active, wolf);
  assert.equal(b.loot.length, 1);
});

test('every hero ability says what it does and when to use it', () => {
  for (const u of Object.values(UNITS).filter((x) => x.side === 'hero')) {
    for (const a of u.abilities) assert.ok(ABILITIES[a].desc && ABILITIES[a].use, a);
  }
});

const web = (u, name) => SKILLS[u.id].find((s) => s.name === name).id;
// Learns skills by name whatever they cost, for tests of what they do.
function teach(b, u, ...names) {
  for (const n of names) u.skills.add(web(u, n));
  b.refit(u);
}

test('skills cost merit, grow from a known neighbour, and only one of two masteries can be taken', () => {
  const [b, hero, wolf] = arena(['monkey_king', 7, 9], ['wolf_demon', 8, 9]);
  hero.merit = 20;
  const before = b.preview(hero, 'staff', wolf.pos)[0].damage;
  assert.equal(b.notYet(hero, web(hero, 'Wide Arc')), 'far');
  for (const n of ['Heavier Staff', 'Wide Arc', 'Sea-Pillar Swing', 'It Grows as I Will']) b.learn(hero, web(hero, n));
  assert.equal(hero.merit, 15);
  assert.equal(b.ability(hero, 'staff').range, 2);
  assert.equal(b.preview(hero, 'staff', wolf.pos)[0].damage, before + 3 + 2);
  assert.equal(b.notYet(hero, web(hero, 'Pillar of Heaven')), 'rival');
  assert.throws(() => b.learn(hero, web(hero, 'Pillar of Heaven')));
  hero.merit = 0;
  assert.equal(b.notYet(hero, web(hero, 'Thrown Staff')), 'merit');
});

test('every web hangs together, and every skill does something the game knows', () => {
  for (const [id, skills] of Object.entries(SKILLS)) {
    assert.equal(skills.length, 28);
    assert.equal(new Set(skills.map((s) => s.name)).size, 28, id);
    const reached = new Set(['start']);
    for (let i = 0; i < 28; i++) for (const s of skills) if (s.links.some((l) => reached.has(l))) reached.add(s.id);
    assert.equal(reached.size, 29, id);
    for (const s of skills) {
      assert.ok(s.desc && !/undefined|NaN/.test(s.desc), s.id);
      assert.ok(Object.keys(s.perks).every((p) => PERKS[p]), s.id);
      if (s.teach) assert.ok(ABILITIES[s.teach].use, s.id);
      if (s.rival) assert.equal(skills.find((r) => r.id === s.rival).rival, s.id);
      for (const a of Object.keys(s.ability)) assert.ok(UNITS[id].abilities.includes(a), `${s.id} ${a}`);
    }
    // Even with everything learned, abilities still take time to recover and hit someone.
    const [b, u] = arena([id, 7, 9], ['wolf_demon', 8, 9]);
    for (const s of skills) u.skills.add(s.id);
    b.refit(u);
    for (const a of u.abilities) assert.ok((b.ability(u, a).cooldown ?? 0) >= 0, `${id} ${a}`);
  }
});

test('perks: hitting back, last stand, splash, life taken, quick follow-up and slipping past', () => {
  const [b, wolf, hero, other] = arena(['wolf_demon', 8, 9], ['monkey_king', 7, 9], ['wolf_demon', 8, 10]);
  teach(b, hero, 'Born of Stone', 'Struck from the Book of Death', 'Sea-Pillar Swing', 'Battle Joy', 'Havoc in Heaven');
  hero.hp = 1;
  const events = b.act('bite', hero.pos);
  assert.equal(hero.hp, 1);
  assert.ok(events.some((e) => e.t === 'counter' && e.uid === hero.uid));
  assert.ok(wolf.hp < wolf.maxHp);
  b.hurt(hero, 5);
  assert.equal(hero.hp, 0, 'only once in a fight');

  hero.hp = 30;
  b.active = hero;
  b.acted = false;
  const splashed = b.preview(hero, 'staff', wolf.pos);
  assert.deepEqual(splashed.map((h) => h.target), [wolf, other]);
  wolf.hp = 1;
  b.act('staff', wolf.pos);
  assert.ok(hero.hp >= 42);
  assert.ok(hero.tempo > 0);

  const [b2, runner] = arena(['monkey_king', 7, 9], ['wolf_demon', 8, 9]);
  const held = b2.moves(runner).size;
  teach(b2, runner, 'Never Where You Look');
  assert.ok(b2.moves(runner).size > held);
});

test('abilities learned from the web work', () => {
  const [b, monk, pigsy] = arena(['tripitaka', 7, 9], ['pigsy', 7, 10], ['wolf_demon', 1, 5]);
  teach(b, monk, 'Compassion Without End');
  assert.equal(monk.abilities.at(-1), 'mantra');
  pigsy.hp = 20;
  monk.hp = 20;
  b.act('mantra', monk.pos);
  assert.ok(pigsy.hp > 20 && monk.hp > 20);
});

test('items move between the bag and a hero, and change stats while worn', () => {
  const [b, pigsy] = arena(['pigsy', 7, 9], ['wolf_demon', 1, 5]);
  b.bag = ['wolf_fang'];
  const { str, maxHp } = pigsy;
  assert.throws(() => b.equip(pigsy, 'boots', 'wolf_fang'));
  assert.throws(() => b.equip(pigsy, 'weapon', null));
  b.equip(pigsy, 'charm2', 'wolf_fang');
  assert.equal(pigsy.str, str + 2);
  assert.deepEqual(b.bag, []);
  b.equip(pigsy, 'belt', null);
  assert.equal(pigsy.maxHp, maxHp - 14);
  assert.ok(pigsy.hp <= pigsy.maxHp);
  assert.deepEqual(b.bag, ['belly_sash']);
  // Taking it off and on again is not free healing.
  pigsy.hp = 1;
  b.equip(pigsy, 'belt', 'belly_sash');
  b.equip(pigsy, 'belt', null);
  assert.equal(pigsy.hp, 1);
});

test('a shield soaks damage before health', () => {
  const [b, hero] = arena(['sandy', 3, 5], ['wolf_demon', 9, 5]);
  hero.shield = 10;
  b.hurt(hero, 15);
  assert.equal(hero.hp, hero.maxHp - 5);
  assert.equal(hero.shield, 0);
});

test('beating a camp earns a reward, revives the fallen at half health and goes back to exploring', () => {
  const [b, , pigsy, wolf] = arena(['monkey_king', 3, 5], ['pigsy', 2, 4], ['wolf_demon', 4, 5]);
  b.hurt(pigsy, 999);
  wolf.hp = 1;
  const events = b.act('staff', wolf.pos);
  const reward = events.find((e) => e.t === 'reward');
  assert.equal(reward.items[0], 'wolf_fang');
  assert.deepEqual(reward.finds.map((f) => f.from), ['camp', 'draw', 'prize']);
  assert.ok(b.exploring);
  assert.equal(pigsy.hp, pigsy.maxHp / 2);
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

test('what the computer remembers while choosing a turn is forgotten afterwards', () => {
  const [b, wolf, king] = arena(['wolf_demon', 5, 6], ['monkey_king', 4, 6]);
  chooseTurn(b);
  const before = b.perk(king, 'splash');
  const { range } = b.ability(king, 'staff');
  king.skills.add(SKILLS.monkey_king.find((s) => s.perks.splash).id);
  assert.ok(b.perk(king, 'splash') > before);
  b.remembering(() => {
    assert.equal(b.ability(king, 'staff'), b.ability(king, 'staff'));
    assert.throws(() => { b.ability(king, 'staff').range = 9; });
  });
  assert.throws(() => b.remembering(() => { throw new Error('stop'); }), /stop/);
  assert.notEqual(b.ability(king, 'staff'), b.ability(king, 'staff'));
  assert.equal(b.ability(king, 'staff').range, range);
  assert.ok(wolf);
});

test('every item fits a slot, and has something for one class', () => {
  const kinds = new Set(Object.values(SLOTS).map((x) => x.takes));
  const roles = new Set(Object.values(UNITS).filter((u) => u.side === 'hero' && !u.summoned).map((u) => u.role));
  for (const [id, i] of Object.entries(ITEMS)) {
    assert.ok(kinds.has(i.slot), id);
    assert.ok(RARITY[i.rarity], id);
    if (i.slot === 'weapon') continue;
    assert.ok(roles.has(i.role), id);
    assert.ok(i.does && i.bonus, id);
    // A class bonus to an ability is for an ability that class has or can learn.
    const wearer = Object.entries(UNITS).find(([, u]) => u.role === i.role && u.side === 'hero');
    const known = [...wearer[1].abilities, ...SKILLS[wearer[0]].map((k) => k.teach)];
    for (const a of Object.keys(i.extra.ability)) assert.ok(known.includes(a), `${id} ${a}`);
    for (const p of [i.base, i.extra]) for (const k of Object.keys(p.perks)) assert.ok(PERKS[k], `${id} ${k}`);
  }
  for (const k of kinds) if (k !== 'weapon') for (const r of Object.keys(RARITY)) assert.ok(FINDABLE.some((id) => ITEMS[id].slot === k && ITEMS[id].rarity === r), `${k} ${r}`);
  for (const r of roles) assert.ok(FINDABLE.filter((id) => ITEMS[id].role === r).length >= 10, r);
});

test('an item helps anyone, and does more for its own class', () => {
  const [b, monk, pigsy] = arena(['monkey_king', 3, 5], ['pigsy', 2, 4], ['wolf_demon', 4, 5]);
  b.bag = ['blood_ring', 'copper_ring', 'cloth_wraps'];
  const { str } = pigsy;
  b.equip(pigsy, 'ring1', 'blood_ring');
  assert.equal(pigsy.str, str + 1);
  assert.equal(b.perk(pigsy, 'lifesteal'), 0);
  b.equip(pigsy, 'ring1', null);
  b.equip(monk, 'ring2', 'blood_ring');
  assert.equal(b.perk(monk, 'lifesteal'), 0.12);
  const { power } = b.ability(monk, 'staff');
  b.equip(monk, 'gloves', 'cloth_wraps');
  assert.equal(b.ability(monk, 'staff').power, power + 2);
  monk.hp = 50;
  assert.ok(b.act('staff', { c: 4, r: 5 }).some((e) => e.t === 'heal' && e.uid === monk.uid));
});

test('flasks and charms work all the time, and do more for their own class', () => {
  const [b, monk, monkTwo] = arena(['tripitaka', 3, 5], ['sandy', 5, 5], ['wolf_demon', 8, 8]);
  b.bag = ['ginseng_flask'];
  const heal = b.ability(monk, 'heal').heal;
  b.equip(monkTwo, 'life', 'ginseng_flask');
  assert.equal(b.perk(monkTwo, 'regen'), 5);
  assert.equal(b.perk(monkTwo, 'aura'), 0);
  b.equip(monkTwo, 'life', null);
  b.equip(monk, 'life', 'ginseng_flask');
  assert.equal(b.ability(monk, 'heal').heal, heal + 8);
  assert.equal(b.perk(monk, 'aura'), 2);
});

test("the Dragon Current moves a demon to a chosen hex, and lava burns whoever lands in it", () => {
  const b = new Battle(1, { ...YARD, map: YARD.map.map((l, r) => (r === 9 ? `${l.slice(0, 8)}l${l.slice(9)}` : l)) });
  b.units = [];
  b.waiting = [];
  const horse = b.add('white_dragon_horse', { c: 7, r: 7 });
  const wolf = b.add('wolf_demon', { c: 8, r: 8 });
  b.camps[0].state = 'awake';
  wolf.camp = 'here';
  b.active = horse;
  wolf.hp = wolf.maxHp = 200;
  const lava = { c: 8, r: 9 };
  assert.ok(b.landings(horse, 'current', wolf).some((h) => same(h, lava)));
  assert.throws(() => b.act('current', wolf.pos, { c: 0, r: 0 }));
  assert.throws(() => b.act('current', wolf.pos, horse.pos));
  const events = b.act('current', wolf.pos, lava);
  assert.deepEqual(wolf.pos, lava);
  const left = wolf.hp;
  assert.ok(left < wolf.maxHp - 20); // the water does a little of its own
  assert.ok(events.some((e) => e.t === 'throw') && events.some((e) => e.t === 'damage' && e.burn));
  assert.ok(!b.ready(horse, 'current'));
  // It burns again if a turn starts there.
  wolf.next = b.now;
  horse.next = b.now + 500;
  b.nextTurn();
  assert.equal(wolf.hp, left - 20);
  // The boss is too heavy to go far.
  const boss = b.add('black_wind_demon', { c: 9, r: 9 });
  assert.ok(b.landings(horse, 'current', boss).every((h) => distance(h, boss.pos) === 1));
});

test('the party never walks through lava while exploring, and can still reach every camp', () => {
  const b = new Battle(1);
  b.barrier.clear();
  assert.ok(MAP.join('').includes('l'));
  for (const c of CAMPS) {
    const way = b.route(HERO_START.monkey_king, c.units[0][1]);
    assert.ok(way && way.every((h) => !b.burn(h)), c.id);
  }
});

test('each hero spends their own merit, and can take back only what they learned since the page was opened', () => {
  const b = new Battle(1);
  const [monkey, pigsy] = ['monkey_king', 'pigsy'].map((id) => b.units.find((u) => u.id === id));
  const others = pigsy.merit;
  monkey.merit = 5;
  monkey.hp -= 10;
  const before = { ...monkey, abilities: [...monkey.abilities] };
  b.learn(monkey, web(monkey, 'Heavier Staff'));
  b.keepSkills();
  const kept = { str: monkey.str, merit: monkey.merit };
  for (let i = 0; i < 3; i++) b.learn(monkey, SKILLS.monkey_king.find((s) => b.canLearn(monkey, s.id)).id);
  for (let i = 0; i < 3; i++) b.unlearn(monkey);
  assert.throws(() => b.unlearn(monkey));
  assert.deepEqual([...monkey.skills], [web(monkey, 'Heavier Staff')]);
  assert.deepEqual({ str: monkey.str, merit: monkey.merit }, kept);
  assert.equal(monkey.hp, before.hp);
  assert.equal(monkey.maxHp, before.maxHp);
  assert.equal(pigsy.merit, others);
});

test('experience brings levels, and each level brings one merit', () => {
  const [b, hero] = arena(['monkey_king', 7, 9]);
  const { merit } = hero;
  assert.deepEqual(b.earn(hero, toNextLevel(1) - 1), [{ t: 'xp', uid: hero.uid, amount: toNextLevel(1) - 1, merit: 0, level: 1 }]);
  assert.equal(hero.merit, merit);
  b.earn(hero, 1 + toNextLevel(2) + toNextLevel(3) + 5);
  assert.deepEqual([hero.level, hero.xp, hero.merit], [4, 5, merit + 3]);
  assert.ok(toNextLevel(5) > toNextLevel(4));
});

test('everyone standing learns from a beaten demon, the last blow teaches more, and a kill pays no gold', () => {
  const [b, monkey, pigsy, sandy, wolf] = arena(['monkey_king', 3, 5], ['pigsy', 2, 4], ['sandy', 2, 5], ['wolf_demon', 4, 5], ['wolf_demon', 9, 5]);
  const total = (u) => u.xp + (u.level > 1 ? toNextLevel(1) : 0);
  b.hurt(sandy, 999);
  wolf.hp = 1;
  const events = b.act('staff', wolf.pos);
  assert.equal(total(monkey), EXPERIENCE.demon.Minion + EXPERIENCE.lastBlow);
  assert.equal(total(pigsy), EXPERIENCE.demon.Minion);
  assert.equal(total(sandy), 0);
  assert.equal(b.gold, 0);
  assert.equal(events.filter((e) => e.t === 'xp').length, 2);
});

test("a hair clone's last blow counts as the Monkey King's", () => {
  const [b, , monkey, wolf] = arena(['clone', 3, 5], ['monkey_king', 2, 4], ['wolf_demon', 4, 5], ['wolf_demon', 9, 5]);
  wolf.hp = 1;
  b.act('staff', wolf.pos);
  assert.equal(monkey.xp, EXPERIENCE.demon.Minion + EXPERIENCE.lastBlow);
});

test('helping a teammate earns experience, less each time, and helping nobody earns none', () => {
  const [b, tripitaka, pigsy] = arena(['tripitaka', 3, 5], ['pigsy', 2, 4], ['wolf_demon', 9, 5]);
  const heal = (target) => {
    b.acted = false;
    tripitaka.cooldowns = {};
    const { xp } = tripitaka;
    b.act('heal', target.pos);
    return tripitaka.xp - xp;
  };
  assert.equal(heal(pigsy), 0); // nothing to heal
  const gains = Array.from({ length: HELPS + 1 }, () => {
    pigsy.hp = 10;
    return heal(pigsy);
  });
  assert.equal(gains[0], EXPERIENCE.help);
  assert.ok(gains.every((n, i) => !i || n < gains[i - 1]));
  assert.equal(gains.at(-1), 0);
  tripitaka.hp = 10;
  assert.equal(heal(tripitaka), 0); // looking after oneself isn't helping
  const [c, sandy, , wolf] = arena(['sandy', 3, 5], ['pigsy', 2, 4], ['wolf_demon', 4, 5]);
  c.act('ward', c.units[1].pos);
  assert.equal(sandy.xp, EXPERIENCE.help);
  c.acted = false;
  c.act('quicksand', wolf.pos);
  assert.equal(sandy.xp, 2 * EXPERIENCE.help);
});

test('clearing a camp and winning the battle pay every hero experience, and the party gold', () => {
  const [b, monkey, pigsy, boss] = arena(['monkey_king', 3, 5], ['pigsy', 2, 4], ['black_wind_demon', 4, 5]);
  b.hurt(pigsy, 999);
  b.beat(b.camps[0]);
  assert.deepEqual([monkey.xp, pigsy.xp, b.gold], [EXPERIENCE.camp, EXPERIENCE.camp, GOLD.camp]);
  boss.hp = 1;
  b.act('staff', boss.pos);
  assert.equal(b.result, 'victory');
  assert.equal(b.gold, GOLD.camp + GOLD.stage);
});

test('gold, levels and experience are saved, and older saves start at the first level', () => {
  const b = new Battle(3);
  b.start();
  b.gold = 77;
  b.earn(b.units[0], 50);
  const back = Battle.load(b.save());
  assert.deepEqual([back.gold, back.units[0].level, back.units[0].xp], [77, 2, 50 - toNextLevel(1)]);
  for (const u of [...b.units, ...b.waiting]) for (const k of ['level', 'xp', 'helped']) delete u[k];
  delete b.gold;
  const old = Battle.load(b.save());
  assert.deepEqual([old.gold, old.units[0].level, old.units[0].xp], [0, 1, 0]);
});

test("a demon's threat covers every hex it can walk to and strike, and nothing it can't", () => {
  const [b, , wolf] = arena(['monkey_king', 3, 5], ['wolf_demon', 9, 9], ['snake_demon', 9, 5]);
  assert.equal(b.strikeRange(wolf), 1);
  for (const demon of b.alive('demon')) {
    const { moves, strikes } = b.threat(demon);
    const at = [demon.pos, ...moves];
    assert.deepEqual(new Set(moves.map(key)), new Set(b.moves(demon).keys()));
    const reached = new Set(strikes.map(key));
    const [id] = demon.abilities;
    const hero = b.alive('hero')[0];
    const { pos } = hero;
    b.place.map.forEach((line, r) => [...line].forEach((_, c) => {
      const h = { c, r };
      if (!b.walkable(h) || at.some((x) => same(x, h)) || b.unitAt(h)) return;
      hero.pos = h;
      assert.equal(reached.has(key(h)), at.some((from) => !b.blocked(demon, id, h, from)), `${demon.id} ${key(h)}`);
      hero.pos = pos;
    }));
  }
});

test('heroes start with one of each of their items', () => {
  for (const u of new Battle(1).units) {
    const worn = Object.values(u.gear).filter(Boolean);
    assert.deepEqual([...worn].sort(), [...STARTING_ITEMS[u.id]].sort(), u.id);
  }
});

test('fighting fills the favour bar, and a full bar calls on Heaven once', () => {
  const [b, hero, wolf] = arena(['monkey_king', 7, 9], ['wolf_demon', 8, 9]);
  wolf.hp = wolf.maxHp = 400;
  assert.throws(() => b.act('thunder', wolf.pos));
  b.act('staff', wolf.pos);
  assert.equal(hero.favour, FAVOUR.hit);
  hero.favour = FAVOUR.full - 1;
  b.acted = false;
  assert.ok(b.act('staff', wolf.pos).some((e) => e.t === 'favour' && e.uid === hero.uid));
  b.acted = false;
  const before = wolf.hp;
  b.act('thunder', wolf.pos);
  assert.ok(before - wolf.hp > 40);
  assert.equal(hero.favour, 0);
});

test("Guanyin's Mercy raises the fallen, heals everyone and cures them", () => {
  const [b, monk] = arena(['tripitaka', 7, 9], ['wolf_demon', 1, 5]);
  const pigsy = b.add('pigsy', { c: 3, r: 7 });
  const sandy = b.add('sandy', { c: 9, r: 9 });
  pigsy.hp = 0;
  sandy.hp = 10;
  sandy.status.poison = { turns: 2 };
  monk.favour = FAVOUR.full;
  const events = b.act('mercy', monk.pos);
  assert.ok(events.some((e) => e.t === 'revive' && e.uid === pigsy.uid));
  assert.ok(pigsy.hp >= pigsy.maxHp / 2 && sandy.hp > 40);
  assert.ok(!sandy.status.poison);
});

test('every hero has a favour of their own that explains itself', () => {
  const gifts = HEROES.map((id) => UNITS[id].blessing);
  assert.equal(new Set(gifts).size, 5);
  for (const id of gifts) assert.ok(ABILITIES[id].from && ABILITIES[id].desc && ABILITIES[id].use);
});

test('a hero takes four abilities into a fight, chosen from all they know', () => {
  const b = new Battle(1);
  b.start();
  const monkey = b.units.find((u) => u.id === 'monkey_king');
  teach(b, monkey, 'Fixing Spell', 'Thrown Staff');
  assert.equal(monkey.known.length, 6);
  assert.equal(monkey.abilities.length, 4);
  assert.ok(!monkey.abilities.includes('fixing'));
  b.prepare(monkey, 3, 'fixing');
  assert.deepEqual(monkey.abilities, ['staff', 'sweep', 'somersault', 'fixing']);
  b.prepare(monkey, 1, 'fixing');
  assert.deepEqual(monkey.abilities, ['staff', 'fixing', 'somersault', 'sweep']);
  assert.throws(() => b.prepare(monkey, 0, 'clone'));
  // Gear changes and new skills leave the choice alone. Losing one fills the gap.
  b.refit(monkey);
  assert.deepEqual(monkey.abilities, ['staff', 'fixing', 'somersault', 'sweep']);
  monkey.skills.delete(web(monkey, 'Fixing Spell'));
  b.refit(monkey);
  assert.equal(monkey.abilities.length, 4);
  // Not in the middle of a fight.
  b.camps[0].state = 'awake';
  b.units.push({ ...b.waiting[0] });
  assert.ok(!b.exploring);
  assert.throws(() => b.prepare(monkey, 1, 'skythrow'));
});

test('Lotus Step carries a friend, and Golden Bell cures them', () => {
  const [b, monk] = arena(['tripitaka', 7, 9], ['wolf_demon', 1, 5]);
  teach(b, monk, 'Lotus Step', 'Golden Bell');
  monk.abilities = ['sutra', 'heal', 'lotus', 'bell'];
  const pigsy = b.add('pigsy', { c: 8, r: 9 });
  pigsy.status.poison = { turns: 2 };
  b.act('bell', pigsy.pos);
  assert.ok(pigsy.shield === 16 && !pigsy.status.poison);
  b.acted = false;
  const to = b.landings(monk, 'lotus', pigsy)[0];
  b.act('lotus', pigsy.pos, to);
  assert.deepEqual(pigsy.pos, to);
});

test('a fight starts exactly when the leader steps inside the border around a camp', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const b = new Battle(seed);
    b.start();
    for (let i = 0; i < 40 && b.exploring; i++) {
      const alarm = b.alarm();
      const lead = b.active;
      assert.ok(b.alive('hero').every((u) => !alarm.has(key(u.pos))), 'nobody waits inside a border');
      b.travel(chooseWay(b));
      assert.equal(!b.exploring, alarm.has(key(lead.pos)));
    }
    assert.ok(!b.exploring);
  }
});

test('any hero can lead the party, and leads it again after a fight and after loading', () => {
  const b = new Battle(4);
  b.start();
  assert.equal(b.active.id, 'monkey_king');
  const sandy = b.units.find((u) => u.id === 'sandy');
  const from = b.units.map((u) => key(u.pos));
  b.appoint(sandy);
  assert.deepEqual(b.units.map((u) => key(u.pos)), from, 'nobody moves');
  const goal = chooseWay(b);
  b.travel(goal);
  assert.equal(b.active, sandy);
  assert.equal(Battle.load(b.save()).leader, 'sandy');
  while (b.exploring) b.travel(chooseWay(b));
  assert.throws(() => b.appoint(b.units[0]));
  b.begin();
  b.active = b.units[0];
  for (const u of b.alive('demon')) b.hurt(u, 999);
  b.settle();
  b.nextTurn();
  assert.ok(b.exploring);
  assert.equal(b.active, sandy);
});

test('a saved game carries on exactly as it would have without stopping', () => {
  let b = new Battle(5);
  let copy = null;
  b.start();
  const kinds = new Set();
  for (let i = 0; i < 400 && !b.result; i++) {
    // Now and then the copy is thrown away and read back from text.
    if (i % 7 === 0) {
      const text = b.save();
      copy = Battle.load(text);
      assert.equal(copy.save(), text);
      assert.equal(copy.active, copy.unit(b.active.uid), 'whoever is acting is one of the units, not a copy');
      kinds.add(b.placing ? 'placing' : b.exploring ? 'exploring' : b.active.side);
    }
    const step = (x) => {
      if (x.placing) return x.begin();
      if (x.exploring) {
        spend(x);
        return x.travel(chooseWay(x));
      }
      const plan = chooseTurn(x);
      return [...(plan.move ? x.move(plan.move) : []), ...(plan.ability && !x.result ? x.act(plan.ability, plan.hex, plan.to) : []), ...(x.result ? [] : x.endTurn())];
    };
    assert.deepEqual(step(copy), step(b));
  }
  assert.ok(b.result);
  assert.ok(kinds.has('exploring') && kinds.has('hero'), [...kinds].join());
});

test('a saved game that no longer fits is passed over', () => {
  const b = new Battle(3);
  b.start();
  const change = (f) => {
    const data = JSON.parse(b.save());
    f(data);
    return Battle.load(JSON.stringify(data));
  };
  assert.ok(change(() => {}));
  assert.equal(change((d) => { d.version = 0; }), null);
  assert.equal(change((d) => { d.map[0].pop(); }), null);
  assert.equal(change((d) => { d.rest.units[0].abilities[0] = 'gone'; }), null);
  assert.equal(change((d) => { d.rest.bag.push('gone'); }), null);
});

test('the reward for a camp adds up the whole fight, then starts again', () => {
  const [b, monkey, , wolf] = arena(['monkey_king', 3, 5], ['pigsy', 2, 4], ['wolf_demon', 4, 5]);
  wolf.hp = 1;
  const { level, xp } = monkey;
  const reward = b.act('staff', wolf.pos).find((e) => e.t === 'reward');
  const mine = reward.heroes.find((h) => h.uid === monkey.uid);
  assert.equal(mine.amount, EXPERIENCE.demon.Minion + EXPERIENCE.lastBlow + EXPERIENCE.camp);
  assert.deepEqual([mine.from, mine.to], [{ level, xp }, { level: monkey.level, xp: monkey.xp }]);
  assert.deepEqual([reward.gold, reward.total], [GOLD.camp, b.gold]);
  assert.deepEqual(b.spoils, { gold: 0, finds: [], heroes: {} });
});

test('the random reward for a camp follows the odds of each rarity, and can be any kind of thing', () => {
  const [b] = arena(['monkey_king', 7, 9]);
  const rarities = {};
  const kinds = {};
  const times = 20000;
  for (let i = 0; i < times; i++) {
    b.unfound = [...FINDABLE];
    b.wonders = [...WONDERS];
    b.bag = [];
    const { find, item } = b.prize();
    const { rarity } = ITEMS[item] ?? SCROLLS[find] ?? ABILITIES[find];
    rarities[rarity] = (rarities[rarity] ?? 0) + 1;
    const kind = item ? 'gear' : SCROLLS[find] ? 'scroll' : ABILITIES[find].wonder ? 'wonder' : 'consumable';
    kinds[kind] = (kinds[kind] ?? 0) + 1;
  }
  for (const [k, { odds }] of Object.entries(RARITY)) assert.ok(Math.abs((100 * rarities[k]) / times - odds) < 1.5, `${k}: ${rarities[k]}`);
  for (const k of Object.keys(CAMP_REWARD)) assert.ok(kinds[k] > times / 50, k);
  // Once all the gear is found, it is a scroll or a consumable.
  b.unfound = [];
  for (let i = 0; i < 200; i++) assert.ok(!b.prize().item);
});

test('the golden elixir lets a hero act twice in each of their next three turns', () => {
  const [b, monkey, wolf] = arena(['monkey_king', 3, 5], ['wolf_demon', 11, 9]);
  wolf.hp = wolf.maxHp = 9999;
  wolf.next = Infinity;
  b.pack.golden_elixir = 1;
  b.act('golden_elixir', monkey.pos);
  assert.equal(b.pack.golden_elixir, 0);
  assert.ok(!b.ready(monkey, 'golden_elixir'));
  assert.ok(b.endTurn().some((e) => e.t === 'turn'), 'drinking it is a turn of its own');
  for (let turn = 0; turn < 3; turn++) {
    assert.deepEqual(b.order(2).map((u) => u.uid), [monkey.uid, monkey.uid]);
    b.basic('fortify');
    assert.deepEqual(b.endTurn(), [{ t: 'again', uid: monkey.uid }]);
    assert.equal(b.left(monkey), monkey.move);
    b.basic('fortify');
    assert.ok(b.endTurn().some((e) => e.t === 'turn'));
  }
  assert.ok(!monkey.status.twice);
  assert.ok(b.endTurn().some((e) => e.t === 'turn'));
});

test("nobody falls under the Jade Emperor's Seal, for two turns each", () => {
  const [b, monkey, pigsy, wolf] = arena(['monkey_king', 3, 5], ['pigsy', 3, 6], ['wolf_demon', 11, 9]);
  wolf.next = Infinity;
  b.pack.jade_seal = 1;
  b.act('jade_seal', monkey.pos);
  for (const u of [monkey, pigsy]) {
    b.hurt(u, 999);
    b.hurt(u, 999);
    assert.equal(u.hp, 1);
    assert.ok(!u.stood);
  }
  for (let i = 0; i < 12; i++) b.endTurn();
  b.hurt(pigsy, 999);
  assert.equal(pigsy.hp, 0);
});

test('the ginseng fruit heals and raises the whole party', () => {
  const [b, monkey, pigsy, sandy] = arena(['monkey_king', 3, 5], ['pigsy', 3, 6], ['sandy', 2, 6], ['wolf_demon', 11, 9]);
  monkey.hp = 5;
  pigsy.hp = 0;
  sandy.hp = 9;
  sandy.status.poison = { turns: 2 };
  b.pack.ginseng_fruit = 1;
  b.act('ginseng_fruit', monkey.pos);
  for (const u of [monkey, pigsy, sandy]) assert.equal(u.hp, u.maxHp);
  assert.ok(!sandy.status.poison);
});

test('the gourd swallows any demon but a boss', () => {
  const [b, monkey, taoist, boss] = arena(['monkey_king', 3, 5], ['grey_wolf_taoist', 4, 5], ['black_wind_demon', 5, 5]);
  b.pack.purple_gourd = 1;
  taoist.shield = 30;
  assert.match(b.blocked(monkey, 'purple_gourd', boss.pos), /boss/);
  assert.ok(b.act('purple_gourd', taoist.pos).some((e) => e.t === 'defeat' && e.uid === taoist.uid));
  assert.equal(taoist.hp, 0);
});

test('the bells do the same damage to everyone near, whatever their defence', () => {
  const [b, monkey, wolf, boss] = arena(['monkey_king', 3, 5], ['wolf_demon', 5, 6], ['black_wind_demon', 6, 6]);
  wolf.hp = wolf.maxHp = 200;
  b.pack.purple_bells = 1;
  b.act('purple_bells', wolf.pos);
  assert.equal(wolf.hp, 160);
  assert.equal(boss.hp, boss.maxHp - 40);
  assert.equal(monkey.hp, monkey.maxHp);
});

test('sleeping demons miss one turn', () => {
  const [b, monkey, wolf] = arena(['monkey_king', 3, 5], ['wolf_demon', 11, 9]);
  b.pack.sleep_insects = 1;
  b.act('sleep_insects', monkey.pos);
  assert.ok(wolf.status.sleep);
  let slept = 0;
  for (let i = 0; i < 6 && b.active !== wolf; i++) slept += b.endTurn().filter((e) => e.t === 'asleep').length;
  assert.equal(slept, 1);
  assert.equal(b.active, wolf);
});

test('treasures are saved, and the snake nest guards one', () => {
  const b = new Battle(5);
  b.start();
  const nest = b.camps.find((c) => c.id === 'nest');
  b.waiting = b.waiting.filter((u) => u.camp !== 'nest');
  nest.state = 'awake';
  const { finds } = b.beat(nest).find((e) => e.t === 'reward');
  const wonder = finds.find((f) => f.from === 'camp' && f.find !== 'treasure').find;
  assert.ok(ABILITIES[wonder].wonder);
  assert.ok(!b.wonders.includes(wonder));
  assert.ok(b.cantDrink(b.units[0], wonder), 'none can be used outside a fight');
  const back = Battle.load(b.save());
  assert.deepEqual([back.wonders, back.pack], [b.wonders, b.pack]);
});

test('everything the party can carry has a price, and sells for less than it costs', () => {
  for (const id of [...Object.keys(ITEMS), ...Object.keys(SCROLLS), ...CONSUMABLES]) {
    const { buy, sell } = price(id);
    assert.ok(Number.isInteger(buy) && Number.isInteger(sell) && sell > 0 && sell < buy, id);
  }
});

test('lava lies in pools: there is ground on every side of it, and none of that is lower', () => {
  MAP.forEach((line, r) => [...line].forEach((ch, c) => {
    if (ch !== '~') return;
    for (const [x, y] of [[0, 1], [1, 1], [1, 0], [-1, 0], [-1, -1], [0, -1]]) {
      const beside = MAP[r + y]?.[c + x] ?? ' ';
      assert.ok(!' o'.includes(beside), `lava at ${c},${r} runs off the edge`);
      assert.ok(beside === '~' || HEIGHTS[r + y][c + x] >= HEIGHTS[r][c], `lava at ${c},${r} runs downhill`);
    }
  }));
});

test('gear that has been worn no longer counts as new, even back in the bag', () => {
  const b = new Battle(3);
  const u = b.units[0];
  const old = u.gear.helmet;
  const item = b.unfound.find((id) => ITEMS[id].slot === 'helmet');
  b.bag.push(item);
  b.equip(u, 'helmet', item);
  assert.ok(b.tried.includes(item) && (!old || b.tried.includes(old)));
  b.equip(u, 'helmet', null);
  assert.ok(b.bag.includes(item) && b.tried.includes(item));
});

test('a saved game still opens after the cave changes, unless somebody would be left standing in rock', () => {
  const b = new Battle(5);
  b.start();
  const save = JSON.parse(b.save());
  const change = ({ c, r }, to) => save.map[0].map((l, i) => (i === r ? l.slice(0, c) + to + l.slice(c + 1) : l));
  save.map[0] = change({ c: 11, r: 20 }, '#');
  assert.ok(Battle.load(JSON.stringify(save)));
  save.rest.units[0].pos = { c: 11, r: 20 };
  assert.equal(Battle.load(JSON.stringify(save)), null);
});

// Hexes on both sides of the wall of black wind, near enough to leap between.
function acrossTheWall() {
  const b = new Battle(1);
  b.start();
  const mk = b.units[0];
  const asHex = (k) => { const [c, r] = k.split(',').map(Number); return { c, r }; };
  const free = (h) => !b.unitAt(h) && !b.waitingAt(h);
  const outside = [...b.stepsTo([mk.pos]).keys()].map(asHex).filter(free);
  const inside = [...b.beyond].map(asHex).filter(free);
  for (const from of outside) {
    const to = inside.find((h) => distance(from, h) <= 3);
    if (to) return { b, mk, from, to };
  }
  throw new Error('nowhere is close enough');
}

test('nothing leaps, steps or is carried past the wall of black wind until it falls', () => {
  const { b, mk, from, to } = acrossTheWall();
  b.active = mk;
  mk.pos = { ...from };
  assert.equal(b.blocked(mk, 'somersault', to), 'The black wind is in the way');
  assert.throws(() => b.act('somersault', to));
  const carried = () => b.landings(b.units[1], 'lotus', mk).some((h) => same(h, to));
  assert.ok(!carried());
  assert.ok(!b.walled(from, b.nearestFree(from)));
  b.barrier.clear();
  assert.equal(b.blocked(mk, 'somersault', to), null);
  assert.ok(carried());
});

test('a save from before the wall stopped leaps shows the party walking over to its leader', () => {
  const { b, mk, to } = acrossTheWall();
  mk.pos = { ...to };
  b.active = mk;
  const next = neighbours(to).find((h) => b.route(to, h));
  const before = b.units.map((u) => ({ ...u.pos }));
  const [{ walks }] = b.travel(next);
  for (const w of walks) {
    const u = b.unit(w.uid);
    if (!same(before[b.units.indexOf(u)], u.pos)) assert.deepEqual(w.path.at(-1), u.pos);
  }
});

test('the chosen leader still leads when the last demon dies at the start of its own turn', () => {
  const b = new Battle(1);
  b.start();
  b.appoint(b.units.find((u) => u.id === 'pigsy'));
  const [[, camp]] = b.camps[0].units;
  while (!b.placing) b.travel(camp);
  b.begin();
  const [last, ...rest] = b.alive('demon');
  for (const d of rest) d.hp = 0;
  Object.assign(last, { hp: 1, next: b.now, status: { poison: { turns: 2 } } });
  for (const u of b.alive('hero')) u.next = b.now + 50;
  const events = b.nextTurn();
  assert.ok(b.exploring);
  assert.equal(b.active.id, 'pigsy');
  assert.equal(events.at(-1).t, 'explore');
});
