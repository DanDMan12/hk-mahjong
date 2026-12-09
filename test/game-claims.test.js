import test from 'node:test';
import assert from 'node:assert/strict';
import { apply, legalActions, whoMustAct } from '../js/core/game.js';
import { match } from './helpers.js';

const JUNK = ['m1','m4','m7','p2','p5','p8','s3','s6','s9','we','ws','ww','wn'];
// Rig: seat `turn` to act in discard phase with the given hands (others junk), min fan configurable.
function rig({ turn = 0, hands = {}, melds = {}, bonus = {}, minFan = 0 }) {
  const s = match(3);
  s.settings.minFan = minFan;
  s.players.forEach((p, i) => {
    p.hand = hands[i] ?? [...JUNK]; p.melds = melds[i] ?? []; p.bonus = bonus[i] ?? ['f2']; p.discards = [];
  });
  Object.assign(s, { turn, phase: 'discard', drawn: null, claim: null, flags: {} });
  return s;
}
const answer = (s, seat, type) => apply(s, legalActions(s, seat).find(a => a.type === type));
const WAIT_M4 = ['m1','m2','m3','p4','p5','p6','s7','s8','s9','dr','dr','dr','m4']; // wins on m4

test('pung beats chow', () => {
  let s = rig({ hands: { 0: ['m4', ...JUNK.slice(1)], 1: ['m2','m3', ...JUNK.slice(2)], 2: ['m4','m4', ...JUNK.slice(2)] } });
  s = apply(s, { seat: 0, type: 'discard', tile: 'm4' });
  assert.equal(s.phase, 'claim');
  s = answer(s, 1, 'chow');
  s = answer(s, 2, 'pung');
  assert.equal(s.turn, 2);
  assert.equal(s.phase, 'discard');
  assert.deepEqual(s.players[2].melds[0], { type: 'pung', tiles: ['m4','m4','m4'], concealed: false, from: 0 });
  assert.equal(s.players[0].discards.length, 0);
  assert.equal(s.players[1].melds.length, 0);
});

test('two winners on one discard: first in turn order after the discarder wins', () => {
  let s = rig({ hands: { 0: ['m4', ...JUNK.slice(1)], 1: [...WAIT_M4], 3: [...WAIT_M4] } });
  s = apply(s, { seat: 0, type: 'discard', tile: 'm4' });
  s = answer(s, 3, 'win');
  s = answer(s, 1, 'win');
  assert.equal(s.phase, 'handOver');
  assert.equal(s.result.winner, 1);
  assert.equal(s.result.from, 0);
  assert.equal(s.result.deltas.reduce((a, b) => a + b), 0);
  assert.equal(s.players[1].score, s.result.deltas[1]);
});

test('claim window waits for the human after bots answer', () => {
  let s = rig({ turn: 1, hands: { 1: ['m4', ...JUNK.slice(1)], 0: ['m4','m4', ...JUNK.slice(2)], 2: ['m2','m3', ...JUNK.slice(2)] } });
  s = apply(s, { seat: 1, type: 'discard', tile: 'm4' });
  s = answer(s, 2, 'pass');
  assert.equal(s.phase, 'claim');
  assert.deepEqual(whoMustAct(s), [0]);
});

test('adding to a pung can be robbed', () => {
  let s = rig({ hands: { 0: ['m5', ...JUNK.slice(1)], 2: ['m3','m4','p4','p5','p6','s7','s8','s9','dr','dr','dr','we','we'] },
    melds: { 0: [{ type: 'pung', tiles: ['m5','m5','m5'], concealed: false, from: 1 }] } });
  s = apply(s, { seat: 0, type: 'addKong', tile: 'm5' });
  assert.equal(s.phase, 'claim');
  assert.deepEqual(legalActions(s, 2).map(a => a.type).sort(), ['pass', 'win']);
  s = answer(s, 2, 'win');
  assert.equal(s.result.winner, 2);
  assert.equal(s.result.from, 0);
  assert.ok(s.result.score.patterns.some(p => p.id === 'robbedKong'));
});

test('add kong with nobody robbing completes the kong and draws a replacement', () => {
  let s = rig({ hands: { 0: ['m5', ...JUNK.slice(1)] }, melds: { 0: [{ type: 'pung', tiles: ['m5','m5','m5'], concealed: false, from: 1 }] } });
  const dead = s.dead.length;
  s = apply(s, { seat: 0, type: 'addKong', tile: 'm5' });
  assert.equal(s.players[0].melds[0].type, 'kong');
  assert.equal(s.players[0].hand.length, 13);
  assert.ok(s.flags.afterKong);
  assert.equal(s.dead.length, dead);
});

test('concealed kong', () => {
  let s = rig({ hands: { 0: ['p7','p7','p7','p7', ...JUNK.slice(3)] } });
  s = apply(s, { seat: 0, type: 'concealedKong', tile: 'p7' });
  assert.deepEqual(s.players[0].melds[0], { type: 'kong', tiles: ['p7','p7','p7','p7'], concealed: true, from: null });
  assert.equal(s.players[0].hand.length, 11);
  assert.equal(s.turn, 0);
});

test('self-drawn win below the minimum fan is not offered', () => {
  const hand = ['m1','m2','m3','s4','s5','s6','s7','s8','s9','we','we'];
  const melds = { 0: [{ type: 'pung', tiles: ['p1','p1','p1'], concealed: false, from: 1 }] };
  let s = rig({ hands: { 0: hand }, melds, minFan: 3 });
  s.drawn = 's9';
  assert.ok(!legalActions(s, 0).some(a => a.type === 'selfWin'));
  s.settings.minFan = 1;
  assert.ok(legalActions(s, 0).some(a => a.type === 'selfWin'));
});

test('12-tile liability: feeder of the 4th exposed set pays all on self-draw', () => {
  const m = (t, from) => ({ type: 'pung', tiles: [t, t, t], concealed: false, from });
  let s = rig({ turn: 1, hands: { 1: ['s5', 's5'] }, melds: { 1: [m('m1', 2), m('p2', 0), m('dr', 2), m('dg', 3)] } });
  s.drawn = 's5';
  s = apply(s, { seat: 1, type: 'selfWin' });
  assert.equal(s.result.selfDrawn, true);
  assert.equal(s.result.deltas[3], -s.result.deltas[1]);
  assert.equal(s.result.deltas[0], 0);
});

test('rotation: non-dealer win passes the deal, drawn hand keeps it; east round ends the match', () => {
  let s = match(5);
  const d = s.dealer;
  s.phase = 'handOver'; s.result = { winner: (d + 1) % 4, deltas: [0, 0, 0, 0] };
  let n = apply(s, { seat: 0, type: 'nextHand' });
  assert.equal(n.dealer, (d + 1) % 4);
  assert.equal(n.players[n.dealer].wind, 0);
  assert.equal(n.handNo, 1);
  n.phase = 'handOver'; n.result = { winner: null, deltas: [0, 0, 0, 0] };
  n = apply(n, { seat: 0, type: 'nextHand' });
  assert.equal(n.dealer, (d + 1) % 4);
  for (let i = 0; i < 3; i++) { n.phase = 'handOver'; n.result = { winner: (n.dealer + 1) % 4, deltas: [0, 0, 0, 0] }; n = apply(n, { seat: 0, type: 'nextHand' }); }
  assert.equal(n.phase, 'matchOver');
});
