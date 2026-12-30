// Joins the rules to the screen: takes the player's clicks, runs the demons' turns, plays events back.
import { Battle } from './rules/battle.js';
import { chooseTurn } from './rules/ai.js';
import { ABILITIES, BASICS, CONSUMABLES, EVERYWHERE, FAVOUR, GROUND, LOOT, SCROLLS, SCROLL_CHANCE, STATUS, suits } from './rules/data.js';
import { ITEMS } from './rules/gear.js';
import { key, same, distance } from './rules/hex.js';
import { loadSounds } from './view/assets.js';
import { Board, Phaser } from './view/board.js';
import { HEXES, centre } from './view/terrain.js';
import { Hud } from './view/hud.js';
import { openDev } from './view/dev.js';
import { Encyclopedia } from './view/encyclopedia.js';
import { MiniMap } from './view/minimap.js';
import { Party } from './view/party.js';
import { Rewards } from './view/rewards.js';
import { ASKED, NEXT, PLACE, WORD } from './view/place.js';
import { forget, gather, keep, pass, saved } from './view/save.js';
import { Settings, actionFor, keyName, settings } from './view/settings.js';
import { Story } from './view/story.js';
import { Sound } from './view/sound.js';

const COLOURS = { 'hit-heavy': 0xe6dfcc, 'hit-light': 0xe6dfcc, magic: 0x9fd4e8, fire: 0xf08a3c, heal: 0x8fd6a0, leap: 0xf0c95a, roar: 0xe58f86, wind: 0x59676e };

const HEAVENS = { thunder: 0xffe27a, mercy: 0xffd98a, march: 0xcfd8ff, flood: 0x4fc3e8, curtain: 0x7ee0a8 };

class Game {
  constructor(board) {
    this.board = board;
    this.sound = new Sound(board);
    this.story = new Story(board, this.sound);
    this.hud = new Hud(board, {
      arm: (id) => this.arm(id),
      pack: () => this.togglePack(),
      basic: (id) => this.basic(id),
      end: () => this.pass(),
      settings: () => this.settings.open(),
    });
    this.settings = new Settings({
      changed: () => {
        this.sound.update();
        this.drawn = null; // the bars show which key does what
        this.draw();
      },
      sample: () => this.sound.play('hit-light'),
    });
    this.party = new Party(board, {
      changed: () => {
        this.drawn = null;
        board.refresh();
        this.draw();
        this.keep();
        this.sound.play('heal');
      },
      open: () => this.openParty(),
    });
    this.rewards = new Rewards(board, this.sound);
    this.encyclopedia = new Encyclopedia();
    this.dev = openDev(this); // null for ordinary players
    // Pointing at a face in the turn order shows which unit on the board it is.
    const order = document.querySelector('#order');
    order.onpointerover = (e) => this.point(Number(e.target.closest('li')?.dataset.uid) || null);
    order.onpointerleave = () => this.point(null);
    order.onclick = (e) => this.appoint(Number(e.target.closest('li')?.dataset.uid));
    order.onkeydown = (e) => {
      if (e.code !== 'Enter' && e.code !== 'Space') return;
      e.preventDefault();
      e.stopPropagation();
      this.appoint(Number(e.target.dataset.uid));
    };
    document.querySelector('#encyclopedia-open').onclick = () => this.encyclopedia.open(this.battle);
    this.map = new MiniMap(board);
    this.yours = false;
    this.armed = null;
    this.held = null; // the hex of the demon being moved, while its landing is chosen
    this.hover = null;
    const under = (p) => board.hexUnder(p, ABILITIES[this.armed]?.target === 'hex');
    // A press that moves is a drag to look around; one that doesn't is a click.
    let from = null;
    board.input.on('pointermove', (p) => {
      if (from && p.isDown && (from.dragging || Math.hypot(p.x - from.x, p.y - from.y) > 10)) {
        if (from.dragging) board.drag(p.x - from.x, p.y - from.y);
        from = { x: p.x, y: p.y, dragging: true };
        return;
      }
      this.hover = under(p);
      this.draw();
    });
    board.input.on('gameout', () => {
      this.hover = null;
      this.draw();
    });
    board.input.on('pointerdown', (p) => {
      from = { x: p.x, y: p.y };
    });
    board.input.on('pointerup', (p) => {
      const dragged = from?.dragging;
      from = null;
      this.hover = under(p);
      if (dragged) {
        this.draw();
        return;
      }
      if (p.rightButtonReleased()) this.arm(null);
      else this.click();
    });
    board.input.mouse.disableContextMenu();
    window.addEventListener('keydown', (e) => this.press(e));
    const tabbing = (on) => document.documentElement.classList.toggle('tabbing', on);
    window.addEventListener('keydown', (e) => e.code === 'Tab' && tabbing(true), true);
    window.addEventListener('pointerdown', () => tabbing(false), true);
  }

  // Items and skills can be changed on the player's turn; at other times the page is for reading.
  openParty(news, fresh) {
    if (!this.battle || this.hud.panelOpen) return Promise.resolve();
    const { active } = this.battle;
    return this.party.show(this.battle, { uid: active?.uid, editable: this.yours || !!news, news, found: fresh });
  }

  async run() {
    await this.story.load();
    const old = saved();
    // The first scene's backdrop goes ahead of the sounds, which are many. A saved game doesn't open with a scene.
    (old ? Promise.resolve() : this.story.fetchBackdrop('opening')).then(() => loadSounds(this.board));
    // In developer mode the page opens on the list of places to jump to, unless the address says which battle.
    const jumped = this.dev?.jumped;
    if (this.dev && !ASKED) await this.dev.open();
    let back = old && (jumped || await this.hud.showSaved(old)) ? old.battle : null;
    if (!back) {
      await this.story.at('opening');
      await this.hud.showHelp(true);
    }
    for (;;) {
      const seed = Number(new URLSearchParams(location.search).get('seed')) || Math.floor(Math.random() * 2 ** 31);
      this.battle = back ?? new Battle(seed, PLACE);
      this.dev?.protect(this.battle);
      if (!back) gather(this.battle);
      this.map.battle = this.battle;
      this.bounds = null;
      this.board.recall(this.battle.known);
      for (const u of [...this.battle.alive(), ...this.battle.waiting]) this.board.addPiece(u, u.pos);
      this.board.raiseWall(PLACE.barrier.filter((h) => this.battle.barrier.has(key(h))));
      this.board.imprison(this.battle.camps.find((c) => c.id === PLACE.guest?.camp)?.state !== 'beaten');
      this.board.shade();
      for (const u of this.battle.alive('hero')) this.board.light(u.pos);
      this.board.look(centre((back?.active ?? this.battle.units[0]).pos));
      this.hud.show();
      if (back) {
        for (const l of this.battle.loot.filter((x) => !x.hidden)) this.board.addLoot(l.id, l.kind, l.pos);
        const awake = this.battle.camps.filter((c) => c.state === 'awake');
        if (awake.length) this.sound.music(awake.some((c) => c.boss) ? 'boss' : 'battle');
        back = null;
      } else {
        await this.story.at('start');
        await this.play(this.battle.start());
      }
      await this.loop();
      await this.unpaused();
      forget();
      this.sound.music(this.battle.result);
      await this.story.at(this.battle.result);
      if (this.battle.result === 'victory' && NEXT) pass(this.battle);
      await this.hud.showEnd(this.battle.result, this.battle, this.spare);
      this.board.clear();
    }
  }

  async loop() {
    const { battle } = this;
    while (!battle.result) {
      if (battle.exploring || battle.placing) {
        if (battle.exploring) await this.lead();
        if (battle.placing) await this.setUp();
      } else if (battle.active.side === 'hero' && !battle.active.guest) {
        await this.playerTurn();
      } else {
        this.draw();
        await this.board.wait(350);
        const plan = chooseTurn(battle);
        if (plan.move) await this.play(battle.move(plan.move));
        if (plan.ability) await this.play(battle.act(plan.ability, plan.hex, plan.to));
      }
      if (!battle.result && !this.led) await this.play(battle.endTurn());
      this.led = false;
    }
  }

  // ---- exploring ----

  // With no demons about, a click walks the whole party there.
  get leading() {
    return this.yours && !!this.battle?.exploring;
  }

  async lead() {
    this.sound.music('explore');
    await this.board.lookAt(this.battle.active.pos, true);
    await this.playerTurn();
    this.led = true;
  }

  // Clicking a face while exploring lets that hero lead.
  appoint(uid) {
    const u = this.leading && this.battle.alive('hero').find((x) => x.uid === uid);
    if (!u || u === this.battle.active) return;
    this.battle.appoint(u);
    this.sound.play('click');
    this.draw();
    this.board.lookAt(u.pos);
    this.keep();
  }

  async walkTo(hex) {
    const { battle } = this;
    if (!battle.known.has(key(hex))) {
      this.hud.hint(WORD.tooDark);
      return;
    }
    if (!battle.route(battle.active.pos, hex)) {
      this.hud.hint("The party can't get there.");
      return;
    }
    this.yours = false;
    this.draw();
    await this.play(battle.travel(hex));
    this.finishTurn();
  }

  // Before a fight: click a hero, then a blue hex, as often as you like.
  get placing() {
    return this.yours && !!this.battle?.placing;
  }

  async setUp() {
    this.led = true;
    await this.board.lookAt(this.battle.active.pos, true);
    await this.playerTurn();
    if (this.battle.placing) await this.play(this.battle.begin()); // developer mode can end the battle before it begins
  }

  // ---- the player's turn ----

  playerTurn() {
    this.yours = true;
    this.armed = null;
    this.packed = false;
    this.draw();
    this.keep();
    return new Promise((done) => {
      this.finishTurn = done;
    });
  }

  // Saves the game. Only while the player is choosing, so that a saved game always opens on a choice.
  keep() {
    if (this.yours && !this.battle.result) keep(this.battle);
  }

  // The player's own way to end a turn. There are no turns while exploring.
  pass() {
    if (this.yours && !this.leading) this.endTurn();
  }

  endTurn() {
    // How a turn works is only explained in each hero's first one. It is saved with the hero.
    if (!this.placing) this.battle.active.told = true;
    this.yours = false;
    this.armed = null;
    this.packed = false;
    this.draw();
    this.finishTurn();
  }

  async doing(events) {
    this.yours = false;
    this.armed = null;
    this.draw();
    await this.play(events);
    this.yours = true;
    const { battle } = this;
    // Acting ends the turn, so there is no moving afterwards.
    if (battle.result || battle.acted) this.endTurn();
    else {
      this.draw();
      this.keep();
    }
  }

  arm(id) {
    if (!this.yours || this.leading || this.placing) return;
    if (id && (this.battle.acted || !this.battle.ready(this.battle.active, id))) return;
    // Pressing a self-targeted ability twice uses it.
    if (id && id === this.armed && ABILITIES[id].target === 'self') {
      this.use(id, this.battle.active.pos);
      return;
    }
    this.sound.play('click');
    // Esc puts a held demon back down before it puts the ability away.
    this.armed = id === this.armed || (id === null && this.held) ? (id === null ? this.armed : null) : id;
    this.held = null;
    this.draw();
  }

  // Swaps the ability cards for the party's consumables, and back.
  togglePack() {
    const { battle } = this;
    if (!this.yours || this.leading || this.placing || battle.acted || battle.active.summoned) return;
    if (!this.packed && !CONSUMABLES.some((id) => battle.pack[id] > 0)) {
      this.hud.hint('No items left. Chests and pouches hold more.');
      return;
    }
    this.sound.play('click');
    this.packed = !this.packed;
    this.armed = this.held = null;
    this.draw();
  }

  // Says why not when the bar isn't full, since it is easy to press too soon.
  favour() {
    const u = this.battle.active;
    if (this.leading || this.placing || !u.blessing) return;
    if (this.battle.ready(u, u.blessing)) this.arm(u.blessing);
    else this.hud.hint(`Heaven isn't listening yet. ${u.name}'s favour bar is at ${u.favour} of ${FAVOUR.full}.`);
  }

  // Moving again needs a hex to be picked; the others happen at once.
  basic(id) {
    if (!this.yours || this.leading || this.placing || this.battle.basicBlocked(id)) return;
    if (id !== 'again') {
      this.doing(this.battle.basic(id));
      return;
    }
    this.sound.play('click');
    this.armed = this.armed === id ? null : id;
    this.draw();
  }

  use(id, hex, to) {
    this.held = null;
    this.doing(this.battle.act(id, hex, to));
  }

  // The ability a click on this hex would use, and where it would land.
  aim(hex) {
    const { battle } = this;
    const u = battle.active;
    if (battle.acted || !hex || this.armed === 'again') return null;
    if (this.armed) {
      const a = battle.ability(u, this.armed);
      const target = a.target === 'self' && distance(hex, u.pos) <= a.radius ? u.pos : hex;
      return { id: this.armed, hex: target, reason: battle.blocked(u, this.armed, target) };
    }
    if (battle.unitAt(hex)?.side === 'demon') return { id: u.abilities[0], hex, reason: battle.blocked(u, u.abilities[0], hex) };
    return null;
  }

  landings() {
    const { battle } = this;
    return battle.landings(battle.active, this.armed, battle.unitAt(this.held));
  }

  click() {
    if (!this.yours || !this.hover) return;
    const { battle, hover } = this;
    if (this.leading) {
      this.walkTo(hover);
      return;
    }
    if (this.placing) {
      const u = battle.unitAt(hover);
      if (u?.side === 'hero') {
        battle.active = u;
        this.sound.play('click');
        this.draw();
      } else if (battle.free.some((h) => same(h, hover))) {
        this.doing(battle.station(battle.active, hover));
      }
      return;
    }
    if (this.held) {
      if (this.landings().some((h) => same(h, hover))) this.use(this.armed, this.held, hover);
      else this.hud.hint("It can't be put down there. Choose a marked hex.");
      return;
    }
    const aim = this.aim(hover);
    if (aim) {
      if (aim.reason) this.hud.hint(aim.reason);
      else if (ABILITIES[aim.id].throw) {
        this.held = aim.hex;
        this.sound.play('click');
        this.draw();
      }
      else this.use(aim.id, aim.hex);
    } else if (this.armed === 'again') {
      if (battle.path(battle.active, hover, battle.active.move)) this.doing(battle.basic('again', hover));
    } else if (battle.path(battle.active, hover)) {
      this.doing(battle.move(hover));
    }
  }

  get dialogOpen() {
    return this.hud.panelOpen || this.rewards.isOpen || this.party.isOpen || this.encyclopedia.isOpen || this.settings.isOpen || !!this.dev?.isOpen;
  }

  press(e) {
    const pan = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.code];
    if (pan && this.battle && !this.dialogOpen) {
      this.board.drag(pan[0] * 70, pan[1] * 70);
      e.preventDefault();
      return;
    }
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || this.dialogOpen) return;
    if (e.code === 'Escape') {
      // Esc backs out of a choice first. With nothing to back out of, it opens the settings.
      e.preventDefault(); // or the same press would close the page it opens
      if (this.yours && this.armed) this.arm(null);
      else if (this.packed) this.togglePack();
      else this.settings.open();
      return;
    }
    if (e.code === 'Enter' && this.placing) this.pass();
    const action = actionFor(e.code);
    if (action === 'party') this.openParty();
    else if (action === 'items') this.encyclopedia.open(this.battle);
    else if (action === 'centre' && this.battle?.active) this.board.lookAt(this.battle.active.pos).then(() => this.draw());
    else if (action === 'map') this.map.toggle();
    else if (action === 'mute') {
      this.settings.set('muted', !settings.muted);
      this.hud.hint(settings.muted ? 'Sound off' : 'Sound on');
    } else if (action === 'end') this.pass();
    else if (action === 'favour' && this.yours) this.favour();
    else if (action === 'pack') this.togglePack();
    else if (action in BASICS) this.basic(action);
    else if (action?.startsWith('ability') && this.yours) {
      const shown = this.packed ? CONSUMABLES.filter((x) => this.battle.pack[x] > 0) : this.battle.active.abilities;
      const id = shown[action.at(-1) - 1];
      if (id) this.arm(id);
    }
  }

  point(uid) {
    if (uid === this.pointed) return;
    this.pointed = uid;
    const u = uid && this.battle?.unit(uid);
    if (u && this.yours && !this.board.inView(u.pos)) this.board.lookAt(u.pos).then(() => this.draw());
    this.draw();
  }

  // ---- what the demons could do ----

  // Worked out once for each demon, until anyone moves or changes.
  threat(demon) {
    const { battle } = this;
    const now = [battle.active.uid, ...battle.units.map((u) => [u.uid, u.pos.c, u.pos.r, u.hp, u.shield, ...Object.keys(u.status)])].join();
    if (now !== this.threatsAt) {
      this.threatsAt = now;
      this.threats = new Map();
    }
    if (!this.threats.has(demon.uid)) {
      this.threats.set(demon.uid, { ...battle.threat(demon), reach: battle.strikeRange(demon) });
    }
    return this.threats.get(demon.uid);
  }

  // ---- drawing the state of play ----

  draw() {
    const { battle, board, hud, yours, armed } = this;
    if (!battle || !battle.active) return;
    const pointed = this.pointed && battle.alive().find((x) => x.uid === this.pointed);
    const hover = pointed ? null : this.hover;
    const u = battle.active;
    hud.setGoals(battle);
    hud.setWind(battle);
    // Rebuild the bars only when the turn itself changed, not on every pointer move.
    const state = [u.uid, u.hp, u.favour, yours, armed, battle.moved, battle.walked, battle.acted, battle.exploring, battle.placing, battle.turnsToGust, battle.wind?.great, this.packed, ...Object.values(battle.pack), battle.alive().length, ...battle.units.map((x) => [x.merit, x.level, x.xp])].join();
    if (state !== this.drawn) {
      this.drawn = state;
      hud.setOrder(battle);
      hud.setActive(battle, { armed, yours: yours && !this.leading && !this.placing, leading: this.leading, placing: this.placing, packed: this.packed });
    }

    const marks = { active: u.hp > 0 ? u.pos : null };
    if (pointed) marks.point = pointed.pos;
    const over = pointed || (hover && (battle.unitAt(hover) ?? (battle.known.has(key(hover)) ? battle.waitingAt(hover) : null)));
    let hit = null;
    let reason = null;
    let path = null;
    let whys = [];
    if (this.leading) {
      if (hover && battle.known.has(key(hover))) path = battle.route(u.pos, hover);
    } else if (this.placing) {
      marks.moves = battle.free;
    } else if (yours && this.held) {
      const spots = this.landings();
      marks.active = this.held;
      marks.moves = spots.filter((h) => !battle.burn(h));
      marks.hits = spots.filter((h) => battle.burn(h));
      if (hover && spots.some((h) => same(h, hover))) marks.range = [hover];
    } else if (yours) {
      if (armed && armed !== 'again') {
        const a = battle.ability(u, armed);
        marks.range = a.target === 'self'
          ? (a.radius === EVERYWHERE ? [] : HEXES.filter((h) => distance(h, u.pos) <= a.radius && !battle.solid(h)))
          : HEXES.filter((h) => !battle.solid(h) && distance(h, u.pos) <= a.range && (a.target !== 'hex' || !battle.blocked(u, armed, h)) && (a.target !== 'enemy' || battle.makesOut(u, h)));
        marks.range = marks.range.filter((h) => battle.known.has(key(h)));
      } else {
        const reach = armed ? u.move : battle.left(u);
        const moves = new Map([...battle.moves(u, reach), ...battle.swaps(u, reach)]);
        marks.moves = [...moves.values()].map((m) => m.hex);
        if (hover && moves.has(key(hover))) path = battle.path(u, hover, reach);
      }
      const aim = this.aim(hover);
      if (aim && !aim.reason) {
        const hits = battle.preview(u, aim.id, aim.hex);
        const foes = hits.filter((h) => h.target.side !== u.side);
        const helped = (h) => h.why?.some((w) => w.good);
        marks.hits = foes.filter((h) => !helped(h)).map((h) => h.target.pos);
        marks.gains = foes.filter(helped).map((h) => h.target.pos);
        whys = foes.filter((h) => h.why?.length).map((h) => ({ uid: h.target.uid, why: h.why }));
        marks.allies = hits.filter((h) => h.target.side === u.side).map((h) => h.target.pos);
        hit = hits.find((h) => h.target === over);
      } else if (aim && over) {
        reason = aim.reason;
      }
    }
    if (yours && !pointed && !reason && over?.side === 'hero' && over !== u) marks.allies = [...(marks.allies ?? []).filter((h) => !same(h, over.pos)), over.pos];
    // How far a demon walks and strikes, while it is pointed at.
    const seen = (h) => battle.known.has(key(h));
    const ways = yours && over?.side === 'demon' && !(armed || this.held) ? this.threat(over) : null;
    if (ways) {
      marks.moves = [];
      marks.walks = ways.moves.filter(seen);
      marks.strikes = ways.strikes.filter(seen);
    }
    hud.setGold(battle);
    // The border moves only when a camp wakes, a fight starts or ends, or more of the cave is seen.
    const bounds = [battle.exploring, battle.barrier.size, board.known.size, ...battle.camps.map((c) => c.state)].join();
    if (bounds !== this.bounds) {
      this.bounds = bounds;
      board.border(battle.alarm(), (h) => battle.walkable(h));
    }
    board.mark(marks);
    board.explain(whys);
    this.showWind(over ?? (yours ? u : null), path);
    board.markPath(path);
    board.markUnit(pointed?.pos);
    board.reveal(pointed?.pos ?? hover);
    // The bar below already describes whoever is acting.
    const about = over === u && !hit ? null : over;
    hud.tip(about && board.onPage(pointed?.pos ?? hover), about, hit, reason, ways && { reach: ways.reach, moves: ways.moves.length });
    hud.lightOrder(over?.uid);
    hud.hint(this.advice(), hover && board.onPage(hover));
  }

  // What a gust did, in words.
  swept(events) {
    const names = (type) => events.filter((e) => e.t === type).map((e) => this.battle.unit(e.uid));
    const moved = names('blown');
    if (!moved.length && !names('edge').length) return 'The wind blows, but everyone is behind a rock.';
    const heroes = moved.filter((u) => u.side === 'hero').map((u) => u.name);
    const demons = moved.length - heroes.length;
    const all = [...heroes, ...(demons ? [`${demons} ${demons === 1 ? 'demon' : 'demons'}`] : [])];
    const gone = events.filter((e) => e.t === 'edge' && e.gone).length;
    return [all.length && `The wind moved ${all.length > 1 ? `${all.slice(0, -1).join(', ')} and ${all.at(-1)}` : all[0]}.`, gone && `${gone} blown off the ridge.`].filter(Boolean).join(' ');
  }

  // Where the next gust would carry one unit: the one being pointed at, or the hero whose turn it is, from the end of the
  // path they are about to walk.
  showWind(who, path) {
    const { battle, board } = this;
    const soon = battle.turnsToGust < Infinity;
    board.blowing = soon && !battle.exploring ? { way: battle.wind.way, force: battle.wind.great ? 3 : 1.2 } : PLACE.windy ? { way: battle.wind.way, force: 0.7 } : null;
    const from = who === battle.active && path?.length ? path.at(-1) : who?.pos;
    const go = soon && who?.hp > 0 && battle.alive().includes(who) && battle.known.has(key(from)) ? battle.blown(who, from) : null;
    const now = JSON.stringify(go && [from, go]);
    if (now === this.windShown) return;
    this.windShown = now;
    board.markWind(go && { from, way: battle.wind.way, harm: go.path.length > 0 && battle.burn(go.path.at(-1)) > 0, ...go });
  }

  // What the wind would do to the hero who stops on this hex.
  windNote(hex) {
    const { battle } = this;
    if (battle.turnsToGust === Infinity) return '';
    const go = battle.blown(battle.active, hex);
    if (!go) return ' Sheltered from the next gust.';
    if (go.edge) return ' The next gust would blow them to the edge.';
    if (go.path.length && battle.burn(go.path.at(-1))) return ` The next gust would drop them ${GROUND[battle.tile(go.path.at(-1))].into}.`;
    return go.path.length ? ` The next gust would carry them ${go.path.length} ${go.path.length === 1 ? 'hex' : 'hexes'}.` : '';
  }

  advice() {
    if (!this.yours) return '';
    const { battle, armed, hover } = this;
    if (hover && !battle.known.has(key(hover))) return this.leading ? WORD.dark : '';
    if (hover && battle.waitingAt(hover)) return "It hasn't noticed you yet. Get closer to start the fight.";
    if (this.held) {
      const u = battle.unitAt(this.held);
      const name = u.side === 'demon' ? `the ${u.name}` : u.name;
      if (hover && this.landings().some((h) => same(h, hover))) return battle.burn(hover) ? `Drop ${name} ${GROUND[battle.tile(hover)].into} for ${battle.burn(hover)} damage.` : `Put ${name} down here.`;
      return `Now choose where ${name} lands. Red hexes hurt whoever lands there. Esc to pick someone else.`;
    }
    const loot = !armed && hover && battle.lootAt(hover);
    if (loot) return `${LOOT[loot.kind].name}. Walk a hero over it to pick up what's inside.`;
    if (hover && battle.barrier.has(key(hover))) return 'A wall of black wind. Beat both seal keepers to bring it down.';
    const ground = !armed && hover && !battle.unitAt(hover) && GROUND[battle.tile(hover)];
    if (ground?.desc) return `${ground.name}. ${ground.desc}`;
    if (this.leading) return 'Click the ground to lead the party there, or a face at the top to change leader.';
    if (this.placing) return `Get ready. Click a hero, then a blue hex to move them there. Open Party to change abilities.`;
    const ally = !this.placing && !battle.acted && (!armed || armed === 'again') && hover && battle.unitAt(hover);
    if (ally && ally.side === 'hero' && ally !== battle.active && battle.path(battle.active, hover, armed ? battle.active.move : undefined)) {
      return `Click to swap places with ${ally.name}. They step one hex back. It uses movement like any walk${armed ? ', and ends your turn' : ''}.`;
    }
    if (!this.leading && !this.placing && hover && (!armed || armed === 'again') && battle.path(battle.active, hover, armed ? battle.active.move : undefined)) {
      const note = this.windNote(hover);
      if (note) return note.trim();
    }
    if (armed === 'again') return 'Choose a blue hex to move to, or Esc to cancel. This ends your turn.';
    if (armed) {
      const { target: t, desc } = ABILITIES[armed];
      if (ABILITIES[armed].radius === EVERYWHERE) return `${desc} Click anywhere to call it down, or Esc to cancel.`;
      if (t === 'self') return `${desc} Click the marked area to use it, or Esc to cancel.`;
      return `${desc} Choose ${{ enemy: 'a demon', ally: 'a hero', hex: 'an empty hex' }[t]}, or Esc to cancel.`;
    }
    if (battle.active.told || battle.active.summoned) return '';
    if (battle.moved && battle.moves(battle.active).size) return 'You can keep walking on the blue hexes, or attack, use an ability, rest or fortify.';
    return battle.moved ? 'Attack, use an ability, or move again, rest or fortify.' : 'Move first if you want to. Any action after that ends your turn.';
  }

  // What a hero found, as a title and what it does.
  describe(e) {
    if (e.find === 'treasure') {
      const i = ITEMS[e.item];
      return [i.name, `${i.does}${i.bonus ? ` Bonus for ${suits(i.role)}: ${i.bonus}` : ''} Open Party to put it on a hero.`];
    }
    const scroll = SCROLLS[e.find];
    if (scroll) return [scroll.name, `${Math.round(SCROLL_CHANCE[scroll.rarity] * 100)}% chance of +${scroll.amount} to a hero's weapon.${scroll.curse ? ` It is cursed: ${scroll.curse.words}.` : ''} Open Party to read it when no fight is on.`];
    return [ABILITIES[e.find].name, `${ABILITIES[e.find].desc} Press ${keyName('pack')} on your turn to use it.`];
  }

  // Who has gone up a level, as a sentence.
  risen(heroes) {
    if (!heroes.length) return '';
    const names = [...new Set(heroes.map((u) => u.name))];
    const last = names.pop();
    return ` ${names.length ? `${names.join(', ')} and ${last} each reached a new level and earned` : `${last} reached a new level and earned`} merit.`;
  }

  // ---- playing events back ----

  // Waits while the player has a page open, so that nothing happens behind it.
  async unpaused() {
    for (let page; (page = document.querySelector('#panel[open], #party[open], #encyclopedia[open], #settings[open], #dev[open]'));) {
      await new Promise((done) => page.addEventListener('close', done, { once: true }));
    }
  }

  async play(events) {
    const { board, battle, sound, hud } = this;
    const piece = (uid) => board.pieces.get(uid);
    const slides = []; // units the wind is still moving
    const risen = []; // heroes who have reached a new level
    for (const e of events) {
      await this.unpaused();
      const p = piece(e.uid);
      const u = e.uid && battle.unit(e.uid);
      if (e.t === 'turn') {
        await board.lookAt(u.pos, u.side === 'demon');
      } else if (e.t === 'throw') {
        sound.play('leap');
        await board.carry(p, e.to);
      } else if (e.t === 'move') {
        await board.walk(p, e.path, () => sound.play('step'));
      } else if (e.t === 'ability') {
        const a = ABILITIES[e.id];
        const from = p.at;
        const colour = COLOURS[a.sfx];
        hud.hint(`${u.name}: ${a.name}`);
        const grand = a.from || (a.wonder && a.radius === EVERYWHERE); // it comes down on everyone it touches
        if (!grand) sound.ability(a.art ?? e.id, a.sfx);
        await board.lookAt(e.hex, true);
        if (a.wonder) await hud.banner(a.name, `${u.name} uses a treasure`, 1200);
        if (grand) {
          await board.strike(p, a.anim, e.id);
          if (a.from) await hud.banner(a.name, `${a.from} answers ${u.name}`, 1200);
          sound.ability(a.art ?? e.id, a.sfx);
          // Whoever has fallen is already on the hex where they will get up.
          const on = e.targets.map((id) => battle.unit(id)).filter((t) => t && t !== u || a.hits === 'ally');
          await board.heaven(a.art ?? e.id, on.map((t) => t.pos), HEAVENS[a.art ?? e.id] ?? colour);
          continue;
        }
        if (e.leap) {
          await board.leap(p, e.hex, e.id);
        } else {
          board.face(p, e.hex);
          await board.strike(p, a.anim, e.id);
          const art = a.art ?? e.id;
          if (a.target === 'enemy' && !same(from, e.hex) && distance(from, e.hex) > 1) await board.bolt(from, e.hex, colour, art);
        }
        if (board.effects[e.id] || a.radius !== undefined || a.anim === 'ability') board.burst(e.hex, a.radius ?? 0, colour, a.art ?? e.id);
      } else if (e.t === 'again') {
        board.float(p, 'Acts again', '#f0c95a');
        await board.wait(250);
      } else if (e.t === 'asleep') {
        board.drawBar(p);
        board.float(p, 'Sleeps on', '#b9a6e8');
        await board.wait(500);
      } else if (e.t === 'swallow') {
        await board.swallow(p, piece(e.by));
      } else if (e.t === 'damage') {
        if (p.swallowed) continue;
        p.hp = e.hp;
        p.shield = e.shield;
        board.hurt(p);
        board.drawBar(p);
        sound.play(e.crit ? 'crit' : 'hurt');
        const label = e.soaked === e.amount ? 'Absorbed' : `${e.amount - e.soaked}${e.crit ? '!' : ''}`;
        board.float(p, label, e.crit ? '#f0c95a' : e.poison ? '#a6d45c' : e.wind ? '#b69af0' : e.gale ? '#ffe08a' : e.burn ? { q: '#e6c27a', k: '#a9cf6a', s: '#a6d45c' }[e.on] ?? '#ff9a3d' : e.curse ? '#d96bff' : '#ffffff', e.crit);
        if (e.crit) board.cameras.main.shake(120, 0.004);
        await board.wait(e.poison || e.wind || e.gale || e.burn || e.curse ? 500 : 170);
      } else if (e.t === 'heal' || e.t === 'shield') {
        if (e.t === 'heal') p.hp = e.hp;
        else p.shield = e.shield;
        board.drawBar(p);
        board.float(p, e.t === 'heal' ? `+${e.amount}` : 'Shielded', '#a5e3b2');
        await board.wait(120);
      } else if (e.t === 'status') {
        if (!p) continue;
        board.drawBar(p);
        board.float(p, STATUS[e.type].name, '#e6dfcc');
        await board.wait(160);
      } else if (e.t === 'defeat') {
        sound.play('defeat');
        await board.fall(p);
      } else if (e.t === 'enrage') {
        sound.play('roar');
        board.cameras.main.shake(400, 0.008);
        await hud.banner(u.name, WORD.enrage);
        await this.story.at('enrage');
      } else if (e.t === 'appear' || e.t === 'revive') {
        await board.arrive(u, e.pos);
      } else if (e.t === 'loot') {
        // A chest coming into view shouldn't pull the camera away from the party.
        if (e.kind === 'pouch') await board.lookAt(e.pos, true);
        await board.addLoot(e.id, e.kind, e.pos);
      } else if (e.t === 'found') {
        sound.play('chest');
        await board.openLoot(e.id, p.at);
        p.hp = e.hp;
        board.refresh();
        const [title, text] = this.describe(e);
        board.float(p, title, '#f0c95a');
        hud.found(`${title} and ${e.gold} gold`, text);
        this.drawn = null;
        await board.wait(350);
      } else if (e.t === 'counter') {
        board.float(p, 'Strikes back', '#f0c95a');
        sound.play('hit-light');
        await board.strike(p, 'attack');
      } else if (e.t === 'cured') {
        board.drawBar(p);
      } else if (e.t === 'favour') {
        board.float(p, 'Heaven is listening', '#f0c95a');
        sound.play('chest');
        await board.wait(250);
      } else if (e.t === 'basic') {
        const a = BASICS[e.id];
        hud.hint(`${u.name}: ${a.name}`);
        sound.play(a.sfx);
        board.burst(p.at, 0, e.id === 'rest' ? COLOURS.heal : 0xbfe3f5, e.id);
        await board.wait(200);
      } else if (e.t === 'xp') {
        if (u.hp > 0) board.float(p, e.merit ? `Level ${e.level}!` : `+${e.amount} exp`, e.merit ? '#f0c95a' : '#cfe3ff', !!e.merit);
        if (e.merit) risen.push(u);
      } else if (e.t === 'reward') {
        await board.wait(500);
        await this.story.at(`beaten:${e.camp}`);
        sound.play('heal');
        const camp = PLACE.camps.find((c) => c.id === e.camp);
        if (await this.rewards.show(battle, camp, e) === 'party') await this.openParty(`${camp.name}: beaten.${this.risen(risen)}`, e.items);
        risen.length = 0;
      } else if (e.t === 'travel') {
        await board.march(e.walks.map((w) => ({ p: piece(w.uid), path: w.path, after: w.after })), () => sound.play('step'));
      } else if (e.t === 'camp') {
        const camp = PLACE.camps.find((c) => c.id === e.id);
        board.relax();
        sound.music(camp.boss ? 'boss' : 'battle');
        sound.play('wave');
        hud.setGoals(battle);
        await board.lookAt(camp.units[0][1]);
        await hud.banner(camp.name, camp.boss ? 'The last fight' : camp.seal ? 'Holds a seal' : 'You have been seen');
        await this.story.at(`camp:${camp.id}`);
      } else if (e.t === 'spotted') {
        const camp = PLACE.camps.find((c) => c.id === e.id);
        const n = battle.waiting.filter((x) => x.camp === camp.id).length;
        sound.play('wave');
        hud.setGoals(battle);
        if (PLACE.guest?.prison && PLACE.guest.camp === camp.id) board.light(PLACE.guest.prison);
        await board.lookAt(camp.units[0][1], true);
        hud.found(camp.name, `${n} demons ahead. They haven't noticed you yet.`);
        await board.wait(500);
      } else if (e.t === 'open') {
        sound.play('wind');
        await board.dropWall();
        hud.setGoals(battle);
        await hud.banner('The black wind falls', 'The way to the throne is open');
        await this.story.at('wall-falls');
      } else if (e.t === 'gust') {
        sound.play('wind');
        hud.hint(this.swept(events));
        this.gale = e.way;
        await Promise.all([board.gust(e.way, e.great), hud.banner(e.great ? 'The great gust!' : 'The wind blows!', '', 900)]);
      } else if (e.t === 'blown') {
        // Everyone slides at nearly the same time, unless something else happens to one of them first.
        const sliding = board.blow(p, e.path);
        slides.push(sliding);
        await (events[events.indexOf(e) + 1]?.t === 'blown' ? board.wait(160) : Promise.all(slides.splice(0)));
      } else if (e.t === 'edge') {
        if (e.gone) {
          board.float(p, 'Blown away', '#ffe08a', true);
          await board.blowOff(p, this.gale);
        } else {
          board.float(p, 'Holds on to the edge', '#ff9b7a', true);
          await board.cling(p, this.gale);
        }
      } else if (e.t === 'wind') {
        board.blowing = { way: e.way, force: 1.2 };
      } else if (e.t === 'warning') {
        hud.setWind(battle);
        await hud.banner('The Samadhi Wind is coming', 'Get behind a rock', 1700);
      } else if (e.t === 'calm') {
        board.blowing = null;
        await hud.banner('The wind stops', 'Lingji holds up a pearl', 1200);
      } else if (e.t === 'shed') {
        await board.shed(p, e.to, e.hp);
        sound.play('roar');
        await hud.banner('An empty skin!', 'The real tiger has slipped away', 1500);
        await this.story.at('shed');
      } else if (e.t === 'eyes') {
        board.drawBar(p);
        board.float(p, 'Can see again', '#f0c95a', true);
        sound.play('heal');
        await this.story.at('eyes');
      } else if (e.t === 'guest') {
        sound.play('hit-heavy');
        await board.release();
        await board.arrive(u, e.pos);
        await this.story.at('guest');
        hud.found(u.name, 'He joins you for this battle, and decides for himself what to do.');
      } else if (e.t === 'muster') {
        const movers = e.uids.map((id) => battle.waiting.find((x) => x.uid === id));
        board.blowing = null;
        await board.lookAt(piece(e.uids[0]).at);
        sound.play('wave');
        await hud.banner('A horn sounds', 'The soldiers on the cliff go to guard the cave', 1500);
        await board.depart(movers.map((x) => piece(x.uid)), movers.map((x) => x.pos));
        await this.story.at('muster');
      } else if (e.t === 'end') {
        this.spare = e.treasure ? `You did it without help, and found ${ABILITIES[e.treasure].name} in the cave. ${ABILITIES[e.treasure].desc}` : '';
      }
    }
    if (risen.length) {
      sound.play('heal');
      const names = risen.map((u) => u.name);
      hud.found(names.length === 1 ? `${names[0]} reached level ${risen[0].level}` : 'New levels', `${this.risen(risen).trim()} Open Party to spend it on a skill.`);
      await board.wait(300);
    }
    board.refresh();
    board.relax();
    await board.gliding;
    if (events.length) await board.wait(events.some((e) => e.t === 'damage') ? 350 : 60);
  }
}

const dpr = () => window.devicePixelRatio || 1;
const phaser = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'board',
  transparent: true,
  pixelArt: true,
  scale: { mode: Phaser.Scale.NONE, width: innerWidth * dpr(), height: innerHeight * dpr(), zoom: 1 / dpr() },
  banner: false,
  scene: new Board((board) => {
    const game = new Game(board);
    window.tactics = game; // for poking at the game from the browser console
    game.run();
  }),
});
window.addEventListener('resize', () => {
  phaser.scale.setZoom(1 / dpr());
  phaser.scale.resize(innerWidth * dpr(), innerHeight * dpr());
});
