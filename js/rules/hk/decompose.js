import { KINDS } from '../../core/tiles.js';

// All ways to split concealed counts into sets (chow/pung) + exactly one pair.
export function decompositions(counts) {
  const out = [];
  const c = [...counts];
  for (let p = 0; p < 34; p++) {
    if (c[p] < 2) continue;
    c[p] -= 2;
    for (const sets of splitSets(c)) out.push({ pair: KINDS[p], sets });
    c[p] += 2;
  }
  return out;
}

function splitSets(c) {
  const i = c.findIndex(n => n > 0);
  if (i === -1) return [[]];
  const res = [];
  const k = KINDS[i];
  if (c[i] >= 3) {
    c[i] -= 3;
    for (const rest of splitSets(c)) res.push([{ type: 'pung', tiles: [k, k, k] }, ...rest]);
    c[i] += 3;
  }
  const n = i % 9;
  if (i < 27 && n <= 6 && c[i + 1] && c[i + 2]) {
    c[i]--; c[i + 1]--; c[i + 2]--;
    for (const rest of splitSets(c)) res.push([{ type: 'chow', tiles: [k, KINDS[i + 1], KINDS[i + 2]] }, ...rest]);
    c[i]++; c[i + 1]++; c[i + 2]++;
  }
  return res;
}

const ORPHANS = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];
export function isThirteenOrphans(c) {
  return c.reduce((a, b) => a + b) === 14 && ORPHANS.every(i => c[i] >= 1) && c.every((n, i) => n === 0 || ORPHANS.includes(i));
}

const GATES = [3, 1, 1, 1, 1, 1, 1, 1, 3];
export function isNineGates(c) {
  if (c.reduce((a, b) => a + b) !== 14) return false;
  return [0, 9, 18].some(b => c.every((n, i) => (i >= b && i < b + 9) || n === 0) && GATES.every((g, j) => c[b + j] >= g));
}
