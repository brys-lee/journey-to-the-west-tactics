// Every battle in the game, in order. Each has its own map, demons and rules of the land.
import { MAP, HEIGHTS, HERO_START, CAMPS, BARRIER } from './data.js';
import { RIDGE_PLACE } from './ridge.js';
import { BONES_PLACE } from './bones.js';

export const CAVE_PLACE = { id: 'black-wind-mountain', name: 'Black Wind Mountain', look: 'cave', map: MAP, heights: HEIGHTS, start: HERO_START, camps: CAMPS, barrier: BARRIER };

export const PLACES = Object.fromEntries([CAVE_PLACE, RIDGE_PLACE, BONES_PLACE].map((p) => [p.id, p]));
