// Draws a hero's skill web: glowing paths growing out from the middle, one colour each.
import { ABILITIES } from '../rules/data.js';
import { SKILLS } from '../rules/skills.js';

const COLOURS = ['#f3c654', '#6fdcae', '#76b8ff', '#ff8468'];
const SIZE = { small: 4.6, great: 6.6, mastery: 7.8 };
// A skill that teaches an ability is a big square tile with the ability's name under it.
const TILE = { small: 6.4, great: 7, mastery: 7.6 };
const SVG = 'http://www.w3.org/2000/svg';

// Small line drawings, in a 24 x 24 box.
const ICONS = {
  sword: 'M19 3l-9 10M19 3l-1 5-7 6-2-2 6-7zM7 12l5 5M8 15l-4 5',
  heart: 'M12 20C4 14 3 10 4 7c2-4 6-3 8 1 2-4 6-5 8-1 1 3 0 7-8 13z',
  plus: 'M9 4h6v5h5v6h-5v5H9v-5H4V9h5z',
  shield: 'M12 3l7 3c0 7-2 12-7 15-5-3-7-8-7-15z',
  boot: 'M8 3v10l-3 5h14c0-3-3-4-6-5V3zM5 21h14',
  bolt: 'M13 2L5 13h6l-1 9 9-12h-6z',
  eye: 'M2 12c5-8 15-8 20 0-5 8-15 8-20 0zM12 9a3 3 0 100 6 3 3 0 000-6z',
  star: 'M12 2l2.5 7.5L22 12l-7.500 2.500L12 22l-2.500-7.500L2 12l7.500-2.500z',
  flame: 'M12 2c1 5 6 7 6 13a6 6 0 01-12 0c0-3 2-4 2-7 2 1 3 2 3 4 2-3 2-6 1-10z',
  drop: 'M12 2c5 7 7 10 7 13a7 7 0 01-14 0c0-3 2-6 7-13zM9 15a3 3 0 003 3',
  chain: 'M8 12a4 4 0 110-.1M16 12a4 4 0 100 .1M10 12h4M12 3v4M12 17v4',
  sand: 'M6 3h12M6 21h12M7 3c0 6 10 12 10 18M17 3c0 6-10 12-10 18',
  cross: 'M4 4l16 16M20 4L4 20M4 9l5-5M20 9l-5-5M7 14l3 3M17 14l-3 3',
  spikes: 'M3 20l3-12 3 8 3-13 3 13 3-8 3 12z',
  skull: 'M12 3a8 8 0 00-5 14v4h10v-4a8 8 0 00-5-14zM9 11v1M15 11v1M12 15v1M10 21v-2M14 21v-2',
  wave: 'M2 9c4-5 6 4 10 0s6 4 10 0M2 16c4-5 6 4 10 0s6 4 10 0',
  leaf: 'M4 20C4 9 10 4 20 4c0 10-5 16-13 13M4 20c3-6 6-8 10-10',
  peak: 'M2 20l7-13 4 7 3-5 6 11zM9 7l-2 5 2-1 2 1z',
  rings: 'M12 9a3 3 0 100 6 3 3 0 000-6zM12 4a8 8 0 100 16 8 8 0 000-16z',
  twins: 'M8 5a3 3 0 100 6 3 3 0 000-6zM16 5a3 3 0 100 6 3 3 0 000-6zM3 20c0-9 10-9 10 0M11 20c0-9 10-9 10 0',
  cloud: 'M6 18a4 4 0 010-8 6 6 0 0111-1 4.500 4.500 0 011 9zM12 6V2M9 4l3-3 3 3',
  book: 'M12 6c-3-2-6-2-9-1v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zM12 6v14',
  horn: 'M3 10v4l5 1 11 5V4L8 9zM8 15l2 6',
};
const ICON_FOR = {
  hp: 'heart', str: 'sword', mag: 'star', def: 'shield', spi: 'rings', spd: 'bolt', move: 'boot', crit: 'eye',
  lifesteal: 'heart', counter: 'cross', thorns: 'spikes', execute: 'skull', opener: 'eye', splash: 'wave', killheal: 'skull', tempo: 'bolt',
  regen: 'leaf', height: 'peak', flanks: 'cross', critpower: 'eye', laststand: 'flame', slip: 'boot', screen: 'shield', aura: 'rings',
  staff: 'sword', sweep: 'wave', somersault: 'cloud', clone: 'twins', sutra: 'book', heal: 'plus', binding: 'chain', rake: 'sword', charge: 'spikes',
  boast: 'horn', water: 'drop', dragonfire: 'flame', spade: 'sword', ward: 'shield', quicksand: 'sand',
  skythrow: 'sword', fixing: 'chain', sixarms: 'cross', mantra: 'plus', bell: 'shield', lotus: 'leaf', feast: 'heart', barge: 'spikes', stamp: 'boot',
  tidalwave: 'wave', dragonleap: 'peak', mist: 'cloud', whirlpool: 'rings', chant: 'horn', skullstorm: 'skull',
};
const iconOf = (s) => ICONS[ICON_FOR[s.teach ?? [...Object.keys(s.perks), ...Object.keys(s.ability), ...Object.keys(s.stats)][0]]];

// The picture of a skill's tile on its own.
export const emblem = (s) => shape('svg', { viewBox: '0 0 24 24', class: 'emblem', 'aria-hidden': true }, shape('path', { d: iconOf(s) }));

// A name in one line, or two if it's long.
function inTwo(name) {
  const words = name.split(' ');
  if (name.length < 13 || words.length < 2) return [name];
  const cut = Math.ceil(words.length / 2);
  return [words.slice(0, cut).join(' '), words.slice(cut).join(' ')];
}

export function shape(tag, attrs, ...children) {
  const n = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  n.append(...children.filter(Boolean));
  return n;
}

const points = (n, r, inner = r, turn = 0) => Array.from({ length: n * 2 }, (_, i) => {
  const a = (i / (n * 2)) * Math.PI * 2 + turn;
  const d = i % 2 ? inner : r;
  return `${(Math.sin(a) * d).toFixed(2)},${(-Math.cos(a) * d).toFixed(2)}`;
}).join(' ');

const KINDS = { small: 'Skill', great: 'Great skill', mastery: 'Mastery' };

// on: { learn(skill), show(skill or null) }. face is a picture for the middle.
export function drawWeb(battle, u, { editable, face, fresh, on }) {
  const skills = SKILLS[u.id];
  const find = (id) => skills.find((s) => s.id === id);
  const svg = shape('svg', { viewBox: '-91 -91 182 182', class: 'web', role: 'group', 'aria-label': `${u.name}'s skill web` });
  const glow = shape('defs', {});
  glow.innerHTML = COLOURS.map((c, i) => `<radialGradient id="glow${i}"><stop offset="0" stop-color="${c}" stop-opacity=".55"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`).join('')
    + '<radialGradient id="sky"><stop offset="0" stop-color="#2a2340"/><stop offset=".6" stop-color="#141021"/><stop offset="1" stop-color="#0b0a10"/></radialGradient>';
  svg.append(glow, shape('circle', { r: 90, fill: 'url(#sky)' }));

  // Slow stars behind, and rings that mark how far out a skill is.
  const stars = shape('g', { class: 'stars' });
  for (let i = 0; i < 90; i++) {
    const a = i * 2.39996;
    const d = 89 * Math.sqrt((i + 0.5) / 90);
    stars.append(shape('circle', { cx: (Math.cos(a) * d).toFixed(1), cy: (Math.sin(a) * d).toFixed(1), r: 0.18 + ((i * 7) % 5) * 0.09, style: `animation-delay:${(i * 0.37) % 4}s` }));
  }
  svg.append(stars, ...[27, 50, 70].map((r) => shape('circle', { r, class: 'orbit' })), shape('polygon', { points: points(8, 20, 15.5), class: 'orbit spin' }));

  // The names of the paths, out past the masteries.
  for (let p = 0; p < 4; p++) {
    const s = skills.find((x) => x.arm === p);
    const right = p < 2;
    const low = p === 1 || p === 2;
    // In two lines, to stay clear of the masteries.
    const words = s.path.split(' ');
    const cut = Math.ceil(words.length / 2);
    const lines = [words.slice(0, cut), words.slice(cut)].map((w) => w.join(' ')).filter(Boolean);
    const x = right ? 89 : -89;
    const top = low ? 89 - (lines.length - 1) * 5 : -85;
    svg.append(shape('text', { 'text-anchor': right ? 'end' : 'start', class: 'path', fill: COLOURS[p] }, ...lines.map((l, i) => shape('tspan', { x, y: top + i * 5 }, document.createTextNode(l)))));
  }

  const drawn = new Set();
  for (const s of skills) {
    for (const l of s.links) {
      const name = [s.id, l].sort().join();
      if (drawn.has(name)) continue;
      drawn.add(name);
      const to = l === 'start' ? { x: 0, y: 0 } : find(l);
      const both = u.skills.has(s.id) && (l === 'start' || u.skills.has(l));
      const one = u.skills.has(s.id) || l === 'start' || u.skills.has(l);
      // Lines bow outwards a little.
      const mx = ((s.x + to.x) / 2) * 1.08;
      const my = ((s.y + to.y) / 2) * 1.08;
      const d = `M${s.x * 100} ${s.y * 100}Q${mx * 100} ${my * 100} ${to.x * 100} ${to.y * 100}`;
      const colour = COLOURS[s.arm];
      svg.append(shape('path', { d, class: `link ${both ? 'lit' : one ? 'near' : ''}`, stroke: colour }));
      if (both) svg.append(shape('path', { d, class: 'flow', stroke: '#fff' }));
    }
  }

  svg.append(shape('circle', { r: 13, class: 'core' }), shape('image', { href: face, x: -12, y: -12, width: 24, height: 24, 'clip-path': 'circle(11.5px at 12px 12px)', class: 'face' }));

  for (const s of skills) {
    const why = battle.notYet(u, s.id);
    const state = why ?? 'open';
    const r = (s.teach ? TILE : SIZE)[s.kind];
    const colour = COLOURS[s.arm];
    const g = shape('g', {
      transform: `translate(${(s.x * 100).toFixed(2)} ${(s.y * 100).toFixed(2)})`, class: `node ${s.kind} ${state}${s.teach ? ' teach' : ''}${s.id === fresh ? ' fresh' : ''}`,
      tabindex: 0, role: 'button', 'aria-label': `${s.name}. ${s.desc} ${explain(battle, u, s)}`, style: `--c:${colour}`,
    });
    g.dataset.key = s.id;
    if (state === 'known' || state === 'open') g.append(shape('circle', { r: r * 2.3, fill: `url(#glow${s.arm})`, class: 'halo' }));
    if (s.kind === 'mastery' && !s.teach) g.append(shape('polygon', { points: points(8, r * 1.32, r * 1.02), class: 'crown spin' }));
    g.append(s.teach ? shape('rect', { x: -r, y: -r, width: r * 2, height: r * 2, rx: 1.2, class: 'gem' }) : s.kind === 'small' ? shape('circle', { r, class: 'gem' }) : shape('polygon', { points: s.kind === 'great' ? points(3, r * 1.1, r * 1.1) : points(4, r, r * 0.93), class: 'gem' }));
    const k = (r * (s.teach ? 1.4 : 1.15)) / 24;
    g.append(shape('path', { d: iconOf(s), class: 'icon', transform: `scale(${k}) translate(-12 -12)` }));
    if (s.teach) g.append(shape('text', { 'text-anchor': 'middle', class: 'name' }, ...inTwo(ABILITIES[s.teach].name).map((l, i) => shape('tspan', { x: 0, y: r + 4.6 + i * 4.2 }, document.createTextNode(l)))));
    if (s.id === fresh) {
      g.append(...[0, 1].map((i) => shape('circle', { r, class: 'ring', style: `animation-delay:${i * 0.14}s` })));
      for (let i = 0; i < 14; i++) g.append(shape('circle', { r: 0.7, class: 'spark', style: `--a:${i * 25.7}deg;--d:${14 + (i % 3) * 5}px` }));
    }
    g.onclick = () => (editable && state === 'open' ? on.learn(s) : on.show(s));
    g.onmouseenter = g.onfocus = () => on.show(s);
    g.onkeydown = (e) => {
      if (e.code !== 'Enter' && e.code !== 'Space') return;
      e.preventDefault();
      g.onclick();
    };
    svg.append(g);
  }
  return svg;
}

// Where a skill stands, in words.
export function explain(battle, u, s) {
  const find = (id) => SKILLS[u.id].find((x) => x.id === id).name;
  return {
    known: u.undoable.includes(s.id) ? 'Learned just now. You can undo it until you close this page.' : 'Learned.',
    rival: `Closed, because ${u.name} chose ${s.rival ? find(s.rival) : ''}.`,
    far: `Learn a skill joined to this one first: ${s.links.filter((l) => l !== 'start').map(find).join(' or ')}.`,
    merit: `Costs ${s.cost} merit, and ${u.name} has ${u.merit}.`,
  }[battle.notYet(u, s.id)] ?? `Click to learn for ${s.cost} merit.${s.rival ? ` This closes ${find(s.rival)}.` : ''}`;
}

export const kindOf = (s) => `${s.teach ? 'New ability' : KINDS[s.kind]}, ${s.path}`;
export const colourOf = (s) => COLOURS[s.arm];
