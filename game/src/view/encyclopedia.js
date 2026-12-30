// The encyclopedia: everything the party can collect, with a tab for each kind of thing.
// What something does is a secret until the party has found it: before that there is a name, a rarity and a shadow.
// Styles are in game/encyclopedia.css.
import { ABILITIES, HEROES, POTIONS, SCROLLS, SCROLL_CHANCE, UNITS, WONDERS, suits } from '../rules/data.js';
import { ITEMS as GEAR, RARITY, SLOTS } from '../rules/gear.js';
import { drawing, picture, priceTag } from './gear.js';
import { $, el } from './hud.js';
import { tabRow } from './tabs.js';

// Consumables that help a hero are the potions. The rest are used on demons.
const isPotion = (id) => ABILITIES[id].target === 'ally';
const consumable = (id) => [id, { rarity: ABILITIES[id].rarity, group: ABILITIES[id].wonder ? 'wonder' : isPotion(id) ? 'potion' : 'thrown', name: ABILITIES[id].name, does: `${ABILITIES[id].desc} Takes the place of an attack.`, use: ABILITIES[id].use }];
// Which scrolls are cursed only shows once they are found, so they aren't listed apart.
const scroll = ([id, s]) => [id, { ...s, group: 'scroll',
  does: `${Math.round(SCROLL_CHANCE[s.rarity] * 100)}% chance of +${s.amount} to a weapon's Strength or Magic, for good. If it fails, only the scroll is lost.` }];

// groups: the headings inside a tab, in order. filters: what can narrow it down, besides the search and found or not.
const TABS = {
  equipment: { name: 'Equipment', about: 'Worn by the heroes. Each piece does more for one class.',
    groups: Object.fromEntries(Object.values(SLOTS).map((s) => [s.takes, s.name])), filters: ['group', 'role', 'rarity'],
    entries: Object.fromEntries(Object.entries(GEAR).map(([id, i]) => [id, { ...i, group: i.slot }])) },
  potions: { name: 'Potions', about: 'Food and drink that heals or strengthens a hero. Each is used once.',
    groups: { potion: 'Potions' }, filters: ['rarity'], entries: Object.fromEntries(POTIONS.filter(isPotion).map(consumable)) },
  consumables: { name: 'Consumables', about: 'Used on demons to poison them, slow them or hold them still. Each is used once.',
    groups: { thrown: 'Consumables' }, filters: ['rarity'], entries: Object.fromEntries(POTIONS.filter((id) => !isPotion(id)).map(consumable)) },
  scrolls: { name: 'Scrolls', about: 'Read over a weapon between fights to make it stronger, if they work.',
    groups: { scroll: 'Weapon scrolls' }, filters: ['rarity'], entries: Object.fromEntries(Object.entries(SCROLLS).map(scroll)) },
  treasures: { name: 'Treasures', about: 'Wonders that can turn a battle. There is one of each, and it is gone once used.',
    groups: { wonder: 'Treasures' }, filters: ['rarity'], entries: Object.fromEntries(WONDERS.map(consumable)) },
};
const NAMES = Object.fromEntries(Object.entries(TABS).map(([id, t]) => [id, t.name]));
const ALL = Object.values(TABS).flatMap((t) => Object.keys(t.entries));
const CLASSES = HEROES.map((id) => [UNITS[id].role, `${UNITS[id].role} (${UNITS[id].name})`]);
const RANK = Object.keys(RARITY);

export class Encyclopedia {
  constructor() {
    this.root = $('#encyclopedia');
    this.root.dataset.theme = 'tripitaka'; // the one who reads
    this.tab = 'equipment';
    this.want = { group: '', role: '', rarity: '', where: '', words: '' };
  }

  get isOpen() {
    return this.root.open;
  }

  open(battle) {
    if (this.isOpen) return;
    this.battle = battle;
    const search = el('input', { type: 'search', placeholder: 'Search every tab', ariaLabel: 'Search every tab by name or effect', value: this.want.words });
    search.oninput = () => { this.want.words = search.value; this.list(); };
    this.tabs = el('div', { className: 'top' });
    this.filters = el('nav', { ariaLabel: 'Filters' });
    this.about = el('p', { className: 'about' });
    this.cards = el('div', { className: 'cards', id: 'encyclopedia-panel' });
    this.cards.setAttribute('role', 'tabpanel');
    this.root.replaceChildren(
      el('header', {},
        el('div', {}, el('h1', { textContent: 'Encyclopedia' }), el('p', { textContent: `You have found ${ALL.filter((id) => this.met(id)).length} of ${ALL.length}.` })),
        search,
        el('button', { type: 'button', className: 'main', textContent: 'Close', onclick: () => this.root.close() })),
      this.tabs, this.filters, this.cards);
    this.show(this.tab);
    this.root.showModal();
    this.cards.scrollTop = 0;
  }

  show(tab) {
    this.tab = tab;
    const { filters, groups, entries } = TABS[tab];
    const pick = (name, all, options) => {
      const s = el('select', { ariaLabel: all, onchange: () => { this.want[name] = s.value; this.list(); } },
        el('option', { value: '', textContent: all }), ...options.map(([value, text]) => el('option', { value, textContent: text })));
      s.value = this.want[name];
      return s;
    };
    const picks = {
      group: () => pick('group', 'Every slot', Object.entries(groups)),
      role: () => pick('role', 'Every class', CLASSES),
      rarity: () => pick('rarity', 'Every rarity', RANK.map((r) => [r, RARITY[r].name])),
    };
    this.about.textContent = TABS[tab].about;
    this.filters.replaceChildren(this.about, ...filters.map((f) => picks[f]()), pick('where', 'Found or not', [['found', 'Found'], ['lost', 'Not found yet']]));
    this.cards.setAttribute('aria-labelledby', `encyclopedia-${tab}`);
    this.list();
    this.cards.scrollTop = 0;
  }

  // Who has something, or null when nobody has it now.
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

  // The entries of a tab that match the search. Searching mustn't give away what a hidden one does.
  matches(tab) {
    const text = this.want.words.trim().toLowerCase();
    return Object.entries(TABS[tab].entries).filter(([id, i]) => !text
      || (this.met(id) ? [i.name, i.does, i.bonus, i.curse && `cursed ${i.curse.words}`, i.use, i.desc] : [i.name]).join(' ').toLowerCase().includes(text)).map(([id]) => id);
  }

  list() {
    const { groups, filters, entries } = TABS[this.tab];
    const { where, words } = this.want;
    // While searching, each tab says how many of its entries match.
    const badges = words.trim() ? Object.fromEntries(Object.keys(TABS).map((t) => [t, [this.matches(t).length, 'found by the search']])) : {};
    this.tabs.replaceChildren(tabRow('encyclopedia', NAMES, this.tab, (id) => this.show(id), badges));
    const shown = this.matches(this.tab).filter((id) => {
      const met = this.met(id);
      // Who a hidden item is for is a secret too.
      return filters.every((f) => !this.want[f] || (entries[id][f] === this.want[f] && (f !== 'role' || met))) && (!where || (where === 'found') === met);
    });
    const sections = Object.entries(groups).map(([group, name]) => {
      const all = Object.keys(entries).filter((id) => entries[id].group === group);
      const ids = shown.filter((id) => entries[id].group === group)
        .sort((a, b) => RANK.indexOf(entries[b].rarity) - RANK.indexOf(entries[a].rarity) || entries[a].name.localeCompare(entries[b].name));
      return ids.length ? el('section', {}, el('h2', {}, name, el('small', { textContent: `${all.filter((id) => this.met(id)).length} of ${all.length} found` })), el('ul', {}, ...ids.map((id) => this.card(id, entries[id])))) : null;
    }).filter(Boolean);
    this.cards.replaceChildren(...(sections.length ? sections : [el('p', { className: 'none', textContent: 'Nothing here matches. Try another tab, or fewer filters.' })]));
  }

  card(id, i) {
    const holder = this.holder(id);
    const met = this.met(id);
    const title = [el('b', { textContent: i.name }), i.rarity ? el('small', { textContent: RARITY[i.rarity].name }) : null];
    const art = GEAR[id] ? drawing(null, id) : picture(id);
    if (!met) return el('li', { className: `${i.rarity ?? 'common'} hidden` }, art, el('div', {}, ...title, el('p', { className: 'lost', textContent: 'Not found yet' })));
    return el('li', { className: i.rarity ?? 'common' }, art, el('div', {},
      ...title,
      el('p', { textContent: i.does }),
      i.curse ? el('p', { className: 'curse', textContent: `Curse if it works: ${i.curse.words}.` }) : null,
      i.bonus ? el('p', { className: 'bonus', textContent: `Bonus for ${suits(i.role)}: ${i.bonus}` }) : null,
      i.use ? el('p', { textContent: `Use it when: ${i.use}` }) : el('q', { textContent: i.desc }),
      el('p', {}, priceTag(id)),
      el('p', { className: holder ? 'have' : 'lost', textContent: holder ?? (ABILITIES[id]?.wonder ? 'Used up' : 'None in the bag') })));
  }
}
