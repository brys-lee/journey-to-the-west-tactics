// Joins the rules to the screen: takes the player's clicks, runs the demons' turns, plays events back.
import { Battle } from './rules/battle.js';
import { chooseTurn } from './rules/ai.js';
import { ABILITIES, MAP, STATUS } from './rules/data.js';
import { key, same, distance } from './rules/hex.js';
import { Board, Phaser, centre, hexAt } from './view/board.js';
import { Hud } from './view/hud.js';
import { Story } from './view/story.js';
import { Sound } from './view/sound.js';

const COLOURS = { 'hit-heavy': 0xe6dfcc, 'hit-light': 0xe6dfcc, magic: 0x9fd4e8, fire: 0xf08a3c, heal: 0x8fd6a0, leap: 0xf0c95a, roar: 0xe58f86, wind: 0x59676e };
const ALL_HEXES = MAP.flatMap((line, r) => [...line].map((_, c) => ({ c, r })));

class Game {
  constructor(board) {
    this.board = board;
    this.sound = new Sound(board);
    this.story = new Story(board, this.sound);
    this.hud = new Hud(board, {
      arm: (id) => this.arm(id),
      end: () => this.endTurn(),
      mute: () => this.hud.setMuted(this.sound.toggle()),
    });
    this.yours = false;
    this.armed = null;
    this.hover = null;
    const under = (p) => board.hexUnder(p, ABILITIES[this.armed]?.target === 'hex');
    board.input.on('pointermove', (p) => {
      this.hover = under(p);
      this.draw();
    });
    board.input.on('gameout', () => {
      this.hover = null;
      this.draw();
    });
    board.input.on('pointerdown', (p) => {
      this.hover = under(p);
      if (p.rightButtonDown()) this.arm(null);
      else this.click();
    });
    board.input.mouse.disableContextMenu();
    window.addEventListener('keydown', (e) => this.press(e));
  }

  async run() {
    await this.story.load();
    await this.hud.showHelp(true);
    for (;;) {
      const seed = Number(new URLSearchParams(location.search).get('seed')) || Math.floor(Math.random() * 2 ** 31);
      this.battle = new Battle(seed);
      for (const u of this.battle.units) this.board.addPiece(u, u.pos);
      this.hud.show();
      await this.story.play('intro');
      await this.play(this.battle.start());
      await this.loop();
      this.sound.music(this.battle.result);
      await this.story.play(this.battle.result);
      await this.hud.showEnd(this.battle.result);
      for (const p of this.board.pieces.values()) p.box.destroy();
      this.board.pieces.clear();
    }
  }

  async loop() {
    const { battle } = this;
    while (!battle.result) {
      if (battle.active.side === 'hero') {
        await this.playerTurn();
      } else {
        this.draw();
        await this.board.wait(350);
        const plan = chooseTurn(battle);
        if (plan.move) await this.play(battle.move(plan.move));
        if (plan.ability) await this.play(battle.act(plan.ability, plan.hex));
      }
      if (!battle.result) await this.play(battle.endTurn());
    }
  }

  // ---- the player's turn ----

  playerTurn() {
    this.yours = true;
    this.armed = null;
    this.draw();
    return new Promise((done) => {
      this.finishTurn = done;
    });
  }

  endTurn() {
    if (!this.yours) return;
    this.yours = false;
    this.armed = null;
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
    const stuck = battle.moved || !battle.moves(battle.active).size;
    if (battle.result || (battle.acted && stuck)) this.endTurn();
    else this.draw();
  }

  arm(id) {
    if (!this.yours) return;
    if (id && (this.battle.acted || !this.battle.ready(this.battle.active, id))) return;
    // Pressing a self-targeted ability twice uses it.
    if (id && id === this.armed && ABILITIES[id].target === 'self') {
      this.use(id, this.battle.active.pos);
      return;
    }
    this.sound.play('click');
    this.armed = id === this.armed ? null : id;
    this.draw();
  }

  use(id, hex) {
    this.doing(this.battle.act(id, hex));
  }

  // The ability a click on this hex would use, and where it would land.
  aim(hex) {
    const { battle } = this;
    const u = battle.active;
    if (battle.acted || !hex) return null;
    if (this.armed) {
      const a = ABILITIES[this.armed];
      const target = a.target === 'self' && distance(hex, u.pos) <= a.radius ? u.pos : hex;
      return { id: this.armed, hex: target, reason: battle.blocked(u, this.armed, target) };
    }
    if (battle.unitAt(hex)?.side === 'demon') return { id: u.abilities[0], hex, reason: battle.blocked(u, u.abilities[0], hex) };
    return null;
  }

  click() {
    if (!this.yours || !this.hover) return;
    const { battle, hover } = this;
    const aim = this.aim(hover);
    if (aim) {
      if (aim.reason) this.hud.hint(aim.reason);
      else this.use(aim.id, aim.hex);
    } else if (!battle.moved && battle.moves(battle.active).has(key(hover))) {
      this.doing(battle.move(hover));
    }
  }

  press(e) {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || this.hud.panelOpen) return;
    if (e.code === 'KeyM') this.hud.setMuted(this.sound.toggle());
    if (e.code === 'KeyE') this.endTurn();
    if (e.code === 'Escape') this.arm(null);
    const n = /^(?:Digit|Numpad)([1-4])$/.exec(e.code);
    if (n && this.yours) {
      const id = this.battle.active.abilities[n[1] - 1];
      if (id) this.arm(id);
    }
  }

  // ---- drawing the state of play ----

  draw() {
    const { battle, board, hud, hover, yours, armed } = this;
    if (!battle || battle.wave < 0) return;
    const u = battle.active;
    hud.setWave(battle);
    // Rebuild the bars only when the turn itself changed, not on every pointer move.
    const state = [u.uid, u.hp, yours, armed, battle.moved, battle.acted, battle.wave].join();
    if (state !== this.drawn) {
      this.drawn = state;
      hud.setOrder(battle);
      hud.setActive(battle, { armed, yours });
    }

    const marks = { active: u.hp > 0 ? u.pos : null };
    const over = hover && battle.unitAt(hover);
    let hit = null;
    let reason = null;
    let path = null;
    if (yours) {
      if (armed) {
        const a = ABILITIES[armed];
        marks.range = a.target === 'self'
          ? ALL_HEXES.filter((h) => distance(h, u.pos) <= a.radius && battle.tile(h) !== '#')
          : ALL_HEXES.filter((h) => battle.tile(h) !== '#' && distance(h, u.pos) <= a.range && (a.target !== 'hex' || !battle.blocked(u, armed, h)));
      } else if (!battle.moved) {
        const moves = battle.moves(u);
        marks.moves = [...moves.values()].map((m) => m.hex);
        if (hover && moves.has(key(hover))) path = battle.path(u, hover);
      }
      const aim = this.aim(hover);
      if (aim && !aim.reason) {
        const hits = battle.preview(u, aim.id, aim.hex);
        marks.hits = hits.map((h) => h.target.pos);
        hit = hits.find((h) => h.target === over);
      } else if (aim && over) {
        reason = aim.reason;
      }
    }
    board.mark(marks);
    board.markPath(path);
    // The bar below already describes whoever is acting.
    const about = over === u && !hit ? null : over;
    hud.tip(about && board.onPage(hover), about, hit, reason);
    hud.lightOrder(over?.uid);
    hud.hint(this.advice());
  }

  advice() {
    if (!this.yours) return '';
    const { battle, armed } = this;
    if (armed) {
      const t = ABILITIES[armed].target;
      if (t === 'self') return 'Click the marked area to use it, or Esc to cancel';
      return `Choose ${{ enemy: 'a demon', ally: 'a hero', hex: 'an empty hex' }[t]}, or Esc to cancel`;
    }
    if (battle.acted) return 'Move, or end your turn';
    return battle.moved ? 'Attack a demon, choose an ability, or end your turn' : 'Move, attack, or choose an ability';
  }

  // ---- playing events back ----

  async play(events) {
    const { board, battle, sound, hud } = this;
    const piece = (uid) => board.pieces.get(uid);
    for (const e of events) {
      const p = piece(e.uid);
      const u = e.uid && battle.unit(e.uid);
      if (e.t === 'move') {
        await board.walk(p, e.path, () => sound.play('step'));
      } else if (e.t === 'ability') {
        const a = ABILITIES[e.id];
        const from = hexAt(p.box.x, p.box.y - 8);
        const colour = COLOURS[a.sfx];
        hud.hint(`${u.name}: ${a.name}`);
        sound.play(a.sfx);
        if (e.leap) {
          await board.leap(p, e.hex);
        } else {
          board.face(p, centre(e.hex).x);
          await board.strike(p, a.anim);
          if (a.target === 'enemy' && !same(from, e.hex) && distance(from, e.hex) > 1) await board.bolt(from, e.hex, colour);
        }
        if (a.radius !== undefined || a.anim === 'ability') board.burst(e.hex, a.radius ?? 0, colour);
      } else if (e.t === 'damage') {
        p.hp = e.hp;
        p.shield = e.shield;
        board.hurt(p);
        board.drawBar(p);
        sound.play(e.crit ? 'crit' : 'hurt');
        const label = e.soaked === e.amount ? 'Absorbed' : `${e.amount - e.soaked}${e.crit ? '!' : ''}`;
        board.float(p, label, e.crit ? '#f0c95a' : e.poison ? '#a6d45c' : '#ffffff', e.crit);
        if (e.crit) board.cameras.main.shake(120, 0.004);
        await board.wait(e.poison ? 500 : 170);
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
        await hud.banner(u.name, 'It roars, and its strength rises');
        await this.story.play('enrage');
      } else if (e.t === 'appear' || e.t === 'revive') {
        await board.arrive(u, e.pos);
      } else if (e.t === 'wave') {
        await board.wait(300);
        sound.music(e.boss ? 'boss' : 'battle');
        sound.play('wave');
        hud.setWave(battle);
        await hud.banner(e.name, e.boss ? 'The last fight' : `Wave ${e.index + 1}`);
        if (e.index > 0) await this.story.play(e.boss ? 'boss' : `wave${e.index + 1}`);
      }
    }
    board.refresh();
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
