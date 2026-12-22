// Hex maths. The map is a diamond of flat-top hexes seen corner-on. A hex is written { c, r }:
// c runs from the back corner down to the right, r from the back corner down to the left.
// It is keyed as "c,r".

export const key = (h) => `${h.c},${h.r}`;
export const same = (a, b) => a.c === b.c && a.r === b.r;

const toCube = ({ c, r }) => ({ x: c, y: r - c, z: -r });
// Adding 0 turns -0 into 0.
const fromCube = ({ x, z }) => ({ c: x + 0, r: 0 - z });

// Clockwise from straight up, so directions n and n+3 are opposite each other.
const DIRS = [
  { x: -1, y: 0, z: 1 },
  { x: 0, y: -1, z: 1 },
  { x: 1, y: -1, z: 0 },
  { x: 1, y: 0, z: -1 },
  { x: 0, y: 1, z: -1 },
  { x: -1, y: 1, z: 0 },
];

export function neighbours(h) {
  const a = toCube(h);
  return DIRS.map((d) => fromCube({ x: a.x + d.x, z: a.z + d.z }));
}

export function distance(a, b) {
  const p = toCube(a);
  const q = toCube(b);
  return Math.max(Math.abs(p.x - q.x), Math.abs(p.y - q.y), Math.abs(p.z - q.z));
}

// Which of the six sides of `from` faces `to` (nearest side when they are far apart).
export function direction(from, to) {
  const p = toCube(from);
  const q = toCube(to);
  const v = { x: q.x - p.x, y: q.y - p.y, z: q.z - p.z };
  let best = 0;
  let bestDot = -Infinity;
  DIRS.forEach((d, i) => {
    const dot = d.x * v.x + d.y * v.y + d.z * v.z;
    if (dot > bestDot) {
      bestDot = dot;
      best = i;
    }
  });
  return best;
}

function roundCube(x, z) {
  const y = -x - z;
  let rx = Math.round(x);
  const ry = Math.round(y);
  let rz = Math.round(z);
  const dx = Math.abs(rx - x);
  const dy = Math.abs(ry - y);
  const dz = Math.abs(rz - z);
  if (dx > dy && dx > dz) rx = -ry - rz;
  else if (dy <= dz) rz = -rx - ry;
  return fromCube({ x: rx, z: rz });
}

// Hexes strictly between a and b, for line of sight.
export function between(a, b) {
  const n = distance(a, b);
  const p = toCube(a);
  const q = toCube(b);
  const out = [];
  for (let i = 1; i < n; i++) {
    const t = i / n;
    // The tiny nudge settles lines that run exactly along an edge.
    out.push(roundCube(p.x + (q.x - p.x) * t + 1e-6, p.z + (q.z - p.z) * t + 2e-6));
  }
  return out;
}
