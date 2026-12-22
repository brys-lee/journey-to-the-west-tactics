// Plays sounds that exist and stays quiet about the ones that don't yet.
export class Sound {
  constructor(board) {
    this.board = board;
  }

  play(name) {
    if (this.board.cache.audio.exists(`sfx-${name}`)) this.board.sound.play(`sfx-${name}`, { volume: 0.7 });
  }

  music(name) {
    if (this.track?.key === `music-${name}`) return;
    this.track?.stop();
    this.track = null;
    if (!this.board.cache.audio.exists(`music-${name}`)) return;
    this.track = this.board.sound.add(`music-${name}`, { loop: name === 'battle' || name === 'boss', volume: 0.4 });
    this.track.play();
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
    return this.muted;
  }
}
