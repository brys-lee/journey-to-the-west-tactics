// Loads art and sound by file name, and falls back to stand-ins for anything not made yet.
// docs/ASSETS.md is the list Josh works from. Keep the two in step.
import { UNITS, ABILITIES } from '../rules/data.js';
import { ROWS, FRAMES, frameSize, unitSheet, tile } from './placeholders.js';

export const UNIT_ART = [...new Set(Object.entries(UNITS).map(([id, u]) => u.art ?? id))];
export const TILES = ['floor-1', 'floor-2', 'floor-3', 'rock-1', 'rock-2', 'pool'];
export const MUSIC = ['battle', 'boss', 'victory', 'defeat'];
export const SFX = [...new Set(Object.values(ABILITIES).map((a) => a.sfx)), 'crit', 'hurt', 'defeat', 'step', 'wave', 'click'];

const RATES = { idle: 6, move: 12, attack: 12, ability: 10, hurt: 14, defeat: 8 };

export function preload(scene) {
  for (const id of UNIT_ART) {
    const size = frameSize(id);
    scene.load.spritesheet(`unit-${id}`, `art/units/${id}.png`, { frameWidth: size, frameHeight: size });
    scene.load.image(`portrait-${id}`, `art/portraits/${id}.png`);
  }
  for (const t of TILES) scene.load.image(`tile-${t}`, `art/tiles/${t}.png`);
  for (const m of MUSIC) scene.load.audio(`music-${m}`, `sound/music/${m}.mp3`);
  for (const s of SFX) scene.load.audio(`sfx-${s}`, `sound/sfx/${s}.mp3`);
}

export function fillGaps(scene) {
  const { textures, anims } = scene;
  const wrongSize = (name, w, h) => {
    if (!textures.exists(name)) return true;
    const img = textures.get(name).getSourceImage();
    if (img.width === w && img.height === h) return false;
    console.warn(`${name} is ${img.width} x ${img.height} but should be ${w} x ${h}, so the stand-in is shown. See docs/ASSETS.md.`);
    textures.remove(name);
    return true;
  };
  for (const id of UNIT_ART) {
    const size = frameSize(id);
    const name = `unit-${id}`;
    if (wrongSize(name, size * FRAMES, size * ROWS.length)) {
      const texture = textures.addCanvas(name, unitSheet(id));
      for (let i = 0; i < FRAMES * ROWS.length; i++) {
        texture.add(i, 0, (i % FRAMES) * size, Math.floor(i / FRAMES) * size, size, size);
      }
    }
    ROWS.forEach((row, y) => anims.create({
      key: `${id}-${row}`,
      frames: Array.from({ length: FRAMES }, (_, f) => ({ key: name, frame: y * FRAMES + f })),
      frameRate: RATES[row],
      repeat: row === 'idle' || row === 'move' ? -1 : 0,
    }));
  }
  for (const t of TILES) if (wrongSize(`tile-${t}`, 48, 64)) textures.addCanvas(`tile-${t}`, tile(t));
}

// A face for the turn order (from the idle frame) or for dialogue (the portrait, if there is one).
export function drawFace(scene, canvas, art, portrait = false) {
  const g = canvas.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.clearRect(0, 0, canvas.width, canvas.height);
  if (portrait && scene.textures.exists(`portrait-${art}`)) {
    g.drawImage(scene.textures.get(`portrait-${art}`).getSourceImage(), 0, 0, canvas.width, canvas.height);
    return;
  }
  if (!scene.textures.exists(`unit-${art}`)) return;
  const size = frameSize(art);
  const crop = size * 0.62;
  g.drawImage(scene.textures.get(`unit-${art}`).getSourceImage(), (size - crop) / 2 + size * 0.05, size * 0.04, crop, crop, 0, 0, canvas.width, canvas.height);
}
