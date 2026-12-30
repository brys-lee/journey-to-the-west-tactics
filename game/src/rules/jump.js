// For developer mode: a battle as it stands when the party is about to meet one of its camps.
import { Battle } from './battle.js';
import { key } from './hex.js';

const hexOf = (k) => {
  const [c, r] = k.split(',').map(Number);
  return { c, r };
};

// Camps the party can be put in front of. Those on a cliff nobody can reach are left out.
export const stops = (place) => place.camps.filter((c) => !c.far);

// Beats a camp without the fight, with everything it brings.
function clear(battle, camp) {
  for (const u of battle.waiting.filter((x) => x.camp === camp.id)) battle.lesson(u);
  battle.waiting = battle.waiting.filter((u) => u.camp !== camp.id);
  camp.spotted = true;
  battle.beat(camp);
}

// The party just outside the camp, with the camps before it beaten. extras: beat the optional ones on the way too.
// Without a camp, the party stands at the start.
export function jump(place, campId, { seed = 1, extras = false } = {}) {
  const battle = new Battle(seed, place);
  battle.prepareParty();
  battle.start();
  if (!campId) return battle;
  const all = stops(place);
  for (const { id, optional } of all.slice(0, all.findIndex((c) => c.id === campId))) {
    if (!optional || extras) clear(battle, battle.camps.find((c) => c.id === id));
  }
  const target = battle.waiting.find((u) => u.camp === campId);
  // The nearest hex outside every camp's hearing, from where walking on wakes this camp and no other.
  const alarm = battle.alarm();
  const far = battle.stepsTo(battle.waiting.filter((u) => u.camp === campId).map((u) => u.pos));
  const reach = battle.stepsTo([battle.active.pos]);
  const spot = [...far.keys()].filter((k) => !alarm.has(k) && reach.has(k)).map(hexOf).find((h) => {
    const first = battle.route(h, target.pos)?.find((x) => alarm.has(key(x)));
    return first && far.get(key(first)) <= battle.earshot;
  });
  const way = battle.route(battle.active.pos, spot) ?? [];
  // Everyone gathers there. The leader comes first.
  const free = [...battle.stepsTo([spot]).keys()].filter((k) => !alarm.has(k)).map(hexOf)
    .filter((h) => !battle.burn(h) && !(battle.ground(h).turn < 0) && !battle.lootAt(h) && !battle.waitingAt(h));
  const party = battle.alive('hero').sort((a, b) => (b === battle.active) - (a === battle.active));
  party.forEach((u, i) => {
    u.pos = free[i];
    u.hp = u.maxHp;
  });
  battle.uncover([...way, ...party.map((u) => u.pos)]);
  return battle;
}

// Ends the fight that is on, as if the last demon had just fallen.
export function winFight(battle) {
  return [...battle.alive('demon').flatMap((u) => fell(battle, u)), ...battle.settle()];
}

// Beats the boss, wherever the party is.
export function winBattle(battle) {
  const boss = [...battle.units, ...battle.waiting].find((u) => u.boss);
  if (battle.waiting.includes(boss)) {
    battle.waiting = battle.waiting.filter((u) => u !== boss);
    battle.units.push(boss);
  }
  return [...fell(battle, boss), ...battle.settle()];
}

export function lose(battle) {
  return [...battle.party.filter((u) => u.hp > 0).flatMap((u) => fell(battle, u)), ...battle.settle()];
}

// One blow that nothing can save them from.
function fell(battle, u) {
  Object.assign(u, { status: {}, shield: 0, shed: true, stood: true });
  return battle.hurt(u, u.hp);
}
