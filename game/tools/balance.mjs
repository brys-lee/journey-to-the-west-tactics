// Plays many battles with the computer on both sides and prints how they went.
// The computer plays the heroes simply, so a person should do better than this.
import { Battle } from '../src/rules/battle.js';
import { chooseTurn, chooseWay } from '../src/rules/ai.js';
import { SKILLS } from '../src/rules/data.js';

const games = Number(process.argv[2] ?? 300);
let wins = 0;
let turns = 0;
let heroTurns = 0;
let falls = 0;
const lostAt = {};
for (let seed = 1; seed <= games; seed++) {
  const b = new Battle(seed);
  b.start();
  let n = 0;
  while (!b.result && n++ < 2000) {
    if (b.active.side === 'hero' && !b.exploring) heroTurns++;
    // Spend merit on whatever is first available. Found treasures are left in the bag.
    for (const u of b.units) for (const s of (SKILLS[u.id] ?? []).flatMap((p) => p.skills)) if (b.canLearn(u, s.id)) b.learn(u, s.id);
    if (b.exploring) {
      b.travel(chooseWay(b));
      continue;
    }
    const plan = chooseTurn(b);
    const events = [];
    if (plan.move) events.push(...b.move(plan.move));
    if (plan.ability) events.push(...b.act(plan.ability, plan.hex));
    events.push(...b.endTurn());
    falls += events.filter((e) => e.t === 'defeat' && b.unit(e.uid).side === 'hero' && !b.unit(e.uid).summoned).length;
  }
  turns += n;
  if (b.result === 'victory') wins++;
  else for (const c of b.camps) if (c.state === 'awake') lostAt[c.name] = (lostAt[c.name] ?? 0) + 1;
}
console.log(`${wins}/${games} won, ${(turns / games).toFixed(0)} turns a battle (${(heroTurns / games).toFixed(0)} by heroes), ${(falls / games).toFixed(1)} heroes fall a battle`);
console.log('lost to:', lostAt);
