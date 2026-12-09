import { newMatch } from '../js/core/game.js';
import { DEFAULTS } from '../js/core/settings.js';
export const NAMES = ['You', 'Doris', 'Benjamin', 'Kevin'];
export const match = (seed = 7, over = {}) =>
  newMatch({ seed, mode: 'practice', settings: { ...DEFAULTS, ...over.settings }, names: NAMES, bots: over.bots ?? [null, 'easy', 'easy', 'easy'] });
export const tileCount = st => st.wall.length + st.dead.length +
  st.players.reduce((n, p) => n + p.hand.length + p.bonus.length + p.discards.length + p.melds.flatMap(m => m.tiles).length, 0);
