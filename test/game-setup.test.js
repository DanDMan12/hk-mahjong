import test from 'node:test';
import assert from 'node:assert/strict';
import { apply, legalActions, whoMustAct } from '../js/core/game.js';
import { isBonus } from '../js/core/tiles.js';
import { match, tileCount } from './helpers.js';

test('dice decide one East; winds follow turn order', () => {
  const s = match();
  assert.equal(s.dice.length, 4);
  const east = s.players.findIndex(p => p.wind === 0);
  assert.equal(s.dealer, east);
  for (let k = 0; k < 4; k++) assert.equal(s.players[(east + k) % 4].wind, k);
});

test('deal: 144 tiles accounted for, dealer has 14, no bonus in hands, dead wall 16', () => {
  const s = match();
  assert.equal(tileCount(s), 144);
  assert.equal(s.players[s.dealer].hand.length, 14);
  s.players.forEach((p, i) => i !== s.dealer && assert.equal(p.hand.length, 13));
  assert.ok(s.players.every(p => p.hand.every(t => !isBonus(t))));
  assert.equal(s.dead.length, 16);
  assert.equal(s.phase, 'discard');
  assert.equal(s.turn, s.dealer);
});

test('same seed → identical match', () => {
  assert.deepEqual(match(11), match(11));
  assert.notDeepEqual(match(11).players[0].hand, match(12).players[0].hand);
});

test('dealer discard → claim window or next seat has drawn', () => {
  const s = match();
  const d = s.dealer;
  const a = legalActions(s, d).find(x => x.type === 'discard');
  const s2 = apply(s, a);
  assert.equal(tileCount(s2), 144);
  assert.equal(s2.players[d].discards.length, 1);
  if (s2.phase === 'claim') assert.ok(whoMustAct(s2).length > 0);
  else { assert.equal(s2.turn, (d + 1) % 4); assert.equal(s2.players[s2.turn].hand.length, 14); }
  assert.equal(s.players[d].discards.length, 0); // pure
});

test('illegal actions throw', () => {
  const s = match();
  assert.throws(() => apply(s, { seat: (s.dealer + 1) % 4, type: 'discard', tile: s.players[(s.dealer + 1) % 4].hand[0] }), /illegal/);
});

test('bonus draws chain replacements; empty wall ends the hand as a draw', () => {
  const s = match();
  const d = s.dealer, next = (d + 1) % 4;
  // isolate next seat from claims by giving others honour-free junk is hard; instead empty claim chances:
  s.players.forEach((p, i) => { if (i !== d) p.hand = ['m1','m4','m7','p2','p5','p8','s3','s6','s9','we','ws','ww','wn']; });
  s.players[d].hand = ['dr','dr','dg','dg','dw','dw','m2','m5','m8','p3','p6','p9','s1','s4'];
  s.wall = ['f2', 'f3']; s.dead = ['f4', 'f1'];
  let s2 = apply(s, { seat: d, type: 'discard', tile: 's4' });
  // drew f2 → replacement f1 → replacement f4 → dead empty, top-ups take f3 → bonus → wall empty → drawn hand
  assert.equal(s2.phase, 'handOver');
  assert.equal(s2.result.winner, null);
  assert.deepEqual(s2.result.deltas, [0, 0, 0, 0]);
  assert.deepEqual([...s2.players[next].bonus].sort(), ['f1', 'f2', 'f3', 'f4']);
});
