// Paints the ground: hex columns of rock at different heights, topped with the floor art.
import { neighbours } from '../rules/hex.js';
import { LOOK, PLACE } from './place.js';

const { map: MAP, heights: HEIGHTS } = PLACE;

// Distances are in art pixels. A hex top is 64 wide and 40 tall on screen.
export const ACROSS = 48;
export const DOWN = 20;
export const LEVEL = 13; // how much one height level lifts a hex
export const SKIRT = 46; // rock shown under the lowest level, fading into the dark

export const CORNERS = [[-16, -20], [16, -20], [32, 0], [16, 20], [-16, 20], [-32, 0]];

// The neighbour across each side of a hex, in the order of its corners.
export const SIDES = [[-1, -1], [0, -1], [1, 0], [1, 1], [0, 1], [-1, 0]];

export const heightOf = ({ c, r }) => Number(HEIGHTS[r][c]);
export const centre = (h) => ({ x: ACROSS * (h.c - h.r), y: DOWN * (h.c + h.r) - LEVEL * heightOf(h) });
// Where one of the six directions points on the screen, in art pixels for each hex.
export const windOnScreen = (way) => {
  const { c, r } = neighbours({ c: 0, r: 0 })[way];
  return { x: ACROSS * (c - r), y: DOWN * (c + r) };
};
export const rows = (h) => h.c + h.r; // rows nearer the camera are drawn later

// Every hex, back to front.
export const gone = (h) => ' o'.includes(MAP[h.r]?.[h.c] ?? ' '); // nothing there but a long way down
export const HEXES = MAP.flatMap((line, r) => [...line].map((_, c) => ({ c, r }))).filter((h) => MAP[h.r][h.c] !== ' ').sort((a, b) => rows(a) - rows(b));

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
    if (dy >= -edge(dx) && dy < edge(dx) + (gone(h) ? 0 : LEVEL * heightOf(h))) return h;
  }
  return null;
}

// How far each front face of a hex reaches down: to the hex it meets, or into the dark at the rim of the map.
const faces = (h) => [[0, 1], [1, 1], [1, 0]].map(([c, r]) => {
  const front = { c: h.c + c, r: h.r + r };
  if (gone(front)) return LEVEL * heightOf(h) + SKIRT;
  return LEVEL * (heightOf(h) - heightOf(front)) + (MAP[front.r][front.c] === '~' ? 5 : 0);
});

// Traces the whole of a hex column as it shows on screen, top and faces, for masking.
export function trace(g, h, x, y) {
  const [left, middle, right] = gone(h) ? [0, 0, 0] : faces(h).map((d) => Math.max(0, d));
  const at = [[-32, 0], [-16, -20], [16, -20], [32, 0], [32, right], [16, 20 + right], [16, 20 + middle], [-16, 20 + middle], [-16, 20 + left], [-32, left]];
  g.beginPath();
  at.forEach(([dx, dy], i) => g[i ? 'lineTo' : 'moveTo'](x + dx, y + dy));
  g.closePath();
}

// Bones packed into a cliff, seen end on: how brightly one shows at a point, or 0. The same cliff always has the same bones.
function buried(x, y) {
  const row = Math.floor(y / 9);
  const wide = 14;
  const cell = Math.floor((x + (row & 1) * 7) / wide);
  const roll = Math.abs(Math.sin(cell * 127.1 + row * 311.7) * 43758.5453) % 1;
  if (roll > 0.42) return 0;
  const u = x + (row & 1) * 7 - cell * wide - 7;
  const v = y - row * 9 - 4;
  if (roll < 0.12) { // a skull
    if (v < 3 ? Math.hypot(u, v * 1.1) > 4.2 : Math.abs(u) > 2) return 0;
    return Math.abs(Math.abs(u) - 2) < 1 && v >= -1 && v <= 0 ? 0.15 : v < -1 ? 1.25 : 0.95;
  }
  const lean = (roll - 0.27) * 3; // a long bone with a knob at each end
  const off = Math.abs(v - u * lean);
  if (Math.abs(u) > 6 || off > (Math.abs(u) > 4 ? 2 : 1)) return 0;
  return v - u * lean < 0 ? 1.15 : 0.8;
}

// Where the rock of one hex is put together. Made on first use, because the tests have no page to draw on.
let rock;

// Paints one hex column on a canvas, with the centre of its top at (x, y).
export function paint(g, h, art, x, y) {
  const wet = MAP[h.r][h.c] === '~';
  const wall = MAP[h.r][h.c] === '#';
  // A chasm is the dark, with the rock of the hexes behind falling away into it.
  if (gone(h)) return;
  rock ??= Object.assign(document.createElement('canvas'), { width: 64 }).getContext('2d', { willReadFrequently: true });
  const drops = faces(h);
  const tall = DOWN + Math.max(1, ...drops);
  const pixels = rock.createImageData(64, tall);
  const dot = (dx, dy, colour) => {
    const i = (dy * 64 + dx + 32) * 4;
    colour.forEach((v, n) => { pixels.data[i + n] = v; });
    pixels.data[i + 3] = 255;
  };
  for (let dx = -32; dx < 32; dx++) {
    const depth = drops[dx < -16 ? 0 : dx < 16 ? 1 : 2];
    // Light from the upper left: the left face is brightest and the right face darkest.
    const face = LOOK.face[dx < -16 ? 0 : dx < 16 ? 1 : 2];
    const top = Math.round(edge(dx + 0.5));
    if (wet) {
      // Where the stream drops a level or more, it falls.
      const streak = (dx * 11 + h.c * 7) % 13;
      for (let d = 5; d < depth; d++) {
        const fade = Math.max(0, 1 - Math.max(0, d - LEVEL * heightOf(h)) / 40);
        const foam = (d + Math.abs(streak) * 3) % 11 < 4 && streak % 3 === 0;
        dot(dx, top + d, (foam ? [255, 196, 84] : [196, 66 + (streak & 3) * 12, 22]).map((v) => Math.round(Math.max(5, v * fade))));
      }
      continue;
    }
    for (let d = 0; d < depth; d++) {
      const seam = d % LEVEL === 0 ? -12 : 0;
      const grain = (dx * 7 + Math.floor(d / 5) * 13 + h.c * 5 + h.r * 3) % 23;
      const chip = grain >= 0 && grain < 2 ? -9 : (dx * 3 + d * 5 + h.c) % 31 === 0 ? 7 : 0;
      const fade = Math.max(0, 1 - Math.max(0, d - LEVEL * heightOf(h)) / 40);
      const old = LOOK.buried && buried(dx + 48 * (h.c - h.r), d - LEVEL * heightOf(h));
      dot(dx, top + d, (old ? LOOK.buried.map((v, n) => (v * old + face[n]) / 2) : face).map((v, n) => Math.round(Math.max(5, (v + (old ? 0 : seam + chip)) * fade + LOOK.deep[n] * (1 - fade)))));
    }
  }
  // Drawn in one go, because setting the pixels one at a time held up the start of the game.
  rock.canvas.height = tall;
  rock.putImageData(pixels, 0, 0);
  g.drawImage(rock.canvas, x - 32, y);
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
  // Low ground is darker and high ground catches more light, so that climbs read at a glance.
  const lift = heightOf(h) - 3.5;
  outline(CORNERS);
  if (!wet) {
    const [red, green, blue, much] = lift < 0 ? LOOK.low : LOOK.high;
    g.fillStyle = `rgba(${red}, ${green}, ${blue}, ${Math.abs(lift) * much})`;
    g.fill();
  }
  if (wall) {
    g.fillStyle = 'rgba(7, 6, 13, 0.4)';
    g.fill();
  }
  if (!wet && !wall) {
    // The higher a hex, the lighter its top, with a soft bright edge wherever the ground drops away.
    const height = heightOf(h);
    outline(CORNERS);
    const [red, green, blue, much] = LOOK.top;
    g.fillStyle = `rgba(${red}, ${green}, ${blue}, ${Math.min(0.4, Math.max(0, height - 1) * much)})`;
    g.fill();
    SIDES.forEach(([c, r], i) => {
      const next = { c: h.c + c, r: h.r + r };
      if (gone(next) || heightOf(next) >= height) return;
      for (let s = 0; s < 7; s++) {
        const k = 0.98 - s * 0.035;
        outline([CORNERS[i], CORNERS[(i + 1) % 6]].map(([dx, dy]) => [dx * k, dy * k]));
        g.strokeStyle = `rgba(${LOOK.edge}, ${0.34 * (1 - s / 7)})`;
        g.stroke();
      }
    });
  }
  if (!wet) {
    // A lit rim along the back edges, so that hexes and height steps read clearly.
    outline([CORNERS[5], CORNERS[0], CORNERS[1], CORNERS[2]]);
    g.strokeStyle = LOOK.rim;
    g.stroke();
  }
}
