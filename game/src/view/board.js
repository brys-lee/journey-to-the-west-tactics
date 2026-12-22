// Draws the cave and the units, and plays back what happened in the rules as animation.
import * as Phaser from '../../lib/phaser.esm.min.js';
import { MAP } from '../rules/data.js';
import { distance, roundCube } from '../rules/hex.js';
import { preload, fillGaps } from './assets.js';
import { frameSize, feet } from './placeholders.js';

const PIXEL = 2; // art is drawn at twice its file size
const COL = 72;
const ROW = 56;
const LINE = { move: 0x6fb7a6, range: 0xdca94a, hit: 0xe0573f, path: 0xe6dfcc, active: 0xdca94a };

export const centre = ({ c, r }) => ({ x: c * COL, y: r * ROW + (c & 1 ? ROW / 2 : 0) });
const depthOf = (y) => 100 + y;

export function hexAt(x, y) {
  const q = x / COL;
  const h = roundCube(q, y / ROW - q / 2);
  return MAP[h.r]?.[h.c] ? h : null;
}

export class Board extends Phaser.Scene {
  constructor(onReady) {
    super('board');
    this.onReady = onReady;
    this.pieces = new Map();
  }

  preload() {
    preload(this);
  }

  create() {
    fillGaps(this);
    MAP.forEach((line, r) => [...line].forEach((ch, c) => {
      const pick = (c * 7 + r * 13 + ((c * r) % 5));
      const name = ch === '#' ? `rock-${(pick % 2) + 1}` : ch === '~' ? 'pool' : `floor-${(pick % 3) + 1}`;
      const { x, y } = centre({ c, r });
      const img = this.add.image(x, y, `tile-${name}`).setOrigin(0.5, 42 / 64).setScale(PIXEL);
      // Floor lies under everything; rock stands among the units.
      img.setDepth(ch === '#' ? depthOf(y) : y / 100);
    }));
    this.marks = this.add.graphics().setDepth(50);
    this.pathMarks = this.add.graphics().setDepth(51);
    this.fit();
    this.scale.on('resize', () => this.fit());
    this.onReady(this);
  }

  // Zoom so that the whole cave sits between the top and bottom bars.
  fit() {
    const dpr = window.devicePixelRatio || 1;
    const top = 84 * dpr;
    const bottom = 166 * dpr;
    const { width, height } = this.scale;
    const w = MAP[0].length * COL + 40;
    const h = MAP.length * ROW + 90;
    const zoom = Math.min(width / w, (height - top - bottom) / h);
    const cam = this.cameras.main;
    cam.setZoom(zoom);
    cam.centerOn(((MAP[0].length - 1) * COL) / 2, ((MAP.length - 1) * ROW) / 2 - 8 + (bottom - top) / 2 / zoom);
  }

  // The hex under the pointer. Pointing at a unit's body, up to the chest, counts as pointing at its hex
  // (any higher would cover the middle of the hex behind). That is skipped when
  // `floorOnly` is set or somebody stands on the hex right under the pointer.
  hexUnder(pointer, floorOnly) {
    const p = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
    const hex = hexAt(p.x, p.y);
    const standing = ({ u }) => hex && u.pos.c === hex.c && u.pos.r === hex.r;
    const pieces = [...this.pieces.values()];
    if (floorOnly || pieces.some(standing)) return hex;
    const body = pieces
      .filter((q) => Math.abs(p.x - q.box.x) < (q.u.boss ? 38 : 20) && p.y < q.box.y && p.y > q.box.y - 48)
      .sort((a, b) => b.box.y - a.box.y)[0];
    return body ? { ...body.u.pos } : hex;
  }

  // Where a hex is on the page, in CSS pixels.
  onPage(hex) {
    const { x, y } = centre(hex);
    const v = this.cameras.main.worldView;
    const k = this.cameras.main.zoom / (window.devicePixelRatio || 1);
    return { x: (x - v.x) * k, y: (y - v.y) * k };
  }

  // ---- hex highlights ----

  outline(g, hex, colour, fill, width = 2) {
    const { x, y } = centre(hex);
    const pts = [[-24, -27], [24, -27], [47, 0], [24, 27], [-24, 27], [-47, 0]].map(([a, b]) => ({ x: x + a, y: y + b }));
    if (fill) g.fillStyle(colour, fill).fillPoints(pts, true);
    if (width) g.lineStyle(width, colour, 0.9).strokePoints(pts, true);
  }

  mark({ active, moves = [], range = [], hits = [] }) {
    const g = this.marks.clear();
    for (const h of moves) this.outline(g, h, LINE.move, 0.2, 1);
    for (const h of range) this.outline(g, h, LINE.range, 0.16, 1);
    for (const h of hits) this.outline(g, h, LINE.hit, 0.35, 2);
    if (active) this.outline(g, active, LINE.active, 0, 3);
  }

  markPath(path) {
    const g = this.pathMarks.clear();
    if (!path?.length) return;
    path.forEach((h, i) => {
      const { x, y } = centre(h);
      g.fillStyle(LINE.path, 0.9).fillEllipse(x, y, i === path.length - 1 ? 26 : 12, i === path.length - 1 ? 13 : 6);
    });
  }

  // ---- units ----

  addPiece(u, pos) {
    const { x, y } = centre(pos);
    const size = frameSize(u.art);
    const sprite = this.add.sprite(0, 0, `unit-${u.art}`, 0).setScale(PIXEL).setOrigin(0.5, feet(u.art) / size);
    sprite.setFlipX(u.side === 'demon');
    if (u.summoned) sprite.setTint(0xb8d8ff).setAlpha(0.85);
    const shadow = this.add.ellipse(0, 0, size * 1.15, size * 0.5, 0x000000, 0.45);
    const bar = this.add.graphics();
    const box = this.add.container(x, y + 8, [shadow, sprite, bar]).setDepth(depthOf(y));
    const piece = { box, sprite, bar, u, top: -feet(u.art) * PIXEL + 2, hp: u.hp, shield: u.shield };
    this.pieces.set(u.uid, piece);
    sprite.play({ key: `${u.art}-idle`, startFrame: u.uid % 6 });
    this.drawBar(piece);
    return piece;
  }

  drawBar(p) {
    const w = p.u.boss ? 90 : 46;
    const g = p.bar.clear();
    g.fillStyle(0x000000, 0.85).fillRect(-w / 2 - 1, p.top - 1, w + 2, 7);
    g.fillStyle(p.u.side === 'hero' ? 0x6fb7a6 : 0xc23b2c).fillRect(-w / 2, p.top, Math.ceil((w * p.hp) / p.u.maxHp), 5);
    if (p.shield) g.fillStyle(0xbfe3f5).fillRect(-w / 2, p.top - 4, Math.min(w, (w * p.shield) / 24), 3);
    // One coloured pip for each status.
    const colours = { bind: 0xf0c95a, slow: 0x7f9fd8, taunt: 0xe58f86, guard: 0xbfe3f5, frenzy: 0xe0573f, poison: 0x8fc04a };
    Object.keys(p.u.status).forEach((s, i) => g.fillStyle(colours[s]).fillRect(-w / 2 + i * 9, p.top + 8, 7, 5));
  }

  refresh() {
    for (const p of this.pieces.values()) this.drawBar(p);
  }

  face(p, x) {
    if (Math.abs(x - p.box.x) > 1) p.sprite.setFlipX(x < p.box.x);
  }

  tween(targets, props) {
    return new Promise((done) => this.tweens.add({ targets, ...props, onComplete: done }));
  }

  wait(ms) {
    return new Promise((done) => this.time.delayedCall(ms, done));
  }

  // Plays a row once and then goes back to idle. Resolves at the moment of impact.
  strike(p, row) {
    const { sprite, u } = p;
    sprite.play(`${u.art}-${row}`);
    sprite.once('animationcomplete', () => p.sprite.play(`${u.art}-idle`));
    return this.wait(row === 'hurt' ? 0 : 300);
  }

  float(p, text, colour, big) {
    const t = this.add.text(p.box.x, p.box.y + p.top - 6, text, {
      fontFamily: 'Palatino Linotype, Palatino, Georgia, serif', fontSize: big ? '34px' : '24px', fontStyle: 'bold',
      color: colour, stroke: '#0b1112', strokeThickness: 5,
    }).setOrigin(0.5, 1).setDepth(5000).setResolution(2);
    t.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
    this.tweens.add({ targets: t, y: t.y - 36, alpha: { from: 1, to: 0, delay: 500, duration: 400 }, duration: 900, onComplete: () => t.destroy() });
  }

  async walk(p, path, onStep) {
    p.sprite.play(`${p.u.art}-move`);
    for (const h of path) {
      const { x, y } = centre(h);
      this.face(p, x);
      p.box.setDepth(depthOf(Math.max(y, p.box.y - 8)));
      onStep?.();
      await this.tween(p.box, { x, y: y + 8, duration: 170 });
      p.box.setDepth(depthOf(y));
    }
    p.sprite.play(`${p.u.art}-idle`);
  }

  async leap(p, hex) {
    const { x, y } = centre(hex);
    this.face(p, x);
    p.sprite.play(`${p.u.art}-ability`);
    p.box.setDepth(4000);
    const rise = Math.min(p.box.y, y) - 150;
    await this.tween(p.box, { x: (p.box.x + x) / 2, y: rise, duration: 230, ease: 'Quad.easeOut' });
    await this.tween(p.box, { x, y: y + 8, duration: 200, ease: 'Quad.easeIn' });
    p.box.setDepth(depthOf(y));
    p.sprite.play(`${p.u.art}-idle`);
    this.cameras.main.shake(140, 0.005);
  }

  // A burst of rings and motes, so that each ability reads before its own art exists.
  burst(hex, radius, colour) {
    const { x, y } = centre(hex);
    const size = 60 + radius * 150;
    const ring = this.add.ellipse(x, y, size, size / 2, colour, 0.3).setStrokeStyle(4, colour).setDepth(60).setScale(0.2);
    this.tweens.add({ targets: ring, scale: 1, alpha: 0, duration: 450, ease: 'Quad.easeOut', onComplete: () => ring.destroy() });
    for (let i = 0; i < 8 + radius * 8; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = (Math.random() * size) / 2;
      const m = this.add.rectangle(x + Math.cos(a) * d, y + (Math.sin(a) * d) / 2, 6, 6, colour).setDepth(4500);
      this.tweens.add({ targets: m, y: m.y - 30 - Math.random() * 50, alpha: 0, duration: 350 + Math.random() * 350, onComplete: () => m.destroy() });
    }
  }

  async bolt(from, to, colour) {
    const a = centre(from);
    const b = centre(to);
    const m = this.add.ellipse(a.x, a.y - 40, 18, 18, colour).setStrokeStyle(4, 0xffffff, 0.6).setDepth(4500);
    await this.tween(m, { x: b.x, y: b.y - 34, duration: 80 + distance(from, to) * 45 });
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

  async fall(p) {
    this.pieces.delete(p.u.uid);
    p.bar.clear();
    p.sprite.removeAllListeners('animationcomplete');
    p.sprite.play(`${p.u.art}-defeat`);
    await this.wait(700);
    await this.tween(p.box, { alpha: 0, duration: 250 });
    p.box.destroy();
  }

  async arrive(u, pos) {
    const p = this.addPiece(u, pos);
    p.box.setAlpha(0);
    this.burst(pos, 0, u.side === 'hero' ? 0xdca94a : 0x52616b);
    await this.tween(p.box, { alpha: 1, duration: 260 });
  }
}

export { Phaser };
