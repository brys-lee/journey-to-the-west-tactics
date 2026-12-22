// Plays the files in the sound folder, or the stand-ins from synth.js for any that don't exist yet.
import { RATE, effect, music } from './synth.js';

const EFFECT_VOLUME = 0.7;
const MUSIC_VOLUME = 0.32;

export class Sound {
  constructor(board) {
    this.board = board;
    this.buffers = new Map();
  }

  // Browsers allow sound only after a click, so this is made on first use.
  get output() {
    if (!this.context) {
      this.context = new AudioContext();
      this.master = this.context.createGain();
      this.master.gain.value = this.muted ? 0 : 1;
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
    return source;
  }

  has(key) {
    return this.board.cache.audio.exists(key);
  }

  play(name) {
    if (this.has(`sfx-${name}`)) this.board.sound.play(`sfx-${name}`, { volume: EFFECT_VOLUME });
    else this.standIn(name, () => effect(name), EFFECT_VOLUME);
  }

  music(name) {
    if (this.playing === name) return;
    this.track?.stop();
    this.playing = name;
    const loop = ['explore', 'battle', 'boss'].includes(name);
    if (this.has(`music-${name}`)) {
      this.track = this.board.sound.add(`music-${name}`, { loop, volume: MUSIC_VOLUME });
      this.track.play();
    } else {
      this.track = this.standIn(`music-${name}`, () => music(name), MUSIC_VOLUME, loop);
    }
  }

  voice(name) {
    if (this.muted) return null;
    const a = new Audio(`sound/voice/${name}.mp3`);
    a.play().catch(() => {});
    return a;
  }

  toggle() {
    this.muted = !this.muted;
    this.board.sound.mute = this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 1;
    return this.muted;
  }
}
