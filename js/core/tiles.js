// Tile kinds: m/p/s 1-9, winds we ws ww wn, dragons dr dg dw, bonus f1-f8.
const SUITS = ['m', 'p', 's'];
export const KINDS = [
  ...SUITS.flatMap(s => [1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => s + n)),
  'we', 'ws', 'ww', 'wn', 'dr', 'dg', 'dw',
];
export const BONUS = ['f1', 'f2', 'f3', 'f4', 'f5', 'f6', 'f7', 'f8'];
const INDEX = Object.fromEntries(KINDS.map((k, i) => [k, i]));

export const idx = k => INDEX[k];
export const isBonus = k => k[0] === 'f';
export const suit = k => k[0];
export const num = k => (SUITS.includes(k[0]) ? +k[1] : null);
export const isHonor = k => k[0] === 'w' || k[0] === 'd';
export const isTerminal = k => num(k) === 1 || num(k) === 9;

export function toCounts(tiles) {
  const c = new Array(34).fill(0);
  for (const t of tiles) if (!isBonus(t)) c[INDEX[t]]++;
  return c;
}
export const fromCounts = c => c.flatMap((n, i) => Array(n).fill(KINDS[i]));
const order = k => (isBonus(k) ? 34 + +k[1] : INDEX[k]);
export const sortTiles = tiles => [...tiles].sort((a, b) => order(a) - order(b));
export const fullSet = () => [...KINDS.flatMap(k => [k, k, k, k]), ...BONUS];

const ZH_NUM = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
const SUIT_NAME = { m: ['Characters', '萬'], p: ['Dots', '筒'], s: ['Bamboo', '索'] };
const HONOR = {
  we: ['East Wind', '東'], ws: ['South Wind', '南'], ww: ['West Wind', '西'], wn: ['North Wind', '北'],
  dr: ['Red Dragon', '中'], dg: ['Green Dragon', '發'], dw: ['White Dragon', '白'],
  f1: ['Plum (Flower 1)', '梅'], f2: ['Orchid (Flower 2)', '蘭'], f3: ['Chrysanthemum (Flower 3)', '菊'], f4: ['Bamboo (Flower 4)', '竹'],
  f5: ['Spring (Season 1)', '春'], f6: ['Summer (Season 2)', '夏'], f7: ['Autumn (Season 3)', '秋'], f8: ['Winter (Season 4)', '冬'],
};
export function tileName(k) {
  if (HONOR[k]) return { en: HONOR[k][0], zh: HONOR[k][1] };
  const [en, zh] = SUIT_NAME[k[0]];
  return { en: `${num(k)} ${en}`, zh: ZH_NUM[num(k)] + zh };
}
