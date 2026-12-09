import test from 'node:test';
import assert from 'node:assert/strict';
import { apply, legalActions, whoMustAct } from '../js/core/game.js';
import { evaluate, coachCheck, reviewHand, handStart } from '../js/engine/review.js';
import { chooseAction } from '../js/bots/bots.js';
import { match } from './helpers.js';

function at(hand, extra = {}) {
  const s = match(4);
  s.settings.minFan = 3;
  s.players.forEach(p => { p.melds = []; p.discards = []; p.bonus = []; });
  Object.assign(s.players[0], { hand, bonus: ['f2'], wind: 0 });
  Object.assign(s, { turn: 0, phase: 'discard', drawn: hand.at(-1), claim: null }, extra);
  return s;
}
const HAND = ['m1','m2','m3','p4','p5','p6','s7','s8','s9','m5','m5','m6','m7','dg'];

test('passing on a legal win is a missed win', () => {
  const s = at(['m1','m2','m3','p4','p5','p6','s7','s8','s9','dr','dr','dr','m4'], { phase: 'claim', turn: 3, drawn: null,
    lastDiscard: { seat: 3, tile: 'm4' }, claim: { options: { 0: [{ seat: 0, type: 'win' }, { seat: 0, type: 'pass' }] }, responses: {} } });
  s.settings.minFan = 1;
  const r = evaluate(s, { seat: 0, type: 'pass' });
  assert.equal(r.label, 'Missed win');
  assert.equal(r.best.type, 'win');
});

test('breaking a complete set instead of dropping the loose honour is a mistake', () => {
  const r = evaluate(at(HAND), { seat: 0, type: 'discard', tile: 'm1' });
  assert.equal(r.label, 'Mistake');
  assert.equal(r.best.tile, 'dg');
  assert.match(r.reason, /Green Dragon/);
});

test('the top choice is Best and the coach stays quiet', () => {
  const s = at(HAND);
  assert.equal(evaluate(s, { seat: 0, type: 'discard', tile: 'dg' }).label, 'Best');
  assert.equal(coachCheck(s, { seat: 0, type: 'discard', tile: 'dg' }), null);
});

test('a dangerous but hand-best discard is Risky, never a Mistake', () => {
  const m = t => ({ type: 'pung', tiles: [t, t, t], concealed: false, from: 2 });
  const s = at(['m1','m2','m3','p4','p5','p6','s7','s8','s9','m5','m5','m6','m7','s5','we']);
  s.players[0].hand = ['m1','m2','m3','p4','p5','p6','m9','m9','m9','m5','m5','m6','m7','s5'];
  s.players[1].melds = [m('s1'), m('s4'), m('s8')];
  s.players[1].discards = ['we'];
  const r = evaluate(s, { seat: 0, type: 'discard', tile: 's5' });
  assert.notEqual(r.label, 'Mistake');
});

test('reviewHand covers only the human decisions of the current hand', () => {
  let s = match(21, { bots: ['normal', 'easy', 'easy', 'easy'] });
  let rng = 1;
  while (s.phase !== 'handOver') {
    for (const seat of whoMustAct(s)) { if (s.phase === 'handOver') break; const r = chooseAction(s, seat, rng); rng = r.rng; s = apply(s, r.action); }
  }
  const { start, actions } = handStart(s);
  const rev = reviewHand(start, actions);
  assert.ok(rev.length > 0);
  assert.ok(rev.every(e => e.chosen.seat === 0));
  assert.ok(rev.every(e => ['Best','Good','Inaccuracy','Mistake','Missed win','Risky'].includes(e.label)));
});
