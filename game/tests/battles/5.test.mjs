import { playBattles } from './play.mjs';
import { RIDGE_PLACE } from '../../src/rules/ridge.js';

playBattles(1, 16, RIDGE_PLACE);
playBattles(17, 32, RIDGE_PLACE, ['temple']);
