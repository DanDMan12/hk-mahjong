import test from 'node:test';
import assert from 'node:assert/strict';
import { scoreHand, canWin } from '../js/rules/hk/score.js';
import { CATALOG } from '../js/rules/hk/patterns.js';

const base = { melds: [], bonus: [], selfDrawn: false, seatWind: 0, prevailing: 0, cap: 10, flags: {} };
const ids = r => r.patterns.map(p => p.id).sort();

test('all pungs + half flush + red dragon + concealed = 8', () => {
  const r = scoreHand({ ...base, hand: ['m1','m1','m1','m5','m5','m5','m9','m9','m9','dr','dr','dr','ww','ww'], winTile: 'm9', bonus: ['f2'] });
  assert.equal(r.fan, 8);
  assert.deepEqual(ids(r), ['allPungs', 'concealed', 'dragonPung', 'halfFlush']);
});

test('full flush replaces half flush and total is capped', () => {
  const r = scoreHand({ ...base, hand: ['s1','s2','s3','s4','s5','s6','s7','s8','s9','s2','s2','s2','s5','s5'], winTile: 's5', selfDrawn: true });
  assert.equal(r.fan, 10);
  assert.deepEqual(r.replaced, [{ id: 'halfFlush', by: 'fullFlush' }]);
});

test('ambiguous hand uses the higher-scoring (chows) reading', () => {
  const r = scoreHand({ ...base, hand: ['m1','m1','m1','m2','m2','m2','m3','m3','m3','p4','p5','p6','s9','s9'], winTile: 'p6', bonus: ['f1'] });
  assert.ok(ids(r).includes('commonHand'));
  assert.equal(r.fan, 3);
});

test('limit hand scores the cap', () => {
  const orphans = ['m1','m9','p1','p9','s1','s9','we','ws','ww','wn','dr','dg','dw','m1'];
  assert.equal(scoreHand({ ...base, hand: orphans, winTile: 'm1' }).fan, 10);
  const r = scoreHand({ ...base, hand: orphans, winTile: 'm1', cap: 13 });
  assert.equal(r.fan, 13);
  assert.ok(r.limit);
});

test('dragons: small three dragons replaces individual dragon pungs', () => {
  const r = scoreHand({ ...base, hand: ['dr','dr','dr','dg','dg','dg','dw','dw','m1','m2','m3','p5','p5','p5'], winTile: 'm3' });
  assert.ok(ids(r).includes('smallDragons'));
  assert.ok(!ids(r).includes('dragonPung'));
  assert.ok(r.replaced.some(x => x.id === 'dragonPung' && x.by === 'smallDragons'));
});

test('exposed melds: seat wind pung counts, hand not concealed', () => {
  const r = scoreHand({ ...base, seatWind: 1, hand: ['m1','m2','m3','p4','p5','p6','s7','s8','s9','s5','s5'], winTile: 's9',
    melds: [{ type: 'pung', tiles: ['ws','ws','ws'], concealed: false, from: 2 }] });
  assert.deepEqual(ids(r), ['noFlowers', 'seatWind']);
});

test('four concealed pungs only when self-drawn or winning on the pair', () => {
  const hand = ['m1','m1','m1','m5','m5','m5','p9','p9','p9','s3','s3','s3','we','we'];
  assert.ok(scoreHand({ ...base, hand, winTile: 'we' }).limit);
  assert.ok(!scoreHand({ ...base, hand, winTile: 's3' }).limit);
  assert.ok(scoreHand({ ...base, hand, winTile: 's3', selfDrawn: true }).limit);
});

test('kong replacement replaces self-drawn', () => {
  const r = scoreHand({ ...base, hand: ['m1','m2','m3','p4','p5','p6','s7','s8','s9','s5','s5'], winTile: 's5', selfDrawn: true,
    melds: [{ type: 'kong', tiles: ['p1','p1','p1','p1'], concealed: true, from: null }], flags: { kongReplacement: true } });
  assert.ok(ids(r).includes('kongReplacement') && !ids(r).includes('selfDrawn'));
});

test('minimum fan', () => {
  const ctx = { ...base, hand: ['m1','m2','m3','s4','s5','s6','s7','s8','s9','we','we'], winTile: 's9', bonus: ['f3'],
    melds: [{ type: 'pung', tiles: ['p1','p1','p1'], concealed: false, from: 1 }] };
  assert.equal(scoreHand(ctx).fan, 0);
  assert.equal(canWin(ctx, 3), false);
  assert.equal(canWin(ctx, 0), true);
});

test('non-winning hand returns null', () => {
  assert.equal(scoreHand({ ...base, hand: ['m1','m2'], winTile: 'm2' }), null);
});

test('every catalog entry has text and a usable example', () => {
  for (const p of CATALOG) {
    assert.ok(p.en && p.zh && p.desc, p.id);
    if (p.example) assert.ok(p.example.flat().length >= 3, p.id);
  }
});
