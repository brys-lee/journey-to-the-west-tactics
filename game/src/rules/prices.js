// What anything the party can carry is worth in gold. The numbers are in PRICES, in data.js.
import { ABILITIES, PRICES, SCROLLS, SELL_SHARE } from './data.js';
import { ITEMS } from './gear.js';

export function price(id) {
  const buy = ITEMS[id] ? PRICES.gear[ITEMS[id].rarity]
    : SCROLLS[id] ? PRICES[SCROLLS[id].curse ? 'cursed' : 'scroll'][SCROLLS[id].rarity]
      : ABILITIES[id].wonder ? PRICES.wonder[ABILITIES[id].rarity] : PRICES.consumable[id];
  return { buy, sell: Math.floor(buy * SELL_SHARE) };
}
