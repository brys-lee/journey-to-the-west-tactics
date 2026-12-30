// Developer mode, for trying the game out: jump to any act, camp or scene, and change the party.
// Add ?dev to the game's address to open it. It has its own saved games, so the real ones are never touched.
import { FAVOUR, POTIONS, SCROLLS } from '../rules/data.js';
import { spend } from '../rules/ai.js';
import { key } from '../rules/hex.js';
import { jump, lose, stops, winBattle, winFight } from '../rules/jump.js';
import { PLACES } from '../rules/places.js';
import { el } from './hud.js';
import { DEV, PLACE, goTo } from './place.js';
import { dropParty, forget, keep } from './save.js';
import { HEXES } from './terrain.js';

const JUMP = 'jttw-dev-jump'; // how the page should open after a jump: 'story' or 'saved'
const words = (id) => id[0].toUpperCase() + id.slice(1).replaceAll('_', ' ');

export class Dev {
  constructor(game) {
    this.game = game;
    this.jumped = sessionStorage.getItem(JUMP);
    sessionStorage.removeItem(JUMP);
    this.extras = false;
    this.safe = false;
    this.root = el('dialog', { id: 'dev' });
    this.root.setAttribute('aria-label', 'Developer mode');
    document.body.append(this.root);
    const open = el('button', { type: 'button', textContent: 'Dev', title: 'Developer mode', onclick: () => this.open() });
    document.querySelector('#top nav').append(open);
  }

  get isOpen() {
    return this.root.open;
  }

  // Resolves when the page is closed.
  open() {
    if (this.isOpen) return Promise.resolve();
    this.render();
    this.root.showModal();
    return new Promise((done) => this.root.addEventListener('close', done, { once: true }));
  }

  // ---- jumping ----

  // Each battle is its own page, so a jump saves how things should stand and then opens that page.
  go(place, camp) {
    if (camp === undefined) {
      forget(place);
      dropParty();
    } else {
      keep(jump(place, camp, { seed: Math.floor(Math.random() * 2 ** 31), extras: this.extras }), place);
    }
    sessionStorage.setItem(JUMP, camp === undefined ? 'story' : 'saved');
    goTo(place);
  }

  // ---- changing the battle ----

  // Heroes can't lose health while this is on.
  protect(battle) {
    const hurt = battle.hurt.bind(battle);
    Object.defineProperty(battle, 'hurt', { value: (u, amount, how) => hurt(u, this.safe && u.side === 'hero' && !this.losing ? 0 : amount, how) });
  }

  // Changes something at once, and shows it.
  change(what, said) {
    const { game } = this;
    what(game.battle);
    game.drawn = null;
    game.board.refresh();
    game.draw();
    game.keep();
    this.root.querySelector('[role=status]').textContent = said;
  }

  // Closes the page and plays what happens. over: the turn ends with it.
  act(what, over) {
    const { game } = this;
    this.root.close();
    this.losing = what === lose;
    const events = what(game.battle);
    this.losing = false;
    if (over) game.battle.acted = true;
    game.doing(events);
  }

  async scene(name) {
    const { sound, story } = this.game;
    this.root.close();
    const { playing } = sound;
    await story.play(name);
    if (playing) sound.music(playing);
  }

  // ---- the page ----

  render() {
    const { game } = this;
    const { battle, yours } = game;
    const button = (text, onclick, disabled = false) => el('button', { type: 'button', textContent: text, onclick, disabled });
    const tick = (text, name) => {
      const box = el('input', { type: 'checkbox', checked: this[name] });
      box.onchange = () => { this[name] = box.checked; };
      return el('label', {}, box, text);
    };
    const row = (...of) => el('div', { className: 'row' }, ...of);
    const acts = Object.values(PLACES).flatMap((place, i) => [
      el('h2', { textContent: `Act ${i + 1}: ${place.name}${place === PLACE ? ' (you are here)' : ''}` }),
      row(
        button('From the opening story', () => this.go(place)),
        button('Skip to the map', () => this.go(place, null)),
        ...stops(place).map((c) => button(`${c.name}${c.optional ? ' (optional)' : ''}`, () => this.go(place, c.id))),
      ),
    ]);
    const party = (text, what, said) => button(text, () => this.change(what, said), !yours);
    const fighting = yours && !battle.exploring;
    this.root.replaceChildren(
      el('h1', { textContent: 'Developer mode' }),
      el('p', { textContent: 'Pick an act, or a demon camp to stand just outside it with the camps before it beaten. Your real saved game is not touched.' }),
      ...acts,
      tick('Beat the optional camps on the way too (in Act 2 this frees Lingji)', 'extras'),
      el('h2', { textContent: 'This battle' }),
      ...(yours ? [] : [el('p', { textContent: battle ? "These work on a hero's turn." : 'These work once you are on the map.' })]),
      row(
        button('Win this fight', () => this.act(winFight, true), !fighting),
        button('Win the act', () => this.act(winBattle, true), !yours),
        button('Lose the act', () => this.act(lose, true), !yours),
        party('Show the whole map', (b) => {
          for (const h of HEXES) b.known.add(key(h));
          game.board.recall(b.known);
        }, 'The whole map is showing.'),
      ),
      tick("Heroes can't be hurt", 'safe'),
      el('h2', { textContent: 'The party' }),
      row(
        party('Heal everyone', (b) => {
          for (const u of b.party.filter((x) => x.hp > 0)) u.hp = u.maxHp;
        }, 'Everyone standing is at full health.'),
        party('Abilities and favours ready', (b) => {
          for (const u of b.party) Object.assign(u, { cooldowns: {}, favour: u.blessing ? FAVOUR.full : u.favour });
        }, 'Every ability and heavenly favour is ready.'),
        party('Level up', (b) => {
          for (const u of b.party) Object.assign(u, { level: u.level + 1, merit: u.merit + 1 });
        }, 'Every hero went up a level and has a merit to spend.'),
        party('Spend merits for me', (b) => spend(b), 'The merits are spent on skills.'),
        party('500 gold', (b) => { b.gold += 500; }, '500 gold added.'),
        party('All gear', (b) => { for (const id of [...b.unfound]) b.take(id); }, 'All gear is in the Party page.'),
        party('Items, treasures and scrolls', (b) => {
          for (const id of [...b.wonders]) b.claim(id);
          for (const id of [...POTIONS, ...Object.keys(SCROLLS)]) b.pack[id] = (b.pack[id] ?? 0) + 1;
        }, 'One more of every item and scroll added, and every treasure not found yet.'),
      ),
      el('h2', { textContent: `Scenes in ${PLACE.name}` }),
      row(...Object.entries(game.story.story.scenes).filter(([, s]) => s.lines?.length).map(([name]) => button(words(name), () => this.scene(name)))),
      el('footer', {},
        el('p', { role: 'status' }),
        button('Leave developer mode', () => {
          const url = new URL(location.href);
          for (const name of ['dev', 'battle']) url.searchParams.delete(name);
          location.href = url.href;
        }),
        Object.assign(button(battle ? 'Back to the game' : 'Carry on', () => this.root.close()), { className: 'main' })),
    );
  }
}

export const openDev = (game) => (DEV ? new Dev(game) : null);
