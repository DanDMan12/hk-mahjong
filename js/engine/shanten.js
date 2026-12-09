import { KINDS } from '../core/tiles.js';

const ORPHANS = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];

// Tiles away from ready (0) / complete (-1), optionally restricted to `allowed` kinds and a set shape.
export function shanten(counts, meldCount, { allowed = null, shape = 'any' } = {}) {
  const c = allowed ? counts.map((n, i) => (allowed.has(KINDS[i]) ? n : 0)) : [...counts];
  const B = 4 - meldCount;
  const pungsOK = shape !== 'chows', chowsOK = shape !== 'pungs';
  let best = 0;
  const dfs = (i, m, t, p) => {
    while (i < 34 && !c[i]) i++;
    if (i === 34) { best = Math.max(best, 2 * m + Math.min(t, B - m) + p); return; }
    const n = i % 9, suited = i < 27;
    if (pungsOK && c[i] >= 3) { c[i] -= 3; dfs(i, m + 1, t, p); c[i] += 3; }
    if (chowsOK && suited && n <= 6 && c[i + 1] && c[i + 2]) { c[i]--; c[i + 1]--; c[i + 2]--; dfs(i, m + 1, t, p); c[i]++; c[i + 1]++; c[i + 2]++; }
    if (!p && c[i] >= 2) { c[i] -= 2; dfs(i, m, t, 1); c[i] += 2; }
    if (pungsOK && c[i] >= 2) { c[i] -= 2; dfs(i, m, t + 1, p); c[i] += 2; }
    if (chowsOK && suited && n <= 7 && c[i + 1]) { c[i]--; c[i + 1]--; dfs(i, m, t + 1, p); c[i]++; c[i + 1]++; }
    if (chowsOK && suited && n <= 6 && c[i + 2]) { c[i]--; c[i + 2]--; dfs(i, m, t + 1, p); c[i]++; c[i + 2]++; }
    c[i]--; dfs(i, m, t, p); c[i]++;
  };
  dfs(0, 0, 0, 0);
  let sh = 2 * B - best;
  if (meldCount === 0 && !allowed && shape === 'any') {
    const uniq = ORPHANS.filter(i => counts[i]).length;
    const pair = ORPHANS.some(i => counts[i] >= 2) ? 1 : 0;
    sh = Math.min(sh, 13 - uniq - pair);
  }
  return sh;
}

// Kinds that lower shanten for a 3n+1 hand, with unseen copies left.
export function usefulTiles(counts, meldCount, visible, opts = {}) {
  const base = shanten(counts, meldCount, opts);
  const out = [];
  for (let i = 0; i < 34; i++) {
    if (counts[i] >= 4 || (opts.allowed && !opts.allowed.has(KINDS[i]))) continue;
    counts[i]++;
    if (shanten(counts, meldCount, opts) < base) out.push({ tile: KINDS[i], left: Math.max(0, 4 - (counts[i] - 1) - visible[i]) });
    counts[i]--;
  }
  return out;
}
