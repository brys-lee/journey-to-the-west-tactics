// Picks a turn for a unit: { move?: hex, ability?: id, hex?: hex }.
// It scores every place the unit could stand and everything it could do from there.
import { key, neighbours, distance } from './hex.js';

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
  let total = 0;
  for (const hit of battle.preview(u, id, hex, from)) {
    const t = hit.target;
    let v = 0;
    if (hit.damage !== undefined) v += Math.min(hit.damage, t.hp) * mind(t, hit) + (hit.kills ? 25 : 0);
    if (hit.heal) v += hit.heal > 12 || t.hp < t.maxHp / 2 ? hit.heal : 0;
    if (hit.shield) v += t.hp < t.maxHp * 0.7 && !t.shield ? 16 : 0;
    for (const e of hit.effects) if (!t.status[e.type]) v += STATUS_VALUE[e.type];
    if (u.status.taunt && t.side !== u.side && t.uid !== u.status.taunt.by) v *= 0.05;
    total += v;
  }
  return total;
}

// Steps from everywhere to the nearest target, walking around rock, water and cliffs.
function stepsTo(battle, targets) {
  const steps = new Map(targets.map((t) => [key(t.pos), 0]));
  const queue = targets.map((t) => t.pos);
  while (queue.length) {
    const h = queue.shift();
    for (const n of battle.stepsFrom(h)) {
      if (steps.has(key(n))) continue;
      steps.set(key(n), steps.get(key(h)) + 1);
      queue.push(n);
    }
  }
  return steps;
}

export function chooseTurn(battle) {
  const u = battle.active;
  const enemies = battle.alive().filter((e) => e.side !== u.side);
  if (!enemies.length) return {};
  const places = [u.pos, ...[...battle.moves(u).values()].map((m) => m.hex)];
  const ranged = battle.ability(u, u.abilities[0]).range > 1;
  const near = (h) => Math.min(...enemies.map((e) => distance(e.pos, h)));

  let best = null;
  for (const from of places) {
    // Ranged units like to keep their distance; everyone prefers not to walk for nothing.
    const { turn = 0 } = u.side === 'hero' ? battle.ground(from) : {};
    const footing = (turn < 0 ? turn : Math.min(turn, u.maxHp - u.hp)) + (ranged ? Math.min(near(from), 4) * 1.5 : 0) - distance(from, u.pos) * 0.1;
    for (const id of u.abilities) {
      const a = battle.ability(u, id);
      if (a.leap) continue;
      const spots = a.target === 'self' ? [from]
        : a.target === 'hex' ? neighbours(from)
          : battle.alive().map((t) => (t === u ? from : t.pos));
      for (const hex of spots) {
        if (battle.blocked(u, id, hex, from)) continue;
        const value = worth(battle, u, id, hex, from);
        if (value > 0 && (!best || value + footing > best.score)) best = { score: value + footing, from, id, hex };
      }
    }
  }
  if (best) {
    const plan = { ability: best.id, hex: best.hex };
    if (best.from !== u.pos) plan.move = best.from;
    return plan;
  }

  const quarry = enemies.filter((e) => e.uid === u.status.taunt?.by);
  const steps = stepsTo(battle, quarry.length ? quarry : enemies);
  const far = (h) => steps.get(key(h)) ?? Infinity;
  const closest = places.reduce((a, b) => (far(b) < far(a) ? b : a));
  return closest === u.pos ? {} : { move: closest };
}
