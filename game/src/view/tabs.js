// A row of tabs, as on the party page and in the encyclopedia.
import { el } from './hud.js';

// names: what each tab is called, by id. go(id) shows another one. The panel they control needs the id `${prefix}-panel`.
// badges: a small number for some of the tabs, as [number, what it counts].
export function tabRow(prefix, names, current, go, badges = {}) {
  const ids = Object.keys(names);
  const list = el('div', { className: 'tabs' }, ...ids.map((id) => {
    const [n, what] = badges[id] ?? [];
    const b = el('button', { type: 'button', id: `${prefix}-${id}`, onclick: () => go(id) }, names[id], n != null ? el('i', { textContent: n, title: `${n} ${what}` }) : null);
    b.dataset.key = `tab-${id}`;
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-selected', id === current);
    b.setAttribute('aria-controls', `${prefix}-panel`);
    b.tabIndex = id === current ? 0 : -1;
    return b;
  }));
  list.setAttribute('role', 'tablist');
  list.onkeydown = (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.code];
    if (!step) return;
    e.preventDefault();
    const next = ids[(ids.indexOf(current) + step + ids.length) % ids.length];
    go(next);
    document.getElementById(`${prefix}-${next}`).focus();
  };
  return list;
}
