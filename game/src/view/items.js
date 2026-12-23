// Every item in the game. What one does is a secret until the party has found it: before that there is a name, a rarity and a shadow.
import { ABILITIES, HEROES, POTIONS, SCROLLS, SCROLL_CHANCE, UNITS } from '../rules/data.js';
import { ITEMS as GEAR, RARITY, SLOTS } from '../rules/gear.js';
import { drawing, picture } from './gear.js';
import { $, el } from './hud.js';

const KINDS = { ...Object.fromEntries(Object.values(SLOTS).map((s) => [s.takes, s.name])), potion: 'Consumable', scroll: 'Scroll' };
// Consumables and scrolls are listed beside the gear. They suit every class alike.
const ITEMS = {
  ...GEAR,
  ...Object.fromEntries(POTIONS.map((id) => [id, { slot: 'potion', name: ABILITIES[id].name, does: `${ABILITIES[id].desc} Takes the place of an attack.`, desc: ABILITIES[id].use }])),
  ...Object.fromEntries(Object.entries(SCROLLS).map(([id, s]) => [id, { ...s, slot: 'scroll', does: `${Math.round(SCROLL_CHANCE[s.rarity] * 100)}% chance of +${s.amount} to a weapon's Strength or Magic, for good. If it fails, only the scroll is lost.` }])),
};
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
    if (!GEAR[id]) return this.battle?.pack[id] > 0 ? `${this.battle.pack[id]} in the bag` : null;
    const by = this.battle?.units.find((u) => HEROES.includes(u.id) && Object.values(u.gear).includes(id));
    if (by) return `Worn by ${by.name}`;
    return this.battle?.bag.includes(id) ? 'In the bag' : null;
  }

  // Whether the party has ever had it. A consumable or scroll that is used up stays known.
  met(id) {
    return GEAR[id] ? !!this.holder(id) : !!this.battle && id in this.battle.pack;
  }

  list() {
    const { slot, role, rarity, where, words } = this.want;
    const text = words.trim().toLowerCase();
    const shown = Object.keys(ITEMS).filter((id) => {
      const i = ITEMS[id];
      const met = this.met(id);
      // Searching mustn't give away what a hidden item does, or who it is for.
      return (!slot || i.slot === slot) && (!role || (met && i.role === role)) && (!rarity || i.rarity === rarity)
        && (!where || (where === 'found') === met)
        && (!text || (met ? [i.name, i.does, i.bonus, i.curse && `cursed ${i.curse.words}`, i.desc] : [i.name]).join(' ').toLowerCase().includes(text));
    });
    this.count.textContent = `${shown.length} of ${Object.keys(ITEMS).length} items shown. You have found ${Object.keys(ITEMS).filter((id) => this.met(id)).length}.`;
    const groups = Object.entries(KINDS).map(([kind, name]) => {
      const ids = shown.filter((id) => ITEMS[id].slot === kind).sort((a, b) => RANK.indexOf(ITEMS[b].rarity) - RANK.indexOf(ITEMS[a].rarity) || ITEMS[a].name.localeCompare(ITEMS[b].name));
      return ids.length ? el('section', {}, el('h2', {}, name, el('small', { textContent: ids.length })), el('ul', {}, ...ids.map((id) => this.card(id)))) : null;
    }).filter(Boolean);
    this.cards.replaceChildren(...(groups.length ? groups : [el('p', { textContent: 'No item matches. Try fewer filters.' })]));
  }

  card(id) {
    const i = ITEMS[id];
    const holder = this.holder(id);
    const met = this.met(id);
    const title = [el('b', { textContent: i.name }), i.rarity ? el('small', { textContent: RARITY[i.rarity].name }) : null];
    const art = GEAR[id] ? drawing(null, id) : picture(id);
    if (!met) return el('li', { className: `${i.rarity ?? 'common'} hidden` }, art, el('div', {}, ...title, el('p', { className: 'lost', textContent: 'Not found yet' })));
    return el('li', { className: i.rarity ?? 'common' }, art, el('div', {},
      ...title,
      el('p', { textContent: i.does }),
      i.curse ? el('p', { className: 'curse', textContent: `Curse if it works: ${i.curse.words}.` }) : null,
      i.bonus ? el('p', { className: 'bonus', textContent: `${i.role} bonus: ${i.bonus}` }) : null,
      i.slot === 'potion' ? el('p', { textContent: `Use it when: ${i.desc}` }) : el('q', { textContent: i.desc }),
      el('p', { className: holder ? 'have' : 'lost', textContent: holder ?? 'None in the bag' })));
  }
}
