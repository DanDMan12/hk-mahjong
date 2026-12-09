// Learning tools, menus and secondary screens.
import { tile, tiles, meldsHtml } from './table.js';
import { sortTiles, tileName } from '../core/tiles.js';
import { targets, danger, exampleHand } from '../engine/analysis.js';
import { coachCheck, handStart, reviewHand } from '../engine/review.js';
import { CATALOG } from '../rules/hk/patterns.js';
import { getStats, undo } from '../store/store.js';

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const LABEL_CLASS = { Best: 'best', Good: 'good', Inaccuracy: 'inacc', Mistake: 'mistake', 'Missed win': 'mistake', Risky: 'risky' };

export const homeScreen = (canResume, settings) => `<div class="home">
  <h1>HK Mahjong <span>香港麻雀</span></h1>
  <p class="sub">Learn Hong Kong mahjong against three bots.</p>
  <label class="lbl">Bot difficulty</label>
  <div class="seg" role="group" aria-label="Bot difficulty">${['easy', 'normal', 'hard'].map(l =>
    `<button class="btn ${settings.botLevel === l ? 'on' : ''}" data-act="level" data-level="${l}">${l[0].toUpperCase() + l.slice(1)}</button>`).join('')}</div>
  <button class="btn primary big" data-act="new" data-mode="practice">New Practice game</button>
  <p class="hint">Practice: undo and open hands allowed. Doesn't count toward stats.</p>
  <button class="btn big" data-act="new" data-mode="real">New Real game</button>
  <p class="hint">Real: no undo, no peeking. Counts toward your stats.</p>
  ${canResume ? '<button class="btn big" data-act="resume">Resume game</button>' : ''}
  <div class="home-links">
    <button class="btn" data-act="screen" data-screen="reference">Scoring reference</button>
    <button class="btn" data-act="screen" data-screen="stats">Stats</button>
    <button class="btn" data-act="screen" data-screen="settings">Settings</button>
  </div>
</div>`;

// Yes/no prompts: leaving a game, or starting a new one over a saved game.
export function confirmDialog(c) {
  if (c.kind === 'leave') return `<div class="overlay"><div class="dialog"><h2>Go to the main menu?</h2>
    <p>Your game is saved. You can resume it from the main menu.</p>
    <div class="row"><button class="btn" data-act="cancelConfirm">Keep playing</button><button class="btn primary" data-act="home">Main menu</button></div></div></div>`;
  return `<div class="overlay"><div class="dialog"><h2>You have a game in progress</h2>
    <p>Starting a new game replaces your saved one.</p>
    <div class="row col"><button class="btn primary" data-act="resume">Continue saved game</button>
    <button class="btn" data-act="new" data-mode="${c.mode}">Start new game (lose the save)</button>
    <button class="btn ghost" data-act="cancelConfirm">Cancel</button></div></div></div>`;
}

// ---------- toolbar, help, coach, danger ----------
export function toolbar(state, ui, settings) {
  if (state.phase !== 'discard' && state.phase !== 'claim') return '';
  const practice = state.mode === 'practice';
  const canUndo = practice && state.log.some(a => a.seat === 0 && a.type !== 'nextHand');
  return `<div class="tools">
    <button class="btn tool" data-act="help">💡 Help</button>
    ${practice ? `<button class="btn tool" data-act="undo" ${canUndo ? '' : 'disabled'}>↶ Undo</button>` : ''}
    ${practice ? `<button class="btn tool ${ui.openHands ? 'on' : ''}" data-act="toggleOpen">👁 Open</button>` : ''}
    <button class="btn tool ${settings.coach ? 'on' : ''}" data-act="toggle" data-key="coach">Coach</button>
    <button class="btn tool ${settings.danger ? 'on' : ''}" data-act="toggle" data-key="danger">Danger</button>
    <button class="btn tool ${settings.sound ? 'on' : ''}" data-act="toggle" data-key="sound" aria-label="Sound">${settings.sound ? '🔊' : '🔇'}</button>
  </div>`;
}

export function coachWarning(state, action, settings) {
  if (!settings.coach || action.seat !== 0 || action.type === 'nextHand') return null;
  return coachCheck(state, action);
}

const actionText = a => {
  if (!a) return '';
  if (a.type === 'discard') return `discard ${tile(a.tile, 'sm')}`;
  if (a.type === 'chow') return `chow with ${tiles(a.tiles, 'sm')}`;
  return { win: 'declare the win', selfWin: 'declare the win', pass: 'pass', pung: 'pung', kong: 'kong' }[a.type] ?? a.type;
};

export function coachDialog(w) {
  return `<div class="overlay"><div class="dialog coach">
    <span class="chip-label ${LABEL_CLASS[w.label]}">${w.label}</span>
    <p class="reason">${esc(w.reason)}</p>
    <div class="better">Coach suggests: <span class="inline">${actionText(w.best)}</span></div>
    <div class="row"><button class="btn" data-act="coachGo">Do it anyway</button><button class="btn primary" data-act="coachBack">Take it back</button></div>
  </div></div>`;
}

export function dangerMap(state) {
  if (!(state.phase === 'discard' && state.turn === 0)) return {};
  const m = {};
  for (const k of new Set(state.players[0].hand)) m[k] = danger(state, 0, k);
  return m;
}

const exampleHtml = (state, name) => {
  const ex = exampleHand(state, 0, name);
  if (!ex) return '<div class="example"><small>Can’t be completed with the tiles left.</small></div>';
  return `<div class="example"><small>Finished, it could look like this. <span class="need-key">Faded</span> tiles are ones you still need.</small>
    <div class="ex">${ex.map(g => `<div class="meld grp-box">${g.map(t => tile(t.k, t.have ? 'xs' : 'xs missing')).join('')}</div>`).join('')}</div></div>`;
};

export function helpDialog(state, ui = {}) {
  const all = targets(state, 0);
  const list = all.filter(t => t.tilesAway <= (all[0]?.tilesAway ?? 0) + 3);
  const rows = list.length ? list.map(t => `<li class="${ui.helpShow === t.name ? 'open' : ''}" data-act="helpShow" data-name="${esc(t.name)}">
      <div class="t-head"><b>${esc(t.name)}</b><span class="fan">${t.fan} fan <span class="chev">${ui.helpShow === t.name ? '▴' : '▾'}</span></span></div>
      <div class="t-sub">${t.tilesAway === 0 ? 'Ready to win now!' : `${t.tilesAway} tile${t.tilesAway > 1 ? 's' : ''} away`}</div>
      ${t.keepConcealed || t.selfDrawOnly || t.noFlowersNeeded ? `<div class="t-tags">${t.keepConcealed ? '<span class="t-tag">Must stay concealed</span>' : ''}${t.selfDrawOnly ? '<span class="t-tag">Must self-draw</span>' : ''}${t.noFlowersNeeded ? '<span class="t-tag">No other flowers</span>' : ''}</div>` : ''}
      ${ui.helpShow === t.name ? `<div class="t-breakdown"><b>Fan:</b> ${t.parts.map(([n, f]) => `${f} ${esc(n)}`).join(' + ')} = ${t.fan}
        ${t.keepConcealed ? `<div class="t-warn">Must stay concealed: don’t claim discards (chow, pung or kong), or this drops to ${t.fan - 1} fan.</div>` : ''}
        ${t.selfDrawOnly ? '<div class="t-warn">Must self-draw: you only win if you draw the winning tile yourself (Self-drawn +1).</div>' : ''}
        ${t.noFlowersNeeded ? `<div class="t-warn">No other flowers: drawing a flower or season that isn’t yours drops it to ${t.fan - 1} fan.</div>` : ''}</div>` : ''}
      ${t.need.length ? `<div class="need"><small>Tiles that help:</small> ${tiles(t.need.slice(0, 10), 'xs')}</div>` : ''}
      ${ui.helpShow === t.name ? exampleHtml(state, t.name) : ''}
    </li>`).join('') : '<li>No hand can reach the minimum fan from here. Play safe: discard tiles others have already thrown.</li>';
  return `<div class="overlay"><div class="dialog help"><h2>Hands you're close to</h2>
    <p>Minimum to win: ${state.settings.minFan} fan. Fan shown include your flowers and what you already hold. Tap a hand to see it finished.</p>
    <ul class="targets">${rows}</ul>
    <div class="row"><button class="btn" data-act="screen" data-screen="reference">All hands</button><button class="btn primary" data-act="closeHelp">Got it</button></div>
  </div></div>`;
}

// ---------- review ----------
export function buildReview(state) {
  const { start, actions } = handStart(state);
  return { entries: reviewHand(start, actions), idx: 0, handNo: state.handNo };
}
export function countMistakes(state) {
  return buildReview(state).entries.filter(e => e.label === 'Mistake' || e.label === 'Missed win').length;
}

export function reviewDialog(rv) {
  const counts = {};
  rv.entries.forEach(e => { counts[e.label] = (counts[e.label] ?? 0) + 1; });
  const summary = Object.entries(counts).map(([l, n]) => `<span class="chip-label ${LABEL_CLASS[l]}">${n} ${l}</span>`).join(' ');
  if (!rv.entries.length) return `<div class="overlay"><div class="dialog review"><h2>Review</h2><p>You made no decisions this hand.</p><div class="row"><button class="btn primary" data-act="revClose">Close</button></div></div></div>`;
  const e = rv.entries[rv.idx];
  const p = e.state.players[0];
  const hand = sortTiles(p.hand).map(k => tile(k, `sm ${e.chosen.tile === k ? 'chosen' : ''} ${e.best?.tile === k && e.best.tile !== e.chosen.tile ? 'better' : ''}`)).join('');
  const claimTile = e.state.phase === 'claim' ? `<div class="claim-on">Discard on the table: ${tile(e.state.lastDiscard.tile, 'sm')}</div>` : '';
  const same = JSON.stringify(e.best) === JSON.stringify(e.chosen);
  return `<div class="overlay"><div class="dialog review">
    <h2>Review — hand ${rv.handNo + 1}</h2><div class="summary">${summary}</div>
    <div class="rev-step">Decision ${rv.idx + 1} of ${rv.entries.length} <span class="chip-label ${LABEL_CLASS[e.label]}">${e.label}</span></div>
    ${claimTile}
    <div class="rev-hand">${meldsHtml(p.melds)}<div class="meld">${hand}</div></div>
    <div class="you">You: <span class="inline">${actionText(e.chosen)}</span></div>
    ${same ? '' : `<div class="better">Better: <span class="inline">${actionText(e.best)}</span></div>`}
    ${e.reason ? `<p class="reason">${esc(e.reason)}</p>` : ''}
    <div class="row">
      <button class="btn" data-act="revPrev" ${rv.idx ? '' : 'disabled'}>◀</button>
      <button class="btn" data-act="revFlag">Next issue</button>
      <button class="btn" data-act="revNext" ${rv.idx < rv.entries.length - 1 ? '' : 'disabled'}>▶</button>
      <button class="btn primary" data-act="revClose">Done</button>
    </div>
  </div></div>`;
}

// ---------- screens ----------
const OPTIONS = [
  ['minFan', 'Minimum fan to win', [[0, '0'], [1, '1'], [2, '2'], [3, '3']]],
  ['cap', 'Fan cap (limit)', [[8, '8'], [10, '10'], [13, '13']]],
  ['discardRule', 'Win off a discard', [['all', 'Discarder pays all'], ['half', 'Everyone chips in']]],
  ['matchLength', 'Match length', [['east', 'East round'], ['full', 'Full 4 rounds']]],
  ['botLevel', 'Bots', [['easy', 'Easy'], ['normal', 'Normal'], ['hard', 'Hard']]],
  ['coach', 'Live coach', [[true, 'On'], [false, 'Off']]],
  ['danger', 'Danger meter', [[true, 'On'], [false, 'Off']]],
];

export function screen(name, { settings, state }) {
  const back = `<div class="page-top"><button class="btn ghost back" data-act="${state && name !== 'settings' && ui_inGame ? 'backToGame' : 'home'}">‹ Back</button></div>`;
  if (name === 'settings') {
    return `<div class="page">${back}<h1>Settings</h1><p class="sub">Rule changes apply to the next new game.</p>
      ${OPTIONS.map(([key, label, opts]) => `<div class="setting"><label>${label}</label><div class="seg">${opts.map(([v, t]) =>
        `<button class="btn ${settings[key] === v ? 'on' : ''}" data-act="set" data-key="${key}" data-val='${JSON.stringify(v)}'>${t}</button>`).join('')}</div></div>`).join('')}
    </div>`;
  }
  if (name === 'stats') {
    const g = getStats(window.localStorage);
    const bars = g.recent.map(h => `<rect x="${0}" width="6" y="${h.won ? 0 : 20}" height="${h.won ? 20 : 4}" fill="${h.won ? '#3ccf8e' : '#456'}"/>` +
      (h.mistakes ? `<rect width="6" y="${44 - Math.min(20, h.mistakes * 5)}" height="${Math.min(20, h.mistakes * 5)}" fill="#ff7a59"/>` : '')).map((r, i) => `<g transform="translate(${i * 8},0)">${r}</g>`).join('');
    const pct = v => `${Math.round(v * 100)}%`;
    return `<div class="page">${back}<h1>Stats</h1><p class="sub">Real games only.</p>
      <div class="stat-grid">
        <div><b>${g.hands}</b><span>hands</span></div><div><b>${pct(g.winRate)}</b><span>win rate</span></div>
        <div><b>${g.avgFan.toFixed(1)}</b><span>avg fan when winning</span></div><div><b>${g.dealIns}</b><span>dealt in</span></div>
        <div><b>${g.mistakesPerHand.toFixed(1)}</b><span>mistakes / hand</span></div><div><b>${g.wins}</b><span>wins</span></div>
      </div>
      ${g.recent.length ? `<h3>Last ${g.recent.length} hands</h3><svg class="trend" viewBox="0 0 ${g.recent.length * 8} 44" preserveAspectRatio="none">${bars}</svg>
      <p class="hint"><span class="up">■</span> win &nbsp; <span class="down">■</span> mistakes</p>` : '<p>Play a Real game to start tracking.</p>'}
    </div>`;
  }
  if (name === 'reference') {
    const groups = [['limit', 'Limit hands'], ...[8, 7, 6, 5, 3, 2, 1, 0].map(f => [f, `${f} fan`])];
    const cap = settings.cap;
    return `<div class="page reference">${back}<h1>Scoring Reference</h1>
      <p class="sub">Fan values for winning hands (Hong Kong rules). You need ${settings.minFan} fan to win; limit hands score ${cap}.</p>
      ${groups.map(([f, title]) => {
        const list = CATALOG.filter(p => p.fan === f);
        if (!list.length) return '';
        return `<h3 class="grp">${f === 'limit' ? `${cap} FAN — LIMIT HANDS` : `${title.toUpperCase()}`}</h3>` + list.map(p => `<div class="pat">
          <span class="badge">${f === 'limit' ? cap : f}</span>
          <div><h4>${p.en} <i>${p.zh}</i></h4><p>${p.desc}</p>${p.tags.map(t => `<div class="tag">${t}</div>`).join('')}
          ${p.example ? `<div class="ex">${p.example.map(g => `<div class="meld grp-box">${tiles(g, 'sm')}</div>`).join('')}</div>` : ''}</div></div>`).join('');
      }).join('')}
    </div>`;
  }
  return '';
}
let ui_inGame = false;

// ---------- events ----------
export function onAction(a, el, ctx) {
  const { setUi, setSettings, getState, getUi, settings } = ctx;
  const state = getState(), ui = getUi();
  switch (a) {
    case 'screen': ui_inGame = ui.screen === 'game'; return setUi({ screen: el.dataset.screen, help: false });
    case 'backToGame': return setUi({ screen: 'game' });
    case 'help': return setUi({ help: true });
    case 'closeHelp': return setUi({ help: false, helpShow: null });
    case 'helpShow': return setUi({ helpShow: ui.helpShow === el.dataset.name ? null : el.dataset.name });
    case 'undo': try { ctx.undoTo(undo(state)); } catch { /* real mode */ } return;
    case 'toggleOpen': return setUi({ openHands: !ui.openHands });
    case 'toggle': return setSettings({ ...settings, [el.dataset.key]: !settings[el.dataset.key] });
    case 'set': return setSettings({ ...settings, [el.dataset.key]: JSON.parse(el.dataset.val) });
    case 'coachGo': { const action = ui.coach.action; setUi({ coach: null }); return ctx.act(action, { skipCoach: true }); }
    case 'coachBack': return setUi({ coach: null, selected: null });
    case 'review': return setUi({ review: buildReview(state) });
    case 'revClose': return setUi({ review: null });
    case 'revPrev': return setUi({ review: { ...ui.review, idx: Math.max(0, ui.review.idx - 1) } });
    case 'revNext': return setUi({ review: { ...ui.review, idx: Math.min(ui.review.entries.length - 1, ui.review.idx + 1) } });
    case 'revFlag': {
      const { entries, idx } = ui.review;
      const bad = e => !['Best', 'Good'].includes(e.label);
      const next = entries.findIndex((e, i) => i > idx && bad(e));
      return setUi({ review: { ...ui.review, idx: next >= 0 ? next : entries.findIndex(bad) >= 0 ? entries.findIndex(bad) : idx } });
    }
  }
}

// Long-press (touch) shows the tile's name; desktop uses the title tooltip.
export function installTileNames(root) {
  let timer = null, tip = null, fired = false;
  const hide = () => { clearTimeout(timer); tip?.remove(); tip = null; };
  let sx = 0, sy = 0;
  document.addEventListener('pointermove', e => { if (timer && Math.hypot(e.clientX - sx, e.clientY - sy) > 8) clearTimeout(timer); });
  root.addEventListener('pointerdown', e => {
    const t = e.target.closest('.tile[data-kind]');
    if (!t || e.pointerType === 'mouse') return;
    fired = false; sx = e.clientX; sy = e.clientY;
    timer = setTimeout(() => {
      fired = true;
      const n = tileName(t.dataset.kind), r = t.getBoundingClientRect();
      tip = document.createElement('div');
      tip.className = 'tile-tip';
      tip.innerHTML = `<b>${n.zh}</b> ${n.en}`;
      document.body.append(tip);
      tip.style.left = `${Math.max(8, Math.min(window.innerWidth - tip.offsetWidth - 8, r.left + r.width / 2 - tip.offsetWidth / 2))}px`;
      tip.style.top = `${Math.max(8, r.top - tip.offsetHeight - 8)}px`;
    }, 450);
  });
  ['pointerup', 'pointercancel', 'scroll'].forEach(ev => document.addEventListener(ev, () => {
    clearTimeout(timer); setTimeout(hide, fired ? 900 : 0);
    setTimeout(() => { fired = false; }, 0); // only swallow the click of the long-press itself
  }, true));
  root.addEventListener('click', e => { if (fired) { e.stopPropagation(); e.preventDefault(); } }, true);
  root.addEventListener('contextmenu', e => { if (e.target.closest('.tile')) e.preventDefault(); });
}
