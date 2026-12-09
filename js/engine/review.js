import { apply, legalActions, newMatch } from '../core/game.js';
import { tileName } from '../core/tiles.js';
import { rankDiscards } from './analysis.js';
import { claimHelps } from '../bots/bots.js';

const name = t => tileName(t).en;
const away = (n, target) => (n === 0 ? `ready to win${target ? ` with ${target.name}` : ''}` : `${n} tile${n > 1 ? 's' : ''} from ${target ? target.name : 'a winning hand'}`);

// Judge one decision by `action.seat` using only what that player can see.
export function evaluate(state, action) {
  const legal = legalActions(state, action.seat);
  const winType = state.phase === 'claim' ? 'win' : 'selfWin';
  const win = legal.find(a => a.type === winType);
  if (win && action.type !== winType) return { label: 'Missed win', best: win, reason: 'You could have declared a win here.' };
  if (action.type === winType) return { label: 'Best', best: action, reason: 'You took the win.' };

  if (state.phase === 'claim') {
    const claims = legal.filter(a => ['kong', 'pung', 'chow'].includes(a.type));
    const helpful = claims.find(a => claimHelps(state, action.seat, a));
    const tile = name(state.lastDiscard.tile);
    if (action.type === 'pass' && helpful) return { label: 'Inaccuracy', best: helpful, reason: `Claiming ${tile} for a ${helpful.type} would have brought you closer to a win.` };
    if (action.type !== 'pass' && !claimHelps(state, action.seat, action)) {
      return { label: 'Inaccuracy', best: { seat: action.seat, type: 'pass' }, reason: `Claiming ${tile} didn't bring you closer and exposed your hand.` };
    }
    return { label: 'Best', best: action, reason: '' };
  }
  if (action.type !== 'discard') return { label: 'Good', best: action, reason: '' };

  const ranked = rankDiscards(state, action.seat);
  const top = ranked[0], chosen = ranked.find(r => r.tile === action.tile);
  const best = { seat: action.seat, type: 'discard', tile: top.tile };
  const cmp = `Discarding ${name(chosen.tile)} left you ${away(chosen.tilesAway, chosen.bestTarget)}; ${name(top.tile)} kept you ${away(top.tilesAway, top.bestTarget)}.`;
  if (chosen.tilesAway > top.tilesAway && (chosen.bestTarget?.fan ?? 0) <= (top.bestTarget?.fan ?? 0)) return { label: 'Mistake', best, reason: cmp };
  const safer = ranked.find(r => r.danger <= 0.2 && r.tilesAway <= chosen.tilesAway + 1);
  if (chosen.danger >= 0.6 && safer) {
    return { label: 'Risky', best: { seat: action.seat, type: 'discard', tile: safer.tile }, reason: `${name(chosen.tile)} looked dangerous — an opponent seemed close to winning. ${name(safer.tile)} was much safer.` };
  }
  if (chosen.tile === top.tile) return { label: 'Best', best, reason: '' };
  if (chosen.tilesAway === top.tilesAway && chosen.useful < 0.7 * top.useful) {
    return { label: 'Inaccuracy', best, reason: `${name(top.tile)} kept more tiles that help you (${top.useful} vs ${chosen.useful}).` };
  }
  return { label: 'Good', best, reason: '' };
}

export function coachCheck(state, action) {
  const r = evaluate(state, action);
  return r.label === 'Best' || r.label === 'Good' ? null : r;
}

// The state at the start of the current hand and the actions taken since.
export function handStart(state) {
  let s = newMatch(state.init), start = s, from = 0;
  state.log.forEach((a, i) => { s = apply(s, a); if (a.type === 'nextHand') { start = s; from = i + 1; } });
  return { start, actions: state.log.slice(from) };
}

export function reviewHand(startState, actions) {
  const out = [];
  let s = startState;
  actions.forEach((a, index) => {
    if (a.seat === 0 && a.type !== 'nextHand') out.push({ index, state: s, chosen: a, ...evaluate(s, a) });
    s = apply(s, a);
  });
  return out;
}
