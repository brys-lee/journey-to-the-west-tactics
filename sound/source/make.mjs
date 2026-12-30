// Makes every sound file in this folder: node sound/source/make.mjs (needs ffmpeg).
import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { RATE } from './kit.mjs';
import { ABILITIES, SHARED, finish } from './effects.mjs';
import { battle, boss } from './music.mjs';
import { town } from './town.mjs';
import { PLACES } from './places.mjs';
import { writeList } from '../../game/tools/sounds.mjs';

const home = fileURLToPath(new URL('..', import.meta.url));
function save(name, samples, quality) {
  const file = `${home}${name}.mp3`;
  mkdirSync(file.slice(0, file.lastIndexOf('/')), { recursive: true });
  const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'f32le', '-ar', RATE, '-ac', 1, '-i', '-', '-c:a', 'libmp3lame', '-b:a', quality, '-map_metadata', -1, file], { input: Buffer.from(samples.buffer), maxBuffer: 1e9 });
  if (r.status) throw new Error(`${name}: ${r.stderr}`);
  console.log(`${name}.mp3  ${(samples.length / RATE).toFixed(2)} s`);
}
for (const [name, make] of Object.entries(SHARED)) save(`sfx/${name}`, finish(make(), name), '96k');
for (const [name, make] of Object.entries(ABILITIES)) save(`sfx/abilities/${name}`, finish(make(), name), '96k');
save('music/battle', battle(), '128k');
save('music/boss', boss(), '128k');
save('music/town', town(), '128k');
save('music/town-black_wind_demon', town('black_wind_demon'), '128k');
save('music/town-yellow_wind_demon', town('yellow_wind_demon'), '128k');
for (const [name, make] of Object.entries(PLACES)) save(`music/${name}`, make(), '112k');
writeList();
