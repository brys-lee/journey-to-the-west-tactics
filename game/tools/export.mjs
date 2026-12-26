// Writes every item, potion, scroll, skill, ability, character and drop chance as CSV files, for the shared spreadsheet.
// Run it after changing any of them: node game/tools/export.mjs <folder>
import { mkdirSync, writeFileSync } from 'node:fs';
import * as D from '../src/rules/data.js';
import * as G from '../src/rules/gear.js';
import * as S from '../src/rules/skills.js';
import { price } from '../src/rules/prices.js';

const folder = process.argv[2] ?? 'sheet';
mkdirSync(folder, { recursive: true });
const q=(v)=>{const s=String(v??'');return /[",\n]/.test(s)?`"${s.replace(/"/g,'""')}"`:s;};
const out=(n,rows)=>{writeFileSync(`${folder}/${n}.csv`,rows.map(r=>r.map(q).join(',')).join('\n')+'\n');console.log(n,rows.length-1);};
const st=(e)=>e.map(x=>`${D.STATUS[x.type].name} ${x.turns}`).join('; ');
const eff=(a)=>st([...(a.effects??(a.effect?[a.effect]:[]))])+(a.selfEffect?`${a.effect?'; ':''}self: ${st([a.selfEffect])}`:'');
const cost=(id)=>[price(id).buy,price(id).sell];
const slot=Object.fromEntries(Object.values(G.SLOTS).map(s=>[s.takes,s.name]));
out('items',[['Name','Slot','Rarity','What it does','Class','Class bonus','How to get it','Description','Buy (gold)','Sell (gold)'],...Object.entries(G.ITEMS).map(([id,i])=>[i.name,slot[i.slot],G.RARITY[i.rarity].name,i.does,i.role,i.bonus,G.FINDABLE.includes(id)?'Chests, pouches and camps':D.CAMPS.some(c=>c.found===id)?`Guarded by ${D.CAMPS.find(c=>c.found===id).name}`:'Starting item',i.desc,...cost(id)])]);
out('potions',[['Name','Rarity','What it does','Use it when','Target','Range (hexes)','Radius (hexes)','Heals','Status and turns','Buy (gold)','Sell (gold)'],...D.POTIONS.map(id=>[id,D.ABILITIES[id]]).map(([id,a])=>[a.name,G.RARITY[a.rarity].name,a.desc,a.use,a.target==='ally'?'A hero':'A demon',a.range,a.radius,a.share?`${a.share*100}% of full health`:a.heal,eff(a),...cost(id)])]);
out('treasures',[['Name','Rarity','What it does','Use it when','Target','Range (hexes)','Radius (hexes)','Damage','Status and turns','Buy (gold)','Sell (gold)'],...D.WONDERS.map(id=>[id,D.ABILITIES[id]]).map(([id,a])=>[a.name,G.RARITY[a.rarity].name,a.desc,a.use,a.radius===99?(a.hits==='ally'?'Every hero':'Every demon in the fight'):a.target==='ally'?'A hero':'A demon',a.radius===99?'':a.range,a.radius===99?'Everyone':a.radius,a.power,eff(a),...cost(id)])]);
out('scrolls',[['Name','Rarity','Chance to work','Bonus to a weapon','Effect on each hit','Curse if it works','If it fails','Buy (gold)','Sell (gold)'],...Object.entries(D.SCROLLS).map(([id,s])=>[s.name,G.RARITY[s.rarity].name,`${Math.round(D.SCROLL_CHANCE[s.rarity]*100)}%`,s.amount?`+${s.amount}`:'',s.inflict?D.inflictWords(s.inflict):'',s.curse?.words??'','The scroll is lost, the weapon is unharmed',...cost(id)])]);
const nm=(k)=>k==='treasure'?'Gear item':k==='wonder'?'One-use treasure':D.ABILITIES[k]?.potion?D.ABILITIES[k].name:D.SCROLLS[k].name;
out('drop_odds',[['Find','Chest','Pouch'],...Object.keys(D.LOOT.chest.odds).map(k=>[nm(k),`${D.LOOT.chest.odds[k]}%`,`${D.LOOT.pouch.odds[k]}%`])]);
out('rarity_odds',[['Rarity','Chance'],...Object.values(G.RARITY).map(r=>[r.name,`${r.odds}%`])]);
out('skills',[['Hero','Path','Skill','Kind','Merit cost','What it does'],...D.HEROES.flatMap(h=>S.SKILLS[h].map(s=>[D.UNITS[h].name,s.path,s.name,s.kind,s.cost,s.desc]))]);
const who=(id)=>Object.entries(D.UNITS).filter(([k,u])=>u.abilities.includes(id)||u.blessing===id||S.SKILLS[k]?.some(s=>s.teach===id)).map(([,u])=>u.name).join(', ');
const how=(id)=>Object.values(D.UNITS).some(u=>u.blessing===id)?'Heavenly favour':Object.values(S.SKILLS).flat().some(s=>s.teach===id)?'Learned from skill tree':'From the start';
out('abilities',[['Name','Used by','How','Stat','Power','Range','Radius','Turns to recover','Heals','Shield','Status and turns','What it does','Use it when'],...Object.entries(D.ABILITIES).filter(([,a])=>!a.potion).map(([id,a])=>[a.name,who(id),how(id),a.stat==='str'?'Strength':a.stat==='mag'?'Magic':'',a.power,a.range,a.radius===99?'Everyone':a.radius,a.cooldown,a.heal,a.shield,eff(a),a.desc,a.use])]);
out('characters',[['Name','Side','Role','Health','Strength','Magic','Defence','Spirit','Speed','Move','Critical chance'],...Object.values(D.UNITS).map(u=>[u.name,u.side,u.role,u.hp,u.str,u.mag,u.def,u.spi,u.spd,u.move,`${u.crit*100}%`])]);
const X=D.EXPERIENCE,most=(n)=>Math.round(X.help/2**n);
out('rewards',[['What','Experience','Gold','Notes'],
  ...Object.entries(X.demon).map(([rank,n])=>[`${rank} beaten`,n,'','Each hero still standing']),
  ['Last blow',X.lastBlow,'','Extra, for the hero who lands it'],
  ['Helping a teammate',X.help,'',`Heal, shield, buff, or weaken a demon. The same help to the same target counts ${D.HELPS} times a fight: ${Array.from({length:D.HELPS},(_,n)=>most(n)).join(', ')}`],
  ['Camp cleared',X.camp,D.GOLD.camp,'Experience for each hero, gold for the party'],
  ['Camp random reward','','',`One each. Rarity first, with the usual odds, then ${Object.entries(D.CAMP_REWARD).map(([k,n])=>`${n} ${k==='wonder'?'one-use treasure':k}`).join(', ')} (relative odds), among the kinds that have that rarity`],
  ['Battle won',X.stage,D.GOLD.stage,'Experience for each hero, gold for the party'],
  ['Chest','',D.GOLD.chest.join(' to '),'On top of what is inside'],
  ['Pouch','',D.GOLD.pouch.join(' to '),'On top of what is inside']]);
out('levels',[['Level','Experience to reach the next','Merit for reaching it'],...Array.from({length:10},(_,i)=>[i+1,D.toNextLevel(i+1),i?1:`${D.STARTING_MERIT} at the start`])]);
