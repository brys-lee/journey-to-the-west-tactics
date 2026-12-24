// The panel at the end of a fight: the experience each hero earned, the gold, and everything that was found.
// It fills up by itself. A click or a key shows the end result at once. Styles are in game/rewards.css.
import { ABILITIES, SCROLLS, SCROLL_CHANCE, suits, toNextLevel } from '../rules/data.js';
import { ITEMS, RARITY } from '../rules/gear.js';
import { drawFace } from './assets.js';
import { drawing, picture } from './gear.js';
import { $, el } from './hud.js';
import { themeOf } from './themes.js';

const FROM = { camp: 'Guarded by the camp', draw: 'Left behind', prize: 'Random reward', pouch: 'From a pouch', chest: 'From a chest' };
const FILL = 1100; // milliseconds for the bars and the gold
const FLIP = 280; // between one find and the next

// How far along a hero is after part of what they earned.
function along({ level, xp }, earned) {
  xp += earned;
  while (xp >= toNextLevel(level)) xp -= toNextLevel(level++);
  return { level, share: xp / toNextLevel(level) };
}

function describe({ find, item }) {
  if (item) {
    const { name, rarity, does, role, bonus } = ITEMS[item];
    return { name, rarity, art: drawing(null, item), text: does, more: bonus && `Bonus for ${suits(role)}: ${bonus}` };
  }
  const s = SCROLLS[find];
  if (s) return { name: s.name, rarity: s.rarity, art: picture(find), text: `${Math.round(SCROLL_CHANCE[s.rarity] * 100)}% chance of +${s.amount} to a weapon.`, curse: s.curse && `Curse: ${s.curse.words}.` };
  const { name, rarity, desc } = ABILITIES[find];
  return { name, rarity, art: picture(find), text: desc };
}

export class Rewards {
  constructor(board, sound) {
    this.board = board;
    this.sound = sound;
    this.root = $('#rewards');
  }

  get isOpen() {
    return this.root.open;
  }

  // Resolves when the panel is closed, with 'party' if the player wants to go to the party page.
  show(battle, camp, { heroes, gold, total, finds }) {
    const { root } = this;
    const rows = heroes.map((h) => this.hero(battle.unit(h.uid), h));
    const purse = el('b');
    const sum = el('span');
    const tiles = finds.map((f) => this.tile(f));
    const close = (value) => () => root.close(value);
    const go = el('button', { type: 'button', className: 'main', textContent: 'Carry on', onclick: close('') });
    root.returnValue = '';
    root.replaceChildren(
      el('header', {}, el('h1', { textContent: 'Camp cleared' }), el('p', { textContent: camp.name })),
      el('ul', { className: 'heroes', ariaLabel: 'Experience' }, ...rows.map((r) => r.node)),
      el('p', { className: 'gold' }, purse, sum),
      el('ul', { className: 'finds', ariaLabel: 'Found' }, ...tiles),
      el('footer', {}, el('button', { type: 'button', textContent: 'Open Party', onclick: close('party') }), go));

    // Everything as it stands at one moment. t: milliseconds since the panel opened.
    let shown = 0;
    let frame;
    const at = (t) => {
      const part = Math.min(1, t / FILL);
      for (const r of rows) r.at(part);
      purse.textContent = `+${Math.round(gold * part)} gold`;
      sum.textContent = `${total - gold + Math.round(gold * part)} in all`;
      const open = Math.min(tiles.length, Math.max(0, Math.floor((t - FILL) / FLIP)));
      if (open > shown && t !== Infinity) this.sound.play('chest');
      for (; shown < open; shown++) tiles[shown].classList.remove('wait');
      return part === 1 && shown === tiles.length;
    };
    let start;
    const step = (now) => {
      start ??= now;
      if (!at(now - start)) frame = requestAnimationFrame(step);
    };
    const skip = () => {
      cancelAnimationFrame(frame);
      at(Infinity);
    };
    root.onclick = skip;
    root.onkeydown = skip;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) skip();
    else {
      at(0);
      frame = requestAnimationFrame(step);
    }
    root.showModal();
    go.focus({ preventScroll: true });
    root.scrollTop = 0;
    return new Promise((done) => root.addEventListener('close', () => {
      cancelAnimationFrame(frame);
      done(root.returnValue);
    }, { once: true }));
  }

  hero(u, { amount, from, to }) {
    const face = el('canvas', { width: 160, height: 160 });
    drawFace(this.board, face, u.art, true);
    const level = el('small');
    const fill = el('i');
    const earned = el('b');
    const merit = to.level - from.level;
    const up = el('em', { textContent: merit ? `Level up! +${merit} merit` : '' });
    const node = el('li', {}, face, el('strong', { textContent: u.name }), level, el('div', { className: 'bar' }, fill), earned, up);
    node.dataset.theme = themeOf(u);
    return {
      node,
      at: (part) => {
        const now = along(from, Math.round(amount * part));
        level.textContent = `Level ${now.level}`;
        fill.style.width = `${100 * now.share}%`;
        earned.textContent = `+${Math.round(amount * part)} exp`;
        node.classList.toggle('up', now.level > from.level);
      },
    };
  }

  tile(find) {
    const { name, rarity, art, text, more, curse } = describe(find);
    return el('li', { className: `${rarity} wait${find.from === 'prize' ? ' prize' : ''}` },
      el('span', { className: 'from', textContent: FROM[find.from] }), art,
      el('b', { textContent: name }), el('small', { textContent: RARITY[rarity].name }),
      el('p', { textContent: text }), more ? el('p', { className: 'bonus', textContent: more }) : null, curse ? el('p', { className: 'curse', textContent: curse }) : null);
  }
}
