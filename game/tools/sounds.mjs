// Writes sound/list.json, the sounds that have been made, so that the game asks for those and no others.
// GitHub runs it when a sound reaches main (.github/workflows/pack.yml). To run it yourself: npm run sounds
import { readdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const folder = new URL('../../sound/', import.meta.url);

export const sounds = () => ['music', 'sfx'].flatMap((group) => readdirSync(new URL(group, folder), { recursive: true })
  .filter((file) => file.endsWith('.mp3')).map((file) => `${group}/${file.replaceAll('\\', '/')}`)).sort();

export function writeList() {
  writeFileSync(new URL('list.json', folder), `${JSON.stringify(sounds(), null, 2)}\n`);
  console.log(`${sounds().length} sounds listed`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) writeList();
