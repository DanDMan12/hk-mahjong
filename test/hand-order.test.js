import test from 'node:test';
import assert from 'node:assert/strict';
import { match } from './helpers.js';

globalThis.document ??= { createElement: () => ({ dataset: {} }) };
const { handList } = await import('../js/ui/table.js');

function at(hand, drawn = null) {
  const s = match(1);
  s.players[0].hand = hand; s.turn = 0; s.phase = 'discard'; s.drawn = drawn;
  return s;
}

test('no arrangement: sorted, just-drawn tile last', () => {
  const r = handList(at(['p3', 'm1', 'dr', 'm2'], 'm1'), null);
  assert.deepEqual(r.list, ['m2', 'p3', 'dr', 'm1']);
  assert.equal(r.drawnIdx, 3);
});

test('own arrangement is kept; new tiles go to the end', () => {
  const r = handList(at(['p3', 'm1', 'dr', 'm2', 's5'], 's5'), ['dr', 'p3', 'm1', 'm2']);
  assert.deepEqual(r.list, ['dr', 'p3', 'm1', 'm2', 's5']);
  assert.equal(r.drawnIdx, 4);
});

test('discarded tiles drop out of the arrangement; duplicates handled', () => {
  const r = handList(at(['m1', 'm1', 'p3']), ['p3', 'm1', 'dr', 'm1', 'm1']);
  assert.deepEqual(r.list, ['p3', 'm1', 'm1']);
  assert.equal(r.drawnIdx, -1);
});
