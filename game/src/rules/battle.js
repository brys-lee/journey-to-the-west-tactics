// The rules of a battle, with no drawing in it. Every action returns a list of events
// ({ t: 'move' | 'damage' | ... }) that the view plays back as animation.
import {
  ABILITIES, UNITS, ITEMS, SKILLS, STARTING_ITEMS, STARTING_MERIT, FINDABLE, CHESTS, DROP_CHANCE, LOOT, FINDS, MERIT_PER_CAMP, REST_FRACTION, HEROES, GROUND, MAP, HEIGHTS, HERO_START, CAMPS, BARRIER, SIGHT,
  CRIT_MULTIPLIER, FLANK_MULTIPLIER, BEHIND_MULTIPLIER, HIGH_GROUND_MULTIPLIER, REVIVE_FRACTION, REGROUP_FRACTION,
} from './data.js';
import { key, same, neighbours, distance, direction, between } from './hex.js';

function randomFrom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Battle {
  constructor(seed = 1, place = { map: MAP, heights: HEIGHTS, start: HERO_START, camps: CAMPS, barrier: BARRIER }) {
    this.place = place;
    this.random = randomFrom(seed);
    this.units = [];
    this.now = 0;
    // Every camp is hidden, then awake once it is found, then beaten.
    this.camps = place.camps.map((c) => ({ ...c, state: 'hidden' }));
    this.barrier = new Set(place.barrier.map(key));
    this.active = null;
    this.result = null;
    this.count = 0;
    this.merit = STARTING_MERIT;
    this.bag = [];
    this.loot = [];
    this.unfound = [...FINDABLE];
    for (const id of HEROES) this.add(id, place.start[id]);
  }

  // ---- looking things up ----

  tile(h) {
    return this.place.map[h.r]?.[h.c] ?? ' ';
  }
  ground(h) {
    return GROUND[this.tile(h)];
  }
  solid(h) {
    return this.ground(h).sight === false;
  }
  walkable(h) {
    return !!this.ground(h).walk && !this.barrier.has(key(h));
  }
  height(h) {
    return Number(this.place.heights[h.r][h.c]);
  }
  // Neighbours a unit could step to: floor, and no more than one level up or down.
  stepsFrom(h) {
    return neighbours(h).filter((n) => this.walkable(n) && Math.abs(this.height(n) - this.height(h)) <= 1);
  }
  alive(side) {
    return this.units.filter((u) => u.hp > 0 && (!side || u.side === side));
  }
  unit(uid) {
    return this.units.find((u) => u.uid === uid);
  }
  unitAt(h) {
    return this.units.find((u) => u.hp > 0 && same(u.pos, h));
  }
  stat(u, name) {
    let v = u[name];
    if ((name === 'str' || name === 'mag') && u.status.frenzy) v += 6;
    if ((name === 'def' || name === 'spi') && u.status.guard) v += 8;
    if (name === 'spd' && u.status.slow) v /= 2;
    return v;
  }

  // An ability with the hero's skills added to it.
  ability(u, id) {
    const a = { ...ABILITIES[id] };
    for (const s of this.learned(u)) for (const [k, v] of Object.entries(s.ability?.[id] ?? {})) a[k] += v;
    return a;
  }

  // Next units to act, soonest first. Faster units come round more often.
  order(n = 10) {
    const times = this.alive().map((u) => ({
      u,
      at: u === this.active ? this.now : u.next,
      step: 1000 / this.stat(u, 'spd'),
    }));
    const out = [];
    while (out.length < n && times.length) {
      times.sort((a, b) => (b.u === this.active && !out.length) - (a.u === this.active && !out.length)
        || a.at - b.at || b.u.spd - a.u.spd || a.u.uid - b.u.uid);
      out.push(times[0].u);
      times[0].at += times[0].step;
    }
    return out;
  }

  // ---- movement ----

  // Steps from everywhere to the nearest of these hexes, walking around rock, water and cliffs.
  stepsTo(targets) {
    const steps = new Map(targets.map((h) => [key(h), 0]));
    const queue = [...targets];
    for (const h of queue) {
      for (const n of this.stepsFrom(h)) {
        if (steps.has(key(n))) continue;
        steps.set(key(n), steps.get(key(h)) + 1);
        queue.push(n);
      }
    }
    return steps;
  }

  // Every hex the unit can stop on: Map of key -> { hex, cost, from }.
  // Zone of control: stepping next to an enemy ends the move there.
  moves(u) {
    const seen = new Map([[key(u.pos), { hex: u.pos, cost: 0, from: null }]]);
    if (u.status.bind) return new Map();
    const enemies = this.alive().filter((e) => e.side !== u.side);
    const watched = (h) => enemies.some((e) => distance(e.pos, h) === 1);
    const queue = [u.pos];
    while (queue.length) {
      queue.sort((a, b) => seen.get(key(a)).cost - seen.get(key(b)).cost);
      const h = queue.shift();
      const { cost } = seen.get(key(h));
      if (cost >= u.move || (cost > 0 && watched(h))) continue;
      for (const n of this.stepsFrom(h)) {
        const total = cost + (this.ground(n).cost ?? 1);
        if (total > u.move || total >= (seen.get(key(n))?.cost ?? Infinity)) continue;
        const other = this.unitAt(n);
        if (other && other.side !== u.side) continue;
        if (!seen.has(key(n))) queue.push(n);
        seen.set(key(n), { hex: n, cost: total, from: key(h) });
      }
    }
    // Allies can be walked past but not stood on.
    const out = new Map();
    for (const [k, v] of seen) if (v.cost > 0 && !this.unitAt(v.hex)) out.set(k, { ...v, all: seen });
    return out;
  }

  path(u, to) {
    let step = this.moves(u).get(key(to));
    if (!step) return null;
    const { all } = step;
    const out = [];
    while (step.from) {
      out.unshift(step.hex);
      step = all.get(step.from);
    }
    return out;
  }

  // ---- abilities ----

  ready(u, id) {
    return !u.cooldowns[id];
  }

  // Why this ability can't be used on this hex, or null when it can.
  blocked(u, id, hex, from = u.pos) {
    const a = this.ability(u, id);
    if (!this.ready(u, id)) return 'Still recovering';
    if (a.target === 'self') return same(hex, from) ? null : 'Use it on yourself';
    if (distance(from, hex) > a.range) return 'Out of range';
    let at = this.unitAt(hex);
    if (at === u) at = same(from, hex) ? u : undefined;
    if (!at && same(from, hex)) at = u;
    if (a.target === 'hex') {
      return !at && this.walkable(hex) ? null : 'Needs an empty hex';
    }
    if (!at) return 'Nobody there';
    if (a.target === 'enemy' && at.side === u.side) return 'Needs an enemy';
    if (a.target === 'ally' && at.side !== u.side) return 'Needs an ally';
    const tall = Math.max(this.height(from), this.height(hex)) + 2;
    if (between(from, hex).some((h) => this.solid(h) || this.height(h) >= tall)) return 'Something solid is in the way';
    return null;
  }

  affected(u, id, hex, from = u.pos) {
    const a = this.ability(u, id);
    if (a.summon) return [];
    if (a.radius === undefined) return [same(hex, from) ? u : this.unitAt(hex)].filter(Boolean);
    return this.alive().filter((t) => t.side !== u.side && distance(t.pos, hex) <= a.radius);
  }

  // Attacking from the far side of an ally's fight: opposite an ally counts as from behind.
  flank(u, target, from = u.pos) {
    const mine = direction(target.pos, from);
    let best = 'none';
    for (const ally of this.alive(u.side)) {
      if (ally === u || distance(ally.pos, target.pos) !== 1) continue;
      const gap = Math.abs(direction(target.pos, ally.pos) - mine);
      const turn = Math.min(gap, 6 - gap);
      if (turn === 3) return 'behind';
      if (turn === 2) best = 'flank';
    }
    return best;
  }

  healing(u, id) {
    return this.ability(u, id).heal + Math.round(this.stat(u, 'mag') / 2);
  }

  // Damage before flanking, high ground and critical hits.
  baseDamage(u, id, target) {
    const a = this.ability(u, id);
    return Math.max(1, this.stat(u, a.stat) + a.power - this.stat(target, a.stat === 'str' ? 'def' : 'spi'));
  }

  // What would happen, before any critical hit. This is what the player is shown,
  // and use() applies the same numbers.
  preview(u, id, hex, from = u.pos) {
    const a = this.ability(u, id);
    return this.affected(u, id, hex, from).map((target) => {
      const out = { target, effects: a.effects ?? (a.effect ? [a.effect] : []) };
      if (a.power !== undefined) {
        const base = this.baseDamage(u, id, target);
        out.flank = a.radius === undefined ? this.flank(u, target, from) : 'none';
        out.high = this.height(from) > this.height(target.pos);
        const mult = { none: 1, flank: FLANK_MULTIPLIER, behind: BEHIND_MULTIPLIER }[out.flank] * (out.high ? HIGH_GROUND_MULTIPLIER : 1);
        out.damage = Math.round(base * mult);
        out.critDamage = Math.round(base * mult * CRIT_MULTIPLIER);
        out.critChance = u.crit;
        out.kills = out.damage >= target.hp + target.shield;
      }
      if (a.heal) out.heal = Math.min(target.maxHp - target.hp, this.healing(u, id));
      if (a.shield) out.shield = a.shield;
      return out;
    });
  }

  // ---- items and skills ----

  learned(u) {
    return (SKILLS[u.id] ?? []).flatMap((p) => p.skills).filter((s) => u.skills.has(s.id));
  }

  // Can this skill be learned now: is there merit, and is the one before it known?
  canLearn(u, id) {
    const path = (SKILLS[u.id] ?? []).find((p) => p.skills.some((s) => s.id === id))?.skills;
    if (!path || u.skills.has(id) || this.merit < 1) return false;
    const i = path.findIndex((s) => s.id === id);
    return i === 0 || u.skills.has(path[i - 1].id);
  }

  learn(u, id) {
    if (!this.canLearn(u, id)) throw new Error('That skill cannot be learned yet');
    this.merit--;
    u.skills.add(id);
    const gained = this.refit(u);
    if (u.hp > 0) u.hp += gained;
  }

  // Puts a treasure from the bag into slot 0 or 1, and what was there back in the bag.
  // More maximum health from an item isn't filled, or swapping items would heal for free.
  equip(u, slot, item) {
    if (item && !this.bag.includes(item)) throw new Error('That is not in the bag');
    if (item) this.bag.splice(this.bag.indexOf(item), 1);
    if (u.treasures[slot]) this.bag.push(u.treasures[slot]);
    u.treasures[slot] = item || null;
    this.refit(u);
  }

  // What the hero's weapon adds, with any star iron worked into it.
  weaponStats(u) {
    return Object.fromEntries(Object.entries(ITEMS[u.weapon].stats).map(([k, v]) => [k, v + u.forged * FINDS.iron.amount]));
  }

  // What everything the hero wears adds to one stat.
  fromItems(u, stat) {
    return (this.weaponStats(u)[stat] ?? 0) + u.treasures.reduce((t, i) => t + (ITEMS[i]?.stats[stat] ?? 0), 0);
  }

  fromSkills(u, stat) {
    return this.learned(u).reduce((t, s) => t + (s.stats?.[stat] ?? 0), 0);
  }

  // Works out a hero's stats again from their own, their items, their skills and any peaches eaten.
  refit(u) {
    const total = (k) => UNITS[u.id][k] + this.fromItems(u, k) + this.fromSkills(u, k);
    for (const k of ['str', 'mag', 'def', 'spi', 'spd', 'move', 'crit']) u[k] = total(k);
    const gained = total('hp') + u.peaches * FINDS.peach.amount - u.maxHp;
    u.maxHp += gained;
    u.hp = Math.min(u.maxHp, u.hp);
    return gained;
  }

  // ---- loot ----

  lootAt(h) {
    return this.loot.find((l) => !l.hidden && same(l.pos, h));
  }

  // Leaves a chest or pouch on a hex, unless something already lies there.
  leave(kind, pos) {
    if (this.loot.some((l) => same(l.pos, pos))) return [];
    const l = { id: ++this.count, kind, pos: { ...pos } };
    this.loot.push(l);
    return [{ t: 'loot', id: l.id, kind, pos: { ...pos } }];
  }

  // Random chests, spread over every hex the party could ever walk to. They stay unseen until someone comes near.
  hideChests() {
    const { barrier } = this;
    this.barrier = new Set();
    const start = this.units[0].pos;
    const spots = [...this.stepsTo([start]).keys()].map((k) => k.split(',').map(Number)).map(([c, r]) => ({ c, r }));
    this.barrier = barrier;
    for (let i = 0; i < CHESTS; i++) {
      const free = spots.filter((h) => this.tile(h) === '.' && !barrier.has(key(h)) && distance(start, h) >= 4 && this.loot.every((l) => distance(l.pos, h) >= 4));
      if (!free.length) break;
      this.leave('chest', free[Math.floor(this.random() * free.length)]);
      this.loot.at(-1).hidden = true;
    }
  }

  // Heroes pick up whatever they walk over. Hair clones have no pockets.
  collect(u, hexes) {
    if (u.side !== 'hero' || u.summoned) return [];
    return hexes.map((h) => this.lootAt(h)).filter(Boolean).map((l) => {
      this.loot.splice(this.loot.indexOf(l), 1);
      return { t: 'found', uid: u.uid, id: l.id, kind: l.kind, ...this.open(u, l.kind), hp: u.hp };
    });
  }

  open(u, kind) {
    const odds = Object.entries(LOOT[kind].odds);
    let roll = this.random() * odds.reduce((t, [, n]) => t + n, 0);
    let [find] = odds.find(([, n]) => (roll -= n) < 0);
    if (find === 'treasure' && !this.unfound.length) find = 'merit';
    if (find === 'treasure') {
      const [item] = this.unfound.splice(Math.floor(this.random() * this.unfound.length), 1);
      this.bag.push(item);
      return { find, item };
    }
    const { amount } = FINDS[find];
    if (find === 'merit') this.merit += amount;
    if (find === 'elixir') u.hp = Math.min(u.maxHp, u.hp + amount);
    if (find === 'iron') u.forged++;
    if (find === 'peach') u.peaches++;
    u.hp += this.refit(u);
    return { find, amount };
  }

  // ---- taking a turn ----

  start() {
    this.hideChests();
    return this.nextTurn();
  }

  // With no demons about, the party walks together instead of taking turns.
  get exploring() {
    return !this.result && !this.alive('demon').length;
  }

  // The way for the party to walk to a hex, or null. It goes round black wind where it can.
  route(from, to) {
    if (!this.walkable(to)) return null;
    const cost = (h) => (this.ground(h).cost ?? 1) + (this.ground(h).turn < 0 ? 4 : 0);
    const seen = new Map([[key(from), { hex: from, cost: 0, from: null }]]);
    const queue = [from];
    while (queue.length) {
      queue.sort((a, b) => seen.get(key(a)).cost - seen.get(key(b)).cost);
      const h = queue.shift();
      if (same(h, to)) break;
      for (const n of this.stepsFrom(h)) {
        const total = seen.get(key(h)).cost + cost(n);
        if (total >= (seen.get(key(n))?.cost ?? Infinity)) continue;
        if (!seen.has(key(n))) queue.push(n);
        seen.set(key(n), { hex: n, cost: total, from: key(h) });
      }
    }
    const out = [];
    for (let s = seen.get(key(to)); s?.from; s = seen.get(s.from)) out.unshift(s.hex);
    return out.length ? out : null;
  }

  // Leads the whole party to a hex, stopping early when demons come into view.
  travel(to) {
    const lead = this.active;
    const way = this.exploring && this.route(lead.pos, to);
    if (!way) throw new Error("The party can't walk there");
    const camps = this.camps.filter((c) => c.state === 'hidden').map((c) => this.stepsTo(c.units.map(([, pos]) => pos)));
    const seen = way.findIndex((h) => camps.some((steps) => steps.get(key(h)) <= SIGHT));
    const path = seen < 0 ? way : way.slice(0, seen + 1);
    const end = path.at(-1);
    const walks = [{ u: lead, path: [lead.pos, ...path] }];
    // The others gather behind the leader, on the hexes just walked if there's room.
    const behind = new Set([key(lead.pos), ...path.map(key)]);
    const ahead = seen < 0 ? null : camps.find((steps) => steps.get(key(end)) <= SIGHT);
    const party = this.alive('hero');
    lead.pos = { ...end };
    const taken = new Set([key(end)]);
    const near = [...this.stepsTo([end])].filter(([, n]) => n > 0 && n < 9).map(([k, n]) => {
      const [c, r] = k.split(',').map(Number);
      const closer = ahead && ahead.get(k) < ahead.get(key(end)) ? 6 : 0;
      return { hex: { c, r }, rank: n - (behind.has(k) ? 0.5 : 0) + closer + (this.ground({ c, r }).turn < 0 ? 9 : 0) };
    }).sort((a, b) => a.rank - b.rank);
    for (const u of party.filter((x) => x !== lead)) {
      const { hex } = near.find((x) => !taken.has(key(x.hex)));
      taken.add(key(hex));
      walks.push({ u, path: [u.pos, ...(this.route(u.pos, hex) ?? [])] });
      u.pos = { ...hex };
    }
    return [
      { t: 'travel', walks: walks.map((w) => ({ uid: w.u.uid, path: w.path.slice(1) })) },
      ...this.uncover(walks.flatMap((w) => w.path)),
      ...walks.flatMap((w) => this.collect(w.u, w.path)),
      ...(this.exploring ? [] : this.nextTurn()),
    ];
  }

  // Finds the camps and chests near where heroes have been.
  uncover(places = this.alive('hero').map((u) => u.pos)) {
    const events = [];
    for (const l of this.loot.filter((x) => x.hidden && places.some((h) => distance(h, x.pos) <= SIGHT))) {
      l.hidden = false;
      events.push({ t: 'loot', id: l.id, kind: l.kind, pos: { ...l.pos } });
    }
    const heroes = this.alive('hero');
    for (const camp of this.camps.filter((c) => c.state === 'hidden')) {
      const steps = this.stepsTo(camp.units.map(([, pos]) => pos));
      if (!heroes.some((u) => steps.get(key(u.pos)) <= SIGHT)) continue;
      // The first camp to be found starts a fight, so everyone's turns count from now.
      if (this.exploring) for (const u of heroes) u.next = this.now + 1000 / this.stat(u, 'spd');
      camp.state = 'awake';
      events.push({ t: 'camp', id: camp.id });
      for (const [id, pos] of camp.units) {
        const u = this.add(id, pos);
        u.camp = camp.id;
        events.push(this.appear(u));
      }
    }
    return events;
  }

  nextTurn() {
    const events = [];
    if (this.exploring) {
      // Whoever acted last leads the way, or the first hero still standing.
      if (!(this.active?.side === 'hero' && this.active.hp > 0)) [this.active] = this.alive('hero');
      this.moved = false;
      this.acted = false;
      return [{ t: 'explore' }];
    }
    while (!this.result) {
      this.active = null;
      const u = this.order(1)[0];
      this.active = u;
      this.now = u.next;
      this.moved = false;
      this.acted = false;
      for (const id of Object.keys(u.cooldowns)) if (u.cooldowns[id] > 0) u.cooldowns[id]--;
      events.push({ t: 'turn', uid: u.uid });
      if (u.status.poison) {
        events.push(...this.hurt(u, 6, { poison: true }));
        events.push(...this.settle());
      }
      const { turn = 0 } = this.ground(u.pos);
      if (u.hp > 0 && u.side === 'hero' && turn < 0) {
        events.push(...this.hurt(u, -turn, { wind: true }));
        events.push(...this.settle());
      } else if (u.hp > 0 && u.side === 'hero' && turn && u.hp < u.maxHp) {
        const amount = Math.min(turn, u.maxHp - u.hp);
        u.hp += amount;
        events.push({ t: 'heal', uid: u.uid, amount, hp: u.hp });
      }
      if (u.hp > 0) break;
    }
    return events;
  }

  move(to) {
    const u = this.active;
    // Moving comes before acting, never after.
    const path = !this.moved && !this.acted && !this.result && this.path(u, to);
    if (!path) throw new Error('That hex is out of reach');
    const start = u.pos;
    u.pos = { ...to };
    this.moved = true;
    return [{ t: 'move', uid: u.uid, path }, ...(u.side === 'hero' ? this.uncover([start, ...path]) : []), ...this.collect(u, [start, ...path])];
  }

  // Why the unit can't do one of the basic actions now, or null when it can.
  basicBlocked(id) {
    const u = this.active;
    if (this.acted || this.result) return 'Already acted';
    if (id === 'again') {
      if (u.status.bind) return "Bound, so it can't move";
      return this.moved ? null : 'Move once first';
    }
    if (id === 'rest' && u.hp === u.maxHp && !u.status.poison && !u.status.slow) return 'Already at full health';
    return null;
  }

  basic(id, to) {
    const u = this.active;
    const reason = this.basicBlocked(id);
    if (reason) throw new Error(reason);
    if (id === 'again') {
      this.moved = false;
      try {
        return this.move(to);
      } finally {
        this.acted = this.moved;
        this.moved = true;
      }
    }
    this.acted = true;
    const events = [{ t: 'basic', uid: u.uid, id }];
    if (id === 'fortify') return [...events, this.afflict(u, { type: 'guard', turns: 1 })];
    delete u.status.poison;
    delete u.status.slow;
    const amount = Math.min(u.maxHp - u.hp, Math.round(u.maxHp * REST_FRACTION));
    u.hp += amount;
    return [...events, { t: 'heal', uid: u.uid, amount, hp: u.hp }];
  }

  act(id, hex) {
    const u = this.active;
    const reason = this.acted || this.result ? 'Already acted' : this.blocked(u, id, hex);
    if (reason || !u.abilities.includes(id)) throw new Error(reason ?? 'Unknown ability');
    const a = this.ability(u, id);
    const hits = this.preview(u, id, hex);
    this.acted = true;
    u.cooldowns[id] = a.cooldown ? a.cooldown + 1 : 0;
    const events = [{ t: 'ability', uid: u.uid, id, hex: { ...hex }, leap: !!a.leap, targets: hits.map((h) => h.target.uid) }];
    if (a.leap) {
      u.pos = { ...hex };
      events.push(...this.uncover(), ...this.collect(u, [hex]));
    }
    if (a.summon) events.push(this.appear(this.add(a.summon, hex)));
    if (a.selfEffect) events.push(this.afflict(u, a.selfEffect));
    for (const h of hits) {
      if (h.damage !== undefined) {
        const crit = this.random() < h.critChance;
        events.push(...this.hurt(h.target, crit ? h.critDamage : h.damage, { crit, flank: h.flank }));
      }
      if (h.target.hp <= 0) continue;
      if (h.heal !== undefined) {
        h.target.hp += h.heal;
        events.push({ t: 'heal', uid: h.target.uid, amount: h.heal, hp: h.target.hp });
      }
      if (h.shield) {
        h.target.shield = Math.max(h.target.shield, h.shield);
        events.push({ t: 'shield', uid: h.target.uid, shield: h.target.shield });
      }
      for (const e of h.effects) events.push(this.afflict(h.target, e, u));
    }
    events.push(...this.settle());
    return events;
  }

  endTurn() {
    const u = this.active;
    if (this.result) return [];
    if (u.hp > 0) {
      u.next = this.now + 1000 / this.stat(u, 'spd');
      for (const [type, s] of Object.entries(u.status)) {
        // A status gained during this very turn starts counting from the next one.
        if (s.fresh) s.fresh = false;
        else if (--s.turns <= 0) delete u.status[type];
      }
    }
    return this.nextTurn();
  }

  // ---- results of actions ----

  add(id, pos) {
    const d = UNITS[id];
    const u = {
      ...d, id, uid: ++this.count, art: d.art ?? id, maxHp: d.hp, pos: { ...this.nearestFree(pos) },
      shield: 0, status: {}, cooldowns: {}, skills: new Set(), weapon: null, forged: 0, peaches: 0, treasures: [null, null],
    };
    if (STARTING_ITEMS[id]) {
      [u.weapon, u.treasures[0]] = STARTING_ITEMS[id];
      this.refit(u);
      u.hp = u.maxHp;
    }
    u.next = this.now + 1000 / u.spd;
    this.units.push(u);
    return u;
  }

  nearestFree(pos) {
    const queue = [pos];
    const seen = new Set([key(pos)]);
    while (queue.length) {
      const h = queue.shift();
      if (this.walkable(h) && !this.unitAt(h)) return h;
      for (const n of neighbours(h)) {
        if (this.place.map[n.r]?.[n.c] && !seen.has(key(n))) {
          seen.add(key(n));
          queue.push(n);
        }
      }
    }
    throw new Error('The map is full');
  }

  appear(u) {
    return { t: 'appear', uid: u.uid, pos: { ...u.pos } };
  }

  afflict(u, { type, turns }, by) {
    u.status[type] = { turns, fresh: u === this.active, by: by?.uid };
    // Being slowed also pushes back the turn already on its way.
    if (type === 'slow' && u !== this.active) u.next += 500 / u.spd;
    return { t: 'status', uid: u.uid, type };
  }

  hurt(u, amount, how = {}) {
    const soaked = Math.min(u.shield, amount);
    u.shield -= soaked;
    u.hp = Math.max(0, u.hp - (amount - soaked));
    const events = [{ t: 'damage', uid: u.uid, amount, soaked, hp: u.hp, shield: u.shield, ...how }];
    if (u.hp <= 0) {
      u.status = {};
      u.shield = 0;
      events.push({ t: 'defeat', uid: u.uid });
      if (u.side === 'demon' && !u.boss && this.random() < DROP_CHANCE) events.push(...this.leave('pouch', u.pos));
    } else if (u.enrage && !u.enraged && u.hp <= u.maxHp * u.enrage.below) {
      u.enraged = true;
      u.status.frenzy = { turns: Infinity };
      events.push({ t: 'enrage', uid: u.uid });
      for (const id of u.enrage.summons) {
        const wolf = this.add(id, u.pos);
        wolf.camp = u.camp;
        events.push(this.appear(wolf));
      }
    }
    return events;
  }

  // Win, lose, or finish off a camp.
  settle() {
    if (this.result) return [];
    if (this.units.some((u) => u.boss && u.hp <= 0)) this.result = 'victory';
    else if (!this.alive('hero').some((u) => !u.summoned)) this.result = 'defeat';
    if (this.result) return [{ t: 'end', result: this.result }];
    return this.camps
      .filter((c) => c.state === 'awake' && !this.alive('demon').some((u) => u.camp === c.id))
      .flatMap((c) => this.beat(c));
  }

  get sealsLeft() {
    return this.camps.filter((c) => c.seal && c.state !== 'beaten').length;
  }

  beat(camp) {
    camp.state = 'beaten';
    this.merit += MERIT_PER_CAMP;
    if (camp.found) this.bag.push(camp.found);
    const events = [];
    if (this.exploring) events.push(...this.regroup());
    events.push({ t: 'reward', camp: camp.id, merit: MERIT_PER_CAMP, item: camp.found });
    if (camp.seal && !this.sealsLeft) {
      this.barrier.clear();
      events.push({ t: 'open' });
    }
    return events;
  }

  // Once the fighting stops: the fallen get up, everyone catches their breath, and hair clones blow away.
  regroup() {
    const events = [];
    const party = this.units.filter((u) => u.side === 'hero' && !u.summoned);
    for (const u of this.alive('hero').filter((x) => x.summoned)) {
      u.hp = 0;
      events.push({ t: 'defeat', uid: u.uid });
    }
    const standing = party.find((u) => u.hp > 0).pos;
    for (const u of party) {
      u.cooldowns = {};
      u.status = {};
      u.shield = 0;
      if (u.hp <= 0) {
        u.hp = Math.round(u.maxHp * REVIVE_FRACTION);
        u.pos = { ...this.nearestFree(standing) };
        events.push({ t: 'revive', uid: u.uid, pos: { ...u.pos }, hp: u.hp });
        continue;
      }
      const amount = Math.min(u.maxHp - u.hp, Math.round(u.maxHp * REGROUP_FRACTION));
      if (!amount) continue;
      u.hp += amount;
      events.push({ t: 'heal', uid: u.uid, amount, hp: u.hp });
    }
    return events;
  }
}
