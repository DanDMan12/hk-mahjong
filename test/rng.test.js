import test from 'node:test';
import assert from 'node:assert/strict';
import { nextRandom, shuffle } from '../js/core/rng.js';
import { fullSet } from '../js/core/tiles.js';

test('same seed gives same value, values in [0,1)', () => {
  const a = nextRandom(42), b = nextRandom(42);
  assert.equal(a.value, b.value);
  assert.ok(a.value >= 0 && a.value < 1);
  assert.notEqual(nextRandom(a.rng).value, a.value);
});

test('shuffle is deterministic per seed and non-mutating', () => {
  const src = fullSet();
  const copy = [...src];
  assert.equal(shuffle(src, 1).arr.join(), shuffle(src, 1).arr.join());
  assert.notEqual(shuffle(src, 1).arr.join(), shuffle(src, 2).arr.join());
  assert.deepEqual(src, copy);
});
