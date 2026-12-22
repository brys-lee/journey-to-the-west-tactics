// The party page: each hero's stats, items, skill tree and abilities.
import { FINDS, HEROES, ITEMS, SKILLS } from '../rules/data.js';
import { drawFace } from './assets.js';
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
      const face = el('canvas', { width: 48, height: 48 });
      drawFace(this.board, face, h.art);
      const b = el('button', { type: 'button', onclick: () => { this.hero = h; this.render(); } },
        face, el('span', {}, el('b', { textContent: h.name }), el('small', { textContent: h.hp > 0 ? `${h.hp} / ${h.maxHp}` : 'Fallen' })));
      b.dataset.key = `tab-${h.id}`;
      b.setAttribute('aria-pressed', h === u);
      return b;
    });
    const close = el('button', { type: 'button', className: 'main', textContent: news ? 'On to the next wave' : 'Back to the battle', onclick: () => this.root.close() });
    this.root.replaceChildren(
      el('header', {},
        el('div', {}, el('h1', { textContent: news ? 'Wave beaten' : 'Party' }), el('p', { textContent: news ? news.replace('Wave beaten. ', '') : `${battle.merit} merit to spend. Each skill costs 1, and beating a wave earns 3.` })),
        close),
      el('nav', {}, ...tabs),
      el('div', { className: 'sheet' },
        el('section', {}, el('h2', {}, u.name, el('small', { textContent: u.role })), this.stats(u), el('h3', { textContent: 'Items' }), ...this.items(u)),
        el('section', {}, el('h3', { textContent: `Skill tree: ${battle.merit} merit to spend` }), this.tree(u),
          editable ? null : el('p', { className: 'quiet', textContent: 'You can change items and skills when it is your turn.' }),
          el('h3', { textContent: 'Abilities' }), this.abilities(u))),
    );
    this.root.querySelector('.sheet').scrollTop = scroll;
    if (focus) this.root.querySelector(`[data-key="${focus}"]`)?.focus();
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
      el('p', { className: 'quiet', textContent: bag ? `In the shared bag: ${bag}.` : 'The shared bag is empty. Open chests and beat waves to find treasures.' })];
  }

  tree(u) {
    return el('div', { className: 'tree' }, ...SKILLS[u.id].map((path) => el('div', {},
      el('h4', { textContent: path.name }),
      ...path.skills.map((s) => {
        const known = u.skills.has(s.id);
        const open = this.battle.canLearn(u, s.id);
        const i = path.skills.indexOf(s);
        const state = known ? 'Learned' : open ? 'Learn for 1 merit' : i && !u.skills.has(path.skills[i - 1].id) ? `Needs ${path.skills[i - 1].name}` : 'Needs merit';
        const b = el('button', { type: 'button', className: known ? 'known' : open ? 'open' : '', onclick: () => {
          if (this.editable && this.battle.canLearn(u, s.id)) this.change(() => this.battle.learn(u, s.id));
        } }, el('b', { textContent: s.name }), el('span', { textContent: s.desc }), el('small', { textContent: state }));
        b.dataset.key = s.id;
        b.setAttribute('aria-disabled', !this.editable || !open);
        return b;
      }))));
  }

  abilities(u) {
    return el('ul', {}, ...u.abilities.map((id) => {
      const a = this.battle.ability(u, id);
      return el('li', {}, el('b', { textContent: a.name }), ` ${headline(this.battle, u, id)}, ${whom(a)}, ${reach(a)}. `.replace(/, ([A-Z])/g, (_, c) => `, ${c.toLowerCase()}`),
        el('span', { textContent: `${a.desc} ${a.cooldown ? `Recovers in ${turns(a.cooldown)}.` : 'Every turn.'}` }));
    }));
  }
}
