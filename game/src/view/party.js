// The party page: each hero's gear, stats, abilities and skill web.
import { FAVOUR, FINDS, HEROES, MERIT_PER_CAMP } from '../rules/data.js';
import { drawFace } from './assets.js';
import { SKILLS } from '../rules/skills.js';
import { drawGear, firstSlot } from './gear.js';
import { drawWeb, explain, kindOf, colourOf } from './web.js';
import { $, el, headline, whom, reach, turns } from './hud.js';

const STATS = [
  ['hp', 'Health', 'Damage the hero can take'],
  ['str', 'Strength', 'Power of weapon attacks'],
  ['mag', 'Magic', 'Power of spells and healing'],
  ['def', 'Defence', 'Blocks weapon attacks'],
  ['spi', 'Spirit', 'Blocks spells'],
  ['spd', 'Speed', 'How often a turn comes round'],
  ['move', 'Move', 'Hexes per turn'],
  ['crit', 'Critical', 'Chance to do 50% more damage'],
];
const show = (k, v) => (k === 'crit' ? `${Math.round(v * 100)}%` : `${v}`);

export class Party {
  constructor(board, on) {
    this.board = board;
    this.on = on;
    this.root = $('#party');
    $('#party-open').onclick = () => on.open();
  }

  get isOpen() {
    return this.root.open;
  }

  // Resolves when the page is closed.
  show(battle, { uid, editable, news, found }) {
    if (this.isOpen) return Promise.resolve();
    Object.assign(this, { battle, editable, news, found });
    this.heroes = HEROES.map((id) => battle.units.find((u) => u.id === id));
    this.hero = this.heroes.find((u) => u.uid === uid) ?? this.hero ?? this.heroes[0];
    if (!this.heroes.includes(this.hero)) [this.hero] = this.heroes;
    battle.keepSkills();
    this.slot = firstSlot(battle, this.hero, found);
    this.render();
    this.root.showModal();
    return new Promise((done) => this.root.addEventListener('close', done, { once: true }));
  }

  change(fn) {
    fn();
    this.on.changed();
    this.render();
  }

  render() {
    const { battle, hero: u, editable, news } = this;
    // Keep the reader's place and focus when something is learned or worn.
    const scroll = this.root.querySelector('.sheet')?.scrollTop ?? 0;
    const focus = document.activeElement?.dataset?.key;
    const tabs = this.heroes.map((h) => {
      const face = el('canvas', { width: 128, height: 128 });
      drawFace(this.board, face, h.art, true);
      const b = el('button', { type: 'button', onclick: () => { this.hero = h; this.render(); } },
        face, el('span', {}, el('b', { textContent: h.name }), el('small', { textContent: h.hp > 0 ? `${h.hp} / ${h.maxHp}` : 'Fallen' }), h.merit ? el('small', { className: 'merit', textContent: `${h.merit} merit` }) : null));
      b.dataset.key = `tab-${h.id}`;
      b.setAttribute('aria-pressed', h === u);
      return b;
    });
    const close = el('button', { type: 'button', className: 'main', textContent: news ? 'Carry on' : 'Back to the battle', onclick: () => this.root.close() });
    this.root.replaceChildren(
      el('header', {},
        el('div', {}, el('h1', { textContent: news ? 'Victory' : 'Party' }), el('p', { textContent: news ? news : `Every hero earns ${MERIT_PER_CAMP} merit when a demon camp is beaten, and spends it on their own skills.` })),
        close),
      el('nav', {}, ...tabs),
      el('div', { className: 'sheet' },
        el('h2', {}, u.name, el('small', { textContent: u.role })), ...this.gear(u),
        editable ? null : el('p', { className: 'quiet', textContent: 'You can change gear and skills on your turn or while exploring.' }),
        el('h3', { textContent: 'Stats' }), this.stats(u),
        el('h3', { textContent: 'Abilities' }), this.abilities(u)),
      this.web(u),
    );
    this.root.querySelector('.sheet').scrollTop = scroll;
    if (focus) this.root.querySelector(`[data-key="${focus}"]`)?.focus({ preventScroll: true });
  }

  stats(u) {
    return el('table', {}, el('tbody', {}, ...STATS.map(([k, name, what]) => {
      const total = k === 'hp' ? u.maxHp : u[k];
      const from = [[this.battle.fromItems(u, k), 'gear'], [this.battle.fromSkills(u, k), 'skills'], [k === 'hp' ? u.peaches * FINDS.peach.amount : 0, 'peaches']].filter(([v]) => v).map(([v, w]) => `+${show(k, v)} ${w}`).join(', ');
      return el('tr', {}, el('th', { scope: 'row', textContent: name }), el('td', { className: 'number', textContent: show(k, total) }),
        el('td', {}, what, from ? el('em', { textContent: ` (${from})` }) : null));
    })));
  }

  gear(u) {
    return drawGear(this.battle, u, {
      editable: this.editable, picked: this.slot, found: this.found,
      on: {
        pick: (slot) => {
          this.slot = slot;
          this.render();
        },
        wear: (slot, item) => this.change(() => this.battle.equip(u, slot, item)),
      },
    });
  }

  web(u) {
    const face = el('canvas', { width: 192, height: 192 });
    drawFace(this.board, face, u.art, true);
    const info = el('div', { className: 'info' });
    const show = (s) => {
      this.shown = s.id;
      info.style.setProperty('--c', colourOf(s));
      info.replaceChildren(
        el('p', {}, el('b', { textContent: s.name }), el('small', { textContent: kindOf(s) })),
        el('p', { textContent: s.desc }),
        el('p', { className: 'quiet', textContent: this.editable || u.skills.has(s.id) ? explain(this.battle, u, s) : 'You can learn skills on your turn or while exploring.' }),
      );
    };
    const { fresh } = this;
    this.fresh = null;
    const svg = drawWeb(this.battle, u, {
      editable: this.editable, face: face.toDataURL(), fresh,
      on: {
        show,
        learn: (s) => {
          this.fresh = s.id;
          this.change(() => this.battle.learn(u, s.id));
        },
      },
    });
    const last = SKILLS[u.id].find((s) => s.id === this.shown);
    if (last) show(last);
    else info.replaceChildren(el('p', { textContent: 'Point at a skill to see what it does. Each one opens the skills joined to it.' }), el('p', { className: 'quiet', textContent: 'The two masteries at the end of a path shut each other out, so choose with care.' }));
    const purse = el('div', { className: 'purse' }, el('b', { textContent: `${u.merit} merit to spend` }));
    if (u.undoable.length) {
      const name = SKILLS[u.id].find((s) => s.id === u.undoable.at(-1)).name;
      const undo = el('button', { type: 'button', textContent: `Undo ${name}`, onclick: () => this.change(() => { this.shown = this.battle.unlearn(u); }) });
      undo.dataset.key = 'undo';
      purse.append(undo, el('small', { textContent: 'Kept for good when you close this page' }));
    }
    return el('div', { className: 'webbox' }, purse, svg, info);
  }

  abilities(u) {
    return el('ul', {}, ...[...u.abilities, u.blessing].map((id) => {
      const a = this.battle.ability(u, id);
      return el('li', {}, el('b', { textContent: a.name }), ` ${headline(this.battle, u, id)}, ${whom(a)}, ${reach(a)}. `.replace(/, ([A-Z])/g, (_, c) => `, ${c.toLowerCase()}`),
        el('span', { textContent: `${a.desc} ${id === u.blessing ? `A heavenly favour, for when the favour bar is full. It is at ${u.favour} of ${FAVOUR.full}.` : a.cooldown ? `Recovers in ${turns(a.cooldown)}.` : 'Every turn.'}` }));
    }));
  }
}
