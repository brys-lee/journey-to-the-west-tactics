// The rules of a battle, with no drawing in it. Every action returns a list of events
// ({ t: 'move' | 'damage' | ... }) that the view plays back as animation.
import {
  ABILITIES, UNITS, HEROES, MAP, HEIGHTS, HERO_START, WAVES,
  CRIT_MULTIPLIER, FLANK_MULTIPLIER, BEHIND_MULTIPLIER, HIGH_GROUND_MULTIPLIER, REVIVE_FRACTION, WAVE_HEAL_FRACTION,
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
  constructor(seed = 1) {
    this.random = randomFrom(seed);
    this.units = [];
    this.now = 0;
    this.wave = -1;
    this.active = null;
    this.result = null;
    this.count = 0;
    for (const id of HEROES) this.add(id, HERO_START[id]);
  }

  // ---- looking things up ----

  tile(h) {
    return MAP[h.r]?.[h.c] ?? '#';
  }
  solid(h) {
    return !'.~'.includes(this.tile(h));
  }
  walkable(h) {
    return this.tile(h) === '.';
  }
  height(h) {
    return Number(HEIGHTS[h.r][h.c]);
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

  // Every hex the unit can stop on: Map of key -> { hex, cost, from }.
  // Zone of control: stepping next to an enemy ends the move there.
  moves(u) {
    const seen = new Map([[key(u.pos), { hex: u.pos, cost: 0, from: null }]]);
    if (u.status.bind) return new Map();
    const enemies = this.alive().filter((e) => e.side !== u.side);
    const watched = (h) => enemies.some((e) => distance(e.pos, h) === 1);
    const queue = [u.pos];
    while (queue.length) {
      const h = queue.shift();
      const { cost } = seen.get(key(h));
      if (cost >= u.move || (cost > 0 && watched(h))) continue;
      for (const n of this.stepsFrom(h)) {
        if (seen.has(key(n))) continue;
        const other = this.unitAt(n);
        if (other && other.side !== u.side) continue;
        seen.set(key(n), { hex: n, cost: cost + 1, from: key(h) });
        queue.push(n);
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
    const a = ABILITIES[id];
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
    const a = ABILITIES[id];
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
    return ABILITIES[id].heal + Math.round(this.stat(u, 'mag') / 2);
  }

  // Damage before flanking, high ground and critical hits.
  baseDamage(u, id, target) {
    const a = ABILITIES[id];
    return Math.max(1, this.stat(u, a.stat) + a.power - this.stat(target, a.stat === 'str' ? 'def' : 'spi'));
  }

  // What would happen, before any critical hit. This is what the player is shown,
  // and use() applies the same numbers.
  preview(u, id, hex, from = u.pos) {
    const a = ABILITIES[id];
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

  // ---- taking a turn ----

  start() {
    return [...this.nextWave(), ...this.nextTurn()];
  }

  nextTurn() {
    const events = [];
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
      if (u.hp > 0) break;
    }
    return events;
  }

  move(to) {
    const u = this.active;
    // Moving comes before acting, never after.
    const path = !this.moved && !this.acted && !this.result && this.path(u, to);
    if (!path) throw new Error('That hex is out of reach');
    u.pos = { ...to };
    this.moved = true;
    return [{ t: 'move', uid: u.uid, path }];
  }

  act(id, hex) {
    const u = this.active;
    const reason = this.acted || this.result ? 'Already acted' : this.blocked(u, id, hex);
    if (reason || !u.abilities.includes(id)) throw new Error(reason ?? 'Unknown ability');
    const a = ABILITIES[id];
    const hits = this.preview(u, id, hex);
    this.acted = true;
    u.cooldowns[id] = a.cooldown ? a.cooldown + 1 : 0;
    const events = [{ t: 'ability', uid: u.uid, id, hex: { ...hex }, leap: !!a.leap, targets: hits.map((h) => h.target.uid) }];
    if (a.leap) u.pos = { ...hex };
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
      shield: 0, status: {}, cooldowns: {}, next: this.now + 1000 / d.spd,
    };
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
        if (MAP[n.r]?.[n.c] && !seen.has(key(n))) {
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
    } else if (u.enrage && !u.enraged && u.hp <= u.maxHp * u.enrage.below) {
      u.enraged = true;
      u.status.frenzy = { turns: Infinity };
      events.push({ t: 'enrage', uid: u.uid });
      for (const id of u.enrage.summons) events.push(this.appear(this.add(id, u.pos)));
    }
    return events;
  }

  // Win, lose or bring on the next wave.
  settle() {
    if (this.result) return [];
    if (this.units.some((u) => u.boss && u.hp <= 0)) this.result = 'victory';
    else if (!this.alive('hero').some((u) => !u.summoned)) this.result = 'defeat';
    if (this.result) return [{ t: 'end', result: this.result }];
    return this.alive('demon').length ? [] : this.nextWave();
  }

  nextWave() {
    this.wave++;
    const w = WAVES[this.wave];
    const events = [{ t: 'wave', index: this.wave, name: w.name, boss: !!w.boss }];
    if (this.wave > 0) {
      for (const u of this.units.filter((x) => x.side === 'hero' && !x.summoned)) {
        if (u.hp <= 0) {
          u.hp = Math.round(u.maxHp * REVIVE_FRACTION);
          u.pos = { ...this.nearestFree(HERO_START[u.id]) };
          u.next = this.now + 1000 / u.spd;
          events.push({ t: 'revive', uid: u.uid, pos: { ...u.pos }, hp: u.hp });
        } else {
          const amount = Math.min(u.maxHp - u.hp, Math.round(u.maxHp * WAVE_HEAL_FRACTION));
          if (!amount) continue;
          u.hp += amount;
          events.push({ t: 'heal', uid: u.uid, amount, hp: u.hp });
        }
      }
    }
    for (const [id, c, r] of w.units) events.push(this.appear(this.add(id, { c, r })));
    return events;
  }
}
