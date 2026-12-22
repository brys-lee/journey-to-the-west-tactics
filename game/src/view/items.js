// Every item in the game with what it does, whether or not the party has found it yet.
import { UNITS, HEROES } from '../rules/data.js';
import { ITEMS, RARITY, SLOTS } from '../rules/gear.js';
import { drawing } from './gear.js';
import { $, el } from './hud.js';

const KINDS = Object.fromEntries(Object.values(SLOTS).map((s) => [s.takes, s.name]));
const CLASSES = HEROES.map((id) => [UNITS[id].role, `${UNITS[id].role} (${UNITS[id].name})`]);
const RANK = Object.keys(RARITY);

export class Items {
  constructor() {
    this.root = $('#items');
    this.want = { slot: '', role: '', rarity: '', where: '', words: '' };
  }

  get isOpen() {
    return this.root.open;
  }

  open(battle) {
    if (this.isOpen) return;
    this.battle = battle;
    const pick = (name, all, options) => {
      const s = el('select', { ariaLabel: all, onchange: () => { this.want[name] = s.value; this.list(); } },
        el('option', { value: '', textContent: all }), ...options.map(([value, text]) => el('option', { value, textContent: text })));
      s.value = this.want[name];
      return s;
    };
    const search = el('input', { type: 'search', placeholder: 'Search by name or effect', ariaLabel: 'Search by name or effect', value: this.want.words });
    search.oninput = () => { this.want.words = search.value; this.list(); };
    this.count = el('p', { role: 'status' });
    this.cards = el('div', { className: 'cards' });
    this.root.replaceChildren(
      el('header', {}, el('div', {}, el('h1', { textContent: 'Items' }), this.count), el('button', { type: 'button', className: 'main', textContent: 'Close', onclick: () => this.root.close() })),
      el('nav', {}, search,
        pick('slot', 'Every slot', Object.entries(KINDS)),
        pick('role', 'Every class', CLASSES),
        pick('rarity', 'Every rarity', RANK.map((r) => [r, RARITY[r].name])),
        pick('where', 'Found or not', [['found', 'Found'], ['lost', 'Not found yet']])),
      this.cards);
    this.list();
    this.root.showModal();
    this.cards.scrollTop = 0;
  }

  // Who has an item, or null when nobody has found it.
  holder(id) {
    const by = this.battle?.units.find((u) => HEROES.includes(u.id) && Object.values(u.gear).includes(id));
    if (by) return `Worn by ${by.name}`;
    return this.battle?.bag.includes(id) ? 'In the bag' : null;
  }

  list() {
    const { slot, role, rarity, where, words } = this.want;
    const text = words.trim().toLowerCase();
    const shown = Object.keys(ITEMS).filter((id) => {
      const i = ITEMS[id];
      return (!slot || i.slot === slot) && (!role || i.role === role) && (!rarity || i.rarity === rarity)
        && (!where || (where === 'found') === !!this.holder(id))
        && (!text || [i.name, i.does, i.bonus, i.desc].join(' ').toLowerCase().includes(text));
    });
    this.count.textContent = `${shown.length} of ${Object.keys(ITEMS).length} items`;
    const groups = Object.entries(KINDS).map(([kind, name]) => {
      const ids = shown.filter((id) => ITEMS[id].slot === kind).sort((a, b) => RANK.indexOf(ITEMS[b].rarity) - RANK.indexOf(ITEMS[a].rarity) || ITEMS[a].name.localeCompare(ITEMS[b].name));
      return ids.length ? el('section', {}, el('h2', {}, name, el('small', { textContent: ids.length })), el('ul', {}, ...ids.map((id) => this.card(id)))) : null;
    }).filter(Boolean);
    this.cards.replaceChildren(...(groups.length ? groups : [el('p', { textContent: 'No item matches. Try fewer filters.' })]));
  }

  card(id) {
    const i = ITEMS[id];
    const holder = this.holder(id);
    return el('li', { className: i.rarity }, drawing(null, id), el('div', {},
      el('b', { textContent: i.name }), el('small', { textContent: RARITY[i.rarity].name }),
      el('p', { textContent: i.does }),
      i.bonus ? el('p', { className: 'bonus', textContent: `${i.role} bonus: ${i.bonus}` }) : null,
      el('q', { textContent: i.desc }),
      el('p', { className: holder ? 'have' : 'lost', textContent: holder ?? 'Not found yet' })));
  }
}
