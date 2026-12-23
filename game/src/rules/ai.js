// Picks a turn for a unit: { move?: hex, ability?: id, hex?: hex }.
// It scores every place the unit could stand and everything it could do from there.
import { POTIONS, SCROLLS } from './data.js';
import { SKILLS } from './skills.js';
import { ITEMS, SLOTS, partsFor } from './gear.js';
import { key, same, neighbours, distance } from './hex.js';

// How each kind of demon chooses whom to hurt. Higher is more tempting.
const MINDS = {
  // Wolves pile on to whoever the pack is already flanking.
  pack: (t, hit) => (hit.flank === 'none' ? 1 : 1.3),
  // Snakes and the Taoist pick off the frail from a distance.
  sniper: (t) => 1 + 20 / t.maxHp,
  // The Scholar goes for the healer first.
  cunning: (t) => (t.id === 'tripitaka' ? 1.6 : 1),
  // The Black Wind Demon wants to beat the Monkey King in person.
  proud: (t) => (t.id === 'monkey_king' ? 1.7 : 1),
};
const plain = () => 1;

const STATUS_VALUE = { bind: 8, slow: 8, poison: 9, taunt: 7, frenzy: 9, guard: 4 };

function worth(battle, u, id, hex, from) {
  const a = battle.ability(u, id);
  if (a.summon) return 14;
  const mind = MINDS[u.mind] ?? plain;
  let total = a.revive ? 60 * battle.units.filter((x) => x.side === u.side && !x.summoned && x.hp <= 0).length : 0;
  for (const hit of battle.preview(u, id, hex, from)) {
    const t = hit.target;
    let v = 0;
    if (hit.damage !== undefined) v += Math.min(hit.damage, t.hp) * mind(t, hit) + (hit.kills ? 25 : 0);
    if (hit.heal) v += hit.heal > 12 || t.hp < t.maxHp / 2 ? hit.heal : 0;
    if (hit.shield) v += t.hp < t.maxHp * 0.7 && !t.shield ? 16 : 0;
    for (const e of hit.effects) if (!t.status[e.type]) v += STATUS_VALUE[e.type] ?? 0;
    if (u.status.taunt && t.side !== u.side && t.uid !== u.status.taunt.by) v *= 0.05;
    total += v;
  }
  // A potion is gone once it is used, so it has to be worth more.
  return a.potion ? total * 0.7 : total;
}

export function chooseTurn(battle) {
  const u = battle.active;
  const enemies = battle.alive().filter((e) => e.side !== u.side);
  if (!enemies.length) return {};
  // Nobody chooses to stop in burning coals.
  const places = [u.pos, ...[...battle.moves(u).values()].map((m) => m.hex).filter((h) => !battle.burn(h))];
  const ranged = battle.ability(u, u.abilities[0]).range > 1;
  const near = (h) => Math.min(...enemies.map((e) => distance(e.pos, h)));

  let best = null;
  for (const from of places) {
    // Ranged units like to keep their distance; everyone prefers not to walk for nothing.
    const { turn = 0 } = u.side === 'hero' ? battle.ground(from) : {};
    const footing = (turn < 0 ? turn : Math.min(turn, u.maxHp - u.hp)) + (ranged ? Math.min(near(from), 4) * 1.5 : 0) - distance(from, u.pos) * 0.1 - battle.burn(from);
    for (const id of [...u.abilities, ...[u.blessing, ...POTIONS].filter((x) => x && battle.ready(u, x))]) {
      const a = battle.ability(u, id);
      if (a.leap) continue;
      const spots = a.target === 'self' ? [from]
        : a.target === 'hex' ? neighbours(from)
          : battle.alive().map((t) => (t === u ? from : t.pos));
      for (const hex of spots) {
        if (battle.blocked(u, id, hex, from)) continue;
        if (a.throw && a.target === 'ally') continue;
        if (a.throw) {
          // Only worth it for a computer player when there is something hot to drop them in.
          const target = battle.unitAt(hex);
          const to = battle.burn(hex) ? null : battle.landings(u, id, target).find((h) => battle.burn(h) && !same(h, from));
          const dealt = battle.burn(to ?? hex) + battle.baseDamage(u, id, target);
          const value = to && Math.min(dealt, target.hp) * 1.5 + (dealt >= target.hp + target.shield ? 25 : 0);
          if (to && (!best || value + footing > best.score)) best = { score: value + footing, from, id, hex, to };
          continue;
        }
        const value = worth(battle, u, id, hex, from);
        if (value > 0 && (!best || value + footing > best.score)) best = { score: value + footing, from, id, hex };
      }
    }
  }
  if (best) {
    const plan = { ability: best.id, hex: best.hex, to: best.to };
    if (best.from !== u.pos) plan.move = best.from;
    return plan;
  }

  const quarry = enemies.filter((e) => e.uid === u.status.taunt?.by);
  const steps = battle.stepsTo((quarry.length ? quarry : enemies).map((e) => e.pos));
  const far = (h) => steps.get(key(h)) ?? Infinity;
  const closest = places.reduce((a, b) => (far(b) < far(a) ? b : a));
  return closest === u.pos ? {} : { move: closest };
}

// The hero a demon would go for if its turn came now, or null when nobody is in its reach.
export function quarry(battle, demon) {
  const { active, acted, walked } = battle;
  Object.assign(battle, { active: demon, acted: false, walked: 0 });
  const { ability, hex, move } = chooseTurn(battle);
  const hit = ability && battle.preview(demon, ability, hex, move ?? demon.pos).find((h) => h.target.side !== demon.side);
  Object.assign(battle, { active, acted, walked });
  return hit?.target ?? null;
}

// Where a computer-played party would walk next: the nearest camp it can reach.
export function chooseWay(battle) {
  const steps = battle.stepsTo([battle.active.pos]);
  const spots = battle.camps.filter((c) => c.state === 'hidden').flatMap((c) => c.units.map(([, pos]) => pos)).filter((h) => steps.has(key(h)));
  return spots.reduce((a, b) => (steps.get(key(b)) < steps.get(key(a)) ? b : a));
}

// Roughly what an item is worth to a hero, so that casters take the magic and fighters the strength.
function itemWorth(u, id) {
  if (!id) return 0;
  const power = u.str > u.mag ? { str: 3, mag: 0.5 } : { str: 0.5, mag: 3 };
  const each = { hp: 0.3, def: 2, spi: 2, spd: 4, move: 4, crit: 40, ...power };
  return partsFor(u, id).reduce((t, p) => t + Object.entries(p.stats).reduce((s, [k, v]) => s + v * each[k], 0) + (Object.keys(p.perks).length + Object.keys(p.ability).length) * 4, 0);
}

// Spends merit on the first skills to come free, and puts found items on whoever gains most, for a computer-played party.
export function spend(battle) {
  const heroes = battle.units.filter((x) => SKILLS[x.id]);
  for (const u of heroes) {
    for (const s of SKILLS[u.id]) if (battle.canLearn(u, s.id)) battle.learn(u, s.id);
  }
  const fighter = heroes.find((u) => u.id === 'monkey_king');
  if (battle.canSwap) for (const id of Object.keys(SCROLLS)) while (battle.pack[id] > 0) battle.read(fighter, id);
  for (const id of [...battle.bag]) {
    const places = heroes.flatMap((u) => Object.keys(SLOTS).filter((s) => SLOTS[s].takes === ITEMS[id].slot).map((slot) => ({ u, slot, gain: itemWorth(u, id) - itemWorth(u, u.gear[slot]) })));
    const best = places.reduce((a, b) => (b.gain > a.gain ? b : a));
    if (best.gain > 0) battle.equip(best.u, best.slot, id);
  }
}
