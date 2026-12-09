import { DEFAULTS } from '../core/settings.js';
import { replay, whoMustAct, legalActions } from '../core/game.js';
export { DEFAULTS };

const K = { game: 'hkmj.game', settings: 'hkmj.settings', stats: 'hkmj.stats' };
const read = (st, k) => { try { return JSON.parse(st.getItem(k)); } catch { return null; } };

export const saveGame = (st, state) => st.setItem(K.game, JSON.stringify(state));
export function loadGame(st) {
  const s = read(st, K.game);
  if (!(s && s.version === 1 && Array.isArray(s.players))) return null;
  try { whoMustAct(s); legalActions(s, 0); return s; } catch { return null; } // structurally broken save
}
export const clearGame = st => st.setItem(K.game, 'null');

export const loadSettings = st => ({ ...DEFAULTS, ...(read(st, K.settings) ?? {}) });
export const saveSettings = (st, s) => st.setItem(K.settings, JSON.stringify(s));

export function recordHand(st, state, mistakes = 0) {
  if (state.mode !== 'real' || !state.result) return;
  const r = state.result;
  const list = read(st, K.stats) ?? [];
  const key = `${state.seed}:${state.handNo}:${state.log.length}`;
  if (list.some(h => h.key === key)) return; // already recorded (e.g. resumed at the result screen)
  list.push({ key, date: Date.now(), won: r.winner === 0, fan: r.winner === 0 ? r.score.fan : null, dealtIn: r.from === 0, mistakes });
  st.setItem(K.stats, JSON.stringify(list));
}

export function getStats(st) {
  const list = read(st, K.stats) ?? [];
  const wins = list.filter(h => h.won);
  const n = list.length;
  return {
    hands: n, wins: wins.length, winRate: n ? wins.length / n : 0,
    avgFan: wins.length ? wins.reduce((a, h) => a + h.fan, 0) / wins.length : 0,
    dealIns: list.filter(h => h.dealtIn).length,
    mistakesPerHand: n ? list.reduce((a, h) => a + h.mistakes, 0) / n : 0,
    recent: list.slice(-50),
  };
}

// Practice only: rewind to just before the human's last decision.
export function undo(state) {
  if (state.mode !== 'practice') throw new Error('Undo is only available in practice mode');
  let i = state.log.length - 1;
  while (i >= 0 && !(state.log[i].seat === 0 && state.log[i].type !== 'nextHand')) i--;
  if (i < 0) return state;
  return replay(state.init, state.log.slice(0, i));
}
