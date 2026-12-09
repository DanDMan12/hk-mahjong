import test from 'node:test';
import assert from 'node:assert/strict';
import { toCounts as c } from '../js/core/tiles.js';
import { decompositions, isThirteenOrphans, isNineGates } from '../js/rules/hk/decompose.js';

test('ambiguous hand decomposes two ways (pungs vs chows)', () => {
  assert.equal(decompositions(c(['m1','m1','m1','m2','m2','m2','m3','m3','m3','p4','p5','p6','s9','s9'])).length, 2);
});
test('non-winning tiles give no decomposition', () => {
  assert.equal(decompositions(c(['m1','m2','m4','p1','p1'])).length, 0);
});
test('pair alone (4 melds exposed)', () => {
  const d = decompositions(c(['dr','dr']));
  assert.equal(d.length, 1);
  assert.deepEqual(d[0], { pair: 'dr', sets: [] });
});
test('honours never form chows', () => {
  assert.equal(decompositions(c(['we','ws','ww','dr','dr'])).length, 0);
});
test('thirteen orphans', () => {
  assert.ok(isThirteenOrphans(c(['m1','m9','p1','p9','s1','s9','we','ws','ww','wn','dr','dg','dw','m1'])));
  assert.ok(!isThirteenOrphans(c(['m1','m9','p1','p9','s1','s9','we','ws','ww','wn','dr','dg','m2','m1'])));
});
test('nine gates', () => {
  assert.ok(isNineGates(c(['p1','p1','p1','p2','p3','p4','p5','p6','p7','p8','p9','p9','p9','p5'])));
  assert.ok(!isNineGates(c(['p1','p1','p2','p2','p3','p4','p5','p6','p7','p8','p9','p9','p9','p5'])));
});
