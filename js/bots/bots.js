import { nextRandom } from '../core/rng.js';
import { legalActions } from '../core/game.js';
import { rankDiscards, targets, opponentReadiness } from '../engine/analysis.js';

const closest = (state, seat) => targets(state, seat)[0]?.tilesAway ?? 99;

// Hypothetical state after `seat` makes `meld` from its hand.
function afterClaim(state, seat, used, meld) {
  const p = state.players[seat];
  const hand = [...p.hand];
  used.forEach(t => hand.splice(hand.indexOf(t), 1));
  return { ...state, players: state.players.map((q, i) => (i === seat ? { ...q, hand, melds: [...q.melds, meld] } : q)) };
}

function claimHelps(state, seat, a) {
  const tile = state.lastDiscard.tile;
  const used = a.type === 'chow' ? a.tiles : Array(a.type === 'kong' ? 3 : 2).fill(tile);
  const tiles = a.type === 'chow' ? [...a.tiles, tile] : [...used, tile];
  const hyp = afterClaim(state, seat, used, { type: a.type, tiles, concealed: false, from: state.lastDiscard.seat });
  const before = closest(state, seat);
  if (a.type === 'kong') return closest(hyp, seat) <= before;
  const after = rankDiscards(hyp, seat)[0]?.tilesAway ?? 99;
  return after < before;
}

export function chooseAction(state, seat, rng) {
  const level = state.players[seat].bot ?? 'normal';
  const legal = legalActions(state, seat);
  const rand = () => { const r = nextRandom(rng); rng = r.rng; return r.value; };
  const pick = a => ({ action: a, rng });
  const find = t => legal.find(a => a.type === t);

  if (state.phase === 'handOver') return pick({ seat: 0, type: 'nextHand' });

  if (state.phase === 'claim') {
    if (find('win')) return pick(find('win'));
    const claims = legal.filter(a => ['kong', 'pung', 'chow'].includes(a.type));
    for (const a of claims) {
      if (level === 'easy' ? a.type !== 'chow' && rand() < 0.5 : claimHelps(state, seat, a)) return pick(a);
    }
    return pick(find('pass'));
  }

  // own turn
  if (find('selfWin')) return pick(find('selfWin'));
  // ponytail: kongs are almost always worth declaring; only easy dithers
  for (const a of legal.filter(a => a.type === 'concealedKong' || a.type === 'addKong')) {
    if (level !== 'easy' || rand() < 0.5) return pick(a);
  }
  const opp = [1, 2, 3].map(k => opponentReadiness(state, seat, (seat + k) % 4));
  const threat = Math.max(...opp);
  let ranked;
  if (level === 'hard') {
    ranked = rankDiscards(state, seat, { dangerWeight: 20 * threat });
    if (threat > 0.7 && ranked[0].tilesAway >= 3) ranked = [...ranked].sort((a, b) => a.danger - b.danger);
  } else ranked = rankDiscards(state, seat);
  const choice = level === 'easy' ? ranked[Math.floor(rand() * Math.min(3, ranked.length))] : ranked[0];
  return pick({ seat, type: 'discard', tile: choice.tile });
}
