import { num, tileName } from '../core/tiles.js';

const BLUE = '#1d4f91', RED = '#c0392b', GREEN = '#1f7a3a', INK = '#1a1a1a';
const FONT = "'Noto Serif TC','Noto Serif SC','Songti TC','PMingLiU','SimSun',serif";
const ZH = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
const COL = { b: BLUE, r: RED, g: GREEN };

const text = (x, y, s, size, fill, weight = 700) =>
  `<text x="${x}" y="${y}" font-size="${size}" font-family="${FONT}" font-weight="${weight}" fill="${fill}" text-anchor="middle" dominant-baseline="central">${s}</text>`;

function dot(x, y, r, c) {
  const col = COL[c];
  return `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" stroke="${col}" stroke-width="1.6"/>` +
    `<circle cx="${x}" cy="${y}" r="${r * 0.62}" fill="none" stroke="${col}" stroke-width="${r * 0.28}" stroke-dasharray="${r * 0.35} ${r * 0.22}"/>` +
    `<circle cx="${x}" cy="${y}" r="${r * 0.25}" fill="${col}"/>`;
}
const DOTS = {
  2: [[30, 24, 'g'], [30, 58, 'b']],
  3: [[15, 18, 'b'], [30, 41, 'r'], [45, 64, 'g']],
  4: [[18, 23, 'b'], [42, 23, 'g'], [18, 59, 'g'], [42, 59, 'b']],
  5: [[16, 19, 'b'], [44, 19, 'g'], [30, 41, 'r'], [16, 63, 'g'], [44, 63, 'b']],
  6: [[18, 17, 'g'], [42, 17, 'g'], [18, 44, 'r'], [42, 44, 'r'], [18, 65, 'r'], [42, 65, 'r']],
  7: [[14, 13, 'g'], [30, 21, 'g'], [46, 29, 'g'], [18, 49, 'r'], [42, 49, 'r'], [18, 67, 'r'], [42, 67, 'r']],
  8: [[18, 13, 'b'], [42, 13, 'b'], [18, 32, 'b'], [42, 32, 'b'], [18, 51, 'b'], [42, 51, 'b'], [18, 70, 'b'], [42, 70, 'b']],
  9: [[14, 17, 'b'], [30, 17, 'b'], [46, 17, 'b'], [14, 41, 'r'], [30, 41, 'r'], [46, 41, 'r'], [14, 65, 'g'], [30, 65, 'g'], [46, 65, 'g']],
};
const DOT_R = { 2: 11, 3: 9.5, 4: 9.5, 5: 9, 6: 8, 7: 7.5, 8: 7.5, 9: 7 };

function dotsFace(n) {
  if (n === 1) {
    return `<circle cx="30" cy="41" r="22" fill="#fff" stroke="${GREEN}" stroke-width="2"/>` +
      `<circle cx="30" cy="41" r="17" fill="none" stroke="${BLUE}" stroke-width="3" stroke-dasharray="3 2"/>` +
      `<circle cx="30" cy="41" r="11" fill="${RED}"/><circle cx="30" cy="41" r="7" fill="#fff"/>` +
      `<circle cx="30" cy="41" r="4" fill="${BLUE}"/>`;
  }
  return DOTS[n].map(([x, y, c]) => dot(x, y, DOT_R[n], c)).join('');
}

function stick(x, y, h, c = GREEN) {
  return `<rect x="${x - 3.2}" y="${y - h / 2}" width="6.4" height="${h}" rx="3" fill="${c}"/>` +
    `<rect x="${x - 3.6}" y="${y - 1}" width="7.2" height="2" rx="1" fill="${c}" stroke="#fff" stroke-width="0.6"/>` +
    `<line x1="${x}" y1="${y - h / 2 + 2}" x2="${x}" y2="${y + h / 2 - 2}" stroke="#fff" stroke-opacity="0.45" stroke-width="1"/>`;
}
const STICKS = {
  2: [[30, 24], [30, 58]],
  3: [[30, 24], [19, 58], [41, 58]],
  4: [[20, 24], [40, 24], [20, 58], [40, 58]],
  5: [[15, 24], [45, 24], [30, 41, 'r'], [15, 58], [45, 58]],
  6: [[16, 24], [30, 24], [44, 24], [16, 58], [30, 58], [44, 58]],
  7: [[30, 17, 'r'], [16, 41], [30, 41], [44, 41], [16, 65], [30, 65], [44, 65]],
  8: [[12, 24], [24, 24], [36, 24], [48, 24], [12, 58], [24, 58], [36, 58], [48, 58]],
  9: [[16, 17], [30, 17, 'r'], [44, 17], [16, 41], [30, 41, 'r'], [44, 41], [16, 65], [30, 65, 'r'], [44, 65]],
};
function bambooFace(n) {
  if (n === 1) {
    // a perched bird, traditional for 1 Bamboo
    return `<path d="M14 62 Q10 40 22 30 Q30 24 36 30 Q44 38 40 52 Q36 62 24 64 Z" fill="${GREEN}"/>` +
      `<path d="M22 34 Q28 44 26 58" stroke="#8fd19e" stroke-width="2" fill="none"/>` +
      `<circle cx="38" cy="24" r="7" fill="${GREEN}"/><circle cx="40" cy="22" r="1.8" fill="#fff"/>` +
      `<path d="M44 24 L51 26 L44 28 Z" fill="${RED}"/><path d="M34 17 Q38 9 42 17" stroke="${RED}" stroke-width="2" fill="none"/>` +
      `<path d="M16 62 Q8 70 6 76 M20 63 Q16 72 16 77 M24 64 Q24 72 27 77" stroke="${BLUE}" stroke-width="2" fill="none"/>` +
      `<path d="M26 64 L24 72 M32 62 L33 72" stroke="${RED}" stroke-width="1.6"/>`;
  }
  const h = n >= 7 ? 18 : 26;
  return STICKS[n].map(([x, y, c]) => stick(x, y, h, c === 'r' ? RED : GREEN)).join('');
}

const BONUS = { f1: '梅', f2: '蘭', f3: '菊', f4: '竹', f5: '春', f6: '夏', f7: '秋', f8: '冬' };
function bonusFace(k) {
  const n = +k[1], flower = n <= 4, c = flower ? RED : BLUE;
  const petals = [0, 72, 144, 216, 288].map(a => `<ellipse cx="30" cy="22" rx="4" ry="7" fill="${flower ? '#e57373' : '#64b5f6'}" transform="rotate(${a} 30 30)"/>`).join('');
  return `<g transform="translate(0,-2)">${petals}<circle cx="30" cy="30" r="3.5" fill="#f9c74f"/></g>` +
    text(30, 60, BONUS[k], 22, c) + text(10, 12, ((n - 1) % 4) + 1, 10, c);
}

const LABEL = { we: 'E', ws: 'S', ww: 'W', wn: 'N', dr: 'R', dg: 'G', dw: 'Wh' };
const label = k => LABEL[k] ?? (k[0] === 'f' ? '' : String(num(k)));

function face(k) {
  const s = k[0];
  if (s === 'm') return text(30, 26, ZH[num(k)], 24, INK) + text(30, 59, '萬', 28, RED);
  if (s === 'p') return dotsFace(num(k));
  if (s === 's') return bambooFace(num(k));
  if (s === 'w') return text(30, 42, tileName(k).zh, 38, INK);
  if (k === 'dr') return text(30, 42, '中', 40, RED);
  if (k === 'dg') return text(30, 42, '發', 38, GREEN);
  if (k === 'dw') return `<rect x="14" y="16" width="32" height="50" rx="2" fill="none" stroke="${BLUE}" stroke-width="3"/><rect x="19" y="21" width="22" height="40" fill="none" stroke="${BLUE}" stroke-width="1.2" stroke-dasharray="3 2"/>`;
  return bonusFace(k);
}

const FRAME = `<rect x="0.5" y="0.5" width="59" height="81" rx="7" fill="#e9e2c9"/><rect x="0.5" y="0.5" width="59" height="78" rx="7" fill="#fdfaef" stroke="#d6ccad"/>`;

export function tileSvg(kind) {
  const lbl = label(kind);
  return `<svg viewBox="0 0 60 82" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${tileName(kind).en}">${FRAME}` +
    `<g transform="translate(0,-1)">${face(kind)}</g>` +
    (lbl ? `<text x="55" y="10" font-size="11" font-weight="800" font-family="system-ui,sans-serif" fill="#3d382c" text-anchor="end" dominant-baseline="central">${lbl}</text>` : '') +
    `</svg>`;
}

export const tileBackSvg = () =>
  `<svg viewBox="0 0 60 82" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect x="0.5" y="0.5" width="59" height="81" rx="7" fill="#d9d2b6"/><rect x="0.5" y="0.5" width="59" height="76" rx="7" fill="#f5f1e1" stroke="#d6ccad"/></svg>`;

export function tileEl(kind, { cls = '' } = {}) {
  const el = document.createElement('div');
  el.className = `tile ${cls}`.trim();
  el.dataset.kind = kind;
  const n = tileName(kind);
  el.title = `${n.en} ${n.zh}`;
  el.innerHTML = tileSvg(kind);
  return el;
}

// Tile back lying sideways (for the left/right opponents).
export const tileBackSideSvg = () =>
  `<svg viewBox="0 0 82 60" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect x="0.5" y="0.5" width="81" height="59" rx="7" fill="#d9d2b6"/><rect x="0.5" y="0.5" width="81" height="54" rx="7" fill="#f5f1e1" stroke="#d6ccad"/></svg>`;
