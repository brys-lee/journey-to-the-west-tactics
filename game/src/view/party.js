// The party page: a hero's equipment, what the party carries, and the hero's skill tree, each on a tab of its own.
// Stats stand beside both the equipment and the skill tree, because both change them. Styles are in game/party.css.
import { ABILITIES, ABILITY_SLOTS, FAVOUR, HEROES, POTIONS, SCROLLS, SCROLL_CHANCE, toNextLevel } from '../rules/data.js';
import { drawFace } from './assets.js';
import { SKILLS } from '../rules/skills.js';
import { ITEMS } from '../rules/gear.js';
import { drawBag, drawPick, drawSlots, firstSlot, picture, slotFor } from './gear.js';
import { themeOf } from './themes.js';
import { drawWeb, emblem, explain, kindOf, colourOf } from './web.js';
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
const TABS = { equipment: 'Equipment', inventory: 'Inventory', skills: 'Skill tree' };
const show = (k, v) => (k === 'crit' ? `${Math.round(v * 100)}%` : `${v}`);

export class Party {
  constructor(board, on) {
    this.board = board;
    this.on = on;
    this.root = $('#party');
    this.tab = 'equipment';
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
    this.unlocked = null;
    this.slot = firstSlot(battle, this.hero, found);
    // After a fight, start with what it brought. Otherwise the page opens where it was left.
    if (news) this.tab = found?.length ? 'equipment' : 'skills';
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
    // Keep the reader's place and focus when something is learned or worn, but start a new tab from the top.
    const here = `${this.tab} ${u.id}`;
    const scrollers = () => [this.root, ...this.root.querySelectorAll('.panel, .sheet')]; // which of them scrolls depends on the width
    const same = this.here === here;
    const scrolls = scrollers().map((n, i) => (same || !i ? n.scrollTop : 0));
    this.here = here;
    const focus = document.activeElement?.dataset?.key;
    const heroes = this.heroes.map((h) => {
      const face = el('canvas', { width: 128, height: 128 });
      drawFace(this.board, face, h.art, true);
      const b = el('button', { type: 'button', onclick: () => { this.hero = h; this.unlocked = null; this.render(); } },
        face, el('span', {}, el('b', { textContent: h.name }), el('small', { textContent: h.hp > 0 ? `${h.hp} / ${h.maxHp}` : 'Fallen' }), h.merit ? el('small', { className: 'merit', textContent: `${h.merit} merit` }) : null));
      b.dataset.key = `hero-${h.id}`;
      b.dataset.theme = themeOf(h);
      b.setAttribute('aria-pressed', h === u);
      return b;
    });
    const close = el('button', { type: 'button', className: 'main', textContent: news ? 'Carry on' : 'Back to the battle', onclick: () => this.root.close() });
    const panel = el('div', { id: 'party-panel', className: `panel ${this.tab}` }, ...this[this.tab](u));
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', `party-${this.tab}`);
    this.root.dataset.theme = themeOf(u);
    this.root.replaceChildren(
      el('header', {},
        el('div', {}, el('h1', { textContent: news ? 'Victory' : 'Party' }), el('p', { textContent: news ? news : `Heroes earn experience in fights. Each new level brings a merit to spend on that hero's own skills. The party has ${battle.gold} gold.` })),
        close),
      el('nav', { ariaLabel: 'Heroes' }, ...heroes),
      el('div', { className: 'top' }, el('h2', {}, u.name, el('small', { textContent: `${u.role}, level ${u.level}` })), this.tabs(u)),
      ...(editable ? [] : [el('p', { className: 'locked', textContent: 'You can change gear and skills on your turn or while exploring.' })]),
      panel,
    );
    scrollers().forEach((n, i) => { n.scrollTop = scrolls[i] ?? 0; });
    // On a phone the whole page scrolls, so a new tab goes back up to where its panel begins.
    const heroRow = this.root.querySelector('nav');
    if (!same) this.root.scrollTop = Math.min(this.root.scrollTop, heroRow.offsetTop + heroRow.offsetHeight);
    if (focus) this.root.querySelector(`[data-key="${focus}"]`)?.focus({ preventScroll: true });
  }

  tabs(u) {
    const ids = Object.keys(TABS);
    const go = (id) => {
      this.tab = id;
      this.render();
    };
    // What is waiting on each tab.
    const waiting = {
      equipment: this.found?.length ? [this.found.length, 'just found'] : null,
      skills: u.merit ? [u.merit, 'merit to spend'] : null,
    };
    const list = el('div', { className: 'tabs' }, ...ids.map((id) => {
      const [n, what] = waiting[id] ?? [];
      const b = el('button', { type: 'button', id: `party-${id}`, onclick: () => go(id) }, TABS[id], n ? el('i', { textContent: n, title: `${n} ${what}` }) : null);
      b.dataset.key = `tab-${id}`;
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', id === this.tab);
      b.setAttribute('aria-controls', 'party-panel');
      b.tabIndex = id === this.tab ? 0 : -1;
      return b;
    }));
    list.setAttribute('role', 'tablist');
    list.onkeydown = (e) => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[e.code];
      if (!step) return;
      e.preventDefault();
      go(ids[(ids.indexOf(this.tab) + step + ids.length) % ids.length]);
      this.root.querySelector(`#party-${this.tab}`).focus();
    };
    return list;
  }

  equipment(u) {
    const { battle, editable, found } = this;
    const pick = (slot) => {
      this.slot = slot;
      this.render();
      // On a phone the choices are below the slots, so go down to them.
      if (matchMedia('(max-width: 820px)').matches) this.root.querySelector('.pick').scrollIntoView({ block: 'start' });
    };
    const wear = (slot, item) => this.change(() => battle.equip(u, slot, item));
    return [
      el('section', { className: 'sheet body' }, drawSlots(battle, u, this.slot, pick)),
      el('section', { className: 'sheet pick' }, ...drawPick(battle, u, { editable, slot: this.slot, found, changes: (item) => this.changes(u, this.slot, item), wear })),
      el('section', { className: 'sheet side' }, el('h3', { textContent: 'Stats' }), this.stats(u)),
    ];
  }

  inventory(u) {
    const { battle, editable, found } = this;
    const bag = drawBag(battle, u, {
      editable, found,
      changes: (item) => this.changes(u, slotFor(u, item), item),
      wear: (slot, item) => this.change(() => battle.equip(u, slot, item)),
      compare: (slot) => {
        this.slot = slot;
        this.tab = 'equipment';
        this.render();
      },
    });
    return [
      el('section', { className: 'sheet' }, el('h3', { textContent: 'Gear in the bag' }), ...bag),
      el('section', { className: 'sheet side' }, el('h3', { textContent: 'Consumables and scrolls' }), ...this.pack(u)),
    ];
  }

  skills(u) {
    return [
      this.web(u),
      el('section', { className: 'sheet side' },
        el('h3', { textContent: 'Abilities' }), ...this.abilities(u),
        el('h3', { textContent: 'Stats' }), this.stats(u)),
    ];
  }

  // How each stat would change if the hero put an item in a slot, or took off what is there.
  changes(u, slot, item) {
    const after = { ...u, gear: { ...u.gear, [slot]: item } };
    const rows = STATS.map(([k, name]) => [k, name, this.battle.fromItems(after, k) - this.battle.fromItems(u, k)]).filter(([, , d]) => Math.abs(d) > 1e-9);
    return rows.length ? el('span', { className: 'changes' }, ...rows.map(([k, name, d]) => el('span', { className: d > 0 ? 'up' : 'down', textContent: `${name} ${d > 0 ? '+' : '-'}${show(k, Math.abs(d))}` }))) : null;
  }

  stats(u) {
    return el('table', {}, el('tbody', {}, ...STATS.map(([k, name, what]) => {
      const total = k === 'hp' ? u.maxHp : u[k];
      const from = [[this.battle.fromItems(u, k), 'gear'], [this.battle.fromSkills(u, k), 'skills']].filter(([v]) => v).map(([v, w]) => `${v > 0 ? '+' : ''}${show(k, v)} ${w}`).join(', ');
      return el('tr', {}, el('th', { scope: 'row' }, name, el('small', { textContent: what })), el('td', {}, el('b', { textContent: show(k, total) }), from ? el('em', { className: this.battle.fromItems(u, k) + this.battle.fromSkills(u, k) < 0 ? 'down' : '', textContent: from }) : null));
    })));
  }

  web(u) {
    const face = el('canvas', { width: 192, height: 192 });
    drawFace(this.board, face, u.art, true);
    const info = el('div', { className: 'info' });
    const show = (s) => {
      this.shown = s.id;
      info.style.setProperty('--c', colourOf(s));
      const locked = this.battle.notYet(u, s.id) === 'far';
      info.replaceChildren(
        el('p', {}, el('b', { textContent: s.name }), el('small', { textContent: `${kindOf(s)}${locked ? ', locked' : ''}` })),
        el('p', { textContent: s.desc }),
        locked ? '' : el('p', { className: 'quiet', textContent: this.editable || u.skills.has(s.id) ? explain(this.battle, u, s) : 'You can learn skills on your turn or while exploring.' }),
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
          this.unlocked = s.teach ? s : null;
          this.change(() => this.battle.learn(u, s.id));
        },
      },
    });
    const last = SKILLS[u.id].find((s) => s.id === this.shown);
    if (last) show(last);
    else info.replaceChildren(el('p', { textContent: 'Point at a skill to see what it does. Each one opens the skills joined to it. The lotus ones teach a new ability.' }), el('p', { className: 'quiet', textContent: 'The two masteries at the end of a path shut each other out, so choose with care.' }));
    const purse = el('div', { className: 'purse' }, el('b', { textContent: `${u.merit} merit to spend` }), el('small', { textContent: `Level ${u.level}. ${toNextLevel(u.level) - u.xp} more experience to level ${u.level + 1}` }));
    if (u.undoable.length) {
      const name = SKILLS[u.id].find((s) => s.id === u.undoable.at(-1)).name;
      const undo = el('button', { type: 'button', textContent: `Undo ${name}`, onclick: () => this.change(() => { this.unlocked = null; this.shown = this.battle.unlearn(u); }) });
      undo.dataset.key = 'undo';
      purse.append(undo, el('small', { textContent: 'Kept for good when you close this page' }));
    }
    return el('div', { className: 'webbox' }, purse, svg, info, this.unlocked && this.unlock(u, this.unlocked));
  }

  // Announces an ability the hero has just learned, and offers to put it to use.
  unlock(u, s) {
    const { battle } = this;
    const id = s.teach;
    const a = battle.ability(u, id);
    const at = u.abilities.indexOf(id);
    const done = (textContent) => {
      const b = el('button', { type: 'button', textContent, onclick: () => { this.unlocked = null; this.render(); } });
      b.dataset.key = 'unlocked';
      return b;
    };
    const swaps = u.abilities.slice(1).map((old, i) => {
      const b = el('button', { type: 'button', textContent: battle.ability(u, old).name, onclick: () => this.change(() => battle.prepare(u, i + 1, id)) });
      b.dataset.key = `swap-${i + 1}`;
      return b;
    });
    const next = at > 0 ? [el('p', { textContent: `Ready to use, on key ${at + 1}.` }), el('div', {}, done('Done'))]
      : battle.canSwap ? [el('p', { textContent: `${u.name} can take ${ABILITY_SLOTS} abilities into a fight. Use it in place of:` }), el('div', {}, ...swaps, done('Not now'))]
        : [el('p', { textContent: 'You can bring it along once this fight is over.' }), el('div', {}, done('Done'))];
    const box = el('section', { className: 'unlocked', role: 'status' }, emblem(s), el('small', { textContent: 'New ability unlocked' }), el('h3', { textContent: a.name }),
      el('p', { className: 'does', textContent: `${headline(battle, u, id)}, ${whom(a)}, ${reach(a)}`.replace(/, ([A-Z])/g, (_, c) => `, ${c.toLowerCase()}`) }), el('p', { textContent: a.desc }), ...next);
    box.style.setProperty('--c', colourOf(s));
    return box;
  }

  // The consumables and scrolls all five share, and what this hero could do with them now.
  pack(u) {
    const { battle } = this;
    const row = (id, name, text, label, reason, use, curse) => {
      const b = el('button', { type: 'button', disabled: !this.editable || !!reason, title: reason ?? '', textContent: label, onclick: use });
      b.dataset.key = `use-${id}`;
      return el('li', {}, picture(id), el('span', {}, el('b', { textContent: `${name} x${battle.pack[id]}` }), el('small', { textContent: text }), curse ? el('small', { className: 'curse', textContent: `${u.curses.includes(id) ? 'This weapon already has the curse' : 'Curse if it works'}: ${curse.words}.` }) : null), b);
    };
    const potions = POTIONS.filter((id) => battle.pack[id] > 0).map((id) => {
      const a = ABILITIES[id];
      const heals = a.heal || a.share;
      return row(id, a.name, a.desc, heals ? 'Drink' : 'In a fight', battle.cantDrink(u, id), () => this.change(() => {
        this.said = `${u.name} recovers ${battle.drink(u, id).amount} health.`;
      }));
    });
    const weapon = ITEMS[u.gear.weapon];
    const stat = weapon.base.stats.str ? 'Strength' : 'Magic';
    const scrolls = Object.entries(SCROLLS).filter(([id]) => battle.pack[id] > 0).map(([id, s]) => row(id, s.name,
      `${Math.round(SCROLL_CHANCE[s.rarity] * 100)}% chance of +${s.amount} ${stat} on ${u.name}'s ${weapon.name}, for good. If it fails, only the scroll is lost.`,
      'Read', battle.cantRead(u, id), () => this.change(() => {
        this.said = battle.read(u, id) ? `It worked. ${weapon.name}: +${s.amount} ${stat}.${s.curse ? ` The curse takes hold: ${s.curse.words}.` : ''}` : `The scroll crumbles to ash. ${weapon.name} is unharmed.`;
      }), s.curse));
    const { said } = this;
    this.said = null;
    return [
      el('p', { className: 'quiet', textContent: 'Shared by all five. In a fight, using a consumable takes the place of an attack. Scrolls are for outside fights.' }),
      said ? el('p', { className: 'said', role: 'status', textContent: said }) : null,
      el('ul', { className: 'pack' }, ...potions, ...scrolls),
      potions.length + scrolls.length ? null : el('p', { textContent: 'Nothing left. Chests and pouches hold more.' }),
    ].filter(Boolean);
  }

  // The four abilities taken into a fight, what else the hero knows, and their heavenly favour.
  abilities(u) {
    const { battle } = this;
    const fresh = new Set(SKILLS[u.id].filter((s) => s.teach && u.undoable.includes(s.id)).map((s) => s.teach));
    const line = (id) => {
      const a = battle.ability(u, id);
      return [
        el('b', { textContent: a.name }), fresh.has(id) ? el('mark', { textContent: 'New' }) : '', ` ${headline(battle, u, id)}, ${whom(a)}, ${reach(a)}. `.replace(/, ([A-Z])/g, (_, c) => `, ${c.toLowerCase()}`),
        el('span', { textContent: `${a.desc} ${id === u.blessing ? `The favour bar is at ${u.favour} of ${FAVOUR.full}.` : a.cooldown ? `Recovers in ${turns(a.cooldown)}.` : 'Every turn.'}` }),
      ];
    };
    const can = this.editable && battle.canSwap;
    const spare = u.known.filter((id) => !u.abilities.includes(id));
    const picked = Math.min(this.place ?? 1, u.abilities.length - 1);
    const slots = u.abilities.map((id, i) => {
      const b = el('button', { type: 'button', disabled: i === 0, onclick: () => { this.place = i; this.render(); } }, el('kbd', { textContent: i + 1 }), el('span', {}, ...line(id)));
      b.dataset.key = `ability-${i}`;
      if (i) b.setAttribute('aria-pressed', can && spare.length > 0 && i === picked);
      return el('li', {}, b);
    });
    const others = spare.map((id) => {
      const b = el('button', { type: 'button', disabled: !can, textContent: `Use in slot ${picked + 1}`, onclick: () => this.change(() => battle.prepare(u, picked, id)) });
      b.dataset.key = `prepare-${id}`;
      return el('li', { className: 'spare' }, el('span', {}, ...line(id)), b);
    });
    const note = !spare.length ? `A hero takes ${ABILITY_SLOTS} abilities into a fight. Learn more on the skill tree, and choose which to bring.`
      : can ? 'Click a slot from 2 to 4, then choose what goes in it. Slot 1 is always the main attack.'
        : "Abilities can't be changed during a fight. Change them while exploring, or while placing heroes.";
    return [
      el('p', { className: 'quiet', textContent: note }),
      el('ol', { className: 'slots' }, ...slots),
      ...(others.length ? [el('h4', { textContent: 'Also known' }), el('ul', {}, ...others)] : []),
      el('h4', { textContent: 'Heavenly favour' }), el('ul', {}, el('li', {}, ...line(u.blessing))),
    ];
  }
}
