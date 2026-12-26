// The bars, tooltips and panels around the board. All of it is ordinary HTML.
import { BASICS, EVERYWHERE, CONSUMABLES, FAVOUR, STATUS, toNextLevel } from '../rules/data.js';
import { drawFace } from './assets.js';
import { picture } from './gear.js';
import { keyName } from './settings.js';
import { when } from './save.js';
import { paintThemes, themeOf } from './themes.js';
// Pictures of the heavenly favours, made in Leonardo.ai.
const favourPicture = (id) => new URL(`./pictures/${id}.jpg`, import.meta.url).href;
// Where the face is: `up` is how much is cut off the top, to lift it clear of the name, and `down` places it
// in the wide, short box on phones. Both are percentages.
const FACE = { thunder: { up: 26, down: 27 }, mercy: { up: 4, down: 8 }, march: { up: 18, down: 37 }, flood: { up: 26, down: 37 }, curtain: { up: 18, down: 24 } };

export const $ = (sel) => document.querySelector(sel);

export function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter((c) => c != null));
  return node;
}

const statusLine = (u) => Object.keys(u.status).map((s) => STATUS[s].name).join(', ');

function healthBar(u) {
  const fill = el('i');
  fill.style.width = `${(100 * u.hp) / u.maxHp}%`;
  return el('div', { className: `bar ${u.side}` }, fill);
}

// A name and a number over a bar, for the plate of whoever is acting.
function gauge(name, kind, now, full, text = `${now}/${full}`) {
  const fill = el('i');
  fill.style.width = `${(100 * now) / full}%`;
  return el('div', { className: `gauge ${kind}` }, el('span', { textContent: name }), el('b', { textContent: text }), el('div', { className: 'bar' }, fill));
}

const FULL_SHIELD = 40; // what a full bar stands for
const STATS = [['str', 'Str', 'Strength'], ['mag', 'Mag', 'Magic'], ['def', 'Def', 'Defence'], ['spi', 'Spi', 'Spirit'], ['spd', 'Spd', 'Speed'], ['move', 'Move', 'Movement, in hexes']];

const healthText = (u) => `${u.hp} / ${u.maxHp} health${u.shield ? `, ${u.shield} shield` : ''}`;

export const turns = (n) => `${n} ${n === 1 ? 'turn' : 'turns'}`;

// A small pixel hourglass.
function hourglass() {
  const glass = document.createElement('i');
  glass.className = 'glass';
  return glass;
}

// The three things that tell abilities apart: how much, to whom, and how far.
export function headline(battle, u, id) {
  const a = battle.ability(u, id);
  if (a.headline) return a.headline;
  if (a.share) return `Heals ${Math.round(a.share * 100)}%`;
  if (a.potion && a.cure) return `Cures, heals ${a.heal}`;
  if (a.potion && !a.heal) return a.effects.map((e) => `${STATUS[e.type].name} ${turns(e.turns)}`).join(', ');
  if (a.heal) return `Heals ${battle.healing(u, id)}${a.revive ? ' and raises the fallen' : ''}`;
  if (a.shield) return `Blocks ${a.shield} damage`;
  if (a.summon) return 'Summons an ally';
  if (a.power === undefined && a.throw) return `Carries them ${a.throw} hexes`;
  if (a.power === undefined) return a.hits === 'enemy' ? 'Draws attacks' : `Makes them ${a.effects.map((e) => STATUS[e.type].name.toLowerCase()).join(' and ')}`;
  // The average against the demons on the board right now. Pointing at one shows the exact number.
  const amounts = battle.alive('demon').map((d) => battle.baseDamage(u, id, d));
  if (!amounts.length) return 'Damage';
  return `${Math.round(amounts.reduce((t, n) => t + n) / amounts.length)} damage${a.effects.map((e) => ` + ${STATUS[e.type].name}`).join('')}${a.throw ? ' + moves it' : ''}`;
}

// How far, in as few words as fit on a card. The explanation above the cards says the rest.
function short(a) {
  if (a.radius === EVERYWHERE) return a.hits === 'ally' ? 'All heroes' : 'All demons';
  if (a.target === 'self' && a.radius === undefined) return 'Self';
  return `Range ${a.target === 'self' ? a.radius : a.range}${a.radius === undefined ? '' : ', Area of Effect'}`;
}

export function whom(a) {
  if (a.summon) return 'On an empty hex';
  if (a.leap) return 'All demons where you land';
  if (a.target === 'self') return a.radius === undefined ? 'The user' : a.hits === 'ally' ? 'All heroes' : 'All demons';
  if (a.target === 'ally') return a.radius === undefined ? '1 hero' : '1 hero and all beside them';
  return a.radius === undefined ? '1 demon' : '1 demon and all beside it';
}

export function reach(a) {
  if (a.radius === EVERYWHERE) return 'anywhere';
  if (a.target === 'self' && a.radius === undefined) return 'no aiming needed';
  if (a.target === 'self') return a.radius === 1 ? 'next to you' : `within ${a.radius} hexes`;
  if (a.leap) return `up to ${a.range} hexes away`;
  return a.range === 1 ? 'next to you' : `up to ${a.range} hexes away`;
}

export class Hud {
  constructor(board, on) {
    this.board = board;
    this.on = on;
    paintThemes();
    document.body.dataset.theme = 'demon';
    $('#help').onclick = () => this.showHelp();
    $('#settings-open').onclick = () => on.settings();
    // Hints sit just above the bar, however tall it is.
    new ResizeObserver(() => document.documentElement.style.setProperty('--bar', `${$('#bottom').offsetHeight}px`)).observe($('#bottom'));
  }

  show() {
    $('#top').hidden = false;
    $('#bottom').hidden = false;
    $('#side').hidden = false;
  }

  setGold(battle) {
    $('#gold').textContent = battle.gold;
  }

  // Where things stand, and what there is to do.
  setGoals(battle) {
    const fighting = battle.camps.filter((c) => c.state === 'awake');
    const left = battle.alive('demon').length;
    $('#goals strong').textContent = fighting.map((c) => c.name).join(' and ') || 'Black Wind Mountain';
    $('#goals span').textContent = fighting.length ? `${left} ${left === 1 ? 'demon' : 'demons'} left` : 'Exploring the cave';
    const seals = battle.camps.filter((c) => c.seal);
    const broken = seals.length - battle.sealsLeft;
    const goals = [
      [`Find and beat the seal keepers (${broken} of ${seals.length})`, !battle.sealsLeft],
      [battle.sealsLeft ? 'Break through the black wind to the throne' : 'Take the cassock back from the Black Wind Demon', battle.result === 'victory'],
      ...battle.camps.filter((c) => c.optional && c.spotted).map((c) => [`Extra: clear ${c.name[0].toLowerCase()}${c.name.slice(1)}`, c.state === 'beaten']),
    ];
    $('#goals ul').replaceChildren(...goals.map(([text, done]) => el('li', { className: done ? 'done' : '', textContent: text })));
  }

  // Whose turn comes next, or who is in the party while it explores.
  setOrder(battle) {
    $('#order').classList.toggle('party', battle.exploring);
    $('#order').replaceChildren(...(battle.exploring ? battle.alive('hero') : battle.order(10)).map((u, i) => {
      const painted = this.board.textures.exists(`portrait-${u.art}`);
      const face = el('canvas', { width: painted ? 128 : 48, height: painted ? 128 : 48, className: painted ? 'painted' : '' });
      drawFace(this.board, face, u.art, true);
      const li = el('li', { className: `${u.side}${(battle.exploring ? u === battle.active : !i) ? ' now' : ''}`, title: u.name }, face);
      if (battle.exploring && u !== battle.active) {
        li.tabIndex = 0;
        li.setAttribute('role', 'button');
        li.title = `Let ${u.name} lead`;
        li.setAttribute('aria-label', li.title);
      }
      li.dataset.uid = u.uid;
      li.dataset.theme = themeOf(u);
      return li;
    }));
  }

  lightOrder(uid) {
    for (const li of document.querySelectorAll('#order li')) li.classList.toggle('lit', li.dataset.uid === String(uid));
  }

  // packed: the cards show the party's consumables in place of the hero's abilities.
  setActive(battle, { armed, yours, leading, placing, packed }) {
    const u = battle.active;
    document.body.dataset.theme = themeOf(u);
    const statuses = statusLine(u);
    const face = el('canvas', { width: 160, height: 160 });
    drawFace(this.board, face, u.art, true);
    const stat = ([name, short, long]) => {
      const now = Math.round(battle.stat(u, name));
      return el('span', { title: long, className: now > u[name] ? 'up' : now < u[name] ? 'down' : '' }, `${short} `, el('b', { textContent: now }));
    };
    const doing = leading ? 'Leading the party' : placing ? 'Taking a place' : yours ? '' : 'Taking its turn';
    const line = [doing, statuses].filter(Boolean).join('. ');
    $('#active').replaceChildren(
      face,
      el('div', { className: 'who' }, el('h2', { textContent: u.name }), u.level && !u.summoned && u.side === 'hero' ? el('span', { className: 'level', textContent: `Lv ${u.level}` }) : el('span', { textContent: u.role })),
      el('div', { className: 'gauges' },
        gauge('HP', 'health', u.hp, u.maxHp),
        gauge('Shield', 'shield', u.shield, Math.max(FULL_SHIELD, u.shield), `${u.shield}`),
        !u.summoned && u.side === 'hero' ? gauge('Exp', 'exp', u.xp, toNextLevel(u.level)) : null),
      el('div', { className: 'stats' }, ...STATS.map(stat), !u.summoned && u.side === 'hero' ? el('span', { title: 'Merit, to spend on skills. Each new level brings one' }, 'Merit ', el('b', { textContent: u.merit })) : ''),
      line ? el('p', { textContent: line }) : '',
    );
    const party = $('#party-open');
    party.classList.toggle('learn', battle.canSpend);
    party.title = battle.canSpend ? 'A hero can learn a new skill' : '';
    const basics = Object.entries(BASICS).map(([id, a]) => {
      const reason = leading || placing ? 'For use in a fight' : yours ? battle.basicBlocked(id) : 'Not your turn';
      const b = el('button', { type: 'button', onclick: () => this.on.basic(id) }, `${a.name} `, el('kbd', { textContent: keyName(id) }));
      b.setAttribute('aria-disabled', !!reason);
      b.setAttribute('aria-pressed', armed === id);
      b.onmouseenter = b.onfocus = () => this.explain(a, [reason ? `Not now: ${reason.toLowerCase()}.` : 'Ends your turn.']);
      b.onmouseleave = b.onblur = () => this.detail();
      return b;
    });
    const god = u.blessing && battle.ability(u, u.blessing);
    const full = god && battle.ready(u, u.blessing);
    // A box beside the abilities, filled by its picture, with the bar that fills up along the bottom.
    const favour = !god ? null : el('button', { type: 'button', id: 'favour', className: full ? 'full' : '', onclick: () => this.on.arm(u.blessing) },
      el('img', { src: favourPicture(u.blessing), alt: '', style: `--up: ${FACE[u.blessing].up}%; --down: ${FACE[u.blessing].down}%` }),
      el('kbd', { textContent: keyName('favour') }),
      el('span', {}, el('b', { textContent: god.name }), el('small', { textContent: full ? 'Ready' : `Favour ${u.favour}/${FAVOUR.full}` })),
      el('i', {}, el('i', { style: `width: ${Math.min(100, (u.favour / FAVOUR.full) * 100)}%` })));
    if (favour) {
      favour.setAttribute('aria-disabled', !yours || battle.acted || !full);
      favour.setAttribute('aria-pressed', armed === u.blessing);
      favour.onmouseenter = favour.onfocus = () => this.detail(battle, u, u.blessing);
      favour.onmouseleave = favour.onblur = () => this.detail();
    }
    const held = CONSUMABLES.filter((id) => battle.pack[id] > 0);
    const cards = (packed ? held : u.abilities).map((id, i) => {
      const a = battle.ability(u, id);
      const wait = u.cooldowns[id];
      const number = i < 5 ? el('kbd', { textContent: keyName(`ability${i + 1}`) }) : null;
      const b = el('button', { type: 'button', className: a.wonder ? 'wonder' : '', onclick: () => this.on.arm(id) }, ...(packed ? [
        picture(id),
        el('b', {}, a.wonder ? a.name : `${a.name} x${battle.pack[id]}`, number),
        el('strong', { textContent: headline(battle, u, id) }),
      ] : [
        el('b', {}, number, a.name),
        wait > 0 ? el('em', { className: 'wait' }, hourglass(), `${turns(wait)} left`) : '',
        el('strong', { textContent: headline(battle, u, id) }),
        el('span', { textContent: short(a) }),
      ]));
      // Not truly disabled, so that it can still be pointed at and read.
      b.setAttribute('aria-disabled', !yours || battle.acted || wait > 0);
      b.setAttribute('aria-pressed', armed === id);
      b.onmouseenter = b.onfocus = () => this.detail(battle, u, id);
      b.onmouseleave = b.onblur = () => this.detail();
      return b;
    });
    // Nothing is explained while somebody acts, or the box would cover what happens.
    this.busy = !yours && !leading && !placing;
    // Swaps the ability cards for consumables, and back.
    const count = held.reduce((t, id) => t + battle.pack[id], 0);
    const bag = u.side !== 'hero' || u.summoned ? null : el('button', { type: 'button', id: 'pack', onclick: () => this.on.pack() },
      `Items x${count}`, el('kbd', { textContent: keyName('pack') }));
    bag?.setAttribute('aria-disabled', !yours || battle.acted || (!count && !packed));
    bag?.setAttribute('aria-pressed', !!packed);
    if (bag) bag.title = packed ? 'Back to abilities' : 'Use an item in place of an attack';
    $('#basics').replaceChildren(...[bag].filter(Boolean), ...basics, el('button', { type: 'button', id: 'end', disabled: !yours && !placing, onclick: () => this.on.end() }, placing ? 'Start fight ' : 'End turn ', el('kbd', { textContent: keyName('end') })));
    $('#abilities').classList.toggle('packed', !!packed);
    $('#abilities').classList.toggle('many', !!packed && held.length > 8);
    $('#abilities').replaceChildren(...(u.side !== 'hero' ? [] : packed || !favour ? cards : [...cards, favour]));
    this.detail();
  }

  // The full explanation of one ability, above the cards, while it is pointed at.
  detail(battle, u, id) {
    const box = $('#detail');
    box.hidden = !id || this.busy;
    if (box.hidden) return;
    const a = battle.ability(u, id);
    const effects = [...(a.effects ?? (a.effect ? [a.effect] : [])), ...(a.selfEffect ? [a.selfEffect] : [])];
    this.explain(a, [
      ...(id === u.abilities[0] ? battle.inflicts(u) : []).map((e) => el('p', {}, el('strong', { textContent: `${STATUS[e.type].name}: ` }), `${Math.round(e.chance * 100)}% chance on each hit, from a scroll. ${STATUS[e.type].desc}, for ${turns(e.turns)}.`)),
      ...effects.map((e) => el('p', {}, el('strong', { textContent: `${STATUS[e.type].name}: ` }), `${STATUS[e.type].desc}, for ${turns(e.turns)}${e === a.selfEffect ? `, on ${u.name}` : ''}.`)),
      [
        `${whom(a)}, ${reach(a)}`,
        a.wonder ? 'The only one there is. Used up, and takes the place of an attack' : a.potion ? 'Used up, and takes the place of an attack' : id === u.blessing ? `${a.from} answers when the favour bar is full. Hitting demons, helping friends and being hit all fill it` : a.cooldown ? `Needs ${turns(a.cooldown)} to recover${u.cooldowns[id] > 0 ? `, ready in ${turns(u.cooldowns[id])}` : ''}` : null,
        a.power === undefined || a.potion ? null : `${Math.round(u.crit * 100)}% chance to hit for half as much again`,
        a.power === undefined || a.radius !== undefined ? null : 'More when flanking, surrounding or on high ground',
      ].filter(Boolean).join('. ') + '.',
    ]);
  }

  // What something does, when to use it, then any further lines.
  explain(a, more) {
    const box = $('#detail');
    box.hidden = this.busy;
    box.replaceChildren(
      el('p', {}, el('strong', { textContent: `${a.name}. ` }), a.desc),
      el('p', {}, el('strong', { textContent: 'Use it when: ' }), a.use),
      ...more.map((m) => (typeof m === 'string' ? el('p', { className: 'quiet', textContent: m }) : m)),
    );
  }

  // It keeps to the bottom left corner, or goes to the right one when `at`, the place pointed at, is under it.
  hint(text = '', at = null) {
    const hint = $('#hint');
    hint.textContent = text;
    const floor = $('#bottom').getBoundingClientRect().top - 30;
    hint.classList.toggle('right', !!at && at.x < hint.offsetWidth + 80 && at.y > floor - hint.offsetHeight - 70 && at.y < floor + 70);
  }

  // Who is under the pointer, and what the chosen ability would do to them.
  tip(at, u, hit, reason, ways) {
    const tip = $('#tip');
    tip.hidden = !u;
    if (!u) return;
    tip.dataset.theme = themeOf(u);
    const statuses = Object.keys(u.status).map((s) => `${STATUS[s].name}: ${STATUS[s].desc}`);
    let out = null;
    if (hit) {
      const lines = [];
      if (hit.damage !== undefined) {
        lines.push(el('div', { className: 'big', textContent: `${hit.damage} damage` }));
        if (hit.critChance) lines.push(el('div', { textContent: `${Math.round(hit.critChance * 100)}% chance of a critical ${hit.critDamage}` }));
        if (hit.kills) lines.push(el('div', { className: 'kill', textContent: 'This defeats it' }));
      }
      if (hit.heal !== undefined) lines.push(el('div', { className: 'big', textContent: `Heals ${hit.heal}` }));
      if (hit.shield) lines.push(el('div', { className: 'big', textContent: `Shield of ${hit.shield}` }));
      for (const e of hit.chances ?? []) if (!u.status[e.type]) lines.push(el('div', { textContent: `${Math.round(e.chance * 100)}% chance: ${STATUS[e.type].name}` }));
      for (const e of hit.effects) lines.push(el('div', { textContent: `${STATUS[e.type].name}: ${STATUS[e.type].desc.toLowerCase()}` }));
      out = el('div', { className: 'out' }, ...lines);
    } else if (reason) {
      out = el('div', { className: 'out' }, el('div', { textContent: reason }));
    }
    tip.replaceChildren(...[
      el('strong', { textContent: u.name }), ` ${u.role}`, healthBar(u), el('div', { textContent: healthText(u) }),
      ...statuses.map((s) => el('div', { textContent: s })), ways ? this.ways(u, ways) : null, out,
    ].filter(Boolean));
    const w = tip.offsetWidth;
    const h = tip.offsetHeight;
    // It stays at the side of the screen, clear of the ground around the pointer: on the right under the small map,
    // or on the left under the objectives when the unit itself is over there.
    const left = at.x > innerWidth - w - 90;
    const above = $(left ? '#goals' : '#side').getBoundingClientRect().bottom;
    tip.style.left = `${left ? 18 : innerWidth - w - 18}px`;
    tip.style.top = `${Math.max(80, Math.min(above + (left ? 80 : 10), innerHeight - h - 10))}px`;
  }

  // What a demon can do on its next turn: how far it walks, and how far it strikes.
  ways(u, { reach, moves }) {
    const line = (colour, text) => {
      const box = el('i');
      box.style.setProperty('--c', colour);
      return el('div', {}, box, text);
    };
    return el('div', { className: 'ways' },
      line('#b47cf0', moves ? `Walks up to ${u.move} hexes` : "Can't walk"),
      line('#e0573f', reach === 1 ? 'Melee, strikes the next hex' : `Ranged, strikes up to ${reach} hexes away`));
  }

  // A short note about something found, which doesn't stop play.
  found(title, text) {
    const f = $('#found');
    clearTimeout(this.foundTimer);
    f.replaceChildren(el('strong', { textContent: title }), el('span', { textContent: text }));
    f.hidden = false;
    this.foundTimer = setTimeout(() => { f.hidden = true; }, 6000);
  }

  async banner(title, sub, time = 1500) {
    const b = $('#banner');
    b.replaceChildren(el('strong', { textContent: title }), el('span', { textContent: sub }));
    b.hidden = false;
    await new Promise((done) => setTimeout(done, time));
    b.hidden = true;
  }

  get panelOpen() {
    return $('#panel').open;
  }

  // Resolves when the panel is closed, by its button or by Esc.
  panel(title, body, action, other) {
    const p = $('#panel');
    if (p.open) return Promise.resolve();
    p.returnValue = '';
    p.replaceChildren(
      el('h1', { textContent: title }), ...body,
      el('button', { type: 'button', textContent: action, onclick: () => p.close() }),
      ...(other ? [el('button', { type: 'button', className: 'other', textContent: other, onclick: () => p.close('other') })] : []),
    );
    p.showModal();
    return new Promise((done) => p.addEventListener('close', () => done(p.returnValue), { once: true }));
  }

  // Whether to carry on with the saved game.
  async showSaved({ at, battle }) {
    const fight = battle.camps.find((c) => c.state === 'awake');
    const beaten = battle.camps.filter((c) => c.state === 'beaten').length;
    const choice = await this.panel('Black Wind Mountain', [
      el('p', { textContent: `You have a saved game from ${when(at)}.` }),
      el('p', { textContent: `${fight ? `In a fight with ${fight.name.replace(/^The /, 'the ')}` : 'Exploring the cave'}, with ${beaten} of ${battle.camps.length} demon camps beaten.` }),
      el('p', { textContent: 'Starting a new game replaces it.' }),
    ], 'Continue', 'New game');
    return choice !== 'other';
  }

  showHelp(first) {
    const rules = [
      'While no demons are about, click any ground you can see to walk the whole party there. Click a face at the top to let that hero lead. The cave is dark until you come near. Demons stay where they are until you get close to them, so you can look before you go in. When they notice you, place your heroes on the blue hexes, then start the fight. From then on everyone takes turns.',
      'Two seal keepers hold a wall of black wind across the way to the throne. Find and beat both to get through.',
      'The red border on the ground shows where a demon camp will notice you. Step inside it and the fight starts. During a fight, the borders around other camps shrink.',
      'On their turn, a hero can move and then attack or use an ability. They can walk a few steps at a time until their movement is used up, but stopping beside a demon ends the walk. Attacking ends the turn, so move first. Instead of attacking they can move again, rest or fortify. Fast units get turns more often. The row of faces shows who is next.',
      'Click a blue hex to move. Click a demon in reach to attack, or pick an ability first. Point at an ability to read what it does. Hover over a target to see the result before you commit, because there is no undo.',
      `Each hero can call on one god. Fighting fills their favour bar, and when it is full, press ${keyName('favour')} for a heavenly favour. The bar carries over between fights.`,
      'Attacks never miss. Some land as critical hits for 50% more.',
      'Flank a demon by attacking with a friend on its far side: 25% more damage. Surround it with three or more characters next to it: 50% more.',
      'Units can climb or drop one level at a time. Striking from higher ground does 15% more.',
      'Click a teammate within walking distance to swap places with them. They step one hex back the way you came. It uses your movement like any walk, and costs them nothing.',
      'Stepping next to an enemy stops you there. That works on demons too, so Pigsy can shield the others.',
      'Open Party to put on gear and learn skills. Every item does more for one class. Beating a demon camp earns experience, gold, gear and one random reward. The rarer it is, the luckier you were. You can undo a skill until you close the page. The Encyclopedia lists everything there is to collect.',
      'Heroes earn experience for beating demons, clearing camps, and helping: healing, shielding or strengthening a teammate, or weakening a demon. The last blow earns more. Each new level brings a merit, which that hero spends on a skill.',
      `Point at a demon to see how far it can walk and where it can strike.`,
      `Drag the ground, use the arrow keys or click the small map to look around. ${keyName('map')} hides the small map. Point at odd ground, such as a lotus or burning coals, to see what it does. The White Dragon Horse can drop a demon on the coals.`,
      'Walk a hero over a chest to open it. Demons sometimes drop a pouch. Both hold gold as well as an item. Whatever you find goes in a bag that all five share.',
      `Consumables are used once, then gone. They heal, strengthen a hero or weaken demons. Treasures are the strongest: there is only one of each, and one can turn a battle. Open Items (${keyName('pack')}) on your turn to use one in place of an attack. Weapon scrolls are read on the Party page between fights. The rarer the scroll, the likelier it is to work. A failure costs only the scroll. Cursed ones add more, and leave a curse on the weapon for good.`,
      'The game saves itself as you play. Come back in the same browser to carry on from your last step.',
      'When a fight is won, fallen heroes get up with half health and the rest recover some. You lose only if all five fall.',
    ];
    return this.panel(
      first ? 'Black Wind Mountain' : 'How to play',
      [
        first ? el('p', { textContent: "The Black Wind Demon has stolen Tripitaka's cassock and carried it into this cave. Explore the cave, deal with its followers, then take it back." }) : null,
        el('ul', {}, ...rules.map((r) => el('li', { textContent: r }))),
        el('p', {}, el('kbd', { textContent: 'Esc' }), ' cancels, or opens Settings, where you can see and change every key, the volume and the text size.'),
      ].filter(Boolean),
      first ? 'Enter the cave' : 'Back to the battle',
    );
  }

  showEnd(result, { gold }) {
    return result === 'victory'
      ? this.panel('The cassock is yours', [el('p', { textContent: 'The Black Wind Demon has fallen, and the road west is open again.' }), el('p', { textContent: `The party carries ${gold} gold out of the cave.` })], 'Play again')
      : this.panel('The pilgrims have fallen', [el('p', { textContent: 'The Black Wind Demon keeps the cassock. Heal early, and let Pigsy take the blows.' })], 'Try again');
  }
}
