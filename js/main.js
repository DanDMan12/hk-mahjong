import { newMatch, apply, legalActions, whoMustAct } from './core/game.js';
import { chooseAction } from './bots/bots.js';
import { loadGame, saveGame, clearGame, loadSettings, saveSettings, recordHand } from './store/store.js';
import { renderGame, diceDialog, resultDialog, matchOverDialog, handList } from './ui/table.js';
import * as panels from './ui/panels.js';
import { installDrag } from './ui/drag.js';
import { soundFor, playAll, unlockAudio } from './ui/sound.js';

const app = document.getElementById('app');
const store = window.localStorage;
const BOT_NAMES = ['Mei', 'Kenny', 'Grace'];
const BOT_DELAY = 650;

let state = loadGame(store);
let settings = loadSettings(store);
let ui = { screen: 'home', selected: null, dialog: null, openHands: false };
let rng = (Date.now() & 0x7fffffff) || 1;
let busy = false;

export const getState = () => state;
export const getUi = () => ui;
export function setUi(patch) { ui = { ...ui, ...patch }; render(); if (ui.screen === 'game') runBots(); }
export function setSettings(s) { settings = s; saveSettings(store, s); render(); }

function startMatch(mode) {
  const level = settings.botLevel;
  state = newMatch({
    seed: (Math.random() * 2 ** 31) >>> 0, mode, settings,
    names: ['You', ...BOT_NAMES], bots: [null, level, level, level],
  });
  saveGame(store, state);
  ui = { screen: 'game', selected: null, dialog: 'dice', openHands: false };
  render();
}

// Apply a human action (after the coach, when on) then let the bots play.
export function act(action, { skipCoach = false } = {}) {
  if (!skipCoach) {
    const warn = panels.coachWarning(state, action, settings);
    if (warn) { setUi({ coach: { warn, action } }); return; }
  }
  // keep the player's own arrangement: freeze what's on screen (handList drops tiles that leave)
  const handOrder = ui.handOrder && action.seat === 0 ? handList(state, ui.handOrder).list : ui.handOrder;
  const prev = state;
  state = apply(state, action);
  playAll(soundFor(prev, state), settings.sound);
  ui = { ...ui, handOrder, selected: null, coach: null, help: false };
  afterChange();
}

function afterChange() {
  saveGame(store, state);
  if (state.phase === 'handOver' && ui.recordedHand !== `${state.seed}:${state.log.length}`) {
    ui.recordedHand = `${state.seed}:${state.log.length}`;
    if (state.mode === 'real') recordHand(store, state, panels.countMistakes(state));
  }
  render();
  runBots();
}

const sleep = ms => new Promise(r => setTimeout(r, ms));
async function runBots() {
  if (busy) return;
  busy = true;
  try {
    while (state && ui.screen === 'game' && !ui.dialog && !ui.confirm && (state.phase === 'discard' || state.phase === 'claim')) {
      const bots = whoMustAct(state).filter(s => s !== 0);
      if (!bots.length) break;
      const seat = bots[0];
      const wasDiscard = state.phase === 'discard';
      await sleep(wasDiscard ? BOT_DELAY : 150);
      if (ui.screen !== 'game' || ui.dialog || ui.confirm) break;
      if (!whoMustAct(state).includes(seat)) continue; // state changed while waiting (undo, new game)
      const r = chooseAction(state, seat, rng);
      rng = r.rng;
      const prev = state;
      state = apply(state, r.action);
      playAll(soundFor(prev, state), settings.sound);
      saveGame(store, state);
      render();
    }
  } finally { busy = false; }
  if (state?.phase === 'handOver') afterChangeOnce();
}
function afterChangeOnce() {
  if (ui.recordedHand !== `${state.seed}:${state.log.length}`) afterChange();
}

const hasSave = () => { const saved = loadGame(store); return !!saved && saved.phase !== 'matchOver'; };
function render() {
  app.innerHTML = page() + (ui.confirm ? panels.confirmDialog(ui.confirm) : '');
}
function page() {
  if (ui.screen !== 'home' && ui.screen !== 'game') return panels.screen(ui.screen, { state, settings, ui });
  if (ui.screen === 'home' || !state) return panels.homeScreen(hasSave(), settings);
  let dialogHtml = '';
  if (ui.dialog === 'dice') dialogHtml = diceDialog(state);
  else if (ui.review) dialogHtml = panels.reviewDialog(ui.review);
  else if (ui.coach) dialogHtml = panels.coachDialog(ui.coach.warn);
  else if (ui.help) dialogHtml = panels.helpDialog(state, ui);
  else if (state.phase === 'handOver') dialogHtml = resultDialog(state);
  else if (state.phase === 'matchOver') dialogHtml = matchOverDialog(state);
  return renderGame(state, {
    ...ui, dialogHtml, toolbar: panels.toolbar(state, ui, settings),
    dangerMap: settings.danger ? panels.dangerMap(state) : null,
  });
}

app.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const a = el.dataset.act;
  if (a === 'tile') return onTile(el.dataset.kind);
  if (a === 'do') return act(legalActions(state, 0)[+el.dataset.i]);
  if (a === 'new') return hasSave() && !ui.confirm ? setUi({ confirm: { kind: 'new', mode: el.dataset.mode } }) : startMatch(el.dataset.mode);
  if (a === 'cancelConfirm') return setUi({ confirm: null });
  if (a === 'resume') { state = loadGame(store); ui = { screen: 'game', selected: null, dialog: null, openHands: false }; render(); return runBots(); }
  if (a === 'home') { ui = { screen: 'home', confirm: null }; if (state?.phase === 'matchOver') clearGame(store); return render(); }
  if (a === 'closeDialog') { ui = { ...ui, dialog: null }; render(); return runBots(); }
  if (a === 'sortHand') return setUi({ handOrder: null });
  if (a === 'nextHand') { ui = { ...ui, review: null, handOrder: null }; return act({ seat: 0, type: 'nextHand' }, { skipCoach: true }); }
  if (a === 'level') { setSettings({ ...settings, botLevel: el.dataset.level }); return; }
  panels.onAction(a, el, { act, setUi, setSettings, getState, getUi, settings, store, undoTo: s => { state = s; ui = { ...ui, selected: null, coach: null }; afterChange(); } });
});

function onTile(kind) {
  if (!(state.phase === 'discard' && state.turn === 0)) return setUi({ selected: kind === ui.selected ? null : kind });
  if (ui.selected === kind) return act({ seat: 0, type: 'discard', tile: kind });
  setUi({ selected: kind });
}

panels.installTileNames(app);
unlockAudio();
installDrag(app, {
  canDrag: () => !!state && ui.screen === 'game' && !ui.dialog && !ui.confirm && !ui.coach && !ui.help && !ui.review && !['handOver', 'matchOver'].includes(state.phase),
  canDiscard: () => state.phase === 'discard' && state.turn === 0,
  onDrop: kind => act({ seat: 0, type: 'discard', tile: kind }),
  onReorder: (from, to) => {
    const list = handList(state, ui.handOrder).list;
    const [k] = list.splice(from, 1);
    list.splice(to, 0, k);
    setUi({ handOrder: list });
  },
});

// Android back button: step back inside the app instead of closing it. Off the main menu we keep one
// extra history entry; pressing back pops it and we handle it here. On the main menu back closes the app.
const armBack = () => { if (ui.screen !== 'home' && !history.state?.inApp) history.pushState({ inApp: 1 }, ''); };
document.addEventListener('pointerdown', armBack, true); // Chrome only honours entries added after a tap
window.addEventListener('popstate', () => {
  if (ui.confirm) setUi({ confirm: null });
  else if (ui.screen === 'game') {
    if (ui.help) setUi({ help: false, helpShow: null });
    else if (ui.review) setUi({ review: null });
    else if (ui.coach) setUi({ coach: null, selected: null });
    else setUi({ confirm: { kind: 'leave' } });
  } else if (ui.screen !== 'home') app.querySelector('.page-top .back')?.click();
  else return history.back(); // main menu: leave the app as usual
  armBack();
});

// Dev hooks for scripted screenshots: ?dev=game&seed=N&auto=K plays K human moves with the bot brain.
const qs = new URLSearchParams(location.search);
if (qs.get('dev')) {
  settings = { ...settings, ...(qs.get('open') ? { openHands: true } : {}), danger: !!qs.get('danger') };
  state = newMatch({ seed: +(qs.get('seed') ?? 1), mode: 'practice', settings, names: ['You', ...BOT_NAMES], bots: [null, 'normal', 'normal', 'normal'] });
  ui = { screen: qs.get('screen') ?? 'game', selected: null, dialog: qs.get('dice') ? 'dice' : null, openHands: !!qs.get('open') };
  let k = +(qs.get('auto') ?? 0), r = 5;
  while (k > 0 && state.phase !== 'matchOver') {
    for (const seat of whoMustAct(state)) {
      if (state.phase === 'handOver') { if (qs.get('end')) { k = 0; break; } if (seat === 0 && k-- > 1) state = apply(state, { seat: 0, type: 'nextHand' }); break; }
      const pl = state.players[seat]; const bot = pl.bot; pl.bot = bot ?? 'normal';
      const c = chooseAction(state, seat, r); r = c.rng; pl.bot = bot;
      state = apply(state, c.action); if (seat === 0) k--;
    }
    if (state.phase === 'handOver' && k <= 0) break;
  }
  // &claim=1: keep playing until I'm offered a claim
  for (let i = 0; qs.get('claim') && i < 2000 && state.phase !== 'handOver' && state.phase !== 'matchOver'; i++) {
    if (state.phase === 'claim' && whoMustAct(state).includes(0) && legalActions(state, 0).length > 1) break;
    const seat = whoMustAct(state)[0]; const pl = state.players[seat]; const bot = pl.bot; pl.bot = bot ?? 'normal';
    const c = chooseAction(state, seat, r); r = c.rng; pl.bot = bot; state = apply(state, c.action);
  }
  if (qs.get('help')) ui.help = true;
  if (qs.get('show')) ui.helpShow = qs.get('show');
  if (qs.get('review') && state.phase === 'handOver') ui.review = panels.buildReview(state);
  render();
} else {
  render();
  if (ui.screen === 'game') runBots();
}
if ('serviceWorker' in navigator && !qs.get('dev')) navigator.serviceWorker.register('sw.js').catch(() => {});
