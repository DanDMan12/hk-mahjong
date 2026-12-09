const TABLE = [1, 2, 4, 8, 16, 24, 32, 48, 64, 96, 128, 192, 256, 384];
export const basePoints = fan => TABLE[Math.min(fan, 13)];

// Returns point changes per seat; always sums to 0.
export function payout({ winner, from, selfDrawn, fan, discardRule = 'all', liable = null }) {
  const P = basePoints(fan);
  const d = [0, 0, 0, 0];
  const pay = (seat, amt) => { d[seat] -= amt; d[winner] += amt; };
  const others = [0, 1, 2, 3].filter(s => s !== winner);
  if (selfDrawn) {
    if (liable !== null) pay(liable, 6 * P);
    else others.forEach(s => pay(s, 2 * P));
  } else if (discardRule === 'all') pay(from, 4 * P);
  else others.forEach(s => pay(s, s === from ? 2 * P : P));
  return d.map(v => v + 0); // normalise -0
}
