import test from 'node:test';
import assert from 'node:assert/strict';
import { KINDS, BONUS, idx, toCounts, fromCounts, sortTiles, suit, num, isHonor, isTerminal, isBonus, tileName, fullSet } from '../js/core/tiles.js';

test('full set has 144 tiles, 136 non-bonus', () => {
  assert.equal(fullSet().length, 144);
  assert.equal(toCounts(fullSet()).reduce((a, b) => a + b), 136);
  assert.equal(KINDS.length, 34);
  assert.equal(BONUS.length, 8);
});

test('sorting follows suit order then number', () => {
  assert.deepEqual(sortTiles(['dr', 'm2', 'we', 'p1', 'm1']), ['m1', 'm2', 'p1', 'we', 'dr']);
});

test('counts round-trip', () => {
  assert.deepEqual(fromCounts(toCounts(['p3', 'm1', 'p3'])), ['m1', 'p3', 'p3']);
  assert.equal(idx('s9'), 26);
});

test('tile names', () => {
  assert.deepEqual(tileName('m7'), { en: '7 Characters', zh: '七萬' });
  assert.deepEqual(tileName('dg'), { en: 'Green Dragon', zh: '發' });
  assert.deepEqual(tileName('f5'), { en: 'Spring (Season 1)', zh: '春' });
  assert.deepEqual(tileName('we'), { en: 'East Wind', zh: '東' });
});

test('classification', () => {
  assert.ok(isTerminal('s9') && !isTerminal('we') && isHonor('we') && !isHonor('m1'));
  assert.ok(isBonus('f3') && !isBonus('m3'));
  assert.equal(suit('dw'), 'd');
  assert.equal(num('p7'), 7);
  assert.equal(num('we'), null);
});
