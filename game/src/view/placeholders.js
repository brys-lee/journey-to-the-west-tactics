// Stand-in art, drawn in code. Each piece is used only while art/manifest.json has no real one.
// Characters are drawn small and shown at twice the size, which matches the real 96 x 96 pictures.

export const ROWS = ['idle', 'move', 'attack', 'ability', 'hurt', 'defeat'];
export const FRAMES = 6;
export const frameSize = (id) => (id === 'black_wind_demon' ? 80 : 48);
// Where the feet sit, measured down from the top of the frame.
export const feet = (id) => (id === 'black_wind_demon' ? 72 : 42);

const LOOKS = {
  'monkey_king': { body: humanoid, robe: '#c98a2b', trim: '#b3301f', skin: '#c79264', fur: '#7a4a22', crown: '#f0c95a', weapon: 'staff', ears: true },
  tripitaka: { body: humanoid, robe: '#d9c9a0', trim: '#b3301f', skin: '#e2b48a', fur: '#d8a02f', hat: '#d8a02f', weapon: 'ringstaff' },
  pigsy: { body: humanoid, robe: '#39434e', trim: '#8a6a3c', skin: '#d99c92', fur: '#2a2526', weapon: 'rake', wide: 5, ears: true },
  'white_dragon_horse': { body: horse, robe: '#dfe7ea', trim: '#5fa7b8', skin: '#dfe7ea', fur: '#8fc6d2' },
  sandy: { body: humanoid, robe: '#2f5870', trim: '#c9b98d', skin: '#7f9c94', fur: '#a3432b', weapon: 'spade', wide: 1 },
  wolf_demon: { body: humanoid, robe: '#4b3b33', trim: '#2c2320', skin: '#7c756f', fur: '#565049', weapon: 'claw', ears: true, muzzle: true },
  snake_demon: { body: serpent, robe: '#5b7a3a', trim: '#c7b45c', skin: '#5b7a3a' },
  'grey_wolf_taoist': { body: humanoid, robe: '#6b6f86', trim: '#d0a94c', skin: '#a5a4a2', fur: '#85837f', weapon: 'talisman', ears: true, muzzle: true, long: true },
  'white_snake_scholar': { body: humanoid, robe: '#e4e6df', trim: '#6b9a86', skin: '#cfd9c6', fur: '#20262a', weapon: 'fan', long: true },
  'black_wind_demon': { body: humanoid, robe: '#1c2024', trim: '#b3301f', skin: '#33302f', fur: '#15171a', weapon: 'spear', ears: true, muzzle: true, wide: 6, scale: 1.6, cape: '#c23b2c' },
};

function pose(row, f) {
  const p = { dx: 0, dy: 0, lean: 0, arm: 0, step: 0, glow: 0, alpha: 1 };
  if (row === 'idle') p.dy = [0, 0, 1, 1, 1, 0][f];
  if (row === 'move') Object.assign(p, { dy: [0, -2, -1, 0, -2, -1][f], step: [2, 1, -1, -2, -1, 1][f], lean: 6 });
  if (row === 'attack') Object.assign(p, { dx: [-1, -3, 1, 6, 5, 2][f], arm: [-25, -55, 10, 75, 60, 20][f], lean: [-4, -8, 4, 12, 8, 2][f] });
  if (row === 'ability') Object.assign(p, { dy: [0, -1, -2, -3, -2, 0][f], arm: [-10, -25, -35, -35, -25, -8][f], glow: [0, 5, 9, 13, 9, 4][f] });
  if (row === 'hurt') Object.assign(p, { dx: [-1, -4, -3, -2, -1, 0][f], lean: [-6, -14, -10, -7, -3, 0][f] });
  if (row === 'defeat') Object.assign(p, { lean: [-10, -25, -48, -72, -88, -90][f], alpha: [1, 1, 1, 0.9, 0.6, 0.3][f] });
  return p;
}

function box(g, colour, x, y, w, h) {
  g.fillStyle = colour;
  g.fillRect(x, y, w, h);
}

function humanoid(g, k, p) {
  const w = k.wide ?? 0;
  if (k.cape) box(g, k.cape, -8 - w, -26, 5, 23);
  const leg = k.long ? 3 : 7;
  box(g, k.trim, -5 + p.step, -leg, 4, leg);
  box(g, k.trim, 1 - p.step, -leg, 4, leg);
  box(g, k.robe, -6 - w / 2, -23, 12 + w, 24 - leg);
  box(g, k.trim, -6 - w / 2, -13, 12 + w, 2);
  box(g, k.fur, -5, -34, 11, 10);
  box(g, k.skin, -3, -32, 9, 7);
  if (k.muzzle) box(g, k.skin, 5, -29, 5, 3);
  if (k.ears) {
    box(g, k.fur, -6, -36, 3, 4);
    box(g, k.fur, 4, -36, 3, 4);
  }
  if (k.hat) box(g, k.hat, -4, -38, 10, 5);
  if (k.crown) box(g, k.crown, -5, -34, 11, 2);
  box(g, k.muzzle ? '#f0b23c' : '#14100e', 3, -30, 2, 2);
  g.save();
  g.translate(4 + w / 2, -19);
  g.rotate((p.arm * Math.PI) / 180);
  box(g, k.robe, 0, -2, 7, 4);
  const pole = (colour, top) => box(g, colour, 6, top, 2, 32);
  if (k.weapon === 'staff') { pole('#8f2a1c', -18); box(g, '#f0c95a', 6, -18, 2, 4); box(g, '#f0c95a', 6, 10, 2, 4); }
  if (k.weapon === 'ringstaff') { pole('#a67c3a', -20); box(g, '#f0c95a', 4, -24, 6, 6); box(g, '#5b4320', 6, -22, 2, 2); }
  if (k.weapon === 'rake') { pole('#6b4a2c', -16); box(g, '#b9c0c4', 2, -18, 12, 3); for (let i = 0; i < 4; i++) box(g, '#b9c0c4', 2 + i * 3, -15, 1, 4); }
  if (k.weapon === 'spade') { pole('#59402a', -18); box(g, '#c3ccd0', 3, -23, 8, 5); box(g, '#c3ccd0', 5, 12, 4, 4); }
  if (k.weapon === 'spear') { pole('#3a2a20', -20); box(g, '#cfd6d8', 6, -27, 2, 7); box(g, '#0a0a0a', 4, -20, 6, 4); }
  if (k.weapon === 'claw') box(g, '#d8d2c4', 7, -3, 4, 5);
  if (k.weapon === 'talisman') { box(g, '#e8d27a', 7, -7, 5, 9); box(g, '#b3301f', 9, -5, 1, 5); }
  if (k.weapon === 'fan') { box(g, '#f3efe2', 7, -7, 7, 7); box(g, '#6b9a86', 7, -1, 7, 1); }
  g.restore();
}

function serpent(g, k, p) {
  box(g, k.robe, -12 + p.step, -5, 22, 5);
  box(g, k.robe, -8 - p.step, -10, 16, 5);
  box(g, k.trim, -8 - p.step, -7, 16, 1);
  box(g, k.robe, -2, -26, 7, 17);
  box(g, k.trim, 2, -25, 2, 15);
  const reach = Math.max(0, p.arm / 10);
  box(g, k.robe, -5 + reach, -34, 14, 9);
  box(g, '#f0b23c', 5 + reach, -32, 2, 2);
  box(g, '#c23b2c', 9 + reach, -28, 4, 1);
}

function horse(g, k, p) {
  for (const [x, s] of [[-12, 1], [-7, -1], [5, 1], [9, -1]]) box(g, k.trim, x + p.step * s, -9, 3, 9);
  box(g, k.robe, -13, -20, 26, 12);
  box(g, k.fur, -17, -20, 4, 12);
  const nod = Math.max(0, p.arm / 15);
  box(g, k.robe, 8 + nod, -30, 7, 13);
  box(g, k.robe, 9 + nod, -35, 12, 7);
  box(g, k.fur, 6 + nod, -34, 3, 16);
  box(g, '#d8a02f', 10 + nod, -39, 2, 5);
  box(g, '#14100e', 15 + nod, -33, 2, 2);
}

export function unitSheet(id) {
  const size = frameSize(id);
  const k = (LOOKS[id] ?? LOOKS.wolf_demon);
  const sheet = document.createElement('canvas');
  sheet.width = size * FRAMES;
  sheet.height = size * ROWS.length;
  const g = sheet.getContext('2d');
  ROWS.forEach((row, y) => {
    for (let f = 0; f < FRAMES; f++) {
      const p = pose(row, f);
      g.save();
      g.beginPath();
      g.rect(f * size, y * size, size, size);
      g.clip();
      g.translate(f * size + size / 2 + p.dx, y * size + feet(id) + p.dy);
      g.scale(k.scale ?? 1, k.scale ?? 1);
      g.globalAlpha = p.alpha;
      if (p.glow) {
        g.fillStyle = 'rgba(240, 201, 90, 0.35)';
        g.beginPath();
        g.arc(0, -18, p.glow + 5, 0, Math.PI * 2);
        g.fill();
      }
      g.rotate((p.lean * Math.PI) / 180);
      k.body(g, k, p);
      g.restore();
    }
  });
  return sheet;
}

// Loot, in the same 64 x 96 format as the other things that stand on a hex.
export function loot(kind) {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 96;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(240, 201, 90, 0.22)';
  g.beginPath();
  g.ellipse(32, 66, 22, 12, 0, 0, Math.PI * 2);
  g.fill();
  if (kind === 'chest') {
    box(g, '#1a100c', 17, 45, 30, 27);
    box(g, '#7a2a1c', 19, 47, 26, 9);
    box(g, '#a33a26', 19, 47, 26, 3);
    box(g, '#5e2017', 19, 58, 26, 12);
    for (const x of [21, 40]) box(g, '#d9a441', x, 47, 3, 23);
    box(g, '#d9a441', 19, 56, 26, 2);
    box(g, '#f0c95a', 29, 54, 6, 7);
    box(g, '#1a100c', 31, 57, 2, 2);
  } else {
    box(g, '#1a100c', 23, 55, 18, 17);
    box(g, '#8a6236', 25, 59, 14, 11);
    box(g, '#a97c48', 25, 59, 5, 11);
    box(g, '#f0c95a', 26, 57, 12, 2);
    box(g, '#a97c48', 28, 53, 8, 4);
  }
  return c;
}

// Tiles use the real format: 64 x 96, with the centre of a 64 x 32 hex at (32, 64).
export function tile(kind) {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 96;
  const g = c.getContext('2d');
  const hex = (y, colour) => {
    g.fillStyle = colour;
    for (let i = 0; i < 32; i++) {
      const inset = Math.floor(Math.abs(i - 15.5));
      g.fillRect(inset, y + i, 64 - inset * 2, 1);
    }
  };
  if (kind === 'water') {
    hex(48, '#16292e');
    return c;
  }
  if (kind === 'wind') {
    for (const [x, y] of [[22, 34], [32, 24], [42, 38]]) for (let i = 0; i < 26; i++) box(g, '#8f6be0', x + Math.round(Math.sin(i / 3) * 3), y + i, 2, 1);
    return c;
  }
  if (kind === 'lava') {
    // Molten rock with dark crusts floating on it, clipped to the hex.
    hex(48, '#d9481c');
    g.globalCompositeOperation = 'source-atop';
    for (let y = 48; y < 80; y += 2) {
      for (let x = 0; x < 64; x += 2) {
        const v = Math.sin(x / 7 + Math.sin(y / 4) * 1.6) + Math.sin(y / 3.1 - x / 11);
        if (v > 0.75) box(g, v > 1.2 ? '#2a1210' : '#5a1c12', x, y, 2, 2);
        else if (v < -0.9) box(g, v < -1.4 ? '#ffd35a' : '#ff8a2a', x, y, 2, 2);
      }
    }
    return c;
  }
  if (kind === 'glow') {
    for (const [x, y, s] of [[16, 60, 3], [27, 50, 2], [36, 66, 3], [46, 55, 2], [40, 42, 2], [22, 40, 2]]) box(g, s > 2 ? '#ffb347' : '#ff7a2a', x, y, s, s);
    return c;
  }
  if (kind === 'bridge') {
    hex(48, '#120d0c');
    // Planks laid between two ropes, clipped to the hex.
    g.globalCompositeOperation = 'source-atop';
    for (let x = 0; x < 64; x += 8) {
      box(g, x % 16 ? '#6b4a2e' : '#5c3f28', x, 48, 7, 32);
      box(g, '#81603f', x, 48, 7, 1);
    }
    for (const y of [54, 72]) box(g, '#a98a58', 0, y, 64, 2);
    return c;
  }
  if (kind === 'water') return c;
  if (kind !== 'rock') {
    hex(58, '#131c1d');
    hex(48, { rubble: '#4a4640', moss: '#23603f', vent: '#30204e' }[kind] ?? '#33423f');
    return c;
  }
  for (let y = 26; y < 76; y++) {
    const half = Math.min(27, 6 + (y - 26) * 0.9);
    box(g, '#1d2829', 32 - half, y, half * 2, 1);
    box(g, '#4b5d5a', 32 - half, y, half * 0.7, 1);
  }
  return c;
}
