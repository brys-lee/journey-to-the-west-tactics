// Portrait dialogue, read from story/black-wind-mountain.json. A scene that isn't written yet is skipped.
import { UNITS } from '../rules/data.js';
import { drawFace } from './assets.js';

export class Story {
  constructor(board, sound) {
    this.board = board;
    this.sound = sound;
    this.scenes = {};
  }

  async load() {
    try {
      const res = await fetch('story/black-wind-mountain.json');
      if (res.ok) this.scenes = (await res.json()).scenes ?? {};
    } catch (err) {
      console.warn('story/black-wind-mountain.json could not be read:', err);
    }
  }

  async play(name) {
    const lines = this.scenes[name];
    if (!Array.isArray(lines) || !lines.length) return;
    const root = document.querySelector('#dialogue');
    root.hidden = false;
    for (const [i, line] of lines.entries()) {
      drawFace(this.board, root.querySelector('canvas'), line.who, true);
      root.querySelector('strong').textContent = line.name ?? UNITS[line.who]?.name ?? '';
      root.querySelector('p').textContent = line.text;
      const voice = line.voice ? this.sound.voice(`${name}-${i + 1}`) : null;
      const skip = await this.next(root);
      voice?.pause();
      if (skip) break;
    }
    root.hidden = true;
  }

  // Waits for a click or key. Resolves true when the player skips the scene.
  next(root) {
    return new Promise((done) => {
      const finish = (skip) => {
        root.removeEventListener('click', click);
        window.removeEventListener('keydown', press, true);
        done(skip);
      };
      const click = () => finish(false);
      const press = (e) => {
        if (document.querySelector('dialog[open]')) return;
        if (!['Space', 'Enter', 'Escape'].includes(e.code)) return;
        e.preventDefault();
        e.stopPropagation();
        finish(e.code === 'Escape');
      };
      root.addEventListener('click', click);
      window.addEventListener('keydown', press, true);
    });
  }
}
