import test from 'node:test';
import assert from 'node:assert/strict';
import { apply, legalActions, whoMustAct } from '../js/core/game.js';
import { chooseAction } from '../js/bots/bots.js';
import { DEFAULTS, saveGame, loadGame, loadSettings, saveSettings, recordHand, getStats, undo } from '../js/store/store.js';
import { match } from './helpers.js';

const mem = () => { const m = new Map(); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) }; };

// Advance until seat 0 must act (bots play their turns).
function toHuman(s) {
  let rng = 9;
  while (!whoMustAct(s).includes(0) && s.phase !== 'handOver') {
    for (const seat of whoMustAct(s)) { const r = chooseAction(s, seat, rng); rng = r.rng; s = apply(s, r.action); }
  }
  return s;
}

test('save and load round-trip', () => {
  const st = mem(), s = match();
  saveGame(st, s);
  assert.deepEqual(loadGame(st), s);
});

test('corrupt or old saves load as null', () => {
  const st = mem();
  assert.equal(loadGame(st), null);
  st.setItem('hkmj.game', '{bad json');
  assert.equal(loadGame(st), null);
  st.setItem('hkmj.game', JSON.stringify({ version: 0 }));
  assert.equal(loadGame(st), null);
});

test('a save in the middle of a claim window restores the same prompt', () => {
  let s = toHuman(match(8));
  let guard = 0;
  while (s.phase !== 'claim' || !whoMustAct(s).includes(0)) {
    if (++guard > 500 || s.phase === 'handOver') assert.fail("no claim window for seat 0 with this seed");
    const a = legalActions(s, 0).find(x => x.type === 'discard') ?? legalActions(s, 0).find(x => x.type === 'pass');
    s = toHuman(apply(s, a));
  }
  const st = mem(); saveGame(st, s);
  assert.deepEqual(legalActions(loadGame(st), 0), legalActions(s, 0));
});

test('undo returns to the human decision before bots acted', () => {
  let s = toHuman(match(6));
  const before = s;
  const a = legalActions(s, 0).find(x => x.type === 'discard') ?? legalActions(s, 0)[0];
  s = toHuman(apply(s, a));
  const u = undo(s);
  assert.deepEqual(u.players, before.players);
  assert.deepEqual(u.log, before.log);
});

test('undo is refused in Real mode', () => {
  const s = match(); s.mode = 'real';
  assert.throws(() => undo(s), /practice/i);
});

test('settings default and persist', () => {
  const st = mem();
  assert.deepEqual(loadSettings(st), DEFAULTS);
  saveSettings(st, { ...DEFAULTS, minFan: 1 });
  assert.equal(loadSettings(st).minFan, 1);
});

test('stats only count Real games', () => {
  const st = mem();
  const s = match(); s.phase = 'handOver';
  s.result = { winner: 0, from: 2, selfDrawn: false, score: { fan: 4 }, deltas: [64, 0, -64, 0] };
  recordHand(st, s, 1);
  assert.equal(getStats(st).hands, 0);
  s.mode = 'real';
  recordHand(st, s, 1);
  s.handNo = 1;
  s.result = { winner: 2, from: 0, selfDrawn: false, score: { fan: 3 }, deltas: [-32, 0, 32, 0] };
  recordHand(st, s, 3);
  const g = getStats(st);
  assert.equal(g.hands, 2); assert.equal(g.wins, 1); assert.equal(g.winRate, 0.5);
  assert.equal(g.avgFan, 4); assert.equal(g.dealIns, 1); assert.equal(g.mistakesPerHand, 2);
});

test('recording the same hand twice counts once (resume at the result screen)', () => {
  const st = mem();
  const s = match(); s.mode = 'real'; s.phase = 'handOver';
  s.result = { winner: 0, from: 2, selfDrawn: false, score: { fan: 4 }, deltas: [64, 0, -64, 0] };
  recordHand(st, s, 0);
  recordHand(st, structuredClone(s), 0);
  assert.equal(getStats(st).hands, 1);
});

test('a structurally broken save loads as null instead of crashing later', () => {
  const st = mem(), s = match();
  s.phase = 'claim'; s.claim = null;
  saveGame(st, s);
  assert.equal(loadGame(st), null);
});
