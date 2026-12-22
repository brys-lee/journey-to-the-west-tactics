// Turns the story files into scenes, and works out who stands where. No drawing in here.
import { UNITS } from '../rules/data.js';

const list = (v) => (Array.isArray(v) ? v : v ? [v] : []);

// A scene is a list of lines, or an object with lines and a title, backdrop, music or goal.
const asScene = (s) => (Array.isArray(s) ? { lines: s } : s ?? {});

// The sample story with Josh's laid over it: whatever Josh's file has wins, one scene or moment at a time.
// A scene given as only its lines keeps the sample's title, backdrop and goal.
export function combine(sample, own = {}) {
  const scenes = {};
  for (const name of new Set([...Object.keys(sample.scenes ?? {}), ...Object.keys(own.scenes ?? {})])) {
    scenes[name] = { ...asScene(sample.scenes?.[name]), ...asScene(own.scenes?.[name]) };
  }
  return { scenes, moments: { ...sample.moments, ...own.moments } };
}

// The scenes to play at a moment in the game, in order. Scenes with nothing written are left out.
export function scenesAt(story, moment) {
  return list(story.moments[moment]).filter((name) => list(story.scenes[name]?.lines).length);
}

// A scene as pages: its title, each line with who is on the left and right, then what to do next.
// Demons stand on the right and heroes on the left. With only heroes, they talk across the screen.
export function pages(scene, hasFace) {
  const lines = list(scene.lines);
  const demon = (who) => UNITS[who]?.side === 'demon';
  const facing = lines.some((l) => demon(l.who));
  const seat = { left: null, right: null };
  let last = 'right';
  const out = lines.map((line, i) => {
    let side = null;
    if (line.who && hasFace(line.who)) {
      side = line.side
        ?? (facing ? (demon(line.who) ? 'right' : 'left')
          : ['left', 'right'].find((s) => seat[s] === line.who) ?? (last === 'right' ? 'left' : 'right'));
      const other = side === 'left' ? 'right' : 'left';
      if (seat[other] === line.who) seat[other] = null;
      seat[side] = line.who;
      last = side;
    }
    return { kind: line.who ? 'speech' : 'narration', name: line.name ?? UNITS[line.who]?.name ?? '', text: line.text, voice: line.voice ? i + 1 : null, side, ...seat };
  });
  if (scene.title) out.unshift({ kind: 'title', name: scene.above ?? '', text: scene.title });
  if (scene.goal) out.push({ kind: 'goal', name: 'Next', text: scene.goal });
  return out;
}
