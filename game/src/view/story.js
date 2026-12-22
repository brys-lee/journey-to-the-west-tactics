// The story screens: portraits talking over a painted backdrop, or over the darkened map.
// What is said and when comes from story/black-wind-mountain.json, and until that is written,
// from the sample in game/src/story/. See docs/ASSETS.md.
import { combine, pages, scenesAt } from '../story/script.js';
import { drawFace } from './assets.js';
import { paint } from './backdrops.js';
import { el } from './hud.js';

const SAMPLE = 'game/src/story/black-wind-mountain.sample.json';
const OWN = 'story/black-wind-mountain.json';
// Cut from Josh's art/previews/burning_temple.png, between the characters.
const PICTURES = { burning_temple: 'game/src/story/burning_temple.png' };
const LETTER = 18; // milliseconds between letters

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

async function read(file) {
  try {
    const res = await fetch(file);
    if (res.ok) return await res.json();
  } catch (err) {
    console.warn(`${file} could not be read:`, err);
  }
  return {};
}

export class Story {
  constructor(board, sound) {
    this.board = board;
    this.sound = sound;
    this.story = combine({});
    this.root = document.querySelector('#dialogue');
    // Esc is handled in next(), because the browser's own closing would leave the scene waiting unseen.
    this.root.setAttribute('closedby', 'none');
    this.root.tabIndex = -1;
    const face = (side) => el('div', { className: `face ${side}` });
    this.parts = {
      backdrop: el('canvas', { className: 'backdrop', width: 320, height: 180 }),
      left: face('left'),
      right: face('right'),
      name: el('strong'),
      text: el('p'),
      back: el('button', { type: 'button', textContent: 'Back' }),
      skip: el('button', { type: 'button', textContent: 'Skip scene' }),
    };
    const { backdrop, left, right, name, text, back, skip } = this.parts;
    this.root.append(backdrop, left, right, el('div', { className: 'words' }, name, text, el('small', { textContent: 'Click or press Space to go on' })), el('nav', {}, back, skip));
  }

  async load() {
    const [sample, own] = await Promise.all([read(SAMPLE), read(OWN)]);
    this.story = combine(sample, own);
    // Fetched ahead, so that no one appears late to their own line.
    this.portraits = {};
    const cast = new Set(Object.values(this.story.scenes).flatMap((s) => s.lines.map((l) => l.who)));
    for (const who of cast) {
      const { portrait } = this.manifest.units?.[who] ?? {};
      if (portrait) this.portraits[who] = el('img', { src: `art/${portrait}`, alt: '' });
    }
    await Promise.allSettled(Object.values(this.portraits).map((img) => img.decode()));
  }

  get manifest() {
    return this.board.cache.json.get('manifest') ?? {};
  }

  // Plays whatever the story file puts at this moment. Most moments have nothing.
  async at(moment) {
    for (const name of scenesAt(this.story, moment)) await this.play(name);
  }

  async play(name) {
    const { root, parts } = this;
    const scene = this.story.scenes[name];
    const all = pages(scene, (who) => this.portraits[who] || this.board.kit[who]);
    if (scene.music) this.sound.music(scene.music);
    root.classList.toggle('painted', !!scene.backdrop);
    const stop = scene.backdrop ? this.backdrop(scene.backdrop) : null;
    parts.left.replaceChildren();
    parts.right.replaceChildren();
    root.showModal();
    root.focus(); // not a button, or Space would press it
    for (let i = 0; i < all.length;) {
      this.show(all[i]);
      parts.back.disabled = i === 0;
      const voice = all[i].voice ? this.sound.voice(`${name}-${all[i].voice}`) : null;
      const step = await this.next();
      voice?.pause();
      if (step === 'skip') break;
      i = Math.max(0, i + step);
    }
    clearInterval(this.typing);
    root.close();
    stop?.();
  }

  show(page) {
    const { root, parts } = this;
    root.dataset.kind = page.kind;
    for (const side of ['left', 'right']) {
      const box = parts[side];
      const who = page[side] ?? '';
      if (box.dataset.who !== who || !box.firstChild) {
        box.dataset.who = who;
        box.replaceChildren(...(who ? [this.face(who)] : []));
      }
      box.classList.toggle('speaking', page.side === side);
    }
    parts.name.textContent = page.name;
    this.type(page.text, page.kind === 'title');
  }

  // Josh's portrait, or the character's battle picture until there is one.
  face(who) {
    if (this.portraits[who]) return this.portraits[who];
    const canvas = el('canvas', { width: 256, height: 256 });
    drawFace(this.board, canvas, who);
    return canvas;
  }

  // Letters appear in turn. The rest are already there but unseen, so that words don't jump between lines.
  type(text, atOnce) {
    clearInterval(this.typing);
    const seen = el('span', { textContent: atOnce || still() ? text : '' });
    const rest = el('span', { className: 'rest', textContent: seen.textContent ? '' : text });
    this.parts.text.replaceChildren(seen, rest);
    const upTo = (n) => {
      seen.textContent = text.slice(0, n);
      rest.textContent = text.slice(n);
      if (n >= text.length) {
        clearInterval(this.typing);
        this.finish = null;
      }
    };
    this.finish = null;
    if (!rest.textContent) return;
    const from = performance.now();
    this.finish = () => upTo(text.length);
    this.typing = setInterval(() => upTo(Math.ceil((performance.now() - from) / LETTER)), LETTER);
  }

  // A picture from the manifest's backdrops, or a stand-in drawn in code. Returns what stops it moving.
  backdrop(name) {
    const canvas = this.parts.backdrop;
    const art = this.manifest.backdrops?.[name];
    const file = art ? `art/${art.file}` : PICTURES[name];
    // The ones drawn in code are out of focus, as light and colour behind the portraits.
    canvas.classList.toggle('soft', !file);
    if (!file) return paint(canvas, name, still());
    const image = new Image();
    let live = true;
    image.onload = () => {
      if (!live) return;
      canvas.width = image.width;
      canvas.height = image.height;
      canvas.getContext('2d').drawImage(image, 0, 0);
    };
    image.src = file;
    return () => { live = false; };
  }

  // Waits for the player: 1 to go on, -1 to go back, or 'skip'. The first press finishes a line still being typed.
  next() {
    const { root, parts } = this;
    return new Promise((resolve) => {
      const stop = new AbortController();
      const { signal } = stop;
      const done = (step) => {
        stop.abort();
        this.sound.play('click');
        resolve(step);
      };
      const on = () => (this.finish ? this.finish() : done(1));
      root.addEventListener('click', (e) => {
        if (e.target === parts.skip) done('skip');
        else if (e.target === parts.back) done(-1);
        else if (!e.target.closest('nav')) on();
        if (e.detail) root.focus(); // after a mouse click, Space should go on again
      }, { signal });
      root.addEventListener('cancel', (e) => {
        e.preventDefault();
        done('skip');
      }, { signal });
      window.addEventListener('keydown', (e) => {
        // Nothing pressed during a scene should reach the game beneath it.
        e.stopPropagation();
        if (e.code === 'Escape') {
          e.preventDefault();
          if (!e.repeat) done('skip');
        } else if (e.code === 'ArrowLeft') {
          if (!parts.back.disabled) done(-1);
        } else if (['Space', 'Enter', 'ArrowRight'].includes(e.code) && !e.target.closest?.('button')) {
          e.preventDefault();
          if (!e.repeat) on();
        }
      }, { capture: true, signal });
    });
  }
}
