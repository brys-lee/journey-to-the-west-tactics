// Plays the files in the sound folder, or the stand-ins from synth.js for any that don't exist yet.
import { RATE, effect, music } from './synth.js';
import { settings } from './settings.js';

// As loud as each gets, with its slider all the way up.
const effectVolume = () => settings.effects / 100;
const musicVolume = () => settings.music / 200;

export class Sound {
  constructor(board) {
    this.board = board;
    this.buffers = new Map();
    // Sounds load after the game has started. Music that began as a stand-in gives way to the real track.
    board.load.once('complete', () => {
      const name = this.playing;
      if (!this.standing || !this.has(`music-${name}`)) return;
      this.playing = null;
      this.music(name);
    });
  }

  // Browsers allow sound only after a click, so this is made on first use.
  get output() {
    if (!this.context) {
      this.context = new AudioContext();
      this.master = this.context.createGain();
      this.master.gain.value = settings.muted ? 0 : 1;
      this.master.connect(this.context.destination);
      // Quiet while the player is in another tab.
      document.addEventListener('visibilitychange', () => (document.hidden ? this.context.suspend() : this.context.resume()));
    }
    if (this.context.state === 'suspended') this.context.resume().catch(() => {});
    return this.context;
  }

  // Plays a stand-in, making it the first time it is needed.
  standIn(name, make, volume, loop = false) {
    const ctx = this.output;
    if (!this.buffers.has(name)) {
      const samples = make();
      const buffer = ctx.createBuffer(1, samples.length, RATE);
      buffer.copyToChannel(samples, 0);
      this.buffers.set(name, buffer);
    }
    const source = ctx.createBufferSource();
    source.buffer = this.buffers.get(name);
    source.loop = loop;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    source.connect(gain).connect(this.master);
    source.start();
    return { stop: () => source.stop(), setVolume: (v) => { gain.gain.value = v; } };
  }

  has(key) {
    return this.board.cache.audio.exists(key);
  }

  play(name) {
    if (this.has(`sfx-${name}`)) this.board.sound.play(`sfx-${name}`, { volume: effectVolume() });
    else this.standIn(name, () => effect(name), effectVolume());
  }

  // Plays an ability's own sound, or the shared one where it has none.
  ability(id, shared) {
    this.play(this.has(`sfx-ability-${id}`) ? `ability-${id}` : shared);
  }

  music(name) {
    if (this.playing === name) return;
    this.track?.stop();
    this.track?.destroy?.(); // or every track ever played stays in memory
    this.playing = name;
    const loop = ['explore', 'battle', 'boss'].includes(name);
    this.standing = !this.has(`music-${name}`);
    if (!this.standing) {
      this.track = this.board.sound.add(`music-${name}`, { loop, volume: musicVolume() });
      this.track.play();
    } else {
      this.track = this.standIn(`music-${name}`, () => music(name), musicVolume(), loop);
    }
  }

  voice(name) {
    if (settings.muted) return null;
    const a = new Audio(`sound/voice/${name}.mp3`);
    a.volume = effectVolume();
    a.play().catch(() => {});
    return a;
  }

  // Takes up a change made on the settings page.
  update() {
    this.board.sound.mute = settings.muted;
    if (this.master) this.master.gain.value = settings.muted ? 0 : 1;
    this.track?.setVolume(musicVolume());
  }
}
