// Loads art and sound, and falls back to stand-ins for anything not made yet.
// Art is listed in art/manifest.json, which the art scripts write. See docs/ASSETS.md.
import { UNITS, ABILITIES, MAP } from '../rules/data.js';
import { ROWS, FRAMES, frameSize, feet, unitSheet, tile, loot } from './placeholders.js';

const UNIT_ART = [...new Set(Object.entries(UNITS).map(([id, u]) => u.art ?? id))];
const MUSIC = ['explore', 'battle', 'boss', 'victory', 'defeat'];
const SFX = [...new Set(Object.values(ABILITIES).map((a) => a.sfx)), 'crit', 'hurt', 'defeat', 'step', 'wave', 'click', 'chest'];
const RATES = { idle: 6, move: 12, attack: 12, ability: 10, hurt: 14, defeat: 8 };

// The ground, and what stands on it.
const PLAIN = ['cave_floor_1', 'cave_floor_2', 'cave_floor_3', 'cave_floor_4'];
const DECORATED = ['cave_floor_cracked', 'cave_bones'];
const SPECIAL = { ',': ['cave_rubble', 'rubble'], m: ['cave_moss', 'moss'], v: ['cave_wind_vent', 'vent'], '=': ['cave_bridge', 'bridge'] };
const PROPS = {
  v: ['cave_wind'],
  '^': ['cave_stalagmite_1', 'cave_stalagmite_2'],
  I: ['cave_pillar'],
  b: ['cave_brazier'],
  f: ['cave_furnace'],
};
const WATER = ['cave_water_1', 'cave_water_2'];

export function preload(scene) {
  scene.load.json('manifest', 'art/manifest.json');
  scene.load.once('filecomplete-json-manifest', (_key, _type, manifest) => {
    for (const [id, a] of Object.entries({ ...manifest.tiles, ...manifest.props })) scene.load.image(`art-${id}`, `art/${a.file}`);
    for (const id of UNIT_ART) {
      const a = manifest.units?.[id];
      if (!a) continue;
      scene.load.image(`art-${id}`, `art/${a.file}`);
      for (const [view, file] of Object.entries(a.views ?? {})) scene.load.image(`art-${id}-${view}`, `art/${file}`);
      if (a.sheet) scene.load.spritesheet(`sheet-${id}`, `art/${a.sheet}`, { frameWidth: a.size[0], frameHeight: a.size[1] });
      if (a.portrait) scene.load.image(`portrait-${id}`, `art/${a.portrait}`);
    }
  });
  for (const m of MUSIC) scene.load.audio(`music-${m}`, `sound/music/${m}.mp3`);
  for (const s of SFX) scene.load.audio(`sfx-${s}`, `sound/sfx/${s}.mp3`);
}

// The drawn part of a picture's first frame: where the head starts, and its middle.
function measure(image, w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(image, 0, 0, w, h, 0, 0, w, h);
  const { data } = g.getImageData(0, 0, w, h);
  const solid = (x, y) => data[(y * w + x) * 4 + 3] > 40;
  const rows = [];
  for (let y = 0; y < h; y++) {
    let n = 0;
    let sum = 0;
    for (let x = 0; x < w; x++) if (solid(x, y)) { n++; sum += x; }
    rows.push({ n, sum });
  }
  // A thin row at the top is a weapon or a plume, not the head.
  const top = Math.max(0, rows.findIndex((r) => r.n > w * 0.12));
  const head = rows.slice(top, top + Math.round(h * 0.3));
  const n = head.reduce((t, r) => t + r.n, 0);
  return { top, middle: n ? head.reduce((t, r) => t + r.sum, 0) / n : w / 2 };
}

// Works out how to draw every unit: { key, scale, anchor, size, top, middle, animated, views }.
export function prepare(scene) {
  const { textures, anims } = scene;
  const manifest = scene.cache.json.get('manifest') ?? {};
  scene.kit = {};
  for (const id of UNIT_ART) {
    const a = manifest.units?.[id];
    const real = a && textures.exists(`art-${id}`);
    let sheet = real && textures.exists(`sheet-${id}`) ? `sheet-${id}` : null;
    if (sheet) {
      const img = textures.get(sheet).getSourceImage();
      if (img.width !== a.size[0] * FRAMES || img.height !== a.size[1] * ROWS.length) {
        console.warn(`${a.sheet} is ${img.width} x ${img.height} but should be ${a.size[0] * FRAMES} x ${a.size[1] * ROWS.length}, so ${id} stays a still picture. See docs/ASSETS.md.`);
        sheet = null;
      }
    }
    if (!real) {
      sheet = `sheet-${id}`;
      const size = frameSize(id);
      const texture = textures.addCanvas(sheet, unitSheet(id));
      for (let i = 0; i < FRAMES * ROWS.length; i++) {
        texture.add(i, 0, (i % FRAMES) * size, Math.floor(i / FRAMES) * size, size, size);
      }
    }
    const key = sheet ?? `art-${id}`;
    const size = real ? a.size : [frameSize(id), frameSize(id)];
    const anchor = real ? a.anchor : [size[0] / 2, feet(id)];
    scene.kit[id] = {
      key, size, anchor, scale: real ? 1 : 2, animated: !!sheet,
      // Pictures from four directions: down_left, down_right, up_left and up_right.
      views: real && !sheet && Object.keys(a.views ?? {}).length === 4 && Object.keys(a.views).every((v) => textures.exists(`art-${id}-${v}`)),
      ...measure(textures.get(key).getSourceImage(), ...size),
    };
    if (sheet) {
      ROWS.forEach((row, y) => anims.create({
        key: `${id}-${row}`,
        frames: Array.from({ length: FRAMES }, (_, f) => ({ key: sheet, frame: y * FRAMES + f })),
        frameRate: RATES[row],
        repeat: row === 'idle' || row === 'move' ? -1 : 0,
      }));
    }
  }
  for (const kind of ['chest', 'pouch']) textures.addCanvas(`standin-${kind}`, loot(kind));
  for (const kind of ['floor', 'water', 'rock', 'rubble', 'moss', 'vent', 'wind', 'bridge']) textures.addCanvas(`standin-${kind}`, tile(kind));
}

// A tile or prop by name, or its stand-in: { key, image, anchor }.
export function picture(scene, id, standin) {
  const manifest = scene.cache.json.get('manifest') ?? {};
  const a = manifest.tiles?.[id] ?? manifest.props?.[id];
  const real = a && scene.textures.exists(`art-${id}`);
  const key = real ? `art-${id}` : `standin-${standin}`;
  return { key, image: scene.textures.get(key).getSourceImage(), anchor: real ? a.anchor : [32, 64] };
}

// The pictures for one hex: { ground, prop }, each { image, anchor }. Most hexes have no prop.
export function hexArt(scene, { c, r }, throne) {
  const ch = MAP[r][c];
  const roll = (c * 7 + r * 13 + ((c * r) % 5) * 3) % 24;
  const pick = (names, standin) => picture(scene, names[roll % names.length], standin);
  if (ch === '~') return { ground: pick(WATER, 'water') };
  if (ch === 'o') return {};
  if (SPECIAL[ch]) return { ground: picture(scene, ...SPECIAL[ch]), prop: PROPS[ch] && pick(PROPS[ch], 'wind') };
  const names = throne ? ['cave_dais'] : ch === '.' && roll >= 22 ? DECORATED : PLAIN;
  return { ground: pick(names, 'floor'), prop: PROPS[ch] && pick(PROPS[ch], 'rock') };
}

// A face for the turn order (cut from the unit), or the portrait where there is one and it's asked for.
export function drawFace(scene, canvas, art, portrait = false) {
  const g = canvas.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.clearRect(0, 0, canvas.width, canvas.height);
  if (portrait && scene.textures.exists(`portrait-${art}`)) {
    const img = scene.textures.get(`portrait-${art}`).getSourceImage();
    // Portraits are painted, not pixel art, so they shrink smoothly.
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    g.drawImage(img, 0, 0, img.width, img.height, 0, 0, canvas.width, canvas.height);
    return;
  }
  const k = scene.kit[art];
  if (!k) return;
  const crop = k.size[0] * 0.52;
  g.drawImage(scene.textures.get(k.key).getSourceImage(), Math.round(k.middle - crop / 2), Math.max(0, k.top - 3), crop, crop, 0, 0, canvas.width, canvas.height);
}
