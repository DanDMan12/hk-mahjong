import { toCounts, suit, isHonor, isTerminal } from '../../core/tiles.js';
import { decompositions, isThirteenOrphans, isNineGates } from './decompose.js';
import { BY_ID } from './patterns.js';

const WINDS = ['we', 'ws', 'ww', 'wn'];
const DRAGONS = ['dr', 'dg', 'dw'];

// ctx: {hand, melds, bonus, winTile, selfDrawn, seatWind, prevailing, cap, flags}
export function scoreHand(ctx) {
  const { hand, melds = [], bonus = [], cap = 10, flags = {} } = ctx;
  const limit = id => ({ fan: cap, limit: true, patterns: [{ id, fan: cap }], replaced: [] });
  if (bonus.length === 8) return limit('eightFlowers');
  if (flags.sevenFlowers) return { fan: Math.min(3, cap), limit: false, patterns: [{ id: 'sevenFlowers', fan: 3 }], replaced: [] };

  const counts = toCounts(hand);
  if (!melds.length && isThirteenOrphans(counts)) return limit('thirteenOrphans');
  const decs = decompositions(counts);
  if (!decs.length) return null;
  if (flags.heavenly) return limit('heavenly');
  if (flags.earthly) return limit('earthly');
  if (!melds.length && isNineGates(counts)) return limit('nineGates');

  let best = null;
  for (const d of decs) {
    const r = scoreDecomposition(ctx, d);
    if (!best || r.fan > best.fan) best = r;
  }
  return best;
}

function scoreDecomposition(ctx, d) {
  const { melds = [], bonus = [], winTile, selfDrawn, seatWind, prevailing, cap = 10, flags = {} } = ctx;
  const sets = [
    ...melds.map(m => ({ type: m.type === 'chow' ? 'chow' : 'pung', kong: m.type === 'kong', concealed: m.concealed, tile: m.tiles[0], tiles: m.tiles })),
    ...d.sets.map(s => ({ ...s, kong: false, concealed: true, tile: s.tiles[0] })),
  ];
  const all = [...sets.flatMap(s => s.tiles), d.pair, d.pair];
  const suits = new Set(all.filter(t => !isHonor(t)).map(suit));
  const hasHonor = all.some(isHonor);
  const pungs = sets.filter(s => s.type === 'pung').map(s => s.tile);
  const isConcealed = melds.every(m => m.concealed);
  const found = [];
  const add = (id, n = 1) => { for (let i = 0; i < n; i++) found.push(id); };

  // limit hands
  const limitId =
    !suits.size ? 'allHonours'
    : all.every(isTerminal) ? 'allTerminals'
    : sets.length === 4 && sets.every(s => s.kong) ? 'allKongs'
    : WINDS.every(w => pungs.includes(w)) ? 'greatWinds'
    : pungs.length === 4 && sets.every(s => s.concealed) && (selfDrawn || d.pair === winTile) ? 'fourConcealedPungs'
    : null;
  if (limitId) return { fan: cap, limit: true, patterns: [{ id: limitId, fan: cap }], replaced: [] };

  if (sets.every(s => s.type === 'chow')) add('commonHand');
  if (pungs.length === 4) add('allPungs');
  if (suits.size === 1) { add('halfFlush'); if (!hasHonor) add('fullFlush'); }
  if (all.every(t => isHonor(t) || isTerminal(t))) add('mixedTerminals');
  const dragonPungs = pungs.filter(t => DRAGONS.includes(t)).length;
  add('dragonPung', dragonPungs);
  if (dragonPungs === 3) add('greatDragons');
  if (dragonPungs === 2 && DRAGONS.includes(d.pair)) add('smallDragons');
  const windPungs = pungs.filter(t => WINDS.includes(t)).length;
  if (windPungs === 3 && WINDS.includes(d.pair)) add('smallWinds');
  if (pungs.includes(WINDS[seatWind])) add('seatWind');
  if (pungs.includes(WINDS[prevailing])) add('prevailingWind');
  if (selfDrawn) add('selfDrawn');
  if (flags.kongReplacement) add('kongReplacement');
  if (flags.kongOnKong) add('kongOnKong');
  if (isConcealed) add('concealed');
  if (!bonus.length) add('noFlowers');
  if (bonus.includes('f' + (seatWind + 1))) add('ownFlower');
  if (bonus.includes('f' + (seatWind + 5))) add('ownSeason');
  if (['f1', 'f2', 'f3', 'f4'].every(f => bonus.includes(f))) add('flowerSet');
  if (['f5', 'f6', 'f7', 'f8'].every(f => bonus.includes(f))) add('seasonSet');
  if (flags.lastTile) add('lastTile');
  if (flags.robbedKong) add('robbedKong');

  const replaced = [];
  let kept = found;
  for (const id of new Set(found)) {
    for (const r of BY_ID[id].replaces) {
      if (kept.includes(r)) {
        kept = kept.filter(k => k !== r);
        if (!replaced.some(x => x.id === r)) replaced.push({ id: r, by: id });
      }
    }
  }
  const patterns = kept.map(id => ({ id, fan: BY_ID[id].fan }));
  if (!patterns.length) patterns.push({ id: 'chicken', fan: 0 });
  const sum = patterns.reduce((a, p) => a + p.fan, 0);
  return { fan: Math.min(sum, cap), limit: false, patterns, replaced };
}

export function canWin(ctx, minFan) {
  const r = scoreHand(ctx);
  return !!r && r.fan >= minFan;
}
