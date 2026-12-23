// The settings page, and what is chosen there: volume, text size and keys. Kept in the browser between visits.
import { $, el } from './hud.js';
import { saving, when } from './save.js';

const STORE = 'jttw-settings';
const SIZES = [['Normal', 1], ['Large', 1.15], ['Largest', 1.3]];

// What each key does, and the key it starts on. Esc and the arrow keys are fixed.
export const ACTIONS = {
  ability1: ['Ability 1', 'Digit1'],
  ability2: ['Ability 2', 'Digit2'],
  ability3: ['Ability 3', 'Digit3'],
  ability4: ['Ability 4', 'Digit4'],
  ability5: ['Ability 5', 'Digit5'],
  favour: ['Heavenly favour', 'KeyG'],
  pack: ['Potions', 'KeyB'],
  again: ['Move again', 'KeyQ'],
  rest: ['Rest', 'KeyR'],
  fortify: ['Fortify', 'KeyF'],
  end: ['End turn', 'KeyE'],
  party: ['Party', 'KeyP'],
  items: ['Items', 'KeyI'],
  centre: ['Centre the view', 'KeyC'],
  map: ['Small map', 'KeyN'],
  danger: ['Danger view', 'KeyV'],
  mute: ['Sound on or off', 'KeyM'],
};
const FIXED = /^(Escape|Tab|Enter|Arrow|Shift|Control|Alt|Meta|OS|F\d|Unidentified|$)/;

const defaults = () => ({
  music: 65, effects: 70, muted: false, text: 1,
  keys: Object.fromEntries(Object.entries(ACTIONS).map(([id, [, code]]) => [id, code])),
});

function load() {
  const values = defaults();
  let saved = null;
  try {
    saved = JSON.parse(localStorage.getItem(STORE));
  } catch { /* nothing readable is saved, or the browser doesn't allow it */ }
  if (!saved || typeof saved !== 'object') return values;
  for (const k of ['music', 'effects']) if (saved[k] >= 0 && saved[k] <= 100) values[k] = Number(saved[k]);
  if (SIZES.some(([, size]) => size === saved.text)) values.text = saved.text;
  values.muted = saved.muted === true;
  for (const id of Object.keys(ACTIONS)) if (typeof saved.keys?.[id] === 'string') values.keys[id] = saved.keys[id];
  return values;
}

export const settings = load();

const NAMES = { Space: 'Space', Minus: '-', Equal: '=', Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', Backslash: '\\', Backquote: '`' };
export const keyName = (id) => {
  const code = settings.keys[id];
  return NAMES[code] ?? code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ');
};

// What a pressed key does. The number pad works too, unless it has been given another job.
export function actionFor(code) {
  const find = (c) => Object.keys(ACTIONS).find((id) => settings.keys[id] === c);
  return find(code) ?? (/^Numpad[1-5]$/.test(code) ? `ability${code.at(-1)}` : undefined);
}

export class Settings {
  // changed: called after every change. sample: plays a sound to judge the volume by.
  constructor({ changed, sample }) {
    this.root = $('#settings');
    this.changed = changed;
    this.sample = sample;
    this.closed = Promise.resolve(); // the game waits for this while the page is open
    this.root.addEventListener('keydown', (e) => this.capture(e));
    this.root.addEventListener('cancel', (e) => {
      if (this.asking) e.preventDefault();
    });
    this.apply();
  }

  get isOpen() {
    return this.root.open;
  }

  open() {
    if (this.isOpen) return;
    this.asking = null;
    this.render();
    this.root.showModal();
    this.closed = new Promise((done) => this.root.addEventListener('close', done, { once: true }));
  }

  apply() {
    document.documentElement.style.setProperty('--text', settings.text);
    this.changed();
  }

  save() {
    try {
      localStorage.setItem(STORE, JSON.stringify(settings));
    } catch { /* they still last until the page is closed */ }
    this.apply();
  }

  set(name, value) {
    settings[name] = value;
    this.save();
  }

  // The next key pressed takes the job being changed. If it already had one, the two swap.
  capture(e) {
    if (!this.asking) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.repeat) return;
    if (e.code === 'Escape') {
      this.asking = null;
    } else if (FIXED.test(e.code)) {
      this.note = "That key can't be changed. Press another, or Esc to cancel.";
    } else {
      const { keys } = settings;
      const other = Object.keys(ACTIONS).find((id) => keys[id] === e.code && id !== this.asking);
      if (other) keys[other] = keys[this.asking];
      keys[this.asking] = e.code;
      this.note = other ? `${ACTIONS[other][0]} is now ${keyName(other)}.` : '';
      this.asking = null;
      this.save();
    }
    this.render();
  }

  slider(name, label) {
    const out = el('output', { textContent: `${settings[name]}%` });
    const input = el('input', { type: 'range', min: 0, max: 100, step: 5, value: settings[name] });
    input.oninput = () => {
      out.textContent = `${input.value}%`;
      this.set(name, Number(input.value));
    };
    if (name === 'effects') input.onchange = () => this.sample();
    return el('label', {}, el('span', { textContent: label }), input, out);
  }

  render() {
    const focus = document.activeElement?.dataset?.key;
    const button = (key, text, onclick, pressed) => {
      const b = el('button', { type: 'button', textContent: text, onclick });
      b.dataset.key = key;
      if (pressed !== undefined) b.setAttribute('aria-pressed', pressed);
      return b;
    };
    const pick = (name, options) => options.map(([text, value]) => button(`${name}-${value}`, text, () => {
      this.set(name, value);
      this.render();
    }, settings[name] === value));
    const keys = Object.entries(ACTIONS).map(([id, [name]]) => {
      const b = button(`key-${id}`, this.asking === id ? 'Press a key' : keyName(id), () => {
        this.asking = this.asking === id ? null : id;
        this.note = '';
        this.render();
      }, this.asking === id);
      b.setAttribute('aria-label', `${name}: ${b.textContent}`);
      return el('li', {}, el('span', { textContent: name }), b);
    });
    this.root.replaceChildren(
      el('h1', { textContent: 'Settings' }),
      el('h2', { textContent: 'Sound' }),
      el('div', { className: 'choice' }, ...pick('muted', [['On', false], ['Off', true]])),
      this.slider('music', 'Music'),
      this.slider('effects', 'Effects and voices'),
      el('h2', { textContent: 'Text size' }),
      el('div', { className: 'choice' }, ...pick('text', SIZES)),
      el('h2', { textContent: 'Keys' }),
      el('p', { role: 'status', textContent: this.note || 'Click a key to change it. Arrow keys look around, and Esc cancels or opens this page.' }),
      el('ul', {}, ...keys),
      el('h2', { textContent: 'Saved game' }),
      el('p', { textContent: saving.blocked ? "This browser isn't letting the game save, so closing the page loses your progress."
        : saving.at ? `Saved ${when(saving.at)}. The game saves itself every time you move and at the start of every hero's turn.`
          : "The game saves itself as you play. Nothing is saved yet." }),
      el('footer', {},
        button('defaults', 'Restore defaults', () => {
          Object.assign(settings, defaults());
          this.asking = null;
          this.note = '';
          this.save();
          this.render();
        }),
        Object.assign(button('close', 'Back to the game', () => this.root.close()), { className: 'main' })),
    );
    if (focus) this.root.querySelector(`[data-key="${focus}"]`)?.focus({ preventScroll: true });
  }
}
