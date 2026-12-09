import test from 'node:test';
import assert from 'node:assert/strict';
import { targets, rankDiscards, danger, opponentReadiness } from '../js/engine/analysis.js';
import { match } from './helpers.js';

function at(hand, { melds = [], bonus = ['f2'], minFan = 3, discards = {}, others = {} } = {}) {
  const s = match(4);
  s.settings.minFan = minFan;
  s.players.forEach((p, i) => { p.melds = others[i]?.melds ?? []; p.discards = discards[i] ?? []; p.bonus = []; });
  Object.assign(s.players[0], { hand, melds, bonus, wind: 0 });
  s.turn = 0; s.phase = 'discard';
  return s;
}

test('help lists the closest high-fan target first', () => {
  const t = targets(at(['m1','m1','m1','m5','m5','m5','m9','m9','m9','dr','dr','dr','ww']), 0);
  assert.equal(t[0].id, 'halfFlush+allPungs');
  assert.equal(t[0].tilesAway, 1);
  assert.ok(t[0].need.includes('ww'));
  assert.ok(t[0].fan >= 6);
});

test('every target meets the minimum fan', () => {
  const s = at(['m1','m2','m3','p4','p5','s6','s7','s8','we','dg','p9'], { melds: [{ type: 'chow', tiles: ['s1','s2','s3'], concealed: false, from: 3 }] });
  for (const t of targets(s, 0)) assert.ok(t.fan >= 3, t.id);
});

test('discard ranking puts the isolated honour first', () => {
  const r = rankDiscards(at(['m1','m2','m3','p4','p5','p6','s7','s8','s9','m5','m5','m6','m7','dg']), 0);
  assert.equal(r[0].tile, 'dg');
  assert.equal(r[0].tilesAway, 1);
});

test('danger is 0 when all copies are visible', () => {
  const s = at(['p5','m1'], { discards: { 1: ['p5','p5'], 2: ['p5'] }, others: { 1: { melds: [{ type: 'pung', tiles: ['s1','s1','s1'], concealed: false, from: 2 }] } } });
  assert.equal(danger(s, 0, 'p5'), 0);
});

test('danger is 0 against an opponent who discarded that tile', () => {
  const m = t => ({ type: 'pung', tiles: [t, t, t], concealed: false, from: 2 });
  const s = at(['p5','m1'], { discards: { 1: ['p5'] }, others: { 1: { melds: [m('s1'), m('s4'), m('s7')] } } });
  assert.ok(opponentReadiness(s, 0, 1) > 0.5);
  assert.equal(danger(s, 0, 'p5'), 0);
  assert.ok(danger(s, 0, 's5') > 0.5);
});

test('example hand keeps your tiles and marks the ones you still need', async () => {
  const { exampleHand } = await import('../js/engine/analysis.js');
  const s = at(['m1','m1','m1','m5','m5','m5','m9','m9','m9','dr','dr','dr','ww']);
  const ex = exampleHand(s, 0, targets(s, 0)[0].name);
  const flat = ex.flat();
  assert.equal(flat.length, 14);
  assert.equal(flat.filter(t => t.have).length, 13);       // everything you hold is used
  assert.deepEqual(flat.filter(t => !t.have).map(t => t.k), ['ww']); // one more West for the pair
  for (const t of targets(s, 0)) {
    const e = exampleHand(s, 0, t.name);
    assert.ok(e && e.flat().length >= 14, t.name);
  }
});

test('help shows where the fan come from and warns when the minimum is fragile', () => {
  // all-chow hand, no flowers, concealed: 1 Common Hand + 1 No Flowers + 1 Concealed = 3
  const s = at(['m1','m2','m3','m4','m5','m6','p2','p3','p4','s6','s7','s8','p9'], { bonus: [] });
  const t = targets(s, 0).find(x => x.id === 'commonHand');
  assert.deepEqual(t.parts, [['Common Hand', 1], ['No Flowers', 1], ['Concealed', 1]]);
  assert.equal(t.fan, 3);
  assert.ok(t.keepConcealed && t.noFlowersNeeded && !t.selfDrawOnly);
});

test('coach throws a worthless wind before your double-value wind', () => {
  // you are East in an East round: East is worth 2 fan as a pung, North is worth nothing
  const s = at(['m8','m8','p5','p8','s1','s4','s5','s5','s7','we','wn','dg','dg','dw'], { bonus: [] });
  s.prevailing = 0;
  const order = rankDiscards(s, 0).map(r => r.tile);
  assert.ok(order.indexOf('wn') < order.indexOf('we'), order.join());
});
