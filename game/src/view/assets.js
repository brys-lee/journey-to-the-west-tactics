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
const SPECIAL = { ',': ['cave_rubble', 'rubble'], m: ['cave_moss', 'moss'], v: ['cave_wind_vent', 'vent'], '=': ['cave_bridge', 'bridge'], l: ['cave_lava', 'lava'] };
const PROPS = {
  v: ['cave_wind'],
  l: ['cave_lava_glow'],
  '^': ['cave_stalagmite_1', 'cave_stalagmite_2'],
  I: ['cave_pillar'],
  b: ['cave_brazier'],
  f: ['cave_furnace'],
};
const WATER = ['cave_water_1', 'cave_water_2'];

// Pictures come from the big sheets in art/packed/, which art/source/pack.py makes, and art/packed.json says what lies
// where. One that isn't packed is loaded from its own file. key: the name for the game to use. frame: the size of each
// frame in a strip, or null for a single picture.
function want(scene, key, file, size, frame) {
  const e = scene.packed.files?.[file];
  if (e && e.size.join() === size?.join()) {
    scene.wanted.set(key, { ...e, strip: !!frame });
    const name = `packed-${e.sheet}`;
    if (!scene.sheets.has(name)) scene.load.image(name, `art/packed/${e.sheet}.webp?v=${scene.packed.sheets[e.sheet]}`);
    scene.sheets.add(name);
  } else if (frame) {
    scene.wanted.set(key, { strip: true });
    scene.load.spritesheet(key, `art/${file}`, { frameWidth: frame[0], frameHeight: frame[1] });
  } else {
    scene.load.image(key, `art/${file}`);
  }
}

// Where to load a portrait or a backdrop from: the smaller copy that pack.py makes, or the picture itself without one.
export function painting(scene, file) {
  const small = scene.packed.paintings?.[file];
  return small ? `art/${small.to}?v=${small.is}` : `art/${file}`;
}

function wantAll(scene, manifest) {
  const strip = (key, file, size) => want(scene, key, file, size, size);
  for (const [id, a] of Object.entries({ ...manifest.tiles, ...manifest.props })) want(scene, `art-${id}`, a.file, a.size);
  for (const id of UNIT_ART) {
    const a = manifest.units?.[id];
    if (!a) continue;
    want(scene, `art-${id}`, a.file, a.size);
    if (a.sheet) scene.load.spritesheet(`sheet-${id}`, `art/${a.sheet}`, { frameWidth: a.size[0], frameHeight: a.size[1] });
    const s = a.sheets;
    if (s) {
      for (const [view, file] of Object.entries(s.views)) strip(`sheet-${id}-${view}`, file, s.size);
      for (const [move, views] of Object.entries(s.moves)) {
        for (const [view, file] of Object.entries(views)) strip(`sheet-${id}-${move}-${view}`, file, s.size);
      }
    } else {
      for (const [view, file] of Object.entries(a.views ?? {})) scene.load.image(`art-${id}-${view}`, `art/${file}`);
    }
    if (a.portrait) scene.load.image(`portrait-${id}`, painting(scene, a.portrait));
  }
  for (const [id, e] of Object.entries(manifest.effects ?? {})) strip(`effect-${id}`, e.file, e.size);
  for (const [id, e] of Object.entries(manifest.projectiles ?? {})) strip(`bolt-${id}`, e.file, e.size);
  for (const [id, e] of Object.entries(manifest.statuses ?? {})) {
    strip(`status-${id}`, e.normal.file, e.normal.size);
    strip(`status-${id}-boss`, e.boss.file, e.boss.size);
  }
}

export function preload(scene) {
  scene.wanted = new Map();
  scene.sheets = new Set();
  scene.packed = {};
  scene.load.image('marker', 'game/src/view/pictures/marker.png');
  // The list of what is packed has to be there before the manifest can be worked through.
  let lists = 2;
  const ready = () => {
    if (--lists) return;
    scene.packed = scene.cache.json.get('packed') ?? {};
    wantAll(scene, scene.cache.json.get('manifest') ?? {});
  };
  for (const name of ['packed', 'manifest']) scene.load.once(`filecomplete-json-${name}`, ready);
  scene.load.on('loaderror', ({ key }) => { if (key === 'packed') ready(); });
  scene.load.json('packed', 'art/packed.json');
  scene.load.json('manifest', 'art/manifest.json');
}

// Sounds arrive once the story has its pictures, so that the game doesn't wait for them. sound/list.json says which have
// been made, so that the game doesn't ask for the rest.
export async function loadSounds(scene) {
  const made = await fetch('sound/list.json').then((r) => r.json()).then((l) => new Set(l), () => null);
  const want = (key, file) => (!made || made.has(file)) && scene.load.audio(key, `sound/${file}`);
  for (const m of MUSIC) want(`music-${m}`, `music/${m}.mp3`);
  for (const s of SFX) want(`sfx-${s}`, `sfx/${s}.mp3`);
  // Abilities can have a sound of their own, used in place of the shared one. Potions borrow an ability's.
  for (const id of Object.keys(ABILITIES)) if (!ABILITIES[id].potion) want(`sfx-ability-${id}`, `sfx/abilities/${id}.mp3`);
  scene.load.start();
}

// Cuts up the big sheets. Single pictures become pictures of their own. Strips stay on their sheet, and scene.strips
// says where: { texture, frame(n) } by key, whether they were packed or not.
function unpack(scene) {
  const { textures } = scene;
  scene.strips = {};
  for (const [key, { strip, sheet, size, frames }] of scene.wanted) {
    const name = sheet ? `packed-${sheet}` : key;
    if (!textures.exists(name)) continue;
    const texture = textures.get(name);
    if (!sheet) {
      scene.strips[key] = { texture: name, frame: (n) => n };
    } else if (strip) {
      frames.forEach(([x, y, w, h, dx, dy], n) => texture.add(`${key}/${n}`, 0, x, y, w, h).setTrim(...size, dx, dy, w, h));
      scene.strips[key] = { texture: name, frame: (n) => `${key}/${n}` };
    } else {
      const [[x, y, w, h, dx, dy]] = frames;
      const c = Object.assign(document.createElement('canvas'), { width: size[0], height: size[1] });
      c.getContext('2d').drawImage(texture.getSourceImage(), x, y, w, h, dx, dy, w, h);
      textures.addCanvas(key, c);
    }
  }
}

// The texture and first frame of a strip, to make a sprite with.
export const firstFrame = (scene, key) => [scene.strips[key]?.texture, scene.strips[key]?.frame(0)];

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

// Units are drawn a little under size, so that more of the ground behind them can be seen.
const SMALLER = 0.88;

// Works out how to draw every unit: { key, scale, anchor, size, top, middle, animated, views, sheets, lands }.
// Also sets up the animations for abilities, things that fly, and statuses.
export function prepare(scene) {
  const { textures, anims } = scene;
  unpack(scene);
  const cut = (key, from, count) => (scene.strips[key] ? Array.from({ length: count }, (_, f) => ({ key: scene.strips[key].texture, frame: scene.strips[key].frame(from + f) })) : []);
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
      key, size, anchor, scale: (real ? 1 : 2) * SMALLER, animated: !!sheet,
      // Pictures from four directions: down_left, down_right, up_left and up_right.
      views: real && !sheet && Object.keys(a.views ?? {}).length === 4 && Object.keys(a.views).every((v) => textures.exists(`art-${id}-${v}`)),
      ...measure(textures.get(key).getSourceImage(), ...size),
    };
    const s = real && !sheet && a.sheets;
    if (s && Object.keys(s.views).every((v) => scene.strips[`sheet-${id}-${v}`])) {
      Object.assign(scene.kit[id], { sheets: s, animated: true });
      const { rows, frames, rates, loops, lands } = manifest.animation;
      scene.kit[id].lands = (row) => ((lands - 1) * 1000) / rates[row];
      const add = (row, view, key, y) => anims.create({
        key: `${id}-${row}-${view}`, frames: cut(key, y * frames, frames),
        frameRate: rates[row], repeat: loops.includes(row) ? -1 : 0,
      });
      for (const view of Object.keys(s.views)) rows.forEach((row, y) => add(row, view, `sheet-${id}-${view}`, y));
      for (const [move, views] of Object.entries(s.moves)) for (const view of Object.keys(views)) add(move, view, `sheet-${id}-${move}-${view}`, 0);
    }
    if (sheet) {
      ROWS.forEach((row, y) => anims.create({
        key: `${id}-${row}`,
        frames: Array.from({ length: FRAMES }, (_, f) => ({ key: sheet, frame: y * FRAMES + f })),
        frameRate: RATES[row],
        repeat: row === 'idle' || row === 'move' ? -1 : 0,
      }));
    }
  }
  scene.effects = manifest.effects ?? {};
  scene.bolts = manifest.projectiles ?? {};
  scene.statuses = manifest.statuses ?? {};
  const six = (key, from, rate, repeat, name = key) => anims.create({ key: name, frames: cut(key, from, 6), frameRate: rate, repeat });
  for (const [id, e] of Object.entries(scene.effects)) six(`effect-${id}`, 0, e.rate, 0);
  for (const [id, e] of Object.entries(scene.bolts)) six(`bolt-${id}`, 0, e.rate, -1);
  for (const [id, e] of Object.entries(scene.statuses)) {
    for (const key of [`status-${id}`, `status-${id}-boss`]) {
      six(key, 0, e.rate, -1, `${key}-back`);
      six(key, 6, e.rate, -1, `${key}-front`);
    }
  }
  for (const kind of ['chest', 'pouch']) textures.addCanvas(`standin-${kind}`, loot(kind));
  for (const kind of ['floor', 'water', 'rock', 'rubble', 'moss', 'vent', 'wind', 'bridge', 'lava', 'glow']) textures.addCanvas(`standin-${kind}`, tile(kind));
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
  if (SPECIAL[ch]) return { ground: picture(scene, ...SPECIAL[ch]), prop: PROPS[ch] && pick(PROPS[ch], ch === 'l' ? 'glow' : 'wind') };
  const names = throne ? ['cave_dais'] : ch === '.' && roll >= 22 ? DECORATED : PLAIN;
  return { ground: pick(names, 'floor'), prop: PROPS[ch] && pick(PROPS[ch], 'rock') };
}

// A unit's portrait, or its face cut from the sprite when it has no portrait yet or a sprite is asked for.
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
