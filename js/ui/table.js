import { tileSvg, tileBackSvg, tileBackSideSvg } from './tiles-svg.js';
import { sortTiles, tileName } from '../core/tiles.js';
import { legalActions, whoMustAct } from '../core/game.js';
import { hk } from '../rules/hk/index.js';
import { BY_ID } from '../rules/hk/patterns.js';

export const WIND_ZH = ['東', '南', '西', '北'];
export const WIND_EN = 'ESWN';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export const tile = (k, cls = '', attrs = '') =>
  `<div class="tile ${cls}" data-kind="${k}" title="${tileName(k).en} ${tileName(k).zh}" ${attrs}>${tileSvg(k)}</div>`;
const back = (cls = '') => `<div class="tile back ${cls}">${tileBackSvg()}</div>`;
export const tiles = (list, cls = '') => list.map(k => tile(k, cls)).join('');

export const meldsHtml = (melds, cls = 'sm') => melds.map(m =>
  `<div class="meld">${m.tiles.map((k, i) => (m.concealed && (i === 0 || i === 3) ? back(cls) : tile(k, cls))).join('')}</div>`).join('');

function seatLabel(s, i) {
  const p = s.players[i];
  const active = (s.phase === 'discard' && s.turn === i) || (s.phase === 'claim' && whoMustAct(s).includes(i));
  return `<div class="seat-label ${active ? 'active' : ''}">${active ? '<i class="dot"></i>' : ''}<b>${esc(p.name)}</b> ` +
    `<span class="wz">${WIND_ZH[p.wind]} ${WIND_EN[p.wind]}</span> ${p.bot ? '🤖' : '🧑'} <span class="cnt">${p.hand.length}</span>` +
    `<span class="score">${p.score >= 0 ? '+' : ''}${p.score}</span></div>`;
}

function opponent(s, i, pos, ui) {
  const p = s.players[i];
  const open = ui.openHands && s.mode === 'practice';
  const side = pos !== 'top';
  const hand = open ? tiles(sortTiles(p.hand), 'xs')
    : p.hand.map(() => (side ? `<div class="tile back side">${tileBackSideSvg()}</div>` : back('xs'))).join('');
  return `<div class="opp ${pos}">${seatLabel(s, i)}<div class="opp-hand">${hand}</div>` +
    `<div class="opp-sets">${meldsHtml(p.melds, 'xs')}${tiles(p.bonus, 'xs bonus')}</div></div>`;
}

function pool(s, i) {
  const p = s.players[i];
  const last = s.lastDiscard && s.lastDiscard.seat === i && s.phase === 'claim';
  return `<div class="pool p${i}">${p.discards.map((k, j) => tile(k, `xs ${last && j === p.discards.length - 1 ? 'last' : ''}`)).join('')}</div>`;
}

export function statusText(s) {
  if (s.phase === 'handOver' || s.phase === 'matchOver') return 'Hand over';
  const who = whoMustAct(s);
  if (who.includes(0)) {
    if (s.phase === 'claim') return `Claim ${tileName(s.lastDiscard.tile).en}?`;
    return 'Your turn — drag a tile to the table';
  }
  return 'Waiting…';
}

// Hand in display order: the player's own arrangement (ui.handOrder) if any, else sorted;
// tiles not in the arrangement (new draws) go at the end, the just-drawn tile last.
export function handList(s, order) {
  const p = s.players[0];
  const drawn = s.phase === 'discard' && s.turn === 0 && s.drawn && p.hand.includes(s.drawn) ? s.drawn : null;
  const left = [...p.hand];
  let base = order;
  if (!base) { base = sortTiles(left); if (drawn) base.splice(base.lastIndexOf(drawn), 1); }
  const out = [];
  for (const k of base) { const i = left.indexOf(k); if (i >= 0) { out.push(k); left.splice(i, 1); } }
  const tail = sortTiles(left);
  if (drawn && tail.includes(drawn)) { tail.splice(tail.indexOf(drawn), 1); tail.push(drawn); }
  const list = [...out, ...tail];
  return { list, drawnIdx: drawn && tail.at(-1) === drawn ? list.length - 1 : -1 };
}

function handTray(s, ui) {
  const { list, drawnIdx } = handList(s, ui.handOrder);
  const dangerOf = ui.dangerMap ?? {};
  return list.map((k, i) => {
    const d = dangerOf[k];
    const style = d !== undefined ? `style="--danger:${d.toFixed(2)}"` : '';
    const cls = `hand-tile ${ui.selected === k ? 'selected' : ''} ${d !== undefined ? 'has-danger' : ''} ${i === drawnIdx ? 'drawn' : ''}`;
    return tile(k, cls, `data-act="tile" data-idx="${i}" ${style}`);
  }).join('');
}

function actionButtons(s) {
  const legal = legalActions(s, 0);
  const label = a => ({
    selfWin: 'Win! 自摸', win: 'Win! 食糊', pung: `Pung ${tileName(s.lastDiscard?.tile ?? 'm1').zh}`, kong: 'Kong 槓', pass: 'Pass',
    concealedKong: `Kong ${tileName(a.tile ?? 'm1').zh}`, addKong: `Add kong ${tileName(a.tile ?? 'm1').zh}`,
  })[a.type];
  return legal.map((a, i) => {
    if (a.type === 'discard' || a.type === 'nextHand') return '';
    if (a.type === 'chow') {
      const run = sortTiles([...a.tiles, s.lastDiscard.tile]);
      return `<button class="btn act chow" data-act="do" data-i="${i}">Chow <span class="mini">${tiles(run, 'xs')}</span></button>`;
    }
    const cls = a.type === 'win' || a.type === 'selfWin' ? 'win' : a.type === 'pass' ? 'pass' : '';
    return `<button class="btn act ${cls}" data-act="do" data-i="${i}">${label(a)}</button>`;
  }).join('');
}

// Win / chow / pung / kong / pass, shown in the middle of the table.
function claimBar(s) {
  const btns = actionButtons(s);
  if (!btns) return '';
  const q = s.phase === 'claim' ? `<div class="claim-q">${tile(s.lastDiscard.tile, 'sm')} ${statusText(s)}</div>` : '';
  return `<div class="claim-bar">${q}<div class="claim-btns">${btns}</div></div>`;
}

export function renderGame(s, ui) {
  const remain = s.wall.length;
  const me = s.players[0];
  return `<div class="game">
  <header class="topbar">
    <button class="btn ghost" data-act="home" aria-label="Menu">☰</button>
    <div class="chip wind"><span class="zh">${WIND_ZH[s.prevailing]}</span> ${WIND_EN[s.prevailing]} <small>Prevailing wind</small></div>
    <div class="remain">Tiles <b>${remain}</b></div>
  </header>
  <div class="table"><div class="felt">
    ${opponent(s, 2, 'top', ui)}${opponent(s, 3, 'left', ui)}${opponent(s, 1, 'right', ui)}
    <div class="center">${pool(s, 2)}${pool(s, 3)}${pool(s, 1)}${pool(s, 0)}
      <div class="hand-no">Hand ${s.handNo + 1} · ${s.mode === 'real' ? 'Real' : 'Practice'}</div>
      ${claimBar(s)}</div>
  </div></div>
  <section class="me">
    <div class="me-head">${seatLabel(s, 0)}<h2>Your hand</h2><button class="btn tool sort" data-act="sortHand" title="Sort your hand">⇅ Sort</button><span class="status">${statusText(s)}</span></div>
    ${me.melds.length || me.bonus.length ? `<div class="me-sets">${meldsHtml(me.melds)}${tiles(me.bonus, 'sm bonus')}</div>` : ''}
    <div class="hand" style="--r:${Math.ceil(me.hand.length / 2)}">${handTray(s, ui)}</div>
    <div class="actions">${ui.toolbar ?? ''}</div>
  </section>
  ${ui.dialogHtml ?? ''}
</div>`;
}

const DICE = ['', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
export function diceDialog(s) {
  const rows = s.players.map((p, i) => {
    const [a, b] = s.dice[i];
    return `<li class="${p.wind === 0 ? 'east' : ''}"><b>${esc(p.name)}</b><span class="dice">${DICE[a]}${DICE[b]}</span><span>${a + b}</span>${p.wind === 0 ? '<em>East 東 — deals first</em>' : `<em>${WIND_ZH[p.wind]} ${WIND_EN[p.wind]}</em>`}</li>`;
  }).join('');
  return `<div class="overlay"><div class="dialog dice-dialog"><h2>Roll for East</h2>
  <p>Everyone rolls two dice. Highest total sits East and deals.</p><ul class="rolls">${rows}</ul>
  <button class="btn primary" data-act="closeDialog">Start</button></div></div>`;
}

export function resultDialog(s, { reviewable = true } = {}) {
  const r = s.result;
  const names = s.players.map(p => esc(p.name));
  let body;
  if (r.winner === null) body = `<h2>Draw</h2><p>The wall ran out with no winner. ${s.players[s.dealer].name} stays dealer.</p>`;
  else {
    const w = s.players[r.winner];
    const how = r.selfDrawn ? 'Self-drawn 自摸' : `Off ${names[r.from]}'s discard`;
    const pats = r.score.patterns.map(p => `<li><span>${BY_ID[p.id].en} <i>${BY_ID[p.id].zh}</i></span><b>${p.fan}</b></li>`).join('');
    const repl = r.score.replaced.map(x => `<li class="replaced"><span><s>${BY_ID[x.id].en}</s> — counted inside ${BY_ID[x.by].en}</span><b>–</b></li>`).join('');
    body = `<h2>${names[r.winner]} wins!</h2><p class="how">${how}</p>
    <div class="win-hand">${meldsHtml(w.melds)}<div class="meld">${tiles(sortTiles(w.hand), 'sm')}</div>${tiles(w.bonus, 'sm bonus')}</div>
    <ul class="fan-list">${pats}${repl}<li class="total"><span>Total${r.score.limit ? ' (limit hand)' : ''}</span><b>${r.score.fan} fan</b></li></ul>
    <p class="base">${r.score.fan} fan = ${hk.basePoints(r.score.fan)} base points.
    ${r.selfDrawn ? (r.liable !== null && r.liable !== undefined ? `${names[r.liable]} fed the 4th set, so pays for everyone (12-tile rule).` : 'Self-drawn: every opponent pays double the base.') : s.settings.discardRule === 'all' ? `The discarder pays the whole win (4× base).` : 'Discarder pays 2× base, the others 1× each.'}</p>`;
  }
  const pay = s.players.map((p, i) => `<li><span>${names[i]}</span><b class="${r.deltas[i] > 0 ? 'up' : r.deltas[i] < 0 ? 'down' : ''}">${r.deltas[i] > 0 ? '+' : ''}${r.deltas[i]}</b><small>${p.score}</small></li>`).join('');
  return `<div class="overlay"><div class="dialog result">${body}<ul class="pay">${pay}</ul>
  <div class="row">${reviewable ? '<button class="btn" data-act="review">Review hand</button>' : ''}<button class="btn primary" data-act="nextHand">Next hand</button></div></div></div>`;
}

export function matchOverDialog(s) {
  const order = s.players.map((p, i) => ({ p, i })).sort((a, b) => b.p.score - a.p.score);
  return `<div class="overlay"><div class="dialog result"><h2>Match over</h2><ol class="standings">${order.map(({ p }) =>
    `<li><span>${esc(p.name)}</span><b>${p.score}</b></li>`).join('')}</ol>
  <div class="row"><button class="btn primary" data-act="home">Home</button></div></div></div>`;
}
