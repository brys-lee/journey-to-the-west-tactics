// Paints the ground: hex columns of rock at different heights, topped with the floor art.
import { MAP, HEIGHTS } from '../rules/data.js';

// Distances are in art pixels. A hex top is 64 wide and 40 tall on screen.
export const ACROSS = 48;
export const DOWN = 20;
export const LEVEL = 13; // how much one height level lifts a hex
const SKIRT = 26; // rock shown under the lowest level

export const CORNERS = [[-16, -20], [16, -20], [32, 0], [16, 20], [-16, 20], [-32, 0]];

export const heightOf = ({ c, r }) => Number(HEIGHTS[r][c]);
export const centre = (h) => ({ x: ACROSS * (h.c - h.r), y: DOWN * (h.c + h.r) - LEVEL * heightOf(h) });
export const rows = (h) => h.c + h.r; // rows nearer the camera are drawn later

// Every hex, back to front.
export const HEXES = MAP.flatMap((line, r) => [...line].map((_, c) => ({ c, r }))).sort((a, b) => rows(a) - rows(b));

// How far the front edge of a hex lies below its centre, dx pixels across from it.
const edge = (dx) => (Math.abs(dx) <= 16 ? DOWN : (DOWN * (32 - Math.abs(dx))) / 16);

// The hex drawn at a point, counting the rock face under each hex as part of it.
export function hexAt(x, y) {
  for (let i = HEXES.length - 1; i >= 0; i--) {
    const h = HEXES[i];
    const p = centre(h);
    const dx = x - p.x;
    if (Math.abs(dx) >= 32) continue;
    const dy = y - p.y;
    if (dy >= -edge(dx) && dy < edge(dx) + LEVEL * heightOf(h) + SKIRT) return h;
  }
  return null;
}

// Paints one hex column on a canvas, with the centre of its top at (x, y).
export function paint(g, h, art, x, y) {
  const wet = MAP[h.r][h.c] === '~';
  const wall = MAP[h.r][h.c] === '#';
  if (!wet) {
    // Each front face reaches down to the hex it meets, or past the ground at the rim of the map.
    const drop = (c, r) => {
      const front = { c: h.c + c, r: h.r + r };
      if (!HEIGHTS[front.r]?.[front.c]) return LEVEL * heightOf(h) + SKIRT;
      return LEVEL * (heightOf(h) - heightOf(front)) + (MAP[front.r][front.c] === '~' ? 5 : 0);
    };
    const drops = [drop(0, 1), drop(1, 1), drop(1, 0)];
    for (let dx = -32; dx < 32; dx++) {
      const depth = drops[dx < -16 ? 0 : dx < 16 ? 1 : 2];
      // Light from the upper left: the left face is brightest and the right face darkest.
      const face = dx < -16 ? [52, 48, 72] : dx < 16 ? [40, 37, 57] : [27, 25, 40];
      const top = Math.round(y + edge(dx + 0.5));
      for (let d = 0; d < depth; d++) {
        const seam = d % LEVEL === 0 ? -12 : 0;
        const grain = (dx * 7 + Math.floor(d / 5) * 13 + h.c * 5 + h.r * 3) % 23;
        const chip = grain >= 0 && grain < 2 ? -9 : (dx * 3 + d * 5 + h.c) % 31 === 0 ? 7 : 0;
        const fade = Math.max(0, 1 - Math.max(0, d - LEVEL * heightOf(h)) / 40);
        g.fillStyle = `rgb(${face.map((v) => Math.round(Math.max(5, (v + seam + chip) * fade))).join()})`;
        g.fillRect(x + dx, top + d, 1, 1);
      }
    }
  }
  // The floor art is 64 x 32 on top, so it is stretched to 40 tall, one row of pixels at a time.
  const [ax, ay] = art.anchor;
  const sunk = wet ? 5 : 0;
  for (let i = 0; i < DOWN * 2; i++) {
    const inset = Math.floor(Math.abs(i - 19.5) * 0.8);
    const w = 64 - inset * 2;
    g.drawImage(art.image, ax - 32 + inset, ay - 16 + Math.floor(i * 0.8), w, 1, x - 32 + inset, y - DOWN + i + sunk, w, 1);
  }
  const outline = (corners) => {
    g.beginPath();
    corners.forEach(([dx, dy], i) => g[i ? 'lineTo' : 'moveTo'](x + dx, y + dy));
  };
  if (wall) {
    outline(CORNERS);
    g.fillStyle = 'rgba(7, 6, 13, 0.3)';
    g.fill();
  }
  if (!wet) {
    // A lit rim along the back edges, so that hexes and height steps read clearly.
    outline([CORNERS[5], CORNERS[0], CORNERS[1], CORNERS[2]]);
    g.strokeStyle = 'rgba(150, 140, 190, 0.33)';
    g.stroke();
  }
}
