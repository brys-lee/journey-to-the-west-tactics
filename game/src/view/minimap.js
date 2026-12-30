// The small map in the corner: what has been explored, who is where, and what the camera is showing.
import { LOOK, PLACE } from './place.js';
import { key } from '../rules/hex.js';
import { CORNERS, HEXES, centre, heightOf } from './terrain.js';
import { $ } from './hud.js';

const SPOTS = HEXES.map(centre);
const LEFT = Math.min(...SPOTS.map((p) => p.x)) - 40;
const RIGHT = Math.max(...SPOTS.map((p) => p.x)) + 40;
const TOP = Math.min(...SPOTS.map((p) => p.y)) - 30;
const BOTTOM = Math.max(...SPOTS.map((p) => p.y)) + 30;
const WIDTH = 440; // drawn at twice the size it shows at
const SCALE = WIDTH / (RIGHT - LEFT);

const GROUND = { '~': '#e0701f', '=': '#8a6236', v: '#5b3f94', l: '#8f2f1c', m: '#cfb0c8', ',': '#4b4760', q: '#7d5a2c', k: '#5f8a48', s: '#3f2a3f' };

export class MiniMap {
  constructor(board) {
    this.board = board;
    this.canvas = $('#map canvas');
    this.canvas.width = WIDTH;
    this.canvas.height = Math.round((BOTTOM - TOP) * SCALE);
    this.base = Object.assign(document.createElement('canvas'), { width: WIDTH, height: this.canvas.height });
    board.changed = () => this.later();
    const go = (e) => {
      if (!e.buttons && e.type !== 'pointerdown') return;
      const box = this.canvas.getBoundingClientRect();
      board.jump({ x: LEFT + ((e.clientX - box.left) / box.width) * (RIGHT - LEFT), y: TOP + ((e.clientY - box.top) / box.height) * (BOTTOM - TOP) });
    };
    this.canvas.addEventListener('pointerdown', go);
    this.canvas.addEventListener('pointermove', go);
  }

  toggle() {
    $('#map').classList.toggle('off');
  }

  // At most one drawing a frame, however much has changed.
  later() {
    if (this.waiting) return;
    this.waiting = true;
    requestAnimationFrame(() => {
      this.waiting = false;
      this.draw();
    });
  }

  draw() {
    const { board, battle } = this;
    if (!battle) return;
    if (this.count !== board.known.size) this.ground();
    const g = this.canvas.getContext('2d');
    g.clearRect(0, 0, WIDTH, this.canvas.height);
    g.drawImage(this.base, 0, 0);
    const dot = (hex, colour, size) => {
      const { x, y } = centre(hex);
      g.beginPath();
      g.arc((x - LEFT) * SCALE, (y - TOP) * SCALE, size, 0, 7);
      g.fillStyle = colour;
      g.strokeStyle = '#07060d';
      g.lineWidth = 2;
      g.fill();
      g.stroke();
    };
    for (const h of battle.barrier) {
      const [c, r] = h.split(',').map(Number);
      if (board.known.has(h)) dot({ c, r }, '#a07cf0', 5);
    }
    for (const l of battle.loot) if (!l.hidden) dot(l.pos, '#f0c95a', 5);
    for (const p of board.pieces.values()) {
      if (p.u.side === 'hero') dot(p.at, '#7fe0c8', 7);
      else if (board.known.has(key(p.at))) dot(p.at, '#e8513c', p.u.boss ? 10 : 7);
    }
    const { eye, seen } = board;
    g.strokeStyle = 'rgb(230 223 204 / .8)';
    g.lineWidth = 2;
    g.strokeRect((eye.x - seen.width / 2 - LEFT) * SCALE, (eye.y - seen.height / 2 - TOP) * SCALE, seen.width * SCALE, seen.height * SCALE);
  }

  // The explored ground, redrawn only when there is more of it.
  ground() {
    this.count = this.board.known.size;
    const g = this.base.getContext('2d');
    g.clearRect(0, 0, WIDTH, this.base.height);
    for (const h of HEXES) {
      const ch = PLACE.map[h.r][h.c];
      if (ch === 'o' || !this.board.known.has(key(h))) continue;
      const { x, y } = centre(h);
      const v = 44 + heightOf(h) * 11;
      g.fillStyle = GROUND[ch] ?? (ch === '#' ? '#211e2e' : LOOK.map(v));
      g.beginPath();
      CORNERS.forEach(([dx, dy], i) => g[i ? 'lineTo' : 'moveTo']((x + dx * 1.05 - LEFT) * SCALE, (y + dy * 1.05 - TOP) * SCALE));
      g.fill();
      // A little of the cliff under each hex, so that heights read.
      g.fillRect((x - 16 - LEFT) * SCALE, (y - TOP) * SCALE, 32 * SCALE, 30 * SCALE);
    }
  }
}
