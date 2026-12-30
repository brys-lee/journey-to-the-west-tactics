// Picks a turn for a unit: { move?: hex, ability?: id, hex?: hex }.
// It scores every place the unit could stand and everything it could do from there.
import { CONSUMABLES, SCROLLS, WIND } from './data.js';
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

const STATUS_VALUE = { bind: 8, slow: 8, poison: 9, taunt: 7, frenzy: 9, guard: 4, sleep: 12, twice: 45, undying: 8, blind: 6 };

function worth(battle, u, id, hex, from) {
  const a = battle.ability(u, id);
  if (a.summon) return 14;
  if (a.gust) return battle.wind?.great ? 0 : 30;
  const mind = MINDS[u.mind] ?? plain;
  let total = a.revive ? 60 * battle.units.filter((x) => x.side === u.side && !x.summoned && x.hp <= 0).length : 0;
  for (const hit of battle.preview(u, id, hex, from)) {
    const t = hit.target;
    let v = 0;
    if (hit.damage !== undefined) v += Math.min(hit.damage, t.hp) * mind(t, hit) + (hit.kills ? 25 : 0);
    if (hit.heal) v += hit.heal > 12 || t.hp < t.maxHp / 2 ? hit.heal : 0;
    if (hit.shield) v += t.hp < t.maxHp * 0.7 && !t.shield ? 16 : 0;
    for (const e of hit.effects) if (!t.status[e.type]) v += STATUS_VALUE[e.type] ?? 0;
    total += v;
  }
  // A potion is gone once it is used, so it has to be worth more.
  return a.potion ? total * 0.7 : total;
}

// Nothing changes while it thinks, so the battle remembers what each unit's abilities come to.
export function chooseTurn(battle) {
  return battle.remembering(() => (battle.active.guest ? help(battle) : think(battle)));
}

// How bad it would be to stand on this hex when the wind next blows. Only counts if the gust comes before the unit can move again.
function exposure(battle, u, from) {
  if (!battle.wind || battle.wind.at > battle.now + 1000 / battle.stat(u, 'spd')) return 0;
  const go = battle.blown(u, from);
  if (!go) return 0;
  return (go.edge ? (u.side === 'demon' && u.role === 'Minion' ? 40 : WIND.fall) : go.drop * WIND.drop) + (battle.wind.great && u.side === 'hero' ? WIND.sting : 0);
}

// Lingji's turn, always in this order: heal whoever is worst hurt, stop a great gust, shield whoever is
// closest to the demons, attack. Otherwise stay near the party.
function help(battle) {
  const u = battle.active;
  const heroes = battle.alive('hero').filter((x) => !x.summoned);
  const demons = battle.alive('demon');
  if (!demons.length) return {};
  const places = [u.pos, ...[...battle.moves(u).values()].map((m) => m.hex).filter((h) => !battle.burn(h))];
  const near = (h) => Math.min(...demons.map((d) => distance(d.pos, h)));
  // Out of the demons' reach where possible, and not far from friends.
  const comfort = (h) => Math.min(near(h), 4) * 2 - distance(h, u.pos) * 0.1 - exposure(battle, u, h)
    - Math.min(...heroes.filter((x) => x !== u).map((x) => distance(x.pos, h)), 9);
  const from = (id, target) => places.filter((h) => !battle.blocked(u, id, target === u ? h : target.pos, h)).sort((a, b) => comfort(b) - comfort(a))[0];
  const plan = (id, target) => {
    const at = from(id, target);
    return at && { ability: id, hex: target === u ? at : target.pos, ...(at === u.pos ? {} : { move: at }) };
  };
  const first = (id, targets) => targets.reduce((found, t) => found ?? plan(id, t), undefined);
  const hurt = heroes.filter((x) => x.hp < x.maxHp / 2).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp);
  const front = heroes.filter((x) => !x.shield).sort((a, b) => near(a.pos) - near(b.pos)).filter((x) => near(x.pos) <= 3);
  const weak = [...demons].sort((a, b) => a.hp - b.hp);
  const act = first('dew', hurt) ?? (battle.wind?.great ? plan('stillpearl', u) : undefined) ?? first('sumeru', front) ?? first('dragonstaff', weak);
  if (act) return act;
  const steps = battle.stepsTo(heroes.filter((x) => x !== u).map((x) => x.pos));
  const best = places.reduce((a, b) => ((steps.get(key(b)) ?? 99) < (steps.get(key(a)) ?? 99) ? b : a));
  return best === u.pos ? {} : { move: best };
}

function think(battle) {
  const u = battle.active;
  const enemies = battle.alive().filter((e) => e.side !== u.side);
  if (!enemies.length) return {};
  // Whoever taunted it is all a unit thinks about: it hurts them, or else goes as near to them as it can.
  const taunter = enemies.find((e) => e.uid === u.status.taunt?.by);
  // Nobody chooses to stop in burning coals.
  const places = [u.pos, ...[...battle.moves(u).values()].map((m) => m.hex).filter((h) => !battle.burn(h))];
  const ranged = battle.ability(u, u.abilities[0]).range > 1;
  const near = (h) => Math.min(...enemies.map((e) => distance(e.pos, h)));

  let best = null;
  for (const from of places) {
    // Ranged units like to keep their distance; everyone prefers not to walk for nothing.
    const { turn = 0 } = u.side === 'hero' ? battle.ground(from) : {};
    const footing = (turn < 0 ? turn : Math.min(turn, u.maxHp - u.hp)) + (ranged ? Math.min(near(from), 4) * 1.5 : 0) - distance(from, u.pos) * 0.1 - battle.burn(from) - exposure(battle, u, from);
    for (const id of [...u.abilities, ...[u.blessing, ...CONSUMABLES].filter((x) => x && battle.ready(u, x))]) {
      const a = battle.ability(u, id);
      if (a.leap) continue;
      const spots = a.target === 'self' ? [from]
        : a.target === 'hex' ? neighbours(from)
          : battle.alive().map((t) => (t === u ? from : t.pos));
      for (const hex of spots) {
        if (battle.blocked(u, id, hex, from)) continue;
        if (taunter && !battle.preview(u, id, hex, from).some((h) => h.target === taunter && h.damage !== undefined)) continue;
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

  const steps = battle.stepsTo((taunter ? [taunter] : enemies).map((e) => e.pos));
  const far = (h) => steps.get(key(h)) ?? Infinity;
  const closest = places.reduce((a, b) => (far(b) + exposure(battle, u, b) / 10 < far(a) + exposure(battle, u, a) / 10 ? b : a));
  return closest === u.pos ? {} : { move: closest };
}

// Where a computer-played party would walk next: the nearest camp it can reach.
export function chooseWay(battle, skip = []) {
  const steps = battle.stepsTo([battle.active.pos]);
  const spots = battle.camps.filter((c) => c.state === 'hidden' && !skip.includes(c.id)).flatMap((c) => c.units.map(([, pos]) => pos)).filter((h) => steps.has(key(h)));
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
  for (const id of Object.keys(SCROLLS)) {
    // Monkey King reads everything, and a curse already on their staff goes to the next hero.
    for (let reader; (reader = [fighter, ...heroes].find((u) => !battle.cantRead(u, id)));) battle.read(reader, id);
  }
  for (const id of [...battle.bag]) {
    const places = heroes.flatMap((u) => Object.keys(SLOTS).filter((s) => SLOTS[s].takes === ITEMS[id].slot).map((slot) => ({ u, slot, gain: itemWorth(u, id) - itemWorth(u, u.gear[slot]) })));
    const best = places.reduce((a, b) => (b.gain > a.gain ? b : a));
    if (best.gain > 0) battle.equip(best.u, best.slot, id);
  }
}
