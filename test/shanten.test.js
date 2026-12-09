import test from 'node:test';
import assert from 'node:assert/strict';
import { toCounts as c, KINDS } from '../js/core/tiles.js';
import { shanten, usefulTiles } from '../js/engine/shanten.js';

const M = new Set(KINDS.filter(k => k[0] === 'm'));
test('complete hand is -1', () => assert.equal(shanten(c(['m1','m2','m3','p4','p5','p6','s7','s8','s9','we','we','we','dr','dr']), 0), -1));
test('ready hand is 0', () => assert.equal(shanten(c(['m1','m2','m3','p4','p5','p6','s7','s8','s9','we','we','we','dr']), 0), 0));
test('one away', () => assert.equal(shanten(c(['m1','m2','m3','p4','p5','p6','s7','s8','s1','we','we','we','dr']), 0), 1));
test('thirteen orphans route', () => assert.equal(shanten(c(['m1','m9','p1','p9','s1','s9','we','ws','ww','wn','dr','dg','m5']), 0), 1));
test('melds reduce what is needed', () => assert.equal(shanten(c(['m1','m2','m3','dr']), 3), 0));
test('allowed set makes off-suit tiles dead weight', () => {
  assert.ok(shanten(c(['m1','m2','m3','p4','p5','p6','m7']), 2, { allowed: M }) > shanten(c(['m1','m2','m3','p4','p5','p6','m7']), 2));
});
test('pungs shape ignores chows', () => {
  assert.equal(shanten(c(['m1','m2','m3','p4','p4','p4','s7','s7','s7','we','we','we','dr']), 0, { shape: 'pungs' }), 2);
});
test('useful tiles for a ready hand', () => {
  const u = usefulTiles(c(['m1','m2','m3','p4','p5','p6','s7','s8','s9','we','we','we','dr']), 0, new Array(34).fill(0));
  assert.deepEqual(u, [{ tile: 'dr', left: 3 }]);
});
test('fast enough for bots', () => {
  const t0 = Date.now();
  for (let i = 0; i < 200; i++) shanten(c(['m1','m2','m3','m4','m5','m6','m7','p2','p3','p4','p5','s5','s6','s7']), 0);
  assert.ok(Date.now() - t0 < 1000);
});
