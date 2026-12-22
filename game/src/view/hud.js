// The bars, tooltips and panels around the board. All of it is ordinary HTML.
import { ABILITIES, STATUS, WAVES } from '../rules/data.js';
import { drawFace } from './assets.js';

const $ = (sel) => document.querySelector(sel);

function el(tag, props = {}, ...children) {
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

const healthText = (u) => `${u.hp} / ${u.maxHp} health${u.shield ? `, ${u.shield} shield` : ''}`;

export class Hud {
  constructor(board, on) {
    this.board = board;
    this.on = on;
    $('#end').onclick = () => on.end();
    $('#help').onclick = () => this.showHelp();
    $('#mute').onclick = () => on.mute();
  }

  show() {
    $('#top').hidden = false;
    $('#bottom').hidden = false;
  }

  setWave(battle) {
    const w = WAVES[battle.wave];
    $('#wave strong').textContent = w.name;
    const left = battle.alive('demon').length;
    $('#wave span').textContent = w.boss
      ? 'Defeat the Black Wind Demon to win'
      : `Wave ${battle.wave + 1} of ${WAVES.length - 1}, ${left} ${left === 1 ? 'demon' : 'demons'} left`;
  }

  setOrder(battle) {
    $('#order').replaceChildren(...battle.order(10).map((u) => {
      const face = el('canvas', { width: 48, height: 48 });
      drawFace(this.board, face, u.art);
      const li = el('li', { className: u.side, title: u.name }, face);
      li.dataset.uid = u.uid;
      return li;
    }));
  }

  lightOrder(uid) {
    for (const li of document.querySelectorAll('#order li')) li.classList.toggle('lit', li.dataset.uid === String(uid));
  }

  setActive(battle, { armed, yours }) {
    const u = battle.active;
    const statuses = statusLine(u);
    const left = [!battle.moved && !u.status.bind && 'move', !battle.acted && 'act'].filter(Boolean).join(' and ');
    $('#active').replaceChildren(
      el('h2', {}, u.name, el('small', { textContent: u.role })),
      healthBar(u),
      el('p', { textContent: healthText(u) }),
      el('p', { textContent: yours ? (left ? `Can still ${left}` : 'Turn finished') : 'Taking its turn' }),
      el('p', { textContent: statuses }),
    );
    $('#end').disabled = !yours;
    $('#abilities').replaceChildren(...(u.side !== 'hero' ? [] : u.abilities.map((id, i) => {
      const a = ABILITIES[id];
      const wait = u.cooldowns[id];
      const b = el('button', { type: 'button', disabled: !yours || battle.acted || wait > 0, onclick: () => this.on.arm(id) },
        el('b', {}, a.name, wait > 0 ? el('small', { textContent: `${wait} ${wait === 1 ? 'turn' : 'turns'}` }) : el('kbd', { textContent: i + 1 })),
        el('span', { textContent: a.desc }));
      b.setAttribute('aria-pressed', armed === id);
      return b;
    })));
  }

  hint(text = '') {
    $('#hint').textContent = text;
  }

  // Who is under the pointer, and what the chosen ability would do to them.
  tip(at, u, hit, reason) {
    const tip = $('#tip');
    tip.hidden = !u;
    if (!u) return;
    const statuses = Object.keys(u.status).map((s) => `${STATUS[s].name}: ${STATUS[s].desc}`);
    let out = null;
    if (hit) {
      const lines = [];
      if (hit.damage !== undefined) {
        lines.push(el('div', { className: 'big', textContent: `${hit.damage} damage` }));
        lines.push(el('div', { textContent: `${Math.round(hit.critChance * 100)}% chance of a critical ${hit.critDamage}` }));
        if (hit.flank === 'behind') lines.push(el('div', { textContent: 'From behind: +50%' }));
        if (hit.flank === 'flank') lines.push(el('div', { textContent: 'Flanking: +25%' }));
        if (hit.high) lines.push(el('div', { textContent: 'High ground: +15%' }));
        if (hit.kills) lines.push(el('div', { className: 'kill', textContent: 'This defeats it' }));
      }
      if (hit.heal !== undefined) lines.push(el('div', { className: 'big', textContent: `Heals ${hit.heal}` }));
      if (hit.shield) lines.push(el('div', { className: 'big', textContent: `Shield of ${hit.shield}` }));
      for (const e of hit.effects) lines.push(el('div', { textContent: `${STATUS[e.type].name}: ${STATUS[e.type].desc.toLowerCase()}` }));
      out = el('div', { className: 'out' }, ...lines);
    } else if (reason) {
      out = el('div', { className: 'out' }, el('div', { textContent: reason }));
    }
    tip.replaceChildren(...[
      el('strong', { textContent: u.name }), ` ${u.role}`, healthBar(u), el('div', { textContent: healthText(u) }),
      ...statuses.map((s) => el('div', { textContent: s })), out,
    ].filter(Boolean));
    const w = tip.offsetWidth;
    const h = tip.offsetHeight;
    tip.style.left = `${at.x + 60 + w > innerWidth ? at.x - 60 - w : at.x + 60}px`;
    tip.style.top = `${Math.max(80, Math.min(at.y - h / 2 - 20, innerHeight - h - 10))}px`;
  }

  async banner(title, sub) {
    const b = $('#banner');
    b.replaceChildren(el('strong', { textContent: title }), el('span', { textContent: sub }));
    b.hidden = false;
    await new Promise((done) => setTimeout(done, 1500));
    b.hidden = true;
  }

  setMuted(muted) {
    $('#mute').textContent = muted ? 'Sound off' : 'Sound on';
  }

  get panelOpen() {
    return $('#panel').open;
  }

  // Resolves when the panel is closed, by its button or by Esc.
  panel(title, body, action) {
    const p = $('#panel');
    if (p.open) return Promise.resolve();
    p.replaceChildren(el('h1', { textContent: title }), ...body, el('button', { type: 'button', textContent: action, onclick: () => p.close() }));
    p.showModal();
    return new Promise((done) => p.addEventListener('close', done, { once: true }));
  }

  showHelp(first) {
    const rules = [
      'Each hero can move once and act once on their turn, in either order. Fast units get turns more often. The row of faces shows who is next.',
      'Click a blue hex to move. Click a demon in reach to attack, or pick an ability first. Hover over a target to see the result before you commit, because there is no undo.',
      'Attacks never miss. Some land as critical hits for 50% more.',
      'Put a friend on the far side of a demon: attacks from directly opposite do 50% more, and from an angle 25% more.',
      'Units can climb or drop one level at a time. Striking from higher ground does 15% more.',
      'Stepping next to an enemy stops you there. That works on demons too, so Pigsy can shield the others.',
      'Fallen heroes come back with half health when the next wave arrives. You lose only if all five fall.',
    ];
    return this.panel(
      first ? 'Black Wind Mountain' : 'How to play',
      [
        first ? el('p', { textContent: "The Black Wind Demon has stolen Tripitaka's cassock and carried it into this cave. Fight through three waves of its followers, then take it back." }) : null,
        el('ul', {}, ...rules.map((r) => el('li', { textContent: r }))),
        el('p', {}, 'Keys: ', ...['1–4', 'E', 'Esc', 'M'].flatMap((k, i) => [el('kbd', { textContent: k }), [' ability, ', ' end turn, ', ' cancel, ', ' sound'][i]])),
      ].filter(Boolean),
      first ? 'Enter the cave' : 'Back to the battle',
    );
  }

  showEnd(result) {
    return result === 'victory'
      ? this.panel('The cassock is yours', [el('p', { textContent: 'The Black Wind Demon has fallen, and the road west is open again.' })], 'Play again')
      : this.panel('The pilgrims have fallen', [el('p', { textContent: 'The Black Wind Demon keeps the cassock. Heal early, and let Pigsy take the blows.' })], 'Try again');
  }
}
