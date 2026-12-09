import { KINDS, toCounts, suit, num, isHonor, idx, tileName } from '../core/tiles.js';
import { shanten, usefulTiles } from './shanten.js';

const WINDS = ['we', 'ws', 'ww', 'wn'];
const DRAGONS = ['dr', 'dg', 'dw'];
const HONORS = KINDS.filter(isHonor);
const SUIT_TILES = s => KINDS.filter(k => k[0] === s);
const SUIT_NAME = { m: 'Characters', p: 'Dots', s: 'Bamboo' };

// Candidate hands: constraint + pattern fan. ponytail: hand-picked list, not every catalog combo.
function candidates(p, wind, prevailing) {
  const out = [];
  for (const s of ['m', 'p', 's']) {
    const suitSet = new Set(SUIT_TILES(s)), withHon = new Set([...SUIT_TILES(s), ...HONORS]);
    out.push({ id: 'fullFlush', name: `Full Flush (${SUIT_NAME[s]})`, fan: 7, allowed: suitSet });
    out.push({ id: 'halfFlush', name: `Half Flush (${SUIT_NAME[s]})`, fan: 3, allowed: withHon });
    out.push({ id: 'halfFlush+allPungs', name: `Half Flush + All Pungs (${SUIT_NAME[s]})`, fan: 6, allowed: withHon, shape: 'pungs' });
  }
  out.push({ id: 'allPungs', name: 'All Pungs', fan: 3, shape: 'pungs' });
  out.push({ id: 'commonHand', name: 'Common Hand (all chows)', fan: 1, shape: 'chows' });
  const values = [...new Set([...DRAGONS, WINDS[wind], WINDS[prevailing]])];
  for (const v of values) out.push({ id: 'valuePung', name: `Pung of ${tileName(v).en}s`, fan: 0, require: [v] });
  out.push({ id: 'greatDragons', name: 'Great Three Dragons', fan: 8, require: DRAGONS });
  if (!p.melds.length) out.push({ id: 'thirteenOrphans', name: 'Thirteen Orphans', fan: 13, orphans: true });
  out.push({ id: 'basic', name: 'Any winning hand', fan: 0 });
  return out;
}

const meldFits = (m, c) =>
  (!c.allowed || m.tiles.every(t => c.allowed.has(t))) &&
  !(c.shape === 'pungs' && m.type === 'chow') && !(c.shape === 'chows' && m.type !== 'chow');

function valueFan(kinds, wind, prevailing) {
  let f = 0;
  for (const k of kinds) {
    if (DRAGONS.includes(k)) f++;
    if (k === WINDS[wind]) f++;
    if (k === WINDS[prevailing]) f++;
  }
  return f;
}

function bonusFan(bonus, wind) {
  if (!bonus.length) return 1;
  let f = 0;
  const flowers = ['f1', 'f2', 'f3', 'f4'], seasons = ['f5', 'f6', 'f7', 'f8'];
  f += flowers.every(x => bonus.includes(x)) ? 2 : bonus.includes('f' + (wind + 1)) ? 1 : 0;
  f += seasons.every(x => bonus.includes(x)) ? 2 : bonus.includes('f' + (wind + 5)) ? 1 : 0;
  return f;
}

function visibleCounts(state, seat) {
  const v = new Array(34).fill(0);
  state.players.forEach((p, i) => {
    p.discards.forEach(t => v[idx(t)]++);
    p.melds.forEach(m => { if (i === seat || !m.concealed) m.tiles.forEach(t => v[idx(t)]++); });
  });
  return v;
}

function evalCandidate(c, counts, p, wind, prevailing, cap) {
  if (!p.melds.every(m => meldFits(m, c))) return null;
  const cc = [...counts];
  let mc = p.melds.length, away = 0;
  const pungKinds = p.melds.filter(m => m.type !== 'chow').map(m => m.tiles[0]);
  for (const v of c.require ?? []) {
    if (pungKinds.includes(v)) continue;
    const have = Math.min(cc[idx(v)], 3);
    cc[idx(v)] -= have; away += 3 - have; mc++;
  }
  if (mc > 4) return null;
  let sh;
  if (c.orphans) {
    const O = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];
    sh = 13 - O.filter(i => cc[i]).length - (O.some(i => cc[i] >= 2) ? 1 : 0);
  } else sh = shanten(cc, mc, { allowed: c.allowed, shape: c.shape });
  // fan you'd score: pattern + value pungs (held or required) + bonus + concealed
  const held = HONORS.filter(k => counts[idx(k)] >= 3);
  const vf = valueFan([...new Set([...pungKinds, ...held, ...(c.require ?? [])])].filter(k => !c.allowed || c.allowed.has(k)), wind, prevailing);
  const concealed = p.melds.every(m => m.concealed) ? 1 : 0;
  const fan = Math.min(cap, c.fan + vf + bonusFan(p.bonus, wind) + concealed);
  return { sh, away, mc, cc, fan };
}

function allTargets(state, seat, counts) {
  const p = state.players[seat];
  const out = [];
  for (const c of candidates(p, p.wind, state.prevailing)) {
    const e = evalCandidate(c, counts, p, p.wind, state.prevailing, state.settings.cap);
    if (!e) continue;
    // A win by self-draw adds 1 fan; such routes are real but slower (flagged + penalised in ranking).
    const selfDrawOnly = e.fan < state.settings.minFan;
    if (selfDrawOnly && Math.min(state.settings.cap, e.fan + 1) < state.settings.minFan) continue;
    out.push({ c, ...e, fan: selfDrawOnly ? e.fan + 1 : e.fan, selfDrawOnly, tilesAway: Math.max(0, e.sh + 1 + e.away) });
  }
  return out;
}

const byCloseness = (a, b) => (a.tilesAway + (a.selfDrawOnly ? 0.5 : 0)) - (b.tilesAway + (b.selfDrawOnly ? 0.5 : 0)) || b.fan - a.fan;

// Help panel: reachable hands meeting min fan, closest first.
export function targets(state, seat) {
  const p = state.players[seat];
  const counts = toCounts(p.hand);
  const vis = visibleCounts(state, seat);
  const list = allTargets(state, seat, counts).sort(byCloseness);
  const seen = new Set();
  return list.filter(t => !seen.has(t.c.name) && seen.add(t.c.name)).slice(0, 6).map(t => {
    const need = t.c.orphans ? [] : usefulTiles(t.cc, t.mc, vis, { allowed: t.c.allowed, shape: t.c.shape }).map(u => u.tile);
    const req = (t.c.require ?? []).filter(v => counts[idx(v)] < 3);
    need.splice(0, need.length, ...req, ...need.filter(k => !req.includes(k)));
    return { id: t.c.id, name: t.c.name, fan: t.fan, tilesAway: t.tilesAway, selfDrawOnly: t.selfDrawOnly, need };
  });
}

// One entry per distinct tile in hand, best discard first.
export function rankDiscards(state, seat, { dangerWeight = 0 } = {}) {
  const p = state.players[seat];
  const vis = visibleCounts(state, seat);
  const out = [];
  for (const tile of new Set(p.hand)) {
    const counts = toCounts(p.hand);
    counts[idx(tile)]--;
    const ts = allTargets(state, seat, counts);
    const best = ts.sort(byCloseness)[0];
    const tilesAway = best ? best.tilesAway : 99;
    const useful = best && !best.c.orphans
      ? usefulTiles(best.cc, best.mc, vis, { allowed: best.c.allowed, shape: best.c.shape }).reduce((a, u) => a + u.left, 0) : 0;
    const d = danger(state, seat, tile);
    const value = -10 * (tilesAway + (best?.selfDrawOnly ? 0.5 : 0)) + 0.1 * useful + 0.3 * (best?.fan ?? 0) - dangerWeight * d;
    out.push({ tile, tilesAway, useful, bestTarget: best ? { id: best.c.id, name: best.c.name, fan: best.fan, selfDrawOnly: best.selfDrawOnly } : null, danger: d, value });
  }
  return out.sort((a, b) => b.value - a.value);
}

export function opponentReadiness(state, seat, opp) {
  const o = state.players[opp];
  const exposed = o.melds.filter(m => !m.concealed).length;
  return Math.min(1, exposed * 0.25 + (o.discards.length / 18) * 0.4);
}

// Estimated chance (0..1) that discarding `tile` hands an opponent the win.
export function danger(state, seat, tile) {
  const vis = visibleCounts(state, seat);
  const own = state.players[seat].hand.filter(t => t === tile).length;
  if (vis[idx(tile)] + own >= 4) return 0;
  let worst = 0;
  for (let k = 1; k < 4; k++) {
    const opp = (seat + k) % 4, o = state.players[opp];
    if (o.discards.includes(tile)) continue;
    const r = opponentReadiness(state, seat, opp);
    if (!r) continue;
    let base;
    if (isHonor(tile)) base = [0.5, 0.5, 0.3, 0.1][Math.min(3, vis[idx(tile)] + own)];
    else base = [0, 0.4, 0.6, 0.6, 0.7, 0.7, 0.7, 0.6, 0.6, 0.4][num(tile)];
    const meldSuits = new Set(o.melds.filter(m => !m.concealed).flatMap(m => m.tiles).filter(t => !isHonor(t)).map(suit));
    if (o.melds.length >= 2 && meldSuits.size === 1) base *= isHonor(tile) || meldSuits.has(suit(tile)) ? 1.5 : 0.3;
    worst = Math.max(worst, Math.min(1, base * r));
  }
  return worst;
}
