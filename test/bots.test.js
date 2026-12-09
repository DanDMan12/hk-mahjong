import test from 'node:test';
import assert from 'node:assert/strict';
import { apply, whoMustAct } from '../js/core/game.js';
import { chooseAction } from '../js/bots/bots.js';
import { match, tileCount } from './helpers.js';

// Plays `hands` hands with the given bot levels in all four seats.
export function simulate(seed, levels, hands) {
  let s = match(seed, { bots: levels, settings: { matchLength: 'full' } });
  let rng = seed;
  const wins = [0, 0, 0, 0];
  let played = 0, steps = 0;
  while (played < hands && s.phase !== 'matchOver') {
    if (++steps > 5000) throw new Error('hand did not end');
    if (s.phase === 'handOver') {
      assert.equal(s.result.deltas.reduce((a, b) => a + b), 0);
      assert.equal(s.players.reduce((a, p) => a + p.score, 0), 0);
      if (s.result.winner !== null) wins[s.result.winner]++;
      played++; steps = 0;
      s = apply(s, { seat: 0, type: 'nextHand' });
      continue;
    }
    for (const seat of whoMustAct(s)) {
      if (s.phase === 'handOver') break;
      const r = chooseAction(s, seat, rng);
      rng = r.rng;
      s = apply(s, r.action);
    }
    assert.equal(tileCount(s), 144);
  }
  return { wins, played };
}

test('hard bots play hands to completion with consistent tiles and scores', () => {
  const { played } = simulate(1, ['hard', 'hard', 'hard', 'hard'], 12);
  assert.ok(played >= 12);
});

test('every level can play', () => {
  simulate(2, ['easy', 'normal', 'hard', 'easy'], 6);
});

test('hard beats easy over many hands (sanity)', () => {
  let hard = 0, easy = 0;
  for (const seed of [3, 4, 5]) {
    const { wins } = simulate(seed, ['hard', 'easy', 'hard', 'easy'], 16);
    hard += wins[0] + wins[2]; easy += wins[1] + wins[3];
  }
  assert.ok(hard >= easy, `hard ${hard} vs easy ${easy}`);
});
