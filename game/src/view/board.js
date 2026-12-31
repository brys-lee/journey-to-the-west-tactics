// Draws the cave and the units, and plays back what happened in the rules as animation.
import * as Phaser from '../../lib/phaser.esm.min.js';
import { settings } from './settings.js';
import { SEE } from '../rules/data.js';
import { LOOK, PLACE } from './place.js';
import { key, same, distance, neighbours } from '../rules/hex.js';
import { preload, prepare, firstFrame, hexArt, picture } from './assets.js';
import { HEXES, CORNERS, ACROSS, DOWN, SKIRT, LEVEL, centre, rows, heightOf, gone, hexAt, paint, trace, SIDES, windOnScreen } from './terrain.js';

const LINE = { move: 0x5faae6, range: 0xdca94a, hit: 0xe0573f, path: 0xe6dfcc, active: 0xf0c95a, ally: 0x5fd884, alarm: 0xe8513c, walk: 0xb47cf0, gain: 0x4fd27a };

// The edges of the whole cave, in art pixels.
const SPOTS = HEXES.map(centre);
const LEFT = Math.min(...SPOTS.map((p) => p.x)) - 32;
const RIGHT = Math.max(...SPOTS.map((p) => p.x)) + 32;
const TOP = Math.min(...SPOTS.map((p) => p.y)) - DOWN;
const BOTTOM = Math.max(...HEXES.map((h) => DOWN * rows(h))) + DOWN + SKIRT;
const EVERY = new Set(HEXES.map(key));

// The box that a whole hex column can be drawn in, on the picture of the ground: left, top, right and bottom.
const span = (h) => {
  const { x, y } = centre(h);
  return [x - LEFT - 34, y - TOP - DOWN - 2, x - LEFT + 34, y - TOP + DOWN + LEVEL * heightOf(h) + SKIRT + 8];
};

// The fog over one hex: thick in the middle, and thinning to nothing just past the middle of the hexes around it.
const DOOR = { x: -15, y: -27 }; // Lingji's feet behind the temple door, from the middle of its hex (house3d.spot)
const PUFF = { x: 74, y: 54 };
function puff() {
  const c = Object.assign(document.createElement('canvas'), { width: PUFF.x * 2, height: PUFF.y * 2 });
  const g = c.getContext('2d');
  const fade = g.createRadialGradient(0, 0, 0, 0, 0, 1);
  for (let i = 0; i <= 10; i++) {
    const t = Math.max(0, (i / 10 - 0.3) / 0.7);
    fade.addColorStop(i / 10, `rgba(0, 0, 0, ${1 - t * t * (3 - 2 * t)})`);
  }
  g.translate(PUFF.x, PUFF.y);
  g.scale(PUFF.x, PUFF.y);
  g.fillStyle = fade;
  g.fillRect(-1, -1, 2, 2);
  return c;
}

// How much of the cave is on screen at once, in art pixels. The camera moves to show the rest.
const VIEW = { width: 1150, height: 600 };

// Things that stand on the ground are drawn back to front by row.
const depthOf = (hex) => 100 + rows(hex) * 10;

// Ground that rises in front of a lower hex has to be drawn over whoever stands behind it.
const hides = (h) => [[1, 1], [0, 1], [1, 0]].some(([c, r]) => {
  const behind = { c: h.c - c, r: h.r - r };
  return behind.c >= 0 && behind.r >= 0 && heightOf(behind) < heightOf(h);
});

export class Board extends Phaser.Scene {
  constructor(onReady) {
    super('board');
    this.onReady = onReady;
    this.pieces = new Map();
    this.loot = new Map();
    this.wall = [];
    this.left = []; // empty skins
    this.known = new Set();
  }

  preload() {
    preload(this);
  }

  create() {
    prepare(this);
    const [, throne] = PLACE.camps.at(-1).units[0];
    // Most of the ground is one big picture under everything.
    const ground = document.createElement('canvas');
    ground.width = RIGHT - LEFT;
    ground.height = BOTTOM - TOP;
    const g = ground.getContext('2d');
    this.raised = new Map();
    this.raisedBorders = new Map();
    this.reasons = [];
    this.standing = []; // everything that stands up from the ground, with its hex, to hide in the dark
    for (const h of HEXES) {
      const { x, y } = centre(h);
      const art = hexArt(this, h, h.c === throne.c && h.r === throne.r);
      if (!art.ground) continue;
      paint(g, h, art.ground, x - LEFT, y - TOP);
      if (hides(h)) {
        const c = document.createElement('canvas');
        c.width = 64;
        c.height = 240;
        const rock = c.getContext('2d');
        paint(rock, h, art.ground, 32, 20);
        // Rock that falls away into a gap must not cover the ground on the near side of the gap.
        rock.globalCompositeOperation = 'destination-out';
        rock.fillStyle = '#000'; // painting leaves a see-through colour behind, which would only half erase it
        for (const near of HEXES.filter((n) => rows(n) > rows(h) && !gone(n))) {
          const p = centre(near);
          if (Math.abs(p.x - x) >= 64) continue;
          trace(rock, near, 32 + p.x - x, 20 + p.y - y);
          rock.fill();
        }
        const name = `ground-${key(h)}`;
        const shown = this.textures.addCanvas(name, Object.assign(document.createElement('canvas'), { width: c.width, height: c.height }));
        this.standing.push({ hex: h, at: this.add.image(x - 32, y - 20, name).setOrigin(0).setDepth(depthOf(h) - 2), rock: { whole: c, shown } });
        this.raised.set(key(h), this.add.graphics().setDepth(depthOf(h) - 1));
        this.raisedBorders.set(key(h), this.add.graphics().setDepth(depthOf(h) - 1.5));
      }
      if (art.prop) {
        const { image, anchor } = art.prop;
        const prop = this.add.image(x, y, art.prop.key).setOrigin(anchor[0] / image.width, anchor[1] / image.height).setDepth(depthOf(h));
        this.standing.push({ hex: h, at: prop });
        // The black wind comes and goes.
        prop.drifts = /(wind|glow)$/.test(art.prop.key);
        if (prop.drifts) this.tweens.add({ targets: prop, alpha: 0.35, y: y - 5, duration: 1500, delay: (x * 7) % 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      }
    }
    // What shows is the ground with the unexplored parts cut out of it.
    this.ground = ground;
    this.mask = Object.assign(document.createElement('canvas'), { width: ground.width, height: ground.height });
    this.veil = Object.assign(document.createElement('canvas'), { width: 80, height: 260 }); // one hex, on its way into the fog
    this.puff = puff();
    const shown = Object.assign(document.createElement('canvas'), { width: ground.width, height: ground.height });
    this.lit = this.textures.addCanvas('ground', shown);
    this.add.image(LEFT, TOP, 'ground').setOrigin(0).setDepth(0);
    this.borders = this.add.graphics().setDepth(40);
    this.marks = this.add.graphics().setDepth(50);
    this.pathMarks = this.add.graphics().setDepth(90);
    this.windMarks = this.add.graphics().setDepth(91);
    this.hold(PLACE.captive);
    this.sand = this.add.graphics().setDepth(4350);
    this.grains = Array.from({ length: PLACE.windy ? 90 : 0 }, () => ({ x: Math.random(), y: Math.random(), pace: 0.5 + Math.random(), size: 0.6 + Math.random() }));
    this.unitMark = this.add.image(0, 0, 'marker').setOrigin(0.5, 1).setDepth(4900).setVisible(false);
    this.fit();
    this.scale.on('resize', () => this.fit());
    this.onReady(this);
  }

  // ---- the dark ----

  // Lights the cave around a hex.
  light(hex) {
    const fresh = HEXES.filter((h) => !this.known.has(key(h)) && distance(h, hex) <= SEE);
    if (!fresh.length) return;
    for (const h of fresh) this.known.add(key(h));
    this.shade(fresh);
  }

  // Draws only what has been explored, fading softly into the fog. fresh: the hexes that have just been lit, when nothing
  // else has changed, so that only the part of the cave around them is drawn again.
  shade(fresh) {
    const { known } = this;
    const hidden = (h) => EVERY.has(key(h)) && !known.has(key(h));
    const m = this.mask.getContext('2d');
    const g = this.lit.getContext('2d');
    // What a hex looks like depends on the ones next to it, so those change as well.
    const changed = fresh && new Set(fresh.flatMap((h) => [h, ...neighbours(h)]).flatMap((h) => [h, ...neighbours(h)]).map(key));
    const spans = (fresh ? HEXES.filter((h) => changed.has(key(h))) : HEXES).map(span);
    const [left, top, right, bottom] = [0, 1, 2, 3].map((i) => (i < 2 ? Math.min : Math.max)(...spans.map((s) => s[i])));
    for (const c of [m, g]) {
      c.save();
      c.beginPath();
      c.rect(left, top, right - left, bottom - top);
      c.clip();
    }
    m.clearRect(left, top, right - left, bottom - top);
    m.lineWidth = 1.5;
    const rim = new Set();
    // Back to front, so that near hexes cover far ones just as the ground does.
    for (const h of HEXES) {
      const s = span(h);
      if (s[0] >= right || s[2] <= left || s[1] >= bottom || s[3] <= top) continue;
      const { x, y } = centre(h);
      const at = [x - LEFT, y - TOP];
      const around = neighbours(h);
      const seen = known.has(key(h));
      const fog = around.filter(hidden);
      if (seen && fog.length) rim.add(key(h));
      m.fillStyle = m.strokeStyle = '#000';
      trace(m, h, ...at);
      if (seen && !fog.length) {
        m.fill();
        m.stroke();
        continue;
      }
      m.globalCompositeOperation = 'destination-out';
      m.fill();
      m.globalCompositeOperation = 'source-over';
      if (!seen && !around.some((n) => known.has(key(n)))) continue;
      // The fog rolls in from every unexplored hex beside this one, at the height of this one.
      const v = this.veil.getContext('2d');
      const [mx, my] = [40, 30];
      v.globalCompositeOperation = 'copy';
      v.fillStyle = v.strokeStyle = '#000';
      v.lineWidth = 1.5;
      trace(v, h, mx, my);
      v.fill();
      v.globalCompositeOperation = 'source-over';
      v.stroke();
      v.globalCompositeOperation = 'destination-out';
      for (const n of seen ? fog : [h, ...fog]) {
        const dx = ACROSS * (n.c - n.r - h.c + h.r);
        const dy = DOWN * (rows(n) - rows(h));
        v.drawImage(this.puff, mx + dx - PUFF.x, my + dy - PUFF.y);
        // Beside and in front of the hex it covers the rock face too.
        if (dy >= 0) v.drawImage(this.puff, 0, PUFF.y, PUFF.x * 2, 1, mx + dx - PUFF.x, my + dy, PUFF.x * 2, this.veil.height);
      }
      m.drawImage(this.veil, at[0] - mx, at[1] - my);
    }
    g.globalCompositeOperation = 'copy';
    const box = [left, top, right - left, bottom - top];
    g.drawImage(this.ground, ...box, ...box);
    g.globalCompositeOperation = 'destination-in';
    g.drawImage(this.mask, ...box, ...box);
    m.restore();
    g.restore();
    this.lit.refresh();
    for (const { hex, at, rock } of this.standing) {
      const seen = known.has(key(hex));
      at.setVisible(rock ? seen || neighbours(hex).some((n) => known.has(key(n))) : seen);
      if (rock && at.visible && (!changed || changed.has(key(hex)))) {
        // Raised rock fades exactly as the ground around it does.
        const r = rock.shown.getContext('2d');
        r.globalCompositeOperation = 'copy';
        r.drawImage(rock.whole, 0, 0);
        r.globalCompositeOperation = 'destination-in';
        r.drawImage(this.mask, LEFT - at.x, TOP - at.y);
        rock.shown.refresh();
      } else if (!rock && !at.drifts && (!changed || changed.has(key(hex)))) at.setAlpha(rim.has(key(hex)) ? 0.6 : 1);
    }
    for (const w of this.wall) w.setVisible(known.has(key(w.hex)));
    for (const p of this.pieces.values()) p.box.setVisible(known.has(key(p.at)));
    this.changed?.();
  }

  // Picks a zoom that suits the window, and keeps looking at the same place.
  fit() {
    const dpr = window.devicePixelRatio || 1;
    const top = 70 * dpr;
    const bottom = (window.innerWidth <= 900 ? 200 : 140) * dpr;
    const { width, height } = this.scale;
    const room = Math.min(width / VIEW.width, (height - top - bottom) / VIEW.height);
    // Pixel art is crispest at whole sizes, so use one when it is close to filling the space.
    const whole = room % 1 > 0.93 ? Math.ceil(room) : Math.floor(room);
    const zoom = whole / room > 0.9 ? whole : room;
    const cam = this.cameras.main;
    cam.setZoom(zoom);
    // What can be seen between the top and bottom bars.
    this.seen = { width: width / zoom, height: (height - top - bottom) / zoom, shift: (bottom - top) / 2 / zoom };
    this.look(this.eye ?? { x: (LEFT + RIGHT) / 2, y: (TOP + BOTTOM) / 2 });
  }

  // Points the camera at a place, without going far past the edges of the cave.
  look({ x, y }) {
    const keep = (v, a, b, size) => (b - a <= size ? (a + b) / 2 : Math.min(b - size / 2, Math.max(a + size / 2, v)));
    this.eye = { x: keep(x, LEFT - 60, RIGHT + 60, this.seen.width), y: keep(y, TOP - 70, BOTTOM + 20, this.seen.height) };
    this.cameras.main.centerOn(this.eye.x, this.eye.y + this.seen.shift);
    this.keepReasons();
    this.changed?.();
  }

  // Glides to a hex. With `loosely` it stays put when the hex is already comfortably in view.
  async lookAt(hex, loosely) {
    const to = centre(hex);
    const { x, y } = this.eye;
    const off = Math.max(Math.abs(to.x - x) / this.seen.width, Math.abs(to.y - 30 - y) / this.seen.height);
    if (off < (loosely ? 0.3 : 0.08)) return;
    this.glide?.stop();
    this.gliding = new Promise((done) => {
      this.glide = this.tweens.addCounter({
        from: 0, to: 1, duration: 260 + Math.min(1, off) * 260, ease: 'Sine.easeInOut',
        onUpdate: (t) => { const k = t.getValue(); this.look({ x: x + (to.x - x) * k, y: y + (to.y - 30 - y) * k }); },
        onComplete: done, onStop: done,
      });
    });
    await this.gliding;
  }

  // Points the camera at a place at once, for the small map.
  jump(spot) {
    this.glide?.stop();
    this.look(spot);
  }

  // Moves the camera by a distance on the screen, for dragging and the arrow keys.
  drag(dx, dy) {
    this.glide?.stop();
    const { zoom } = this.cameras.main;
    this.look({ x: this.eye.x - dx / zoom, y: this.eye.y - dy / zoom });
  }

  // The hex under the pointer. Pointing at a unit's body, up to the waist, counts as pointing at its hex
  // (any higher would cover the middle of the hex behind), and so does pointing at a chest or pouch. That is skipped when
  // `floorOnly` is set or somebody stands on the hex right under the pointer.
  hexUnder(pointer, floorOnly) {
    const p = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
    const hex = hexAt(p.x, p.y);
    const standing = ({ u }) => hex && u.pos.c === hex.c && u.pos.r === hex.r;
    const pieces = [...this.pieces.values()];
    if (floorOnly || pieces.some(standing)) return hex;
    const body = pieces
      .filter((q) => Math.abs(p.x - q.box.x) < (q.u.boss ? 26 : 14) && p.y < q.box.y && p.y > q.box.y - 26)
      .sort((a, b) => b.box.y - a.box.y)[0];
    if (body) return { ...body.u.pos };
    const prize = [...this.loot.values()].find((l) => Math.abs(p.x - l.x) < 14 && p.y < l.y && p.y > l.y - 26);
    return prize ? { ...prize.hex } : hex;
  }

  // Where a hex is on the page, in CSS pixels.
  onPage(hex) {
    const { x, y } = centre(hex);
    const v = this.cameras.main.worldView;
    const k = this.cameras.main.zoom / (window.devicePixelRatio || 1);
    return { x: (x - v.x) * k, y: (y - v.y) * k };
  }

  // Whether a hex shows between the bars at the top and the bottom.
  inView(hex) {
    const { x, y } = this.onPage(hex);
    const floor = document.querySelector('#bottom').getBoundingClientRect().top;
    return x > 40 && x < innerWidth - 40 && y > 110 && y < floor - 20;
  }

  // ---- hex highlights ----

  outline(hex, colour, fill, width) {
    const g = this.raised.get(key(hex)) ?? this.marks;
    const { x, y } = centre(hex);
    const pts = CORNERS.map(([a, b]) => ({ x: x + a * 0.94, y: y + b * 0.94 }));
    if (fill) g.fillStyle(colour, fill).fillPoints(pts, true);
    if (width) g.lineStyle(width, colour, 0.9).strokePoints(pts, true);
  }

  // strikes and walks: where demons could strike, and walk to.
  // allies: heroes pointed at, or about to be helped. gains: demons that would be hit harder than usual.
  mark({ active, moves = [], range = [], hits = [], gains = [], allies = [], strikes = [], walks = [], point }) {
    this.marks.clear();
    for (const g of this.raised.values()) g.clear();
    for (const h of strikes) this.outline(h, LINE.hit, 0.2, 1);
    for (const h of walks) this.outline(h, LINE.walk, 0.34, 1);
    for (const h of moves) this.outline(h, LINE.move, 0.3, 1);
    this.area(range, LOOK.range ?? LINE.range);
    for (const h of hits) this.outline(h, LINE.hit, 0.35, 1.5);
    for (const h of gains) this.outline(h, LINE.gain, 0.5, 2);
    for (const h of allies) this.outline(h, LINE.ally, 0.4, 2.5);
    if (active) this.outline(active, LINE.active, 0, 2);
    if (point) this.outline(point, 0xffffff, 0.45, 4);
  }

  // Tints a whole area, with one strong line round the outside, so that how far an attack reaches reads on any ground.
  area(hexes, colour) {
    const inside = new Set(hexes.map(key));
    for (const h of hexes) {
      this.outline(h, colour, 0.3, 0.5);
      const g = this.raised.get(key(h)) ?? this.marks;
      const { x, y } = centre(h);
      SIDES.forEach(([c, r], i) => {
        if (inside.has(key({ c: h.c + c, r: h.r + r }))) return;
        const [[ax, ay], [bx, by]] = [CORNERS[i], CORNERS[(i + 1) % 6]];
        const line = [x + ax * 0.95, y + ay * 0.95, x + bx * 0.95, y + by * 0.95];
        g.lineStyle(5, 0x140a1c, 0.55).lineBetween(...line);
        g.lineStyle(2.5, colour, 1).lineBetween(...line);
      });
    }
  }

  // Draws a line on the ground around the hexes where a fight would start, wherever
  // somebody could walk in. It stays open where it runs into rock, water or the dark.
  border(hexes, walkable) {
    for (const g of [this.borders, ...this.raisedBorders.values()]) g.clear();
    for (const h of HEXES.filter((x) => hexes.has(key(x)) && this.known.has(key(x)))) {
      const g = this.raisedBorders.get(key(h)) ?? this.borders;
      const { x, y } = centre(h);
      const at = CORNERS.map(([a, b]) => ({ x: x + a * 0.95, y: y + b * 0.95 }));
      g.fillStyle(LINE.alarm, 0.1).fillPoints(at, true);
      SIDES.forEach(([c, r], i) => {
        const next = { c: h.c + c, r: h.r + r };
        if (hexes.has(key(next)) || !this.known.has(key(next)) || !walkable(next)) return;
        const [p, q] = [at[i], at[(i + 1) % 6]];
        g.lineStyle(5, LINE.alarm, 0.25).lineBetween(p.x, p.y, q.x, q.y);
        g.lineStyle(2, LINE.alarm, 1).lineBetween(p.x, p.y, q.x, q.y);
      });
    }
  }

  // A marker over the unit on a hex, for a face pointed at in the turn order.
  markUnit(point) {
    const p = point && [...this.pieces.values()].find((x) => x.box.visible && same(x.at, point));
    this.unitMark.setVisible(!!p);
    if (p) this.unitMark.setPosition(p.box.x, p.box.y + p.top - 8);
  }

  // Says over each unit about to be hit why it takes more damage than usual, or less.
  explain(whys) {
    const now = JSON.stringify([whys, settings.text]);
    if (now === this.explained) return;
    this.explained = now;
    for (const t of this.reasons) t.destroy();
    this.reasons = whys.flatMap(({ uid, why }) => {
      const p = this.pieces.get(uid);
      return p ? why.map(({ name, by, good }, i) => {
        const t = this.add.text(p.box.x, p.box.y + p.top - 4 - (why.length - 1 - i) * 15 * settings.text, `${name} ${by}`, {
          fontFamily: "'Jersey 15', sans-serif", fontSize: `${18 * settings.text}px`, color: good ? '#7dffa0' : '#ff7a66', stroke: '#07060d', strokeThickness: 3,
        }).setOrigin(0.5, 1).setDepth(4950).setResolution(4);
        t.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
        return Object.assign(t, { home: t.y, below: (why.length - 1 - i) * 15 * settings.text, lines: why.length });
      }) : [];
    });
    this.keepReasons();
  }

  // Keeps those words below the bar at the top. A boss is so tall that they would be behind it otherwise.
  keepReasons() {
    if (!this.reasons.length) return;
    const { zoom } = this.cameras.main;
    const k = zoom / (window.devicePixelRatio || 1);
    const bar = document.querySelector('#order').getBoundingClientRect().bottom + 6;
    const top = this.eye.y + this.seen.shift - this.cameras.main.height / zoom / 2 + bar / k;
    for (const t of this.reasons) t.y = Math.max(t.home, top + t.lines * 15 * settings.text + 5 - t.below);
  }

  markPath(path) {
    const g = this.pathMarks.clear();
    if (!path?.length) return;
    path.forEach((h, i) => {
      const { x, y } = centre(h);
      g.fillStyle(LINE.path, 0.9).fillEllipse(x, y, i === path.length - 1 ? 18 : 8, i === path.length - 1 ? 9 : 4);
    });
  }

  // ---- loot ----

  async addLoot(id, kind, hex) {
    const { x, y } = centre(hex);
    const { key: name, image, anchor } = picture(this, kind, kind);
    const at = this.add.image(x, y - 26, name).setOrigin(anchor[0] / image.width, anchor[1] / image.height).setDepth(depthOf(hex)).setAlpha(0);
    at.hex = { ...hex };
    this.loot.set(id, at);
    await this.tween(at, { y, alpha: 1, duration: 260, ease: 'Bounce.easeOut' });
  }

  async openLoot(id, hex) {
    const at = this.loot.get(id);
    this.loot.delete(id);
    this.burst(hex, 0, 0xf0c95a);
    await this.tween(at, { y: at.y - 18, alpha: 0, duration: 320, ease: 'Quad.easeOut' });
    at.destroy();
  }

  // Takes everyone and everything off the board, ready for a new battle.
  clear() {
    for (const p of this.pieces.values()) p.box.destroy();
    for (const l of [...this.loot.values(), ...this.left]) l.destroy();
    this.left = [];
    this.blowing = null;
    this.pieces.clear();
    this.loot.clear();
    this.known.clear();
  }

  // Shows a cave that has already been partly explored.
  recall(known) {
    this.known = new Set(HEXES.map(key).filter((k) => known.has(k)));
    this.shade();
  }

  // The wall of black wind across the way to the throne.
  raiseWall(hexes = PLACE.barrier) {
    for (const w of this.wall) w.destroy();
    this.wall = hexes.flatMap((h, n) => {
      const { x, y } = centre(h);
      const { key: name, image, anchor } = picture(this, 'cave_wind', 'wind');
      return [-18, 0, 18].map((dx, i) => {
        const wisp = this.add.image(x + dx, y + (i === 1 ? 6 : -4), name).setOrigin(anchor[0] / image.width, anchor[1] / image.height).setScale(1, 1.5).setDepth(depthOf(h) + 2);
        wisp.hex = h;
        this.tweens.add({ targets: wisp, x: wisp.x + 6, alpha: 0.55, duration: 700 + i * 160, delay: n * 90, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        return wisp;
      });
    });
  }

  async dropWall() {
    await this.lookAt(PLACE.barrier[Math.floor(PLACE.barrier.length / 2)]);
    this.cameras.main.shake(400, 0.004);
    this.wall.forEach((w) => this.tweens.killTweensOf(w));
    await this.tween(this.wall, { alpha: 0, y: '-=60', duration: 900, ease: 'Quad.easeIn' });
    for (const w of this.wall) w.destroy();
    this.wall = [];
  }

  // ---- the wind ----

  // Where the next gust would carry one unit: a trail of dots on the ground, and a ring round the hex where it ends.
  // Both are red when it goes over the edge or falls. go: { from, path, edge, drop, way }, or null for nothing.
  markWind(go) {
    const g = this.windMarks.clear();
    if (!go || !(go.path.length || go.edge)) return;
    const { from, path, edge, drop, harm, way } = go;
    const colour = edge || drop || harm ? 0xff6a4c : 0xffffff;
    const { x, y } = windOnScreen(way);
    const points = [from, ...path].map(centre);
    const end = points.at(-1);
    if (edge) points.push({ x: end.x + x * 0.8, y: end.y + y * 0.8 });
    points.slice(1).forEach((b, i) => {
      const a = points[i];
      for (const t of [0.33, 0.66, ...(i < points.length - 2 ? [1] : [])]) {
        const at = [a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t];
        g.fillStyle(0x2a1408, 0.45).fillEllipse(at[0], at[1] + 1, 8, 6).fillStyle(colour, 0.95).fillEllipse(...at, 6, 4);
      }
    });
    const ring = CORNERS.map(([a, b]) => ({ x: end.x + a * 0.8, y: end.y + b * 0.8 }));
    if (!edge) g.fillStyle(colour, 0.16).fillPoints(ring, true).lineStyle(2, colour, 0.9).strokePoints(ring, true);
  }

  // Sand drifts across the view the way the wind will blow next, and races past during a gust.
  update(time, step) {
    if (!this.blowing || !this.grains.length || !this.seen) return;
    const { way, force } = this.blowing;
    const { x, y } = windOnScreen(way);
    const long = Math.hypot(x, y);
    const view = this.cameras.main.worldView;
    const g = this.sand.clear();
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const wrap = (v) => ((v % 1) + 1) % 1;
    for (const p of this.grains) {
      const pace = calm ? 0 : force * p.pace * step * 0.09;
      p.x = wrap(p.x + (x / long) * pace / view.width);
      p.y = wrap(p.y + (y / long) * pace / view.height);
      const [px, py] = [view.x + p.x * view.width, view.y + p.y * view.height];
      const tail = 5 + force * 4 * p.size;
      g.lineStyle(p.size, 0xffe9b0, Math.min(0.75, 0.22 + force * 0.05)).lineBetween(px, py, px - (x / long) * tail, py - (y / long) * tail);
    }
  }

  async gust(way, great) {
    this.windMarks.clear();
    this.blowing = { way, force: great ? 16 : 10 };
    const view = this.cameras.main.worldView;
    const haze = this.add.rectangle(view.centerX, view.centerY, view.width * 2, view.height * 2, 0xe2b04a).setAlpha(0).setDepth(4340);
    this.cameras.main.shake(700, great ? 0.007 : 0.003);
    await this.tween(haze, { alpha: great ? 0.42 : 0.24, duration: 450 });
    this.tweens.add({ targets: haze, alpha: 0, delay: 500, duration: 700, onComplete: () => haze.destroy() });
  }

  // Slides a unit along the ground, leaning with the wind. A faded copy stays a moment where it stood, to show how far it went.
  async blow(p, path) {
    this.lookAt(path.at(-1), true);
    const from = this.add.sprite(p.box.x, p.box.y, p.sprite.texture.key, p.sprite.frame.name).setOrigin(p.sprite.originX, p.sprite.originY)
      .setScale(p.sprite.scaleX, p.sprite.scaleY).setTint(0xffe9b0).setAlpha(0.6).setDepth(depthOf(p.at) + 0.5);
    this.tweens.add({ targets: from, alpha: 0, delay: 700, duration: 700, onComplete: () => from.destroy() });
    const lean = Math.sign(centre(path.at(-1)).x - p.box.x) * 14;
    for (const h of path) {
      const { x, y } = centre(h);
      p.box.setDepth(Math.max(p.box.depth, depthOf(h) + 1));
      await this.tween(p.box, { x, y, angle: lean, duration: 190 });
      p.box.setDepth(depthOf(h) + 1);
      p.at = { ...h };
      this.settle(p);
    }
    this.float(p, `Blown ${path.length} ${path.length === 1 ? 'hex' : 'hexes'}`, '#fff4dc');
    await this.tween(p.box, { angle: 0, duration: 120 });
  }

  // Swept over the edge, but climbs back up.
  async cling(p, way) {
    const { x, y } = windOnScreen(way);
    const home = { x: p.box.x, y: p.box.y };
    await this.tween(p.box, { x: home.x + x * 0.7, y: home.y + y * 0.7 + 14, angle: x < 0 ? -35 : 35, duration: 260, ease: 'Quad.easeOut' });
    await this.wait(250);
    await this.tween(p.box, { ...home, angle: 0, duration: 320 });
  }

  // Over the side of the ridge and away.
  async blowOff(p, way) {
    const { x, y } = windOnScreen(way);
    p.swallowed = true;
    p.box.setDepth(y < 0 ? depthOf(p.at) - 5 : 4000);
    await this.tween(p.box, { x: p.box.x + x * 1.6, y: p.box.y + y * 1.6 - 30, angle: x < 0 ? -150 : 150, duration: 420, ease: 'Quad.easeOut' });
    await this.tween(p.box, { y: '+=240', alpha: 0, angle: x < 0 ? -330 : 330, duration: 520, ease: 'Quad.easeIn' });
  }

  // The tiger falls, but only its skin stays down. The tiger itself is on another hex.
  async shed(p, to, hp) {
    p.bar.clear();
    if (p.k.animated) {
      p.sprite.removeAllListeners('animationcomplete');
      this.pose(p, 'defeat');
      await this.wait(700);
    }
    const skin = this.add.sprite(p.box.x, p.box.y, p.sprite.texture.key, p.sprite.frame.name).setOrigin(p.sprite.originX, p.sprite.originY)
      .setScale(p.sprite.scaleX, p.sprite.scaleY).setAlpha(0.8).setTint(0xb8a890).setDepth(depthOf(p.at) + 0.5);
    this.left.push(skin);
    p.box.setAlpha(0);
    await this.wait(500);
    const { x, y } = centre(to);
    p.box.setPosition(x, y).setDepth(depthOf(to) + 1);
    p.at = { ...to };
    p.hp = hp;
    p.shield = 0;
    this.idle(p);
    this.drawBar(p);
    await this.lookAt(to);
    this.settle(p);
    this.burst(to, 1, 0xe6983e);
    await this.tween(p.box, { alpha: 1, duration: 200 });
  }

  // Demons leave one place for another that may be out of sight.
  async depart(pieces, spots) {
    await Promise.all(pieces.map(async (p, i) => {
      await this.wait(i * 140);
      this.turn(p, false, true);
      if (p.k.animated) this.pose(p, 'move');
      await this.tween(p.box, { x: '+=52', y: '-=70', alpha: 0, duration: 900 });
      const { x, y } = centre(spots[i]);
      p.at = { ...spots[i] };
      p.box.setPosition(x, y).setDepth(depthOf(p.at) + 1).setAlpha(1);
      this.turn(p, true, false);
      this.idle(p);
      this.settle(p);
    }));
  }

  // Whoever is tied up on this map. It is only a picture, and takes no part.
  hold(captive) {
    if (!captive) return;
    const { x, y } = centre(captive.pos);
    const k = this.kit[captive.id];
    const at = this.add.sprite(x, y - 2, k.key, k.animated ? 0 : undefined).setScale(k.scale).setDepth(depthOf(captive.pos) + 1);
    const [w, h, anchor] = k.sheets ? [...k.sheets.size, k.sheets.anchor] : [...k.size, k.anchor];
    at.setOrigin(anchor[0] / w, anchor[1] / h);
    if (k.animated) at.play(`${captive.id}-idle${k.sheets ? '-down_left' : ''}`);
    const rope = this.add.graphics().setDepth(depthOf(captive.pos) + 2);
    for (const d of [-22, -16, -10]) rope.lineStyle(3, 0x3a2414).lineBetween(x - 9, y + d, x + 9, y + d + 2).lineStyle(1.5, 0xd8b878).lineBetween(x - 9, y + d, x + 9, y + d + 2);
    this.standing.push({ hex: captive.pos, at }, { hex: captive.pos, at: rope });
  }

  // The temple a guest is locked in, with bars across the door while `locked`.
  imprison(locked) {
    const { guest } = PLACE;
    if (!guest?.prison) return;
    for (const o of this.jail ?? []) o.destroy();
    this.standing = this.standing.filter(({ at }) => !this.jail?.includes(at));
    const hex = guest.prison;
    const { x, y } = centre(hex);
    const part = (id, above) => {
      const { key: name, image, anchor } = picture(this, id, 'rock');
      return this.add.image(x, y, name).setOrigin(anchor[0] / image.width, anchor[1] / image.height).setDepth(depthOf(hex) + above);
    };
    this.jail = [part('ridge_temple_inside', 0), part('ridge_temple', 0.2)];
    if (locked) {
      const k = this.kit[guest.id];
      const [w, h, anchor] = k.sheets ? [...k.sheets.size, k.sheets.anchor] : [...k.size, k.anchor];
      // Small enough for the light above the shoulders to show in the doorway.
      const inside = this.add.sprite(x + DOOR.x, y + DOOR.y, k.key, k.animated ? 0 : undefined).setScale(k.scale * 0.55).setOrigin(anchor[0] / w, anchor[1] / h).setDepth(depthOf(hex) + 0.1);
      if (k.animated) inside.play(`${guest.id}-idle${k.sheets ? '-down_left' : ''}`);
      this.jail.push(inside, part('ridge_temple_bars', 0.3));
    }
    this.standing.push(...this.jail.map((at) => ({ hex, at })));
  }

  // The bars fall away from the door.
  async release() {
    const [, , inside, bars] = this.jail ?? [];
    if (!bars) return;
    await this.lookAt(PLACE.guest.prison);
    this.cameras.main.shake(180, 0.004);
    await this.tween(bars, { y: bars.y + 16, angle: 9, alpha: 0, duration: 520, ease: 'Quad.easeIn' });
    await this.tween(inside, { x: inside.x + 6, y: inside.y + 12, alpha: 0, duration: 380 });
    this.imprison(false);
    this.shade();
  }

  // ---- units ----

  addPiece(u, pos) {
    const { x, y } = centre(pos);
    const k = this.kit[u.art];
    const sprite = this.add.sprite(0, 0, k.key, k.animated ? 0 : undefined).setScale(k.scale);
    const shadow = this.add.ellipse(0, 0, u.boss ? 60 : 34, u.boss ? 26 : 15, 0x000000, 0.25);
    const bar = this.add.graphics();
    const box = this.add.container(x, y, [shadow, sprite, bar]).setDepth(depthOf(pos) + 1);
    const piece = { box, at: { ...pos }, sprite, bar, u, k, top: (k.top - k.anchor[1]) * k.scale - 9, hp: u.hp, shield: u.shield };
    this.turn(piece, u.side === 'demon', false);
    if (u.summoned) sprite.setTint(0xb8d8ff);
    this.pieces.set(u.uid, piece);
    box.setVisible(this.known.has(key(pos)));
    this.idle(piece);
    this.drawBar(piece);
    return piece;
  }

  // Faces a unit left or right, and away from the camera or towards it. Without a picture for each
  // direction the one there is gets mirrored, and its anchor with it.
  turn(p, left, up) {
    p.left = left;
    p.up = up;
    if (p.k.sheets) {
      const { size, anchor } = p.k.sheets;
      p.view = `${up ? 'up' : 'down'}_${left ? 'left' : 'right'}`;
      p.sprite.setOrigin(anchor[0] / size[0], anchor[1] / size[1]);
      if (p.row) this.pose(p, p.row, p.sprite.anims.currentFrame?.index - 1 || 0);
      return;
    }
    if (p.k.views) {
      p.sprite.setTexture(`art-${p.u.art}-${up ? 'up' : 'down'}_${left ? 'left' : 'right'}`).setOrigin(p.k.anchor[0] / p.k.size[0], p.k.anchor[1] / p.k.size[1]);
      return;
    }
    const ax = p.k.anchor[0] / p.k.size[0];
    p.sprite.setFlipX(left).setOrigin(left ? 1 - ax : ax, p.k.anchor[1] / p.k.size[1]);
  }

  // Fades anyone tall who is standing in front of this hex, so that it can be seen.
  reveal(hex) {
    const at = hex && centre(hex);
    for (const p of this.pieces.values()) {
      const covers = at && rows(hex) < rows(p.at) && at.y < p.box.y && at.y > p.box.y + p.top && Math.abs(at.x - p.box.x) < (p.u.boss ? 56 : 30);
      p.sprite.setAlpha(covers ? 0.45 : 1);
    }
  }

  drawBar(p) {
    this.showStatuses(p);
    const w = p.u.boss ? 60 : 30;
    const g = p.bar.clear();
    g.fillStyle(0x000000, 0.85).fillRect(-w / 2 - 1, p.top - 1, w + 2, 5);
    g.fillStyle(p.u.side === 'hero' ? 0x6fb7a6 : 0xc23b2c).fillRect(-w / 2, p.top, Math.ceil((w * p.hp) / p.u.maxHp), 3);
    if (p.shield) g.fillStyle(0xbfe3f5).fillRect(-w / 2, p.top - 3, Math.min(w, (w * p.shield) / 24), 2);
    // One coloured pip for each status.
    const colours = { bind: 0xf0c95a, slow: 0x7f9fd8, taunt: 0xe58f86, guard: 0xbfe3f5, frenzy: 0xe0573f, poison: 0x8fc04a, sleep: 0xb9a6e8, blind: 0xe8c060, twice: 0xffe08a, undying: 0x7ee0a8 };
    Object.keys(p.u.status).forEach((s, i) => g.fillStyle(colours[s]).fillRect(-w / 2 + i * 6, p.top + 5, 5, 3));
  }

  // Brings every health bar in line with the rules, once the animation has caught up.
  refresh() {
    for (const p of this.pieces.values()) {
      p.hp = p.u.hp;
      p.shield = p.u.shield;
      this.drawBar(p);
    }
  }

  // Turns a unit towards a hex. Straight up, down or across keeps the other half of where it was facing.
  face(p, hex) {
    const across = (hex.c - hex.r) - (p.at.c - p.at.r);
    const down = rows(hex) - rows(p.at);
    this.turn(p, across ? across < 0 : p.left, down ? down < 0 : p.up);
  }

  tween(targets, props) {
    return new Promise((done) => this.tweens.add({ targets, ...props, onComplete: done }));
  }

  wait(ms) {
    return new Promise((done) => this.time.delayedCall(ms, done));
  }

  // Plays a row, facing the way the unit is facing.
  pose(p, row, startFrame = 0) {
    p.row = row;
    p.sprite.play({ key: `${p.u.art}-${row}${p.k.sheets ? `-${p.view}` : ''}`, startFrame });
  }

  // Loops the art for each status, half of it behind the unit and half in front.
  showStatuses(p) {
    p.auras ??= new Map();
    const now = [...Object.keys(p.u.status), ...(p.shield ? ['shield'] : [])].filter((s) => this.statuses[s]);
    for (const [s, pair] of p.auras) {
      if (now.includes(s)) continue;
      pair.forEach((a) => a.destroy());
      p.auras.delete(s);
    }
    for (const s of now) {
      if (p.auras.has(s)) continue;
      const e = this.statuses[s][p.u.boss ? 'boss' : 'normal'];
      const name = `status-${s}${p.u.boss ? '-boss' : ''}`;
      const pair = ['back', 'front'].map((side) => this.add.sprite(0, 0, ...firstFrame(this, name)).setOrigin(e.anchor[0] / e.size[0], e.anchor[1] / e.size[1]).play(`${name}-${side}`));
      p.box.addAt(pair[0], 1);
      p.box.addAt(pair[1], p.box.getIndex(p.sprite) + 1);
      p.auras.set(s, pair);
    }
  }

  // ---- poses: from an animation sheet when there is one, otherwise by moving the still picture ----

  still(p) {
    this.tweens.killTweensOf(p.sprite);
    p.sprite.setPosition(0, 0).setAngle(0);
  }

  idle(p) {
    if (p.k.animated) {
      this.pose(p, 'idle', p.u.uid % 6);
      return;
    }
    this.still(p);
    this.tweens.add({ targets: p.sprite, y: -1.5, duration: 750, delay: (p.u.uid % 5) * 130, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  // Plays a row once and then goes back to idle. Resolves at the moment of impact.
  strike(p, row, id) {
    if (p.k.animated) {
      if (p.k.sheets?.moves[id]) row = id;
      p.sprite.removeAllListeners('animationcomplete');
      this.pose(p, row);
      p.sprite.once('animationcomplete', () => this.idle(p));
      return this.wait(row === 'hurt' ? 0 : p.k.lands?.(row) ?? 300);
    }
    this.still(p);
    const way = p.left ? -1 : 1;
    const steps = {
      attack: [
        { x: -7 * way, angle: -7 * way, duration: 170, ease: 'Quad.easeOut' },
        { x: 16 * way, angle: 9 * way, duration: 110, ease: 'Quad.easeIn' },
        { x: 0, angle: 0, duration: 200, ease: 'Quad.easeOut' },
      ],
      ability: [
        { y: -10, duration: 240, ease: 'Quad.easeOut' },
        { y: -8, duration: 130 },
        { y: 0, duration: 140, ease: 'Quad.easeIn' },
      ],
      hurt: [
        { x: -7 * way, angle: -9 * way, duration: 60 },
        { x: 0, angle: 0, duration: 220, ease: 'Quad.easeOut' },
      ],
    }[row];
    this.tweens.chain({ targets: p.sprite, tweens: steps, onComplete: () => this.idle(p) });
    return this.wait(row === 'hurt' ? 0 : 280);
  }

  float(p, text, colour, big) {
    const t = this.add.text(p.box.x, p.box.y + p.top - 3, text, {
      fontFamily: 'Palatino Linotype, Palatino, Georgia, serif', fontSize: `${(big ? 24 : 17) * settings.text}px`, fontStyle: 'bold',
      color: colour, stroke: '#0b1112', strokeThickness: 4,
    }).setOrigin(0.5, 1).setDepth(5000).setResolution(4);
    t.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
    this.tweens.add({ targets: t, y: t.y - 24, alpha: { from: 1, to: 0, delay: 500, duration: 400 }, duration: 900, onComplete: () => t.destroy() });
  }

  // Standing units look towards the camera. They only turn their backs to walk or strike that way.
  relax() {
    for (const p of this.pieces.values()) this.turn(p, p.left, false);
  }

  // The whole party on the move, with the camera on whoever leads.
  // A unit has come to a new hex: heroes light it up, and demons can walk out of the dark.
  settle(p) {
    if (p.u.side === 'hero') this.light(p.at);
    p.box.setVisible(p.u.side === 'hero' || this.known.has(key(p.at)));
    this.changed?.();
  }

  async march(walks, onStep) {
    await Promise.all(walks.filter((w) => w.path.length).map(async ({ p, path, after = 0 }, i) => {
      await this.wait(i * 90 + after * 115); // `after` is how many steps the first walker takes before this one starts
      await this.walk(p, path, i ? null : onStep, 115);
    }));
  }

  async walk(p, path, onStep, pace = 175) {
    if (p.k.animated) this.pose(p, 'move');
    else this.still(p);
    for (const h of path) {
      const { x, y } = centre(h);
      this.face(p, h);
      p.box.setDepth(Math.max(p.box.depth, depthOf(h) + 1));
      onStep?.();
      this.lookAt(h, true);
      if (!p.k.animated) this.tweens.add({ targets: p.sprite, y: -7, angle: p.left ? -3 : 3, duration: 85, yoyo: true, ease: 'Quad.easeOut' });
      await this.tween(p.box, { x, y, duration: pace });
      p.box.setDepth(depthOf(h) + 1);
      p.at = { ...h };
      this.settle(p);
    }
    this.idle(p);
  }

  async leap(p, hex, id) {
    const { x, y } = centre(hex);
    this.face(p, hex);
    if (p.k.animated) {
      this.pose(p, p.k.sheets?.moves[id] ? id : 'ability');
    } else {
      this.still(p);
      this.tweens.add({ targets: p.sprite, angle: p.left ? -360 : 360, duration: 420 });
    }
    p.box.setDepth(4000);
    this.lookAt(hex, true);
    const rise = Math.min(p.box.y, y) - 90;
    await this.tween(p.box, { x: (p.box.x + x) / 2, y: rise, duration: 230, ease: 'Quad.easeOut' });
    await this.tween(p.box, { x, y, duration: 200, ease: 'Quad.easeIn' });
    p.box.setDepth(depthOf(hex) + 1);
    p.at = { ...hex };
    this.settle(p);
    this.idle(p);
    this.cameras.main.shake(140, 0.005);
  }

  // Lifts a unit by magic and sets it down somewhere else.
  async carry(p, hex) {
    const { x, y } = centre(hex);
    p.box.setDepth(4000);
    this.lookAt(hex, true);
    const rise = Math.min(p.box.y, y) - 60;
    await this.tween(p.box, { y: p.box.y - 60, duration: 260, ease: 'Sine.easeOut' });
    await this.tween(p.box, { x, y: rise, duration: 380, ease: 'Sine.easeInOut' });
    await this.tween(p.box, { y, duration: 170, ease: 'Quad.easeIn' });
    p.box.setDepth(depthOf(hex) + 1);
    p.at = { ...hex };
    this.settle(p);
    this.cameras.main.shake(140, 0.005);
  }

  // A burst of rings and motes, so that each ability reads before its own art exists.
  burst(hex, radius, colour, id, pace = 1) {
    const { x, y } = centre(hex);
    const e = this.effects[id];
    if (e) {
      const s = this.add.sprite(x, y, ...firstFrame(this, `effect-${id}`)).setOrigin(e.anchor[0] / e.size[0], e.anchor[1] / e.size[1]).setDepth(e.under ? depthOf(hex) + 0.5 : 4500);
      s.anims.timeScale = pace;
      s.play(`effect-${id}`).once('animationcomplete', () => s.destroy());
      return;
    }
    const size = 44 + radius * 100;
    const ring = this.add.ellipse(x, y, size, size * 0.625, colour, 0.3).setStrokeStyle(2.5, colour).setDepth(95).setScale(0.2);
    this.tweens.add({ targets: ring, scale: 1, alpha: 0, duration: 450, ease: 'Quad.easeOut', onComplete: () => ring.destroy() });
    for (let i = 0; i < 8 + radius * 8; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = (Math.random() * size) / 2;
      const m = this.add.rectangle(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.625, 4, 4, colour).setDepth(4500);
      this.tweens.add({ targets: m, y: m.y - 20 - Math.random() * 34, alpha: 0, duration: 350 + Math.random() * 350, onComplete: () => m.destroy() });
    }
  }

  // A god answers: the cave darkens, and something comes down on each hex. kind is the favour's id.
  async heaven(kind, hexes, colour) {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const view = this.cameras.main.worldView;
    const night = this.add.rectangle(view.centerX, view.centerY, view.width * 2, view.height * 2, 0x05040c).setAlpha(0).setDepth(4400);
    await this.tween(night, { alpha: 0.62, duration: 350 });
    const add = (o) => o.setBlendMode(Phaser.BlendModes.ADD).setDepth(4450);
    const fade = (o, more) => this.tweens.add({ targets: o, alpha: 0, ...more, onComplete: () => o.destroy() });
    const top = view.y - 40;
    hexes.forEach((h, i) => {
      const { x, y } = centre(h);
      const delay = Math.min(i * 70, 420);
      this.time.delayedCall(delay, () => {
        if (this.effects[kind]) return this.burst(h, 0, colour, kind, 0.5); // slowly, because its sound lasts about 3 seconds
        // Until a favour has art, it is drawn in light. The ground lights up under every kind.
        const ring = add(this.add.ellipse(x, y, 90, 56, colour, 0.45)).setScale(0.3);
        fade(ring, { scale: 1.3, duration: 900, ease: 'Quad.easeOut' });
        if (kind === 'thunder') {
          for (let n = 0; n < (calm ? 1 : 3); n++) {
            this.time.delayedCall(n * 120, () => {
              const g = add(this.add.graphics());
              const points = [{ x: x + (Math.random() - 0.5) * 120, y: top }];
              for (let t = 1; t < 9; t++) points.push({ x: x + (1 - t / 9) * (Math.random() - 0.5) * 150, y: top + ((y - top) * t) / 9 });
              points.push({ x, y });
              for (const [w, c, a] of [[16, colour, 0.25], [7, colour, 0.7], [2.5, 0xffffff, 1]]) g.lineStyle(w, c, a).strokePoints(points);
              fade(g, { duration: 340 });
            });
          }
        } else if (kind === 'march') {
          // Spears of light, one after another.
          for (let n = 0; n < 6; n++) {
            const dx = (Math.random() - 0.5) * 50;
            const dy = (Math.random() - 0.5) * 24;
            const spear = add(this.add.rectangle(x + dx + 60, top - n * 40, 5, 74, n % 2 ? 0xffffff : colour)).setRotation(0.14);
            this.tweens.add({ targets: spear, x: x + dx, y: y + dy - 34, delay: n * 70, duration: 230, ease: 'Quad.easeIn', onComplete: () => fade(spear, { delay: 160, duration: 260 }) });
          }
        } else {
          // Light from above for the healer and the shield, and a falling sea for the dragon.
          const wide = kind === 'flood' ? 62 : 46;
          for (const [w, a] of [[wide, 0.28], [wide * 0.6, 0.4], [wide * 0.2, 0.7]]) {
            const beam = add(this.add.rectangle(x, top, w, y - top, w < 15 ? 0xffffff : colour, a)).setOrigin(0.5, 0).setScale(1, 0);
            this.tweens.add({ targets: beam, scaleY: 1, duration: 260, ease: 'Quad.easeIn', onComplete: () => fade(beam, { scaleX: kind === 'flood' ? 2.2 : 0.2, delay: 260, duration: 520 }) });
          }
          for (let n = 0; n < 16; n++) {
            const a = Math.random() * Math.PI * 2;
            const far = 12 + Math.random() * 40;
            const mote = add(this.add.rectangle(x + (kind === 'flood' ? 0 : Math.cos(a) * far), y, 4, 4, n % 3 ? colour : 0xffffff)).setAlpha(0);
            const to = kind === 'flood' ? { x: x + Math.cos(a) * far * 2, y: y + Math.sin(a) * far - 14 } : { y: y - 50 - Math.random() * 60 };
            this.tweens.add({ targets: mote, ...to, alpha: { from: 1, to: 0 }, delay: 260 + Math.random() * 260, duration: 700, onComplete: () => mote.destroy() });
          }
        }
      });
    });
    if (!calm && ['thunder', 'march', 'flood'].includes(kind)) this.time.delayedCall({ thunder: 250, march: 500, flood: 700 }[kind], () => this.cameras.main.shake(520, 0.009));
    await this.wait((this.effects[kind] ? 1600 : 1000) + Math.min(hexes.length * 70, 420));
    fade(night, { duration: 450 });
  }

  async bolt(from, to, colour, id) {
    const a = centre(from);
    const b = centre(to);
    const e = this.bolts[id];
    const m = e ? this.add.sprite(a.x, a.y - 30, ...firstFrame(this, `bolt-${id}`)).setOrigin(e.anchor[0] / e.size[0], e.anchor[1] / e.size[1])
      .setRotation(Math.atan2(b.y + 4 - a.y, b.x - a.x)).setDepth(4500).play(`bolt-${id}`) : this.add.ellipse(a.x, a.y - 30, 12, 12, colour).setStrokeStyle(2.5, 0xffffff, 0.6).setDepth(4500);
    await this.tween(m, { x: b.x, y: b.y - 26, duration: 80 + distance(from, to) * 45 });
    m.destroy();
  }

  hurt(p) {
    this.strike(p, 'hurt');
    p.sprite.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    this.time.delayedCall(80, () => {
      if (!p.sprite.active) return;
      p.sprite.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
      if (p.u.summoned) p.sprite.setTint(0xb8d8ff);
    });
  }

  // Pulls a unit off the ground and into whatever another one is holding. Its defeat follows.
  async swallow(p, by) {
    p.swallowed = true;
    p.box.setDepth(4000);
    await this.tween(p.box, { y: p.box.y - 30, angle: 20, duration: 260, ease: 'Sine.easeOut' });
    await this.tween(p.box, { x: by.box.x, y: by.box.y - 40, scale: 0.05, angle: 540, duration: 620, ease: 'Quad.easeIn' });
  }

  async fall(p) {
    this.pieces.delete(p.u.uid);
    p.bar.clear();
    if (p.swallowed) {
      p.box.destroy();
      return;
    }
    if (p.k.animated) {
      p.sprite.removeAllListeners('animationcomplete');
      this.pose(p, 'defeat');
      await this.wait(700);
    } else {
      this.still(p);
      await this.tween(p.sprite, { angle: p.left ? 85 : -85, y: -6, duration: 480, ease: 'Bounce.easeOut' });
    }
    await this.tween(p.box, { alpha: 0, duration: 250 });
    p.box.destroy();
  }

  async arrive(u, pos) {
    await this.lookAt(pos, true);
    const p = this.addPiece(u, pos);
    p.box.setAlpha(0);
    this.burst(pos, 0, u.side === 'hero' ? 0xdca94a : 0x52616b);
    await this.tween(p.box, { alpha: 1, duration: 260 });
  }
}

export { Phaser };
