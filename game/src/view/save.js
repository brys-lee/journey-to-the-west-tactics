// The saved game: one for each battle in this browser, replaced as the player goes along.
import { Battle } from '../rules/battle.js';
import { DEV, PLACE, storeOf } from './place.js';

const STORE = storeOf(PLACE.id);
const PARTY = DEV ? 'jttw-dev-party' : 'jttw-party'; // what the party carries from one battle to the next

// When the game was last saved, or null. blocked: the browser won't keep anything.
export const saving = { at: null, blocked: false };

export function keep(battle, place = PLACE) {
  try {
    saving.at = Date.now();
    localStorage.setItem(storeOf(place.id), JSON.stringify({ at: saving.at, battle: battle.save() }));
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
    const battle = found && Battle.load(found.battle, PLACE);
    return battle ? { at: found.at, battle } : null;
  } catch {
    return null;
  }
}

export function forget(place = PLACE) {
  saving.at = null;
  try {
    localStorage.removeItem(storeOf(place.id));
  } catch { /* then nothing was kept either */ }
}

// Keeps the party for the battle after this one.
export function pass(battle) {
  try {
    localStorage.setItem(PARTY, battle.carry());
  } catch { /* the next battle starts with a fresh party */ }
}

export function dropParty() {
  try {
    localStorage.removeItem(PARTY);
  } catch { /* then nothing was kept either */ }
}

// Gives a new battle the party from the last one, or one as strong as it should be by now.
export function gather(battle) {
  if (!PLACE.level) return;
  try {
    const party = localStorage.getItem(PARTY);
    if (party) return battle.bring(party);
  } catch (err) {
    console.warn('The party from the last battle could not be read:', err);
  }
  battle.prepareParty();
}

export const when = (at) => new Date(at).toLocaleString(undefined, { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' });
