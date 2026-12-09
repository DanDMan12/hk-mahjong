import { fullSet, isBonus, idx, KINDS, suit } from '../../core/tiles.js';
import { decompositions } from './decompose.js';
import { scoreHand, canWin } from './score.js';
import { payout, basePoints } from './payout.js';
import { CATALOG } from './patterns.js';

// Scoring context for `seat` winning with `tile`.
export function winContext(state, seat, tile, { selfDrawn = false, flags = {} } = {}) {
  const p = state.players[seat];
  return {
    hand: selfDrawn ? p.hand : [...p.hand, tile], melds: p.melds, bonus: p.bonus, winTile: tile, selfDrawn,
    seatWind: p.wind, prevailing: state.prevailing, cap: state.settings.cap, flags,
  };
}

function claimsFor(state, seat, tile) {
  const p = state.players[seat];
  const from = state.lastDiscard.seat;
  const acts = [];
  const flags = { robbedKong: !!state.flags.robbable, lastTile: state.wall.length === 0 };
  if (canWin(winContext(state, seat, tile, { flags }), state.settings.minFan)) acts.push({ seat, type: 'win' });
  if (!state.flags.robbable && state.wall.length > 0) {
    const n = p.hand.filter(t => t === tile).length;
    if (n >= 3) acts.push({ seat, type: 'kong' });
    if (n >= 2) acts.push({ seat, type: 'pung' });
    if (seat === (from + 1) % 4 && 'mps'.includes(suit(tile))) {
      const i = idx(tile), base = i - (i % 9);
      for (const [a, b] of [[-2, -1], [-1, 1], [1, 2]]) {
        const ia = i + a, ib = i + b;
        if (ia < base || ib >= base + 9) continue;
        const ta = KINDS[ia], tb = KINDS[ib];
        if (p.hand.includes(ta) && p.hand.includes(tb)) acts.push({ seat, type: 'chow', tiles: [ta, tb] });
      }
    }
  }
  if (acts.length) acts.push({ seat, type: 'pass' });
  return acts;
}

export const hk = {
  id: 'hk', tiles: fullSet, deadWall: 16, handSize: 13,
  isBonus, decompositions, scoreHand, canWin, payout, basePoints, catalog: CATALOG, claimsFor, winContext,
};
