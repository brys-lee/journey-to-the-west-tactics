// The rules of a battle, with no drawing in it. Every action returns a list of events
// ({ t: 'move' | 'damage' | ... }) that the view plays back as animation.
import {
  ABILITIES, ABILITY_SLOTS, FAVOUR, UNITS, STARTING_MERIT, CHESTS, DROP_CHANCE, LOOT, SCROLLS, SCROLL_CHANCE, STARTING_PACK, CAMP_REWARD, POTIONS, WONDERS, EXPERIENCE, GOLD, HELPS, toNextLevel, REST_FRACTION, HEROES, GROUND, CAMP_GROWTH, BLIND_SIGHT, WIND, SIGHT, SEE, CAMP_FINDS, PLACE_STEPS, PLACE_GAP,
  CRIT_MULTIPLIER, FLANK_MULTIPLIER, SURROUND_MULTIPLIER, SURROUND, HIGH_GROUND_MULTIPLIER, GUARD, REVIVE_FRACTION, REGROUP_FRACTION,
} from './data.js';
import { ITEMS, FINDABLE, STARTING_ITEMS, SLOTS, RARITY, partsFor } from './gear.js';
import { SKILLS } from './skills.js';
import { CAVE_PLACE } from './places.js';
import { key, same, neighbours, distance, direction, between } from './hex.js';

// The next random number. Where the dice have got to is kept on the battle, so a saved game rolls on from the same place.
function roll(battle) {
  const a = battle.dice = (battle.dice + 0x6d2b79f5) >>> 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

// Raise this when a change to the rules means that older saved games can't be carried on.
const SAVE_VERSION = 1;

// JSON has no sets and no infinity.
const pack = (k, v) => (v instanceof Set ? { $set: [...v] } : v === Infinity ? { $endless: true } : v);
const unpack = (k, v) => (v?.$set ? new Set(v.$set) : v?.$endless ? Infinity : v);

const asHex = (k) => {
  const [c, r] = k.split(',').map(Number);
  return { c, r };
};

// Joins all the experience each hero got from one action, and puts it last.
function tally(events) {
  const sums = new Map();
  for (const e of events.filter((x) => x.t === 'xp')) {
    const so = sums.get(e.uid);
    sums.set(e.uid, so ? { ...e, amount: so.amount + e.amount, merit: so.merit + e.merit } : e);
  }
  return [...events.filter((e) => e.t !== 'xp'), ...sums.values()];
}

// What the party has gained in the fight so far, for the panel at its end. heroes: experience, by uid, and where each started.
const noSpoils = () => ({ gold: 0, finds: [], heroes: {} });

const NOWHERE = new Set();

export class Battle {
  #beyond; // see beyond, below. Private, so it isn't saved
  #memory = null; // see remembering()

  constructor(seed = 1, place = CAVE_PLACE) {
    this.place = place;
    this.dice = seed >>> 0;
    this.random = () => roll(this);
    this.units = [];
    this.now = 0;
    // Every camp is hidden, then awake once it is found, then beaten.
    this.camps = place.camps.map((c) => ({ ...c, state: 'hidden' }));
    this.barrier = new Set(place.barrier.map(key));
    this.active = null;
    this.walked = 0; // movement the active unit has used this turn
    this.again = false; // whether this is the second time the active unit acts in one turn
    this.met = false;
    this.free = [];
    this.result = null;
    this.count = 0;
    this.bag = [];
    this.tried = []; // gear that somebody has worn, so that only the rest is counted as new
    this.pack = { ...STARTING_PACK }; // how many of each potion and scroll the party has
    this.gold = 0;
    const heroes = place.heroes ?? HEROES;
    [this.leader] = heroes; // who walks in front while the party explores
    this.loot = [];
    this.unfound = [...FINDABLE];
    this.wonders = [...WONDERS]; // one-use treasures nobody has found yet
    this.spoils = noSpoils();
    for (const id of heroes) this.add(id, place.start[id]);
    // Demons stand in their camps from the start, but take no part until they notice the heroes.
    this.waiting = this.camps.flatMap((c) => c.units.map(([id, pos]) => ({ ...this.make(id, pos), camp: c.id })));
    this.known = new Set((place.known ?? []).map(key)); // hexes that a hero has seen
    for (const c of this.camps) if (c.far) c.spotted = true;
    for (const u of this.party) if (place.blinded?.includes(u.id)) u.status.blind = { turns: Infinity };
    // way: which of the six directions the next gust blows. at: when, once a fight has started.
    if (place.windy) this.wind = { way: 1, at: Infinity, great: false };
  }

  // ---- saving ----

  // Everything about the battle as text. The map isn't in it, only enough to tell if it has changed since.
  save() {
    const { place, random, active, ...rest } = this;
    return JSON.stringify({ version: SAVE_VERSION, map: [place.map, place.heights], active: active?.uid, rest }, pack);
  }

  // The battle a text from save() describes, or null if it no longer fits the game.
  static load(text, place) {
    const { version, map, active, rest } = JSON.parse(text, unpack);
    const battle = new Battle(1, place);
    // The cave may have changed a little since. That is fine as long as its hexes are still in the same places.
    const size = (lines) => [lines.length, lines[0].length].join();
    if (version !== SAVE_VERSION || size(map[0]) !== size(battle.place.map)) return null;
    Object.assign(battle, rest);
    battle.active = battle.unit(active) ?? null;
    const units = [...battle.units, ...battle.waiting];
    // Games saved before there were levels start at the first one, and those from before cursed scrolls have none.
    for (const u of units) Object.assign(u, { level: u.level ?? 1, xp: u.xp ?? 0, helped: u.helped ?? {}, curses: u.curses ?? [] });
    const known = units.every((u) => UNITS[u.id]
      && u.abilities.every((id) => ABILITIES[id])
      && Object.values(u.gear).every((id) => !id || ITEMS[id])
      && [...u.skills].every((id) => SKILLS[u.id].some((s) => s.id === id)));
    const standing = [...units.filter((u) => u.hp > 0 && !battle.place.camps.find((c) => c.id === u.camp)?.far).map((u) => u.pos), ...battle.loot.map((l) => l.pos ?? l)].every((h) => battle.walkable(h));
    return known && standing && battle.active && [...battle.bag, ...battle.unfound].every((id) => ITEMS[id]) ? battle : null;
  }

  // What the party takes along to the next battle.
  carry() {
    const heroes = Object.fromEntries(this.units.filter((u) => HEROES.includes(u.id)).map((u) => [u.id,
      Object.fromEntries(['level', 'xp', 'merit', 'skills', 'gear', 'forged', 'curses', 'abilities', 'favour'].map((k) => [k, u[k]]))]));
    const { away = {}, bag, tried, pack: items, gold, unfound, wonders } = this;
    return JSON.stringify({ heroes: { ...away, ...heroes }, bag, tried, pack: items, gold, unfound, wonders }, pack);
  }

  // Starts with what the party brought from the last battle, as text from carry().
  bring(text) {
    const { heroes, ...rest } = JSON.parse(text, unpack);
    Object.assign(this, rest);
    this.away = {}; // heroes who aren't in this battle, kept for the next one
    for (const [id, had] of Object.entries(heroes)) {
      const u = this.units.find((x) => x.id === id);
      if (!u) {
        this.away[id] = had;
        continue;
      }
      Object.assign(u, had);
      this.refit(u);
      u.hp = u.maxHp;
    }
  }

  // Brings a party that skipped the earlier battles up to the level this one expects.
  prepareParty() {
    const { level } = this.place;
    if (!level) return;
    for (const u of this.party) Object.assign(u, { level, merit: STARTING_MERIT + level - 1 });
    this.gold += GOLD.camp * level;
    for (let i = 0; i < level * 2; i++) this.draw();
  }

  // ---- looking things up ----

  // The heroes the player leads, standing or fallen: neither hair clones nor guests.
  get party() {
    return this.units.filter((u) => u.side === 'hero' && !u.summoned && !u.guest);
  }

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
  // Every hex shut in with the boss while the wall of black wind stands.
  get beyond() {
    if (!this.barrier.size) return NOWHERE;
    this.#beyond ??= new Set(this.stepsTo(this.place.camps.filter((c) => c.boss).flatMap((c) => c.units.map(([, pos]) => pos))).keys());
    return this.#beyond;
  }
  // Whether the wall stands between two hexes. Nothing gets past it, not even by leaping.
  walled(a, b) {
    return this.beyond.has(key(a)) !== this.beyond.has(key(b));
  }
  // What stopping on this hex costs anyone, such as in lava.
  burn(h) {
    return this.ground(h).burn ?? 0;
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

  // A demon in a camp that hasn't noticed the heroes yet.
  waitingAt(h) {
    return this.waiting.find((u) => same(u.pos, h));
  }

  // Lights up the cave around these places. Camps in view are spotted from then on.
  see(places) {
    const light = (around) => this.place.map.forEach((line, r) => [...line].forEach((_, c) => {
      if (around.some((h) => distance(h, { c, r }) <= SEE)) this.known.add(key({ c, r }));
    }));
    light(places);
    const events = [];
    for (const camp of this.camps.filter((c) => !c.spotted && this.waiting.some((u) => u.camp === c.id && this.known.has(key(u.pos))))) {
      camp.spotted = true;
      // Whoever sees the guards sees the temple they stand in front of.
      const { guest } = this.place;
      if (guest?.prison && guest.camp === camp.id) light([guest.prison]);
      events.push({ t: 'spotted', id: camp.id });
    }
    return events;
  }
  stat(u, name) {
    let v = u[name];
    if ((name === 'str' || name === 'mag') && u.status.frenzy) v += 6;
    if ((name === 'def' || name === 'spi') && u.status.guard) v += GUARD;
    if (name === 'def' || name === 'spi') v += Math.max(0, ...this.alive(u.side).filter((a) => a !== u && distance(a.pos, u.pos) === 1).map((a) => this.perk(a, 'aura')));
    if (name === 'spd' && u.status.slow) v /= 2;
    return v;
  }

  // Runs some work that only looks at the battle. Until it is done, each unit's abilities and perks are worked out once
  // and then remembered, because the computer player asks for the same ones thousands of times a turn.
  remembering(work) {
    if (this.#memory) return work();
    this.#memory = new Map();
    try {
      return work();
    } finally {
      this.#memory = null;
    }
  }

  #once(u, name, find) {
    if (!this.#memory) return find();
    if (!this.#memory.has(u)) this.#memory.set(u, new Map());
    const known = this.#memory.get(u);
    if (!known.has(name)) known.set(name, Object.freeze(find()));
    return known.get(name);
  }

  // An ability with the hero's skills added to it.
  ability(u, id) {
    return this.#once(u, `ability ${id}`, () => this.#ability(u, id));
  }

  #ability(u, id) {
    const a = { ...ABILITIES[id] };
    a.effects ??= a.effect ? [a.effect] : [];
    for (const s of [...this.learned(u), ...this.worn(u)]) {
      for (const [k, v] of Object.entries(s.ability[id] ?? {})) {
        if (k === 'also') a.effects = [...a.effects, { type: v, turns: 1 }];
        else a[k] = Math.max(0, (a[k] ?? 0) + v);
      }
    }
    return a;
  }

  // How much of a perk from skills.js a unit has.
  perk(u, name) {
    return this.#once(u, `perk ${name}`, () => [...this.learned(u), ...this.worn(u)].reduce((t, s) => t + (s.perks[name] ?? 0), 0));
  }

  // Next units to act, soonest first. Faster units come round more often.
  order(n = 10) {
    const times = this.alive().map((u) => ({
      u,
      at: u === this.active && !this.placing ? this.now : u.next,
      step: 1000 / this.stat(u, 'spd'),
      doubles: u.status.twice?.turns ?? 0, // turns in which it acts twice
    }));
    const out = [];
    while (out.length < n && times.length) {
      const first = !this.placing && !out.length && this.active;
      times.sort((a, b) => (b.u === first) - (a.u === first)
        || a.at - b.at || b.u.spd - a.u.spd || a.u.uid - b.u.uid);
      out.push(times[0].u);
      if (times[0].doubles > 0 && !(first && first.status.twice.fresh)) {
        times[0].doubles--;
        if (!(first && this.again)) out.push(times[0].u);
      }
      times[0].at += times[0].step;
    }
    return out.slice(0, n);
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

  // How much of its movement a unit can still use this turn.
  left(u) {
    return u === this.active ? Math.max(0, u.move - this.walked) : u.move;
  }

  // Whether an enemy is close enough to stop this unit from walking on past this hex.
  watched(u, h) {
    return !this.perk(u, 'slip') && this.alive().some((e) => e.side !== u.side && distance(e.pos, h) === 1);
  }

  // Every hex the unit can get to, allies' hexes too: Map of key -> { hex, cost, from }.
  // Zone of control: stepping next to an enemy ends the move there.
  reached(u, reach) {
    const seen = new Map([[key(u.pos), { hex: u.pos, cost: 0, from: null }]]);
    if (u.status.bind) return new Map();
    const slip = this.perk(u, 'slip');
    const queue = [u.pos];
    while (queue.length) {
      queue.sort((a, b) => seen.get(key(a)).cost - seen.get(key(b)).cost);
      const h = queue.shift();
      const { cost } = seen.get(key(h));
      if (cost >= reach || (cost > 0 && this.watched(u, h))) continue;
      for (const n of this.stepsFrom(h)) {
        const total = cost + (slip ? 1 : this.ground(n).cost ?? 1);
        if (total > reach || total >= (seen.get(key(n))?.cost ?? Infinity)) continue;
        const other = this.unitAt(n);
        if ((other && other.side !== u.side) || this.waitingAt(n)) continue;
        if (!seen.has(key(n))) queue.push(n);
        seen.set(key(n), { hex: n, cost: total, from: key(h) });
      }
    }
    return seen;
  }

  // Every hex the unit can stop on. Allies can be walked past but not stood on.
  moves(u, reach = this.left(u)) {
    const seen = this.reached(u, reach);
    return new Map([...seen].filter(([, v]) => v.cost > 0 && !this.unitAt(v.hex)).map(([k, v]) => [k, { ...v, all: seen }]));
  }

  // The hexes of allies near enough to trade places with. Someone who is bound can't be moved.
  swaps(u, reach = this.left(u)) {
    const seen = this.reached(u, reach);
    return new Map([...seen].filter(([, v]) => v.cost > 0 && this.unitAt(v.hex) && !this.unitAt(v.hex).status.bind).map(([k, v]) => [k, { ...v, all: seen }]));
  }

  path(u, to, reach = this.left(u)) {
    let step = this.moves(u, reach).get(key(to)) ?? this.swaps(u, reach).get(key(to));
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
    if (ABILITIES[id].potion) return u.side === 'hero' && !u.summoned && !u.guest && this.pack[id] > 0;
    return id === u.blessing ? u.favour >= FAVOUR.full : !u.cooldowns[id];
  }

  // Whether nothing solid stands between two hexes, and no ground much higher than both.
  clear(from, hex) {
    const tall = Math.max(this.height(from), this.height(hex)) + 2;
    return !between(from, hex).some((h) => this.solid(h) || this.height(h) >= tall);
  }

  // How far from where it stands a unit can hurt or weaken an enemy.
  strikeRange(u) {
    return Math.max(...u.abilities.map((id) => this.ability(u, id)).filter((a) => a.target === 'enemy' || (a.target === 'self' && a.hits === 'enemy')).map((a) => (a.target === 'self' ? a.radius : a.range)));
  }

  // Everywhere a unit could walk on its next turn, and everywhere it could strike from there.
  threat(u) {
    const moves = [...this.moves(u).values()].map((m) => m.hex);
    const range = this.strikeRange(u);
    const strikes = [];
    this.place.map.forEach((line, r) => [...line].forEach((_, c) => {
      const h = { c, r };
      if (this.walkable(h) && [u.pos, ...moves].some((from) => distance(from, h) <= range && !same(from, h) && this.clear(from, h))) strikes.push(h);
    }));
    return { moves, strikes };
  }

  // Why this ability can't be used on this hex, or null when it can.
  blocked(u, id, hex, from = u.pos) {
    const a = this.ability(u, id);
    if (!this.ready(u, id)) return a.potion ? 'None left' : id === u.blessing ? 'The favour bar is not full yet' : 'Still recovering';
    if (a.target === 'self') return same(hex, from) ? null : 'Use it on yourself';
    if (distance(from, hex) > a.range) return 'Out of range';
    if (a.target === 'enemy' && !this.makesOut(u, hex, from)) return "Blinded, and nobody is beside it to call out";
    let at = this.unitAt(hex);
    if (at === u) at = same(from, hex) ? u : undefined;
    if (!at && same(from, hex)) at = u;
    if (a.target === 'hex') {
      if (this.walkable(hex) && this.walled(from, hex)) return 'The black wind is in the way';
      return !at && !this.waitingAt(hex) && this.walkable(hex) ? null : 'Needs an empty hex';
    }
    if (!at) return 'Nobody there';
    if (a.target === 'enemy' && at.side === u.side) return 'Needs an enemy';
    if (a.target === 'ally' && at.side !== u.side) return 'Needs an ally';
    if (a.banish && at.boss) return 'A boss is too strong for it';
    return this.clear(from, hex) ? null : 'Something solid is in the way';
  }

  affected(u, id, hex, from = u.pos) {
    const a = this.ability(u, id);
    if (a.summon) return [];
    if (a.radius === undefined) return [same(hex, from) ? u : this.unitAt(hex)].filter(Boolean);
    return this.alive().filter((t) => (t.side === u.side) === (a.hits === 'ally') && distance(t === u ? from : t.pos, hex) <= a.radius);
  }

  // surrounded: enough of the attacker's side stand next to the target, counting the attacker when they do too.
  // flank: an ally stands next to it on the far side from the attacker, straight across or one hex off.
  flank(u, target, from = u.pos) {
    const mine = direction(target.pos, from);
    const beside = this.alive(u.side).filter((ally) => ally !== u && distance(ally.pos, target.pos) === 1);
    if (beside.length + (distance(from, target.pos) === 1) >= SURROUND) return 'surrounded';
    return beside.some((ally) => {
      const gap = Math.abs(direction(target.pos, ally.pos) - mine);
      return Math.min(gap, 6 - gap) >= 2;
    }) ? 'flank' : 'none';
  }

  healing(u, id, target) {
    const a = this.ability(u, id);
    if (a.potion) return a.share ? Math.round(target.maxHp * a.share) : a.heal;
    return a.heal + Math.round(this.stat(u, 'mag') / 2);
  }

  // Damage before flanking, high ground and critical hits.
  baseDamage(u, id, target) {
    const a = this.ability(u, id);
    if (a.potion) return a.power;
    return Math.max(1, this.stat(u, a.stat) + a.power - this.stat(target, a.stat === 'str' ? 'def' : 'spi'));
  }

  // What would happen, before any critical hit. This is what the player is shown,
  // and use() applies the same numbers.
  preview(u, id, hex, from = u.pos) {
    const a = this.ability(u, id);
    const hits = this.affected(u, id, hex, from).map((target) => {
      const out = { target, effects: a.effects };
      if (a.banish || (a.potion && a.power)) {
        const damage = a.banish ? target.hp + target.shield : a.power;
        Object.assign(out, { damage, critDamage: damage, critChance: 0, flank: 'none', high: false });
        out.kills = damage >= target.hp + target.shield;
      } else if (a.power !== undefined) {
        const base = this.baseDamage(u, id, target);
        out.flank = a.radius === undefined ? this.flank(u, target, from) : 'none';
        out.high = this.height(from) > this.height(target.pos);
        out.why = []; // what makes this hit stronger or weaker, for the player to read
        const bonus = (on, amount, perk, name) => {
          const by = on ? amount + this.perk(u, perk) : 1;
          if (by !== 1) out.why.push({ name, by: `+${Math.round((by - 1) * 100)}%`, good: true });
          return by;
        };
        const surrounded = out.flank === 'surrounded';
        const mult = bonus(out.flank !== 'none', surrounded ? SURROUND_MULTIPLIER : FLANK_MULTIPLIER, 'flanks', surrounded ? 'Surrounded' : 'Flanked')
          * bonus(this.downwind(from, target.pos), 1 + WIND.back, 'none', 'Wind behind it')
          * bonus(out.high, HIGH_GROUND_MULTIPLIER, 'height', 'High ground')
          * bonus(target.hp <= target.maxHp / 2, 1, 'execute', 'Half health or less')
          * bonus(target.hp === target.maxHp, 1, 'opener', 'Full health');
        out.damage = Math.round(base * mult);
        if (target.status.guard) {
          const open = this.baseDamage(u, id, { ...target, status: { ...target.status, guard: null } });
          out.why.push({ name: 'Guarded', by: `-${Math.round(open * mult) - out.damage}`, good: false });
        }
        out.critDamage = Math.round(base * mult * (CRIT_MULTIPLIER + this.perk(u, 'critpower')));
        out.critChance = u.crit;
        out.kills = !target.status.undying && out.damage >= target.hp + target.shield;
      }
      if (a.heal || a.share) out.heal = Math.min(target.maxHp - target.hp, this.healed(target, this.healing(u, id, target)));
      if (a.shield) out.shield = a.shield;
      return out;
    });
    const splash = id === u.abilities[0] && this.perk(u, 'splash');
    if (splash && hits[0]) {
      for (const target of this.alive().filter((t) => t.side !== u.side && t !== hits[0].target && distance(t.pos, hex) === 1)) {
        const damage = Math.max(1, Math.round(this.baseDamage(u, id, target) * splash));
        hits.push({ target, effects: [], damage, critDamage: damage, critChance: 0, flank: 'none', high: false, kills: !target.status.undying && damage >= target.hp + target.shield });
      }
    }
    return hits;
  }

  // ---- items and skills ----

  learned(u) {
    return u.skills.size ? SKILLS[u.id].filter((s) => u.skills.has(s.id)) : [];
  }

  // Why a skill can't be learned now, or null when it can: known, rival (the other mastery was taken),
  // far (nothing next to it is known) or merit.
  notYet(u, id) {
    const s = SKILLS[u.id]?.find((x) => x.id === id);
    if (!s || u.skills.has(id)) return 'known';
    if (u.skills.has(s.rival)) return 'rival';
    if (!s.links.some((l) => l === 'start' || u.skills.has(l))) return 'far';
    return u.merit < s.cost ? 'merit' : null;
  }

  // Whether any hero could learn something now.
  get canSpend() {
    return this.units.some((u) => SKILLS[u.id]?.some((s) => this.canLearn(u, s.id)));
  }

  canLearn(u, id) {
    return !this.notYet(u, id);
  }

  learn(u, id) {
    if (!this.canLearn(u, id)) throw new Error('That skill cannot be learned yet');
    u.merit -= SKILLS[u.id].find((s) => s.id === id).cost;
    u.skills.add(id);
    u.undoable.push(id);
    const gained = this.refit(u);
    if (u.hp > 0) u.hp += gained;
  }

  // Takes back the last skill a hero learned, and returns its merit. Newest first, so no path is left hanging.
  unlearn(u) {
    if (!u.undoable.length) throw new Error('There is nothing to undo');
    const id = u.undoable.pop();
    u.merit += SKILLS[u.id].find((s) => s.id === id).cost;
    u.skills.delete(id);
    const { hp } = u;
    const lost = this.refit(u);
    if (hp > 0) u.hp = Math.max(1, Math.min(u.maxHp, hp + lost));
    return id;
  }

  // Makes every skill learned so far permanent. Undoing is for slips, not for rebuilding a hero.
  keepSkills() {
    for (const u of this.units) u.undoable = [];
  }

  // What everything the hero wears does for them, weapon included.
  worn(u) {
    return Object.values(u.gear).filter(Boolean).flatMap((id) => partsFor(u, id));
  }

  // Puts an item from the bag into one of a hero's slots, and what was there back in the bag. No item takes off what's worn.
  // More maximum health from an item isn't filled, or swapping items would heal for free.
  equip(u, slot, item) {
    if (!SLOTS[slot] || SLOTS[slot].fixed) throw new Error("That can't be changed");
    if (item && !this.bag.includes(item)) throw new Error('That is not in the bag');
    if (item && ITEMS[item].slot !== SLOTS[slot].takes) throw new Error('That goes somewhere else');
    if (item) this.bag.splice(this.bag.indexOf(item), 1);
    if (u.gear[slot]) this.bag.push(u.gear[slot]);
    for (const id of [item, u.gear[slot]]) if (id && !this.tried.includes(id)) this.tried.push(id);
    u.gear[slot] = item || null;
    this.refit(u);
  }

  // What the hero's weapon adds, with what scrolls have written into it.
  weaponStats(u) {
    return Object.fromEntries(Object.entries(ITEMS[u.gear.weapon].base.stats).map(([k, v]) => [k, v + u.forged]));
  }

  // The curses that scrolls have left on a hero's weapon.
  curses(u) {
    return u.curses.map((id) => SCROLLS[id].curse);
  }

  // What everything the hero wears adds to one stat.
  fromItems(u, stat) {
    if (!u.gear.weapon) return 0;
    const forged = (this.weaponStats(u)[stat] ?? 0) - (ITEMS[u.gear.weapon].base.stats[stat] ?? 0);
    const cursed = this.curses(u).reduce((t, c) => t + (c.stats?.[stat] ?? 0), 0);
    return forged + cursed + this.worn(u).reduce((t, i) => t + (i.stats[stat] ?? 0), 0);
  }

  fromSkills(u, stat) {
    return this.learned(u).reduce((t, s) => t + (s.stats[stat] ?? 0), 0);
  }

  // Works out a hero's stats again from their own, their items, and their skills.
  refit(u) {
    const total = (k) => UNITS[u.id][k] + this.fromItems(u, k) + this.fromSkills(u, k);
    for (const k of ['str', 'mag', 'def', 'spi', 'spd', 'move', 'crit']) u[k] = total(k);
    // Anything new goes in an empty slot if there is one. The slots are never left empty while something could fill them.
    u.known = [...UNITS[u.id].abilities, ...this.learned(u).map((s) => s.teach).filter(Boolean)];
    const kept = u.abilities.filter((id) => u.known.includes(id));
    u.abilities = [...kept, ...u.known.filter((id) => !kept.includes(id))].slice(0, ABILITY_SLOTS);
    const gained = total('hp') - u.maxHp;
    u.maxHp += gained;
    u.hp = Math.min(u.maxHp, u.hp);
    return gained;
  }

  // Abilities can be changed at any time except in the middle of a fight.
  get canSwap() {
    return this.exploring || this.placing;
  }

  // Puts a known ability in one of a hero's slots. One that already has a slot trades places.
  prepare(u, slot, id) {
    if (!this.canSwap) throw new Error("Abilities can't be changed during a fight");
    if (!u.known.includes(id) || slot < 1 || slot >= u.abilities.length || id === u.abilities[0]) throw new Error("That can't go there");
    const at = u.abilities.indexOf(id);
    if (at > 0) u.abilities[at] = u.abilities[slot];
    u.abilities[slot] = id;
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
  // None lies beside a trap: a chest is tall enough to cover the hex behind it, so it would seem to be in the trap.
  hideChests() {
    const { barrier } = this;
    this.barrier = new Set();
    const start = this.units[0].pos;
    const spots = [...this.stepsTo([start]).keys()].map((k) => k.split(',').map(Number)).map(([c, r]) => ({ c, r }));
    this.barrier = barrier;
    const clear = spots.filter((h) => this.tile(h) === '.' && !neighbours(h).some((n) => this.place.map[n.r]?.[n.c] && this.burn(n)));
    for (let i = 0; i < CHESTS; i++) {
      const free = clear.filter((h) => !barrier.has(key(h)) && distance(start, h) >= 4 && this.loot.every((l) => distance(l.pos, h) >= 4));
      if (!free.length) break;
      this.leave('chest', free[Math.floor(this.random() * free.length)]);
      this.loot.at(-1).hidden = true;
    }
  }

  // Heroes pick up whatever they walk over. Hair clones have no pockets.
  collect(u, hexes) {
    if (u.side !== 'hero' || u.summoned || u.guest) return [];
    return hexes.map((h) => this.lootAt(h)).filter(Boolean).map((l) => {
      this.loot.splice(this.loot.indexOf(l), 1);
      const { gold, ...find } = this.open(l.kind);
      this.spoils.gold += gold;
      this.spoils.finds.push({ from: l.kind, ...find });
      return { t: 'found', uid: u.uid, id: l.id, kind: l.kind, gold, ...find, hp: u.hp };
    });
  }

  open(kind) {
    const [least, most] = GOLD[kind];
    const gold = least + Math.floor(this.random() * (most - least + 1));
    this.gold += gold;
    return { gold, ...this.unpack(kind) };
  }

  unpack(kind) {
    const odds = Object.entries(LOOT[kind].odds);
    let roll = this.random() * odds.reduce((t, [, n]) => t + n, 0);
    let [find] = odds.find(([, n]) => (roll -= n) < 0);
    if (find === 'wonder' && this.wonders.length) return { find: this.drawWonder() };
    // Once all the treasures are found, there is gear instead.
    if (find === 'wonder') find = 'treasure';
    if (find === 'treasure' && !this.unfound.length) find = 'red_elixir';
    if (find === 'treasure') return { find, item: this.draw() };
    this.pack[find] = (this.pack[find] ?? 0) + 1;
    return { find };
  }

  // Why a potion can't be taken outside a fight, or null when it can. Only healing makes sense there.
  cantDrink(u, id) {
    const a = ABILITIES[id];
    if (!this.exploring) return this.placing ? 'Wait for your turn' : 'Use it from the bar on your turn';
    if (a.wonder || !(a.heal || a.share)) return 'For use in a fight';
    return u.hp < u.maxHp ? null : 'Already at full health';
  }

  drink(u, id) {
    const reason = this.pack[id] > 0 ? this.cantDrink(u, id) : 'None left';
    if (reason) throw new Error(reason);
    this.pack[id]--;
    return this.mend(u, this.healing(u, id, u));
  }

  // Why a scroll can't be read over a hero's weapon, or null when it can.
  cantRead(u, id) {
    if (!this.canSwap) return "Scrolls can't be read during a fight";
    if (!(this.pack[id] > 0)) return 'None left';
    return u.curses.includes(id) ? `${u.name}'s weapon already has this curse` : null;
  }

  // Reads a scroll over a hero's weapon, at any time except in the middle of a fight. Returns whether it worked.
  read(u, id) {
    const reason = this.cantRead(u, id);
    if (reason) throw new Error(reason);
    this.pack[id]--;
    const worked = this.random() < SCROLL_CHANCE[SCROLLS[id].rarity];
    if (worked) {
      u.forged += SCROLLS[id].amount;
      if (SCROLLS[id].curse) u.curses.push(id);
      this.refit(u);
    }
    return worked;
  }

  // Takes an item that hasn't been found yet out of the pool and into the bag. How rare it is comes first,
  // so that adding items doesn't change the odds. Kinds with nothing left are out of the running.
  draw() {
    const ids = this.pick(Object.keys(RARITY).map((k) => [RARITY[k].odds, this.unfound.filter((id) => ITEMS[id].rarity === k)]).filter(([, all]) => all.length));
    return this.take(ids[Math.floor(this.random() * ids.length)]);
  }

  // Finds a one-use treasure that hasn't turned up yet, rarer ones less often. Leaves none twice.
  drawWonder() {
    const ids = this.pick(Object.keys(RARITY).map((k) => [RARITY[k].odds, this.wonders.filter((id) => ABILITIES[id].rarity === k)]).filter(([, all]) => all.length));
    return this.claim(ids[Math.floor(this.random() * ids.length)]);
  }

  claim(id) {
    this.wonders.splice(this.wonders.indexOf(id), 1);
    this.pack[id] = 1;
    return id;
  }

  // One of these, given as pairs of odds and what they are the odds of.
  pick(options) {
    let roll = this.random() * options.reduce((t, [n]) => t + n, 0);
    return options.find(([n]) => (roll -= n) < 0)[1];
  }

  take(item) {
    this.unfound.splice(this.unfound.indexOf(item), 1);
    this.bag.push(item);
    return item;
  }

  // The random reward for clearing a camp: first how rare, then gear, a scroll, a consumable or a one-use treasure, then which one.
  prize() {
    const all = { gear: [this.unfound, ITEMS], scroll: [Object.keys(SCROLLS), SCROLLS], consumable: [POTIONS, ABILITIES], wonder: [this.wonders, ABILITIES] };
    const kinds = this.pick(Object.keys(RARITY).map((rarity) => [RARITY[rarity].odds, Object.entries(all)
      .map(([kind, [ids, what]]) => [CAMP_REWARD[kind], ids.filter((id) => what[id].rarity === rarity)]).filter(([, ids]) => ids.length)]).filter(([, some]) => some.length));
    const ids = this.pick(kinds);
    const id = ids[Math.floor(this.random() * ids.length)];
    if (ITEMS[id]) return { find: 'treasure', item: this.take(id) };
    if (ABILITIES[id]?.wonder) return { find: this.claim(id) };
    this.pack[id] = (this.pack[id] ?? 0) + 1;
    return { find: id };
  }

  // ---- taking a turn ----

  start() {
    this.hideChests();
    return [...this.uncover(), ...this.nextTurn()];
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
      for (const n of this.stepsFrom(h).filter((x) => !this.burn(x))) {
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

  // Puts another hero at the head of the party. It changes nothing else: everyone walks as far and sees as well.
  appoint(u) {
    if (!this.exploring || u.hp <= 0 || !HEROES.includes(u.id)) throw new Error("They can't lead now");
    this.leader = u.id;
    this.active = u;
  }

  // Leads the whole party to a hex, stopping early when demons come into view.
  travel(to) {
    const lead = this.active;
    const way = this.exploring && this.route(lead.pos, to);
    if (!way) throw new Error("The party can't walk there");
    const camps = this.camps.filter((c) => c.state === 'hidden').map((c) => this.stepsTo(c.units.map(([, pos]) => pos)));
    const seen = way.findIndex((h) => camps.some((steps) => steps.get(key(h)) <= SIGHT));
    // The party also stops when it first sees a camp, so that the player can choose how to go in.
    const fresh = this.waiting.filter((u) => !this.camps.find((c) => c.id === u.camp).spotted);
    const sight = way.findIndex((h) => fresh.some((u) => distance(u.pos, h) <= SEE));
    const stop = Math.min(...[seen, sight].filter((i) => i >= 0), way.length - 1);
    const path = way.slice(0, stop + 1);
    const end = path.at(-1);
    const walks = [{ u: lead, path: [lead.pos, ...path] }];
    // The others gather behind the leader, on the hexes just walked if there's room.
    const behind = new Set([key(lead.pos), ...path.map(key)]);
    const ahead = seen < 0 || seen > stop ? null : camps.find((steps) => steps.get(key(end)) <= SIGHT);
    const party = this.alive('hero');
    const alarm = this.alarm();
    lead.pos = { ...end };
    const taken = new Set([key(end)]);
    const near = [...this.stepsTo([end])].filter(([k, n]) => n > 0 && n < 9 && !this.burn(asHex(k))).map(([k, n]) => {
      const { c, r } = asHex(k);
      const closer = ahead && ahead.get(k) < ahead.get(key(end)) ? 6 : 0;
      // Only the leader sets off a camp, so the others stay outside until the leader steps in.
      const early = !ahead && alarm.has(k) ? 20 : 0;
      return { hex: { c, r }, rank: n - (behind.has(k) ? 0.5 : 0) + closer + early + (this.ground({ c, r }).turn < 0 ? 9 : 0) };
    }).sort((a, b) => a.rank - b.rank);
    for (const u of party.filter((x) => x !== lead)) {
      const { hex } = near.find((x) => !taken.has(key(x.hex)));
      taken.add(key(hex));
      walks.push({ u, path: [u.pos, ...(this.route(u.pos, hex) ?? [hex])] });
      u.pos = { ...hex };
    }
    const events = [
      { t: 'travel', walks: walks.map((w) => ({ uid: w.u.uid, path: w.path.slice(1) })) },
      ...this.uncover(walks.flatMap((w) => w.path)),
      ...walks.flatMap((w) => this.collect(w.u, w.path)),
    ];
    if (!this.exploring) {
      this.met = true;
      // Settled now, so that no one can creep closer by moving again and again.
      this.free = this.spots();
    }
    return events;
  }

  // Demons have been found: the heroes may take their places before the first turn.
  get placing() {
    return this.met && !this.result;
  }

  // Where heroes may stand before a fight: close to where they are, and not right beside the demons.
  spots() {
    const party = this.alive('hero').map((u) => u.pos);
    const demons = this.alive('demon');
    return [...this.stepsTo(party)].filter(([, n]) => n <= PLACE_STEPS)
      .map(([k]) => k.split(',').map(Number))
      .map(([c, r]) => ({ c, r }))
      .filter((h) => !this.unitAt(h) && !this.lootAt(h) && !this.burn(h) && demons.every((d) => distance(d.pos, h) >= PLACE_GAP));
  }

  // Moves a hero before the fight. Swapping is two moves.
  station(u, hex) {
    if (!this.placing || u.side !== 'hero' || !this.free.some((h) => same(h, hex)) || this.unitAt(hex)) throw new Error("The hero can't stand there");
    const path = this.route(u.pos, hex);
    this.free = [...this.free.filter((h) => !same(h, hex)), u.pos];
    u.pos = { ...hex };
    this.active = u;
    return [{ t: 'travel', walks: [{ uid: u.uid, path }] }];
  }

  // Everyone is in place, so the turns begin.
  begin() {
    if (!this.placing) throw new Error('There is no fight to begin');
    this.met = false;
    return this.nextTurn();
  }

  // Finds the camps and chests near where heroes have been.
  // Every hex where a hero sets off a camp that hasn't noticed the party yet.
  alarm() {
    const out = new Set();
    for (const camp of this.camps.filter((c) => c.state === 'hidden')) {
      for (const [k, n] of this.stepsTo(camp.units.map(([, pos]) => pos))) if (n <= this.earshot) out.add(k);
    }
    return out;
  }
  // How many steps away a camp notices. In the middle of a fight, only a camp close by joins in.
  get earshot() {
    return this.exploring ? SIGHT : SIGHT / 2;
  }
  uncover(places = this.alive('hero').map((u) => u.pos)) {
    const events = this.see(places);
    for (const l of this.loot.filter((x) => x.hidden && this.known.has(key(x.pos)))) {
      l.hidden = false;
      events.push({ t: 'loot', id: l.id, kind: l.kind, pos: { ...l.pos } });
    }
    const heroes = this.alive('hero');
    for (const camp of this.camps.filter((c) => c.state === 'hidden')) {
      const steps = this.stepsTo(camp.units.map(([, pos]) => pos));
      if (!heroes.some((u) => steps.get(key(u.pos)) <= this.earshot)) continue;
      // The first camp to be found starts a fight, so everyone's turns count from now.
      if (this.exploring) {
        for (const u of heroes) u.next = this.now + 1000 / this.stat(u, 'spd');
        this.spoils = noSpoils();
      }
      const first = this.exploring;
      if (first && this.wind) this.setWind();
      camp.state = 'awake';
      events.push({ t: 'camp', id: camp.id });
      for (const u of heroes) {
        const screen = first && this.perk(u, 'screen');
        if (!screen) continue;
        u.shield = Math.max(u.shield, screen);
        events.push({ t: 'shield', uid: u.uid, shield: u.shield });
      }
      for (const u of this.waiting.filter((x) => x.camp === camp.id)) {
        u.next = this.now + 1000 / u.spd;
        this.units.push(u);
      }
      this.waiting = this.waiting.filter((x) => x.camp !== camp.id);
    }
    return events;
  }

  nextTurn() {
    const events = [];
    if (this.exploring) {
      const heroes = this.party.filter((u) => u.hp > 0);
      this.active = heroes.find((u) => u.id === this.leader) ?? heroes[0];
      this.moved = false;
      this.walked = 0;
      this.acted = false;
      this.again = false;
      return [{ t: 'explore' }];
    }
    while (!this.result) {
      this.active = null;
      const u = this.order(1)[0];
      if (this.wind && this.wind.at <= u.next) {
        this.now = Math.max(this.now, this.wind.at);
        events.push(...this.gust());
        if (!this.result && this.exploring) return [...events, ...this.nextTurn()];
        continue;
      }
      this.active = u;
      this.now = u.next;
      this.moved = false;
      this.walked = 0;
      this.acted = false;
      this.again = false;
      for (const id of Object.keys(u.cooldowns)) if (u.cooldowns[id] > 0) u.cooldowns[id]--;
      events.push({ t: 'turn', uid: u.uid });
      if (this.burn(u.pos)) events.push(...this.scorch(u));
      const drain = Math.min(this.curses(u).reduce((t, c) => t + (c.drain ?? 0), 0), u.hp - 1);
      if (drain > 0) {
        u.hp -= drain;
        events.push({ t: 'damage', uid: u.uid, amount: drain, soaked: 0, hp: u.hp, shield: u.shield, curse: true });
      }
      if (u.status.poison && u.hp > 0 && !this.result) {
        events.push(...this.hurt(u, 6, { poison: true, by: this.unit(u.status.poison.by) }));
        events.push(...this.settle());
      }
      const regen = u.hp > 0 ? Math.min(this.perk(u, 'regen'), u.maxHp - u.hp) : 0;
      if (regen > 0) events.push(this.mend(u, regen));
      const { turn = 0 } = this.ground(u.pos);
      if (u.hp > 0 && u.side === 'hero' && turn < 0) {
        events.push(...this.hurt(u, -turn, { wind: true }));
        events.push(...this.settle());
      } else if (u.hp > 0 && u.side === 'hero' && turn && u.hp < u.maxHp) {
        events.push(this.mend(u, turn));
      }
      if (u.hp > 0 && u.status.sleep && !this.result) {
        events.push({ t: 'asleep', uid: u.uid });
        this.finish(u);
        continue;
      }
      if (u.hp > 0) break;
      // Its death ended the fight, so there is no next turn to take.
      if (this.exploring) return [...events, ...this.nextTurn()];
    }
    return events;
  }

  // A unit can walk in several goes until its movement is used up. Moving comes before acting, never after.
  // Walking to an ally's hex moves the ally one hex back along the walk, at no cost to its own turn.
  move(to, reach = this.left(this.active)) {
    const u = this.active;
    const path = !this.acted && !this.result && this.path(u, to, reach);
    if (!path) throw new Error('That hex is out of reach');
    const start = u.pos;
    const { cost } = this.reached(u, reach).get(key(to));
    const ally = this.unitAt(to);
    // Past anyone else standing in the way, and not onto burning coals. Where the walk began is always free.
    const trail = [start, ...path];
    let back = path.length - 1;
    while (ally && back > 0 && (this.unitAt(trail[back]) || this.burn(trail[back]))) back--;
    if (ally) ally.pos = { ...trail[back] };
    u.pos = { ...to };
    this.moved = true;
    this.walked = this.watched(u, to) ? Infinity : this.walked + cost;
    const walk = !ally ? { t: 'move', uid: u.uid, path }
      : { t: 'travel', walks: [{ uid: u.uid, path }, { uid: ally.uid, path: trail.slice(back, -1).reverse(), after: path.length - 1 }] };
    return [walk, ...(u.side === 'hero' ? this.uncover([start, ...path]) : []), ...this.collect(u, [start, ...path]), ...this.scorch(u), ...(ally ? this.scorch(ally) : [])];
  }

  // Hurts a unit that has just stopped somewhere harmful, such as burning coals or quicksand, or is starting its turn there.
  scorch(u) {
    const { burn, inflict } = this.ground(u.pos);
    if (!burn || u.hp <= 0) return [];
    const events = this.hurt(u, burn, { burn: true, on: this.tile(u.pos) });
    if (inflict && u.hp > 0) events.push(this.afflict(u, inflict));
    return [...events, ...this.settle()];
  }

  // Where a unit held by an ability could be set down.
  landings(u, id, target) {
    const reach = target.boss ? 1 : this.ability(u, id).throw;
    const out = [];
    this.place.map.forEach((line, r) => [...line].forEach((_, c) => {
      const h = { c, r };
      if (distance(h, target.pos) <= reach && this.walkable(h) && !this.walled(target.pos, h) && !this.unitAt(h) && !this.waitingAt(h)) out.push(h);
    }));
    return out;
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
      const events = this.move(to, u.move);
      this.acted = true;
      return events;
    }
    this.acted = true;
    const events = [{ t: 'basic', uid: u.uid, id }];
    if (id === 'fortify') return [...events, this.afflict(u, { type: 'guard', turns: 1 })];
    delete u.status.poison;
    delete u.status.slow;
    const amount = Math.min(u.maxHp - u.hp, this.healed(u, u.maxHp * REST_FRACTION));
    u.hp += amount;
    return [...events, { t: 'heal', uid: u.uid, amount, hp: u.hp }];
  }

  // `to` is where to set the target down, for an ability that moves it.
  act(id, hex, to) {
    const u = this.active;
    const reason = this.acted || this.result ? 'Already acted' : this.blocked(u, id, hex);
    if (reason || !(u.abilities.includes(id) || id === u.blessing || ABILITIES[id].potion)) throw new Error(reason ?? 'Unknown ability');
    const a = this.ability(u, id);
    const hits = this.preview(u, id, hex);
    if (a.throw && !this.landings(u, id, hits[0].target).some((h) => same(h, to))) throw new Error('It has to land on an empty hex in reach');
    this.acted = true;
    const called = id === u.blessing;
    if (called) u.favour = 0;
    if (a.potion) this.pack[id]--;
    else u.cooldowns[id] = a.cooldown ? a.cooldown + 1 : 0;
    const events = [{ t: 'ability', uid: u.uid, id, hex: { ...hex }, leap: !!a.leap, targets: hits.map((h) => h.target.uid) }];
    if (a.revive) {
      const raised = this.raise(u, a.revive);
      events.push(...raised, ...raised.flatMap((e) => this.support(u, this.unit(e.uid), 'raise')));
    }
    if (a.leap) {
      u.pos = { ...hex };
      events.push(...this.uncover(), ...this.collect(u, [hex]));
    }
    if (a.summon) events.push(this.appear(this.add(a.summon, hex)));
    if (a.selfEffect) events.push(this.afflict(u, a.selfEffect));
    if (a.gust) events.push(this.summonGust());
    if (a.calm) events.push(this.stillWind());
    for (const h of hits) {
      if (h.damage !== undefined) {
        const crit = this.random() < h.critChance;
        const before = h.target.hp;
        if (a.banish) events.push({ t: 'swallow', uid: h.target.uid, by: u.uid });
        events.push(...this.hurt(h.target, crit ? h.critDamage : h.damage, { crit, flank: h.flank, by: u }));
        // A hero's skills and the demon's thorns only work on the hero's own blows.
        if (!a.potion) events.push(...this.aftermath(u, h.target, before - h.target.hp));
      }
      if (h.target.hp <= 0) continue;
      const helped = new Set();
      if (a.cure) {
        if (['poison', 'slow', 'bind'].some((type) => h.target.status[type])) helped.add('cure');
        for (const type of ['poison', 'slow', 'bind']) delete h.target.status[type];
        events.push({ t: 'cured', uid: h.target.uid });
      }
      if (h.heal !== undefined) {
        if (h.heal > 0) helped.add('heal');
        h.target.hp += h.heal;
        events.push({ t: 'heal', uid: h.target.uid, amount: h.heal, hp: h.target.hp });
      }
      if (h.shield) {
        if (h.shield > h.target.shield) helped.add('shield');
        h.target.shield = Math.max(h.target.shield, h.shield);
        events.push({ t: 'shield', uid: h.target.uid, shield: h.target.shield });
      }
      for (const e of h.effects) events.push(this.afflict(h.target, e, u));
      if (h.effects.length) helped.add('status');
      for (const how of helped) events.push(...this.support(u, h.target, how));
    }
    if (a.throw && hits[0].target.hp > 0) {
      const [{ target }] = hits;
      const before = target.hp;
      target.pos = { ...to };
      events.push({ t: 'throw', uid: target.uid, to: { ...to } }, ...this.uncover(), ...this.collect(target, [to]));
      if (this.burn(to)) events.push(...this.hurt(target, this.burn(to), { burn: true, by: u }));
      if (target.hp <= 0) events.push(...this.aftermath(u, target, before));
    }
    if (!called) events.push(...this.please(u, hits));
    // A leap that ends somewhere hot.
    if (a.leap && this.burn(hex)) events.push(...this.hurt(u, this.burn(hex), { burn: true }));
    return [...tally(events), ...this.settle()];
  }

  endTurn() {
    const u = this.active;
    if (this.result) return [];
    if (u.hp > 0 && u.status.twice && !u.status.twice.fresh && !this.again && !this.exploring) {
      this.again = true;
      this.moved = false;
      this.walked = 0;
      this.acted = false;
      return [{ t: 'again', uid: u.uid }];
    }
    this.finish(u);
    return this.nextTurn();
  }

  // Sets when a unit's next turn comes, and counts down what it is under.
  finish(u) {
    if (u.hp > 0) {
      u.next = this.now + (1000 / this.stat(u, 'spd')) * (1 - (u.tempo ?? 0));
      u.tempo = 0;
      for (const [type, s] of Object.entries(u.status)) {
        // A status gained during this very turn starts counting from the next one.
        if (s.fresh) s.fresh = false;
        else if (--s.turns <= 0) delete u.status[type];
      }
    }
  }

  // ---- results of actions ----

  add(id, pos) {
    const u = this.make(id, this.nearestFree(pos));
    this.units.push(u);
    return u;
  }

  make(id, pos) {
    const d = UNITS[id];
    const u = {
      ...d, id, uid: ++this.count, art: d.art ?? id, maxHp: d.hp, pos: { ...pos },
      shield: 0, status: {}, cooldowns: {}, skills: new Set(), undoable: [], merit: STARTING_MERIT, level: 1, xp: 0, helped: {}, favour: 0, gear: {}, forged: 0, curses: [],
    };
    if (STARTING_ITEMS[id]) {
      // Each starting item goes in the first slot it fits, and no other.
      const items = [...STARTING_ITEMS[id]];
      for (const slot of Object.keys(SLOTS)) {
        const at = items.findIndex((i) => ITEMS[i].slot === SLOTS[slot].takes);
        u.gear[slot] = at < 0 ? null : items.splice(at, 1)[0];
      }
      this.refit(u);
      u.hp = u.maxHp;
    }
    u.next = this.now + 1000 / u.spd;
    return u;
  }

  nearestFree(pos) {
    const queue = [pos];
    const seen = new Set([key(pos)]);
    while (queue.length) {
      const h = queue.shift();
      if (this.walkable(h) && !this.walled(pos, h) && !this.unitAt(h) && !this.burn(h)) return h;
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

  // How much of some healing reaches a unit, which a curse can cut.
  healed(u, amount) {
    return Math.round(this.curses(u).reduce((t, c) => t * (c.healing ?? 1), amount));
  }

  mend(u, most) {
    const amount = Math.min(this.healed(u, most), u.maxHp - u.hp);
    u.hp += amount;
    return { t: 'heal', uid: u.uid, amount, hp: u.hp };
  }

  // What a blow sets off afterwards: health taken or won, and the target hitting back.
  aftermath(u, target, dealt) {
    const events = [];
    const heal = dealt * this.perk(u, 'lifesteal') + (target.hp <= 0 ? this.perk(u, 'killheal') : 0);
    if (heal >= 1 && u.hp > 0 && u.hp < u.maxHp) events.push(this.mend(u, heal));
    if (target.hp <= 0) {
      u.tempo = this.perk(u, 'tempo');
      return events;
    }
    if (distance(u.pos, target.pos) !== 1) return events;
    const back = this.perk(target, 'thorns') + Math.round(this.perk(target, 'counter') * this.baseDamage(target, target.abilities[0], u));
    if (back && u.hp > 0) events.push({ t: 'counter', uid: target.uid }, ...this.hurt(u, back, { by: target }));
    return events;
  }

  afflict(u, { type, turns }, by) {
    u.status[type] = { turns, fresh: u === this.active, by: by?.uid };
    // Being slowed also pushes back the turn already on its way.
    if (type === 'slow' && u !== this.active) u.next += 500 / u.spd;
    return { t: 'status', uid: u.uid, type };
  }

  // by: who gets the credit if this is the last blow.
  hurt(u, amount, { by, ...how } = {}) {
    const soaked = Math.min(u.shield, amount);
    u.shield -= soaked;
    const left = u.hp - (amount - soaked);
    // Some heroes get one second chance in each fight.
    if (left <= 0 && u.skin && !u.shed) return this.shed(u, amount, soaked, how);
    const safe = left <= 0 && !!u.status.undying;
    const stands = safe || (left <= 0 && !u.stood && this.perk(u, 'laststand') > 0);
    if (stands && !safe) u.stood = true;
    u.hp = stands ? 1 : Math.max(0, left);
    const events = [{ t: 'damage', uid: u.uid, amount, soaked, hp: u.hp, shield: u.shield, ...how }];
    if (u.hp <= 0) {
      u.status = u.status.blind?.turns === Infinity ? { blind: u.status.blind } : {};
      u.shield = 0;
      events.push({ t: 'defeat', uid: u.uid });
      if (u.side === 'demon') events.push(...this.lesson(u, by));
      if (u.side === 'demon' && !u.boss && this.random() < DROP_CHANCE) events.push(...this.leave('pouch', this.burn(u.pos) ? this.nearestFree(u.pos) : u.pos));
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

  // What looks like the last blow lands on an empty skin, and the demon is already somewhere else.
  shed(u, amount, soaked, how) {
    const from = { ...u.pos };
    const heroes = this.alive('hero');
    const room = [...this.stepsTo([u.pos])].filter(([, n]) => n > 1 && n <= 5).map(([k]) => asHex(k))
      .filter((h) => !this.unitAt(h) && !this.waitingAt(h) && !this.burn(h) && !this.lootAt(h));
    const safety = (h) => Math.min(...heroes.map((x) => distance(x.pos, h)));
    u.shed = true;
    u.status = {};
    u.hp = Math.round(u.maxHp * u.skin);
    if (room.length) u.pos = { ...room.reduce((a, b) => (safety(b) > safety(a) ? b : a)) };
    return [{ t: 'damage', uid: u.uid, amount, soaked, hp: 0, shield: 0, ...how }, { t: 'shed', uid: u.uid, from, to: { ...u.pos }, hp: u.hp }];
  }

  // ---- the wind ----

  // Whether hitting one hex from another is hitting along the wind.
  downwind(from, to) {
    return !!this.wind && this.wind.at < Infinity && !same(from, to) && direction(from, to) === this.wind.way;
  }

  // Picks where the next gust will blow, and when.
  setWind(after = WIND.every) {
    this.wind = { way: Math.floor(this.random() * 6), at: this.now + after, great: false };
  }

  summonGust() {
    this.wind = { ...this.wind, at: this.now + WIND.warning, great: true };
    return { t: 'warning', ...this.wind };
  }

  stillWind() {
    this.setWind(WIND.calm);
    return { t: 'calm' };
  }

  // Turns still to be taken before the wind blows.
  get turnsToGust() {
    if (!this.wind || this.wind.at === Infinity || this.exploring || this.placing) return Infinity;
    const speeds = this.alive().map((u) => ({ at: u === this.active ? this.now : u.next, step: 1000 / this.stat(u, 'spd') }));
    return speeds.reduce((t, s) => t + (s.at < this.wind.at ? Math.ceil((this.wind.at - s.at) / s.step) : 0), 0);
  }

  // Whether a rock, or ground two levels higher, keeps the wind off a hex. The rock can be one or two hexes away.
  sheltered(h, way = this.wind.way) {
    let at = h;
    for (let i = 0; i < 2; i++) {
      at = neighbours(at)[(way + 3) % 6];
      if (!this.place.map[at.r]?.[at.c]) return false;
      if (this.solid(at) || this.height(at) >= this.height(h) + 2) return true;
    }
    return false;
  }

  // Whether a unit can aim at this hex. A blinded one needs it close by, or a teammate beside it to call out.
  makesOut(u, hex, from = u.pos) {
    return !u.status.blind || distance(from, hex) <= BLIND_SIGHT || this.alive(u.side).some((x) => x !== u && distance(x.pos, hex) === 1);
  }

  // Where the next gust would carry a unit standing on this hex: { path, edge, drop }, or null when it is out of the wind.
  // edge: it is blown over the side of the ridge. drop: how many levels it falls onto lower ground.
  blown(u, from = u.pos) {
    if (!this.wind || this.wind.at === Infinity || u.status.bind || this.sheltered(from)) return null;
    const path = [];
    let at = from;
    for (let i = 0; i < (this.wind.great ? WIND.great : WIND.push); i++) {
      const next = neighbours(at)[this.wind.way];
      if (this.solid(next)) break;
      if (!this.walkable(next)) return { path, edge: true, drop: 0 };
      const down = this.height(at) - this.height(next);
      const other = this.unitAt(next);
      if (down < -1 || (other && other !== u) || this.waitingAt(next)) break;
      path.push(next);
      at = next;
      if (down > 1) return { path, edge: false, drop: down };
    }
    return { path, edge: false, drop: 0 };
  }

  // The wind blows across the whole ridge. Those furthest along it go first, so that they are out of the way.
  gust() {
    const { way, great } = this.wind;
    const step = neighbours({ c: 0, r: 0 })[way];
    const along = (h) => h.c * step.c + h.r * step.r - (h.c * step.r + h.r * step.c) / 2;
    const events = [{ t: 'gust', way, great }];
    for (const u of this.alive().sort((a, b) => along(b.pos) - along(a.pos))) {
      if (u.hp <= 0 || this.result) continue;
      const go = this.blown(u);
      if (!go) continue;
      if (go.path.length) {
        u.pos = { ...go.path.at(-1) };
        events.push({ t: 'blown', uid: u.uid, path: go.path });
        if (u.side === 'hero') events.push(...this.uncover([u.pos]), ...this.collect(u, go.path));
      }
      // Small demons are carried off. Anyone bigger, and every hero, holds on to the edge.
      const gone = go.edge && u.side === 'demon' && u.role === 'Minion';
      const harm = gone ? u.hp + u.shield : (go.edge ? WIND.fall : go.drop * WIND.drop) + (great && u.side === 'hero' ? WIND.sting : 0);
      if (go.edge) events.push({ t: 'edge', uid: u.uid, gone });
      if (harm) events.push(...this.hurt(u, harm, { gale: true }));
      if (great && u.side === 'hero' && u.hp > 0 && !u.status.blind) events.push(this.afflict(u, { type: 'blind', turns: 1 }));
      if (u.hp > 0) events.push(...this.scorch(u));
    }
    this.setWind();
    return [...events, { t: 'wind', ...this.wind }, ...this.settle()];
  }

  // ---- the guest ----

  // A camp is beaten, and whoever it was holding comes out to help. Far away, a horn calls more demons to the boss.
  welcome(camp) {
    const { guest, muster } = this.place;
    if (guest?.camp !== camp.id) return [];
    const u = this.add(guest.id, guest.pos);
    const events = [{ t: 'guest', uid: u.uid, pos: { ...u.pos } }];
    if (!muster || this.camps.find((c) => c.id === muster.to).state !== 'hidden') return events;
    const movers = this.waiting.filter((x) => x.camp === muster.from);
    movers.forEach((x, i) => Object.assign(x, { camp: muster.to, pos: { ...muster.at[i] } }));
    this.camps.find((c) => c.id === muster.from).state = 'gone';
    return [...events, { t: 'muster', uids: movers.map((x) => x.uid) }];
  }

  // Sand washed out of the heroes' eyes for good.
  clearEyes(camp) {
    if (!camp.eyes) return [];
    return this.party.filter((u) => u.status.blind?.turns === Infinity).map((u) => {
      delete u.status.blind;
      return { t: 'eyes', uid: u.uid };
    });
  }

  // Win, lose, or finish off a camp.
  settle() {
    if (this.result) return [];
    if (this.units.some((u) => u.boss && u.hp <= 0)) this.result = 'victory';
    else if (!this.party.some((u) => u.hp > 0)) this.result = 'defeat';
    if (this.result === 'victory') {
      const { solo, guest } = this.place;
      const alone = solo && !this.units.some((u) => u.id === guest.id);
      const treasure = alone && this.wonders.length ? this.drawWonder() : null;
      return [...this.reward(EXPERIENCE.stage, GOLD.stage + (alone ? solo.gold : 0)), { t: 'end', result: this.result, ...(treasure && { treasure }) }];
    }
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
    // The demons still waiting grow tougher, to keep up with what the heroes learn.
    // The guest's camp doesn't count, or going to fetch help would make the rest harder.
    const beaten = this.camps.filter((c) => c.state === 'beaten' && c.id !== this.place.guest?.camp).length;
    for (const u of this.waiting) {
      const d = UNITS[u.id];
      u.maxHp = u.hp = Math.round(d.hp * (1 + CAMP_GROWTH.hp * beaten));
      u.str = d.str + CAMP_GROWTH.power * beaten;
      u.mag = d.mag + CAMP_GROWTH.power * beaten;
    }
    // The piece this camp guards. One that has already turned up elsewhere is swapped for a new find.
    const own = !camp.found ? null
      : this.unfound.includes(camp.found) ? this.take(camp.found)
        : FINDABLE.includes(camp.found) ? this.unfound.length ? this.draw() : null
          : (this.bag.push(camp.found), camp.found);
    const items = own ? [own] : [];
    for (let i = 0; i < CAMP_FINDS && this.unfound.length; i++) items.push(this.draw());
    const prize = this.prize();
    const guarded = camp.wonder && this.wonders.length ? [{ from: 'camp', find: this.drawWonder() }] : [];
    const finds = [...items.map((item) => ({ from: item === own ? 'camp' : 'draw', find: 'treasure', item })), ...guarded, { from: 'prize', ...prize }];
    if (prize.item) items.push(prize.item);
    const events = [];
    if (this.exploring) events.push(...this.regroup());
    events.push(...this.clearEyes(camp), ...this.reward(EXPERIENCE.camp, GOLD.camp));
    // The whole fight is added up: what the demons, the helping and any pouches brought, as well as the camp itself.
    const { gold, heroes, finds: picked } = this.spoils;
    events.push({ t: 'reward', camp: camp.id, items, gold: gold + GOLD.camp, total: this.gold, finds: [...finds, ...picked],
      heroes: this.units.filter((u) => heroes[u.uid]).map((u) => ({ uid: u.uid, ...heroes[u.uid], to: { level: u.level, xp: u.xp } })) });
    this.spoils = noSpoils();
    if (camp.seal && !this.sealsLeft) {
      this.barrier.clear();
      events.push({ t: 'open' });
    }
    return [...events, ...this.welcome(camp)];
  }

  // ---- experience and gold ----

  // Adds experience, and a merit for each level it brings.
  earn(u, amount) {
    if (!HEROES.includes(u.id)) return [];
    const gained = this.spoils.heroes[u.uid] ??= { amount: 0, from: { level: u.level, xp: u.xp } };
    gained.amount += amount;
    u.xp += amount;
    let merit = 0;
    while (u.xp >= toNextLevel(u.level)) {
      u.xp -= toNextLevel(u.level);
      u.level++;
      merit++;
    }
    u.merit += merit;
    return [{ t: 'xp', uid: u.uid, amount, merit, level: u.level }];
  }

  // What a whole party gets for clearing a camp or winning the battle.
  reward(experience, gold) {
    this.gold += gold;
    return this.units.flatMap((u) => this.earn(u, experience));
  }

  // What a beaten demon is worth. Everyone standing learns from it, and whoever landed the last blow learns more.
  // A hair clone's blows count as the Monkey King's.
  lesson(demon, by) {
    const last = by?.summoned ? this.units.find((u) => u.id === by.art) : by;
    const heroes = this.alive('hero').filter((u) => u !== last);
    if (last?.side === 'hero') heroes.push(last);
    return heroes.flatMap((u) => this.earn(u, EXPERIENCE.demon[demon.role] + (u === last ? EXPERIENCE.lastBlow : 0)));
  }

  // Helping a teammate or weakening a demon. Doing the same again to the same one is worth less each time,
  // so that nobody gains by dragging out a fight.
  support(u, target, how) {
    if (target === u || target.summoned) return [];
    const id = `${how}:${target.uid}`;
    const times = u.helped?.[id] ?? 0;
    if (times >= HELPS || !HEROES.includes(u.id)) return [];
    u.helped[id] = times + 1;
    return this.earn(u, Math.round(EXPERIENCE.help / 2 ** times));
  }

  // Brings fallen heroes back in the middle of a fight, beside whoever asked.
  raise(by, share) {
    return this.units.filter((u) => u.side === 'hero' && !u.summoned && u.hp <= 0).map((u) => {
      u.hp = Math.round(u.maxHp * share);
      u.pos = { ...this.nearestFree(by.pos) };
      u.next = this.now + 1000 / this.stat(u, 'spd');
      return { t: 'revive', uid: u.uid, pos: { ...u.pos }, hp: u.hp };
    });
  }

  // Heaven notices a hero who fights, helps or suffers.
  notice(u, amount) {
    if (!u.blessing || u.hp <= 0 || u.favour >= FAVOUR.full) return [];
    u.favour = Math.min(FAVOUR.full, u.favour + amount);
    return u.favour >= FAVOUR.full ? [{ t: 'favour', uid: u.uid }] : [];
  }

  // What everyone gains from an action that has just happened.
  please(u, hits) {
    const events = [];
    let gain = 0;
    for (const { target, damage, heal } of hits) {
      if (target.side === u.side) {
        if (heal !== 0) gain += FAVOUR.help;
      } else {
        gain += FAVOUR.hit + (target.hp <= 0 ? FAVOUR.defeat : 0);
        if (damage !== undefined) events.push(...this.notice(target, FAVOUR.hurt));
      }
    }
    return gain ? [...this.notice(u, gain), ...events] : events;
  }

  // Once the fighting stops: the fallen get up, everyone catches their breath, and hair clones blow away.
  regroup() {
    const events = [];
    const party = this.units.filter((u) => u.side === 'hero' && !u.summoned);
    for (const u of this.alive('hero').filter((x) => x.summoned)) {
      u.hp = 0;
      events.push({ t: 'defeat', uid: u.uid });
    }
    const standing = this.party.find((u) => u.hp > 0).pos;
    for (const u of party) {
      u.cooldowns = {};
      u.helped = {};
      u.stood = false;
      u.status = u.status.blind?.turns === Infinity ? { blind: u.status.blind } : {};
      u.shield = 0;
      if (u.hp <= 0) {
        u.hp = Math.round(u.maxHp * REVIVE_FRACTION);
        u.pos = { ...this.nearestFree(standing) };
        events.push({ t: 'revive', uid: u.uid, pos: { ...u.pos }, hp: u.hp });
        continue;
      }
      const amount = Math.min(u.maxHp - u.hp, this.healed(u, u.maxHp * REGROUP_FRACTION));
      if (!amount) continue;
      u.hp += amount;
      events.push({ t: 'heal', uid: u.uid, amount, hp: u.hp });
    }
    return events;
  }
}
