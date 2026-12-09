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
  out.push({ id: 'basic', name: 'No pattern (any 4 sets + pair)', fan: 0 });
  return out;
}

const meldFits = (m, c) =>
  (!c.allowed || m.tiles.every(t => c.allowed.has(t))) &&
  !(c.shape === 'pungs' && m.type === 'chow') && !(c.shape === 'chows' && m.type !== 'chow');

// Fan parts as [label, fan] pairs, so Help can show where the total comes from.
function valueParts(kinds, wind, prevailing) {
  const out = [];
  for (const k of kinds) {
    const n = tileName(k).en;
    if (DRAGONS.includes(k)) out.push([`Pung of ${n}s`, 1]);
    if (k === WINDS[wind]) out.push([`Pung of ${n}s (your wind)`, 1]);
    if (k === WINDS[prevailing]) out.push([`Pung of ${n}s (prevailing wind)`, 1]);
  }
  return out;
}

function bonusParts(bonus, wind) {
  if (!bonus.length) return [['No Flowers', 1]];
  const out = [], flowers = ['f1', 'f2', 'f3', 'f4'], seasons = ['f5', 'f6', 'f7', 'f8'];
  if (flowers.every(x => bonus.includes(x))) out.push(['All four flowers', 2]);
  else if (bonus.includes('f' + (wind + 1))) out.push(['Your own flower', 1]);
  if (seasons.every(x => bonus.includes(x))) out.push(['All four seasons', 2]);
  else if (bonus.includes('f' + (wind + 5))) out.push(['Your own season', 1]);
  return out;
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
  const parts = [
    ...(c.fan ? [[c.name.replace(/ \(.*\)$/, ''), c.fan]] : []),
    ...valueParts([...new Set([...pungKinds, ...held, ...(c.require ?? [])])].filter(k => !c.allowed || c.allowed.has(k)), wind, prevailing),
    ...bonusParts(p.bonus, wind),
    ...(p.melds.every(m => m.concealed) ? [['Concealed', 1]] : []),
  ];
  const fan = Math.min(cap, parts.reduce((a, x) => a + x[1], 0));
  return { sh, away, mc, cc, fan, parts };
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
    const parts = selfDrawOnly ? [...e.parts, ['Self-drawn', 1]] : e.parts;
    out.push({ c, ...e, parts, fan: selfDrawOnly ? e.fan + 1 : e.fan, selfDrawOnly, tilesAway: Math.max(0, e.sh + 1 + e.away) });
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
    // fragile: the minimum only holds while you stay concealed / flowerless
    const min = state.settings.minFan, cap = state.settings.cap, has = n => t.parts.some(x => x[0] === n);
    const tight = t.fan - 1 < min && t.fan < cap;
    return { id: t.c.id, name: t.c.name, fan: t.fan, tilesAway: t.tilesAway, selfDrawOnly: t.selfDrawOnly, need, parts: t.parts,
      keepConcealed: tight && has('Concealed'), noFlowersNeeded: tight && has('No Flowers') };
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
    const ts = allTargets(state, seat, counts).sort(byCloseness);
    const d = danger(state, seat, tile);
    // Score each target tied for closest and keep the best: keeping a tile that opens a pricier but
    // narrower hand must not hide the wider hand that's still open.
    const key = t => t.tilesAway + (t.selfDrawOnly ? 0.5 : 0);
    let best = null, useful = 0, value = -Infinity;
    const tied = ts.filter(t => key(t) === key(ts[0]));
    for (const t of tied) {
      const u = t.c.orphans ? 0 : usefulTiles(t.cc, t.mc, vis, { allowed: t.c.allowed, shape: t.c.shape }).reduce((a, x) => a + x.left, 0);
      const v = -10 * key(t) + 0.1 * u + 0.3 * t.fan;
      if (v > value) { best = t; useful = u; value = v; }
    }
    if (!best) value = -10 * 99;
    value += 0.05 * tied.reduce((a, t) => a + t.fan, 0); // tie-break: keep the most hands open
    value -= dangerWeight * d;
    const tilesAway = best ? best.tilesAway : 99;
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

// One finished version of a Help target, built to keep as many of your tiles as possible.
// Returns groups of { k, have }: have = false marks a tile you still need. null if it can't be built.
export function exampleHand(state, seat, name) {
  const p = state.players[seat];
  const c = candidates(p, p.wind, state.prevailing).find(x => x.name === name);
  if (!c) return null;
  const held = toCounts(p.hand), vis = visibleCounts(state, seat);
  const avail = KINDS.map((k, i) => (c.allowed && !c.allowed.has(k) ? 0 : 4 - vis[i]));
  const mark = groups => { // tiles you hold count as "have", first come first served
    const left = [...held];
    return groups.map(g => g.map(k => ({ k, have: left[idx(k)]-- > 0 })));
  };
  const melds = p.melds.map(m => m.tiles.map(k => ({ k, have: true })));
  if (c.orphans) {
    const O = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];
    const dup = O.find(i => held[i] >= 2) ?? O.find(i => held[i]) ?? 0;
    return mark([O.map(i => KINDS[i]).concat(KINDS[dup])]);
  }
  // fixed sets: required pungs you haven't melded yet
  const meldPungs = p.melds.filter(m => m.type !== 'chow').map(m => m.tiles[0]);
  const fixed = (c.require ?? []).filter(v => !meldPungs.includes(v)).map(v => [v, v, v]);
  const used = new Array(34).fill(0);
  for (const g of fixed) for (const k of g) used[idx(k)]++;
  if (used.some((n, i) => n > avail[i])) return null;
  const opts = [];
  for (let i = 0; i < 34; i++) {
    if (c.shape !== 'chows') opts.push([i, i, i]);
    if (c.shape !== 'pungs' && i < 27 && i % 9 <= 6) opts.push([i, i + 1, i + 2]);
  }
  const gain = s => s.reduce((a, i, j) => a + (held[i] > s.slice(0, j).filter(x => x === i).length ? 1 : 0), 0);
  opts.sort((a, b) => gain(b) - gain(a));
  const kept = () => used.reduce((a, n, i) => a + Math.min(n, held[i]), 0);
  const B = 4 - p.melds.length - fixed.length;
  let best = null, bestScore = -1;
  // ponytail: brute-force search over sets (<=4 of 55 options, pruned); fine for one tap.
  const dfs = (from, chosen) => {
    if (kept() + 3 * (B - chosen.length) + 2 <= bestScore) return;
    if (chosen.length === B) {
      for (let i = 0; i < 34; i++) {
        if (used[i] + 2 > avail[i]) continue;
        used[i] += 2;
        const honors = used.slice(27).some(n => n) || p.melds.some(m => isHonor(m.tiles[0]));
        const score = kept();
        if (score > bestScore && (!c.id.startsWith('halfFlush') || honors)) { bestScore = score; best = [...chosen, [i, i]]; }
        used[i] -= 2;
      }
      return;
    }
    for (let o = from; o < opts.length; o++) {
      const s = opts[o];
      if (s.some(i => used[i] + s.filter(x => x === i).length > avail[i])) continue;
      s.forEach(i => used[i]++);
      dfs(o, [...chosen, s]);
      s.forEach(i => used[i]--);
    }
  };
  dfs(0, []);
  if (!best) return null;
  const groups = [...fixed, ...best.map(g => g.map(i => KINDS[i]))].sort((a, b) => idx(a[0]) - idx(b[0]));
  return melds.concat(mark(groups));
}
