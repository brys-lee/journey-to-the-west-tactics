// The saved game: one per browser, replaced as the player goes along.
import { Battle } from '../rules/battle.js';

const STORE = 'jttw-save';

// When the game was last saved, or null. blocked: the browser won't keep anything.
export const saving = { at: null, blocked: false };

export function keep(battle) {
  try {
    saving.at = Date.now();
    localStorage.setItem(STORE, JSON.stringify({ at: saving.at, battle: battle.save() }));
    saving.blocked = false;
  } catch (err) {
    console.warn('The game could not be saved:', err);
    saving.at = null;
    saving.blocked = true;
  }
}

// { at, battle }, or null when there is nothing to go back to. A save from an older version that no longer fits is passed over.
export function saved() {
  try {
    const found = JSON.parse(localStorage.getItem(STORE));
    const battle = found && Battle.load(found.battle);
    return battle ? { at: found.at, battle } : null;
  } catch {
    return null;
  }
}

export function forget() {
  saving.at = null;
  try {
    localStorage.removeItem(STORE);
  } catch { /* then nothing was kept either */ }
}

export const when = (at) => new Date(at).toLocaleString(undefined, { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' });
