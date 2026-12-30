// Plays many battles with the computer on both sides and prints how they went.
// node game/tools/balance.mjs [games] [battle] [camps to walk past, joined by commas]
// The computer plays the heroes simply, so a person should do better than this.
import { ABILITIES } from '../src/rules/data.js';
import { Battle } from '../src/rules/battle.js';
import { PLACES } from '../src/rules/places.js';
import { chooseTurn, chooseWay, spend } from '../src/rules/ai.js';

const games = Number(process.argv[2] ?? 300);
const place = PLACES[process.argv[3] ?? 'black-wind-mountain'];
const skip = (process.argv[4] ?? '').split(',');
let wins = 0;
let turns = 0;
let heroTurns = 0;
let falls = 0;
let throws = 0;
let favours = 0;
let potions = 0;
const lostAt = {};
let gold = 0;
const levels = {}; // of each hero as the throne fight starts, or as the battle is lost
for (let seed = 1; seed <= games; seed++) {
  const b = new Battle(seed, place);
  b.prepareParty();
  b.start();
  let n = 0;
  let level = null;
  const heroes = b.party;
  while (!b.result && n++ < 2000) {
    if (b.camps.at(-1).state === 'awake') level ??= heroes.map((u) => u.level);
    if (b.active.side === 'hero' && !b.exploring) heroTurns++;
    spend(b);
    if (b.exploring) {
      b.travel(chooseWay(b, skip));
      if (b.placing) b.begin();
      continue;
    }
    const plan = chooseTurn(b);
    const events = [];
    if (plan.move) events.push(...b.move(plan.move));
    if (plan.to) throws++;
    if (plan.ability && plan.ability === b.active.blessing) favours++;
    if (ABILITIES[plan.ability]?.potion) potions++;
    if (plan.ability) events.push(...b.act(plan.ability, plan.hex, plan.to));
    events.push(...b.endTurn());
    falls += events.filter((e) => e.t === 'defeat' && b.unit(e.uid).side === 'hero' && !b.unit(e.uid).summoned).length;
  }
  turns += n;
  gold += b.gold;
  heroes.forEach((u, i) => { levels[u.name] = (levels[u.name] ?? 0) + (level?.[i] ?? u.level) / games; });
  if (b.result === 'victory') wins++;
  else for (const c of b.camps) if (c.state === 'awake') lostAt[c.name] = (lostAt[c.name] ?? 0) + 1;
}
console.log(`${wins}/${games} won, ${(turns / games).toFixed(0)} turns a battle (${(heroTurns / games).toFixed(0)} by heroes), ${(falls / games).toFixed(1)} heroes fall a battle, ${(throws / games).toFixed(1)} demons dropped on coals, ${(favours / games).toFixed(1)} favours called, ${(potions / games).toFixed(1)} potions used`);
console.log('lost to:', lostAt);
console.log(`${(gold / games).toFixed(0)} gold a battle, and levels on reaching the throne:`, Object.fromEntries(Object.entries(levels).map(([k, v]) => [k, v.toFixed(1)])));
