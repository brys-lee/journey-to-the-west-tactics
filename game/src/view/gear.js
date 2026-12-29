// The gear on the party page: a hero's slots laid out like a body, what fits the one that is picked, and the shared bag.
import { SCROLLS, heroFor, inflictWords, suits } from '../rules/data.js';
import { ITEMS, RARITY, SLOTS } from '../rules/gear.js';
import { price } from '../rules/prices.js';
import { shape } from './web.js';
import { el } from './hud.js';

// Filled shapes in a 48 x 48 box. The second of each pair is drawn over the first, in a lighter tone.
const PICTURES = {
  golden_staff: ['M8 44L4 40 38 6l4 4z', 'M4 40l4 4 6-6-4-4zM34 10l4 4 6-6-4-4z'],
  nine_ring_staff: ['M22 46V18h4v28z', 'M24 2a10 10 0 100 20 10 10 0 000-20zm0 4a6 6 0 110 12 6 6 0 010-12zM12 20a4 4 0 104 4M36 20a4 4 0 11-4 4'],
  nine_tooth_rake: ['M22 46V12h4v34z', 'M6 8h36v5H6zM7 13h3v9l-1.500 3L7 22zM15 13h3v9l-1.500 3L15 22zM30 13h3v9l-1.500 3L30 22zM38 13h3v9l-1.500 3L38 22z'],
  dragon_pearl: ['M24 6a18 18 0 100 36 18 18 0 000-36z', 'M17 12a11 11 0 00-6 11c4-7 8-9 14-10-2-2-5-2-8-1zM30 34c4-2 6-5 6-9-3 4-6 6-10 7z'],
  crescent_spade: ['M22 40V16h4v24z', 'M10 3c0 18 28 18 28 0 3 24-31 24-28 0zM17 38h14l3 8H14z'],
  offhand: ['M20 34h8v12h-8zM12 30h24v4H12z', 'M24 2l6 8v20H18V10z'],
  helmet: ['M8 30C8 12 14 6 24 6s16 6 16 24v10H30V28H18v12H8z', 'M22 2h4v22h-4zM8 26h32v4H8z'],
  amulet: ['M8 4c0 18 8 24 16 26 8-2 16-8 16-26h-3c0 14-6 20-13 22C17 24 11 18 11 4z', 'M24 26l8 9-8 10-8-10z'],
  shoulders: ['M4 32C4 14 16 10 22 12v22zM44 32c0-18-12-22-18-20v22z', 'M4 32l18-6v5L6 38zM44 32l-18-6v5l16 7zM8 22l14-5v4L6 27zM40 22l-14-5v4l16 6z'],
  body: ['M12 6l8 4h8l8-4 8 8-6 8v22H10V22l-6-8z', 'M22 10h4v34h-4zM10 34h28v4H10zM13 18h8v8h-8zM27 18h8v8h-8z'],
  gloves: ['M12 24V10h4v-5h5v-2h5v2h5v5h4v20l-4 6H16l-9-10 3-4z', 'M13 34h20v11H13zM20 6h1.500v14H20zM26 6h1.500v14H26zM31 10h1.500v10H31z'],
  belt: ['M2 17h44v14H2z', 'M16 13h16v22H16zM21 18v12h6V18z'],
  leggings: ['M12 4h24l3 40H27l-3-24-3 24H9z', 'M12 4h24l.5 5h-25zM10 28h10v5H10zM28 28h10v5H28z'],
  boots: ['M14 4h14v22c4 4 14 6 15 16H14z', 'M12 40h32v5H12zM13 8h16v4H13z'],
  ring: ['M24 14a15 15 0 100 30 15 15 0 000-30zm0 5a10 10 0 110 20 10 10 0 010-20z', 'M17 9l4-6h6l4 6-7 9z'],
  life: ['M19 4h10v10c8 4 11 9 11 16 0 9-6 14-16 14S8 39 8 30c0-7 3-12 11-16z', 'M12 29c4-3 8 3 12 0s8-3 12 0c0 7-4 11-12 11s-12-4-12-11zM18 2h12v5H18z'],
  charm: ['M12 10h24v34H12z', 'M22 2h4v10h-4zM17 16h14v3H17zM22 16h4v22h-4zM17 25h14v3H17zM18 34h12v3H18z'],
};
PICTURES.spirit = PICTURES.life;
PICTURES.iron_buckler = PICTURES.river_shield = ['M24 3l18 6c0 18-6 30-18 36C12 39 6 27 6 9z', 'M24 9l12 4c0 12-4 20-12 25z'];
PICTURES.scholars_fan = PICTURES.banana_fan = ['M24 44L3 18C14 4 34 4 45 18z', 'M23 40L8 18l4-3 12 25zM24 40l-3-27h6zM25 40l15-22-4-3-12 25z'];
PICTURES.thunder_drum = ['M8 12h32v24H8z', 'M6 8h36v6H6zM6 34h36v6H6zM12 18l6 6-6 6zM36 18l-6 6 6 6z'];
PICTURES.prayer_bell = ['M20 4h8v6c8 4 9 14 12 26H8c3-12 4-22 12-26z', 'M6 34h36v5H6zM21 39h6v6h-6z'];
PICTURES.twin_staff = PICTURES.golden_staff;
const EMPTY = 'empty';

// The picture of an item, or of an empty slot.
export function drawing(slot, id) {
  const [under, over] = PICTURES[id] ?? PICTURES[ITEMS[id]?.slot ?? SLOTS[slot].takes];
  const plain = shape('svg', { viewBox: '0 0 48 48', 'aria-hidden': 'true' },
    shape('path', { d: under, class: 'under', 'fill-rule': 'evenodd' }), shape('path', { d: over, class: 'over', 'fill-rule': 'evenodd' }));
  if (!id) return plain;
  // The item's own picture, or the plain shape for one that isn't drawn yet.
  const img = el('img', { src: `art/items/${id}.png`, alt: '' });
  img.onerror = () => img.replaceWith(plain);
  return img;
}

// Potions and scrolls: their own picture, or a plain coloured gourd or scroll until one is drawn.
const TINTS = {
  red_elixir: '#d8433b', golden_elixir: '#f0c040', jade_seal: '#4e9a76', ginseng_fruit: '#f0a08a', purple_gourd: '#8a4fb0', purple_bells: '#a860c8', sleep_insects: '#b9a6e8', peach: '#f0a08a', tea: '#8fc27a', tiger_wine: '#e39a35', turtle_soup: '#4f8f86', incense: '#a58bd6', viper_jar: '#8bbf3f', mud_jar: '#8a6a48',
  common_scroll: '#b9b4c4', uncommon_scroll: '#7cc88a', rare_scroll: '#6fa8ee', epic_scroll: '#bd8cf5', heavenly_scroll: '#f3c654',
  blood_scroll: '#a82f3a', gate_scroll: '#a82f3a', mountain_scroll: '#a82f3a', ghost_scroll: '#a82f3a', bone_scroll: '#a82f3a',
  sting_scroll: '#90b058', sands_scroll: '#d8bc74', silk_scroll: '#e8e4f0', wind_scroll: '#f0b48c', hoop_scroll: '#f3c654',
};
const GOURD = ['M21 6h6v7c0 3 6 4 6 10 0 3-2 4-2 6 5 3 7 7 5 11-2 3-6 4-12 4s-10-1-12-4c-2-4 0-8 5-11 0-2-2-3-2-6 0-6 6-7 6-10z', 'M20 4h8v4h-8zM17 28h14v2H17z'];
const SCROLL = ['M10 10h28v28H10z', 'M7 7h34v5H7zM7 36h34v5H7zM16 18h16v2H16zM16 23h16v2H16zM16 28h10v2H16z'];
const undrawn = new Set(); // so that a missing picture is looked for only once
export function picture(id) {
  const [under, over] = SCROLLS[id] ? SCROLL : GOURD;
  const plain = shape('svg', { viewBox: '0 0 48 48', 'aria-hidden': 'true', class: 'bottle' }, shape('path', { d: under, fill: TINTS[id] }), shape('path', { d: over, fill: '#1b1826' }));
  if (undrawn.has(id)) return plain;
  const img = el('img', { src: `art/finds/${id === 'red_elixir' ? 'elixir' : id}.png`, alt: '' });
  img.onerror = () => {
    undrawn.add(id);
    img.replaceWith(plain);
  };
  return img;
}

// What something costs, and what selling it brings.
export function priceTag(id) {
  const { buy, sell } = price(id);
  return el('span', { className: 'price', textContent: `Buy ${buy}, sell ${sell}`, title: 'Gold. The tavern that buys and sells is still to come' });
}

const fits = (battle, slot) => (SLOTS[slot].fixed ? [] : battle.bag.filter((id) => ITEMS[id].slot === SLOTS[slot].takes));

// The part of an item that only one hero gets, in that hero's colour.
function bonus(i, u) {
  const line = el('span', { className: `bonus${i.role === u.role ? ' yours' : ''}`, textContent: `Bonus for ${suits(i.role)}: ${i.bonus}` });
  line.dataset.theme = heroFor(i.role);
  return line;
}

// What an item does, and the bonus its own hero gets.
function words(battle, u, id) {
  const i = ITEMS[id];
  const forged = id === u.gear.weapon && u.forged ? ` From scrolls: ${Object.entries(battle.weaponStats(u)).map(([k, v]) => `+${v - i.base.stats[k]} ${k === 'str' ? 'Strength' : 'Magic'}`)}.` : '';
  return [
    el('span', { className: 'does', textContent: i.does + forged }),
    ...(id === u.gear.weapon ? battle.inflicts(u) : []).map((e) => el('span', { className: 'does', textContent: `${inflictWords(e)}.` })),
    ...(id === u.gear.weapon ? battle.curses(u) : []).map((c) => el('span', { className: 'curse', textContent: `Curse: ${c.words}` })),
    i.bonus && bonus(i, u),
  ];
}

// A hero's slots, with how many things in the bag would fit each one and haven't been worn yet.
export function drawSlots(battle, u, picked, pick) {
  return el('div', { className: 'gear' }, ...Object.entries(SLOTS).map(([slot, { name }]) => {
    const id = u.gear[slot];
    const more = fits(battle, slot).filter((x) => !battle.tried.includes(x)).length;
    const b = el('button', { type: 'button', className: `slot ${id ? ITEMS[id].rarity : EMPTY} for-${SLOTS[slot].takes}`, onclick: () => pick(slot) },
      drawing(slot, id), el('span', { textContent: id ? ITEMS[id].name : name }), more ? el('i', { textContent: more, title: `${more} in the bag, not worn yet` }) : null);
    b.style.gridArea = slot;
    b.dataset.key = `slot-${slot}`;
    b.setAttribute('aria-pressed', slot === picked);
    b.setAttribute('aria-label', `${name}: ${id ? ITEMS[id].name : 'empty'}${more ? `, ${more} in the bag, not worn yet` : ''}`);
    return b;
  }));
}

// One item, with what it does. kind: the slot it goes in, where that isn't plain already. changes: what wearing it would do to the stats.
function row(battle, u, id, { found = [], kind, changes, action }) {
  const i = ITEMS[id];
  const small = [RARITY[i.rarity].name, kind, found.includes(id) && 'just found'].filter(Boolean).join(', ');
  return el('div', { className: `item ${i.rarity}` }, drawing(null, id),
    el('div', {}, el('b', { textContent: i.name }), el('small', { textContent: small }), ...words(battle, u, id), changes, el('q', { textContent: i.desc }), priceTag(id)), action);
}

function button(text, key, disabled, onclick) {
  const b = el('button', { type: 'button', textContent: text, disabled, onclick });
  b.dataset.key = key;
  return b;
}

// What this hero's class can use comes first, then the rarest.
const RANK = Object.keys(RARITY);
const sorted = (ids, u) => ids.toSorted((a, b) => (ITEMS[b].role === u.role) - (ITEMS[a].role === u.role) || RANK.indexOf(ITEMS[b].rarity) - RANK.indexOf(ITEMS[a].rarity));

// What is worn in one slot, and everything in the bag that could go there. changes(item) draws what it would do to the stats.
export function drawPick(battle, u, { editable, slot, found, changes, wear }) {
  const { name, fixed } = SLOTS[slot];
  const worn = u.gear[slot];
  const bag = sorted(fits(battle, slot), u);
  return [
    el('h3', { textContent: name }),
    worn ? row(battle, u, worn, { action: fixed ? null : button('Take off', 'take-off', !editable, () => wear(slot, null)) }) : el('p', { className: 'quiet', textContent: 'Nothing worn here.' }),
    fixed ? el('p', { className: 'quiet', textContent: 'Every hero keeps their own weapon. Scrolls make it stronger or give its hits an effect.' }) : null,
    bag.length ? el('h4', { textContent: 'In the bag' }) : null,
    ...bag.map((id) => row(battle, u, id, { found, changes: changes(id), action: button(worn ? 'Swap' : 'Wear', `wear-${id}`, !editable, () => wear(slot, id)) })),
    !bag.length && !fixed ? el('p', { className: 'quiet', textContent: 'Nothing in the bag fits here. Open chests and beat demon camps to find more.' }) : null,
  ];
}

// Where an item would go: an empty slot of its kind, or else the first one.
export function slotFor(u, id) {
  const all = Object.keys(SLOTS).filter((s) => SLOTS[s].takes === ITEMS[id].slot);
  return all.find((s) => !u.gear[s]) ?? all[0];
}

// All the gear nobody is wearing. It goes straight on if its slot is empty; otherwise it is compared with what is worn.
export function drawBag(battle, u, { editable, found = [], changes, wear, compare }) {
  if (!battle.bag.length) return [el('p', { className: 'quiet', textContent: 'The bag is empty. Open chests and beat demon camps to find more.' })];
  const fresh = (id) => found.includes(id);
  const ids = sorted(battle.bag, u);
  return [
    el('p', { className: 'quiet', textContent: `Shared by all five. What suits ${u.name} best comes first.` }),
    ...[...ids.filter(fresh), ...ids.filter((id) => !fresh(id))].map((id) => {
      const slot = slotFor(u, id);
      return row(battle, u, id, {
        found, kind: SLOTS[slot].name, changes: changes(id),
        action: u.gear[slot] ? button('Compare', `compare-${id}`, false, () => compare(slot)) : button('Wear', `wear-${id}`, !editable, () => wear(slot, id)),
      });
    }),
  ];
}

// The slot to start on: one that something new fits, or else the weapon.
export function firstSlot(battle, u, found = []) {
  const open = Object.keys(SLOTS).filter((s) => fits(battle, s).length);
  return open.find((s) => found.some((id) => ITEMS[id].slot === SLOTS[s].takes)) ?? open.find((s) => !u.gear[s]) ?? open[0] ?? 'weapon';
}
