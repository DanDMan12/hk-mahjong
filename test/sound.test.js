import test from 'node:test';
import assert from 'node:assert/strict';
import { apply, whoMustAct } from '../js/core/game.js';
import { chooseAction } from '../js/bots/bots.js';
import { soundFor } from '../js/ui/sound.js';
import { match } from './helpers.js';

// play whole hands with bots in every seat, recording the sounds each step makes
function playHands(seeds) {
  const steps = [];
  for (const seed of seeds) {
    let s = match(seed), r = 1;
    for (let i = 0; i < 600 && s.phase !== 'handOver'; i++) {
      const seat = whoMustAct(s)[0];
      const pl = s.players[seat]; const bot = pl.bot; pl.bot = bot ?? 'easy';
      const c = chooseAction(s, seat, r); r = c.rng; pl.bot = bot;
      const next = apply(s, c.action);
      steps.push({ action: c.action, prev: s, next, sounds: soundFor(s, next) });
      s = next;
    }
  }
  return steps;
}
const steps = playHands([1, 2, 3, 4, 5, 6]);

test('discards clack, claims thunk', () => {
  for (const { action, sounds } of steps) {
    if (action.type === 'discard') assert.ok(sounds.includes('discard'));
    if (['pung', 'chow', 'kong', 'concealedKong', 'addKong'].includes(action.type)) assert.ok(sounds.includes('meld'), action.type);
    if (action.type === 'pass') assert.ok(!sounds.includes('discard') && !sounds.includes('meld'));
  }
});

test('a win plays win when I win, lose when someone else does; wall running out plays drawn', () => {
  const ends = steps.filter(x => x.next.phase === 'handOver');
  assert.ok(ends.length >= 6);
  for (const { next, sounds } of ends) {
    const w = next.result.winner;
    assert.ok(sounds.includes(w === null ? 'drawn' : w === 0 ? 'win' : 'lose'), JSON.stringify(sounds));
  }
});

test('alert when I am offered a claim, not for others', () => {
  const offered = steps.filter(x => x.next.phase === 'claim' && whoMustAct(x.next).includes(0) && !(x.prev.phase === 'claim' && whoMustAct(x.prev).includes(0)));
  assert.ok(offered.length > 0);
  for (const x of offered) assert.ok(x.sounds.includes('alert'));
  const quiet = steps.filter(x => x.next.phase === 'claim' && !whoMustAct(x.next).includes(0));
  for (const x of quiet) assert.ok(!x.sounds.includes('alert'));
});

test('no sound for undo (log got shorter) or no change', () => {
  const { prev, next } = steps[10];
  assert.deepEqual(soundFor(next, prev), []);
  assert.deepEqual(soundFor(prev, prev), []);
});
