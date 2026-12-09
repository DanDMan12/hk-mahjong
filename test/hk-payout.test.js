import test from 'node:test';
import assert from 'node:assert/strict';
import { basePoints, payout } from '../js/rules/hk/payout.js';
import { hk } from '../js/rules/hk/index.js';

test('half-spicy base points', () => {
  assert.deepEqual([0,1,2,3,4,5,6,7,8,9,10,11,12,13].map(basePoints), [1,2,4,8,16,24,32,48,64,96,128,192,256,384]);
});
test('self-drawn: each opponent pays 2P', () => {
  assert.deepEqual(payout({ winner: 0, from: null, selfDrawn: true, fan: 4, discardRule: 'all' }), [96, -32, -32, -32]);
});
test('discarder pays all: 4P', () => {
  assert.deepEqual(payout({ winner: 0, from: 2, selfDrawn: false, fan: 4, discardRule: 'all' }), [64, 0, -64, 0]);
});
test('discarder pays half: 2P, others P', () => {
  assert.deepEqual(payout({ winner: 0, from: 2, selfDrawn: false, fan: 4, discardRule: 'half' }), [64, -16, -32, -16]);
});
test('12-tile liability: liable player pays everything on self-draw', () => {
  assert.deepEqual(payout({ winner: 1, from: null, selfDrawn: true, fan: 3, discardRule: 'all', liable: 3 }), [0, 48, 0, -48]);
});

const stateWith = (hands, discarder) => ({
  settings: { minFan: 0, cap: 10 }, prevailing: 0, wall: ['m1'], flags: {},
  lastDiscard: { seat: discarder, tile: 'm4' },
  players: hands.map((hand, i) => ({ hand, melds: [], bonus: [], wind: i })),
});

test('chow only from the previous seat', () => {
  const s = stateWith([[], ['m2', 'm3', 'p1'], ['m2', 'm3', 'p1'], []], 0);
  assert.deepEqual(hk.claimsFor(s, 1, 'm4').filter(a => a.type === 'chow'), [{ seat: 1, type: 'chow', tiles: ['m2', 'm3'] }]);
  assert.deepEqual(hk.claimsFor(s, 2, 'm4'), []);
});
test('pung, kong and pass offered', () => {
  const s = stateWith([[], [], ['m4', 'm4', 'm4', 'p1'], []], 0);
  assert.deepEqual(hk.claimsFor(s, 2, 'm4').map(a => a.type).sort(), ['kong', 'pass', 'pung']);
});
test('win offered when the discard completes a hand that meets min fan', () => {
  const s = stateWith([[], [], [], ['m1','m2','m3','p4','p5','p6','s7','s8','s9','dr','dr','dr','m4']], 0);
  assert.ok(hk.claimsFor(s, 3, 'm4').some(a => a.type === 'win'));
  s.players[3].bonus = ['f2']; // dragon 1 + concealed 1 = 2 fan
  s.settings.minFan = 3;
  assert.ok(!hk.claimsFor(s, 3, 'm4').some(a => a.type === 'win'));
});
