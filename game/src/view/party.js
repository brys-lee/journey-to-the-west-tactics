// The party page: each hero's stats, items, skill tree and abilities.
import { FINDS, HEROES, ITEMS, MERIT_PER_CAMP } from '../rules/data.js';
import { drawFace } from './assets.js';
import { SKILLS } from '../rules/skills.js';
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
const NAMES = Object.fromEntries(STATS.map(([k, n]) => [k, n]));
const show = (k, v) => (k === 'crit' ? `${Math.round(v * 100)}%` : `${v}`);
export const bonus = (stats) => Object.entries(stats).map(([k, v]) => `+${show(k, v)} ${NAMES[k]}`).join(', ');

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
  show(battle, { uid, editable, news }) {
    if (this.isOpen) return Promise.resolve();
    Object.assign(this, { battle, editable, news });
    this.heroes = HEROES.map((id) => battle.units.find((u) => u.id === id));
    this.hero = this.heroes.find((u) => u.uid === uid) ?? this.hero ?? this.heroes[0];
    if (!this.heroes.includes(this.hero)) [this.hero] = this.heroes;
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
        face, el('span', {}, el('b', { textContent: h.name }), el('small', { textContent: h.hp > 0 ? `${h.hp} / ${h.maxHp}` : 'Fallen' })));
      b.dataset.key = `tab-${h.id}`;
      b.setAttribute('aria-pressed', h === u);
      return b;
    });
    const close = el('button', { type: 'button', className: 'main', textContent: news ? 'Carry on' : 'Back to the battle', onclick: () => this.root.close() });
    this.root.replaceChildren(
      el('header', {},
        el('div', {}, el('h1', { textContent: news ? 'Victory' : 'Party' }), el('p', { textContent: news ? news : `${battle.merit} merit to spend. Beating a demon camp earns ${MERIT_PER_CAMP}, and all five heroes share it.` })),
        close),
      el('nav', {}, ...tabs),
      el('div', { className: 'sheet' },
        el('h2', {}, u.name, el('small', { textContent: u.role })), this.stats(u),
        el('h3', { textContent: 'Items' }), ...this.items(u),
        editable ? null : el('p', { className: 'quiet', textContent: 'You can change items and skills on your turn or while exploring.' }),
        el('h3', { textContent: 'Abilities' }), this.abilities(u)),
      this.web(u),
    );
    this.root.querySelector('.sheet').scrollTop = scroll;
    if (focus) this.root.querySelector(`[data-key="${focus}"]`)?.focus({ preventScroll: true });
  }

  stats(u) {
    return el('table', {}, el('tbody', {}, ...STATS.map(([k, name, what]) => {
      const total = k === 'hp' ? u.maxHp : u[k];
      const from = [[this.battle.fromItems(u, k), 'items'], [this.battle.fromSkills(u, k), 'skills'], [k === 'hp' ? u.peaches * FINDS.peach.amount : 0, 'peaches']].filter(([v]) => v).map(([v, w]) => `+${show(k, v)} ${w}`).join(', ');
      return el('tr', {}, el('th', { scope: 'row', textContent: name }), el('td', { className: 'number', textContent: show(k, total) }),
        el('td', {}, what, from ? el('em', { textContent: ` (${from})` }) : null));
    })));
  }

  items(u) {
    const line = (slot, item, control, stats = ITEMS[item]?.stats) => el('div', { className: 'item' },
      el('small', { textContent: slot }),
      control ?? el('b', { textContent: ITEMS[item].name }),
      el('span', {}, item ? el('strong', { textContent: bonus(stats) }) : 'Nothing worn', item ? ` ${ITEMS[item].desc}` : ''));
    const treasure = (slot) => {
      const worn = u.treasures[slot];
      const pick = el('select', { disabled: !this.editable, onchange: () => this.change(() => this.battle.equip(u, slot, pick.value || null)) });
      pick.setAttribute('aria-label', `Treasure ${slot + 1}`);
      pick.dataset.key = `slot-${slot}`;
      for (const id of [worn, ...this.battle.bag].filter(Boolean)) {
        pick.append(el('option', { value: id, textContent: `${ITEMS[id].name} (${bonus(ITEMS[id].stats)})` }));
      }
      pick.append(el('option', { value: '', textContent: worn ? 'Take off' : 'Empty' }));
      pick.value = worn ?? '';
      return line(`Treasure ${slot + 1}`, worn, pick);
    };
    const bag = this.battle.bag.map((i) => `${ITEMS[i].name} (${bonus(ITEMS[i].stats)})`).join(', ');
    return [line(u.forged ? `Weapon, with ${u.forged} star iron` : 'Weapon', u.weapon, null, this.battle.weaponStats(u)), treasure(0), treasure(1),
      el('p', { className: 'quiet', textContent: bag ? `In the shared bag: ${bag}.` : 'The shared bag is empty. Open chests and beat demon camps to find treasures.' })];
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
    return el('div', { className: 'webbox' }, svg, info);
  }

  abilities(u) {
    return el('ul', {}, ...u.abilities.map((id) => {
      const a = this.battle.ability(u, id);
      return el('li', {}, el('b', { textContent: a.name }), ` ${headline(this.battle, u, id)}, ${whom(a)}, ${reach(a)}. `.replace(/, ([A-Z])/g, (_, c) => `, ${c.toLowerCase()}`),
        el('span', { textContent: `${a.desc} ${a.cooldown ? `Recovers in ${turns(a.cooldown)}.` : 'Every turn.'}` }));
    }));
  }
}
