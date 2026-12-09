import { nextRandom, shuffle } from './rng.js';
import { hk } from '../rules/hk/index.js';

const R = hk; // ponytail: single ruleset; pick by state.ruleset when a second one exists

export function newMatch({ seed, mode = 'practice', settings, names, bots }) {
  let rng = seed >>> 0;
  const roll = () => { const r = nextRandom(rng); rng = r.rng; return 1 + Math.floor(r.value * 6); };
  let dice, totals;
  do {
    dice = [0, 1, 2, 3].map(() => [roll(), roll()]);
    totals = dice.map(([a, b]) => a + b);
  } while (totals.filter(t => t === Math.max(...totals)).length > 1);
  const east = totals.indexOf(Math.max(...totals));
  const s = {
    version: 1, seed, rng, settings: { ...settings }, mode, ruleset: R.id, dice,
    players: names.map((name, i) => ({ name, bot: bots[i], wind: (i - east + 4) % 4, hand: [], melds: [], bonus: [], discards: [], score: 0 })),
    dealer: east, firstDealer: east, prevailing: 0, handNo: 0,
    wall: [], dead: [], turn: east, phase: 'discard', drawn: null, lastDiscard: null, claim: null,
    flags: {}, result: null, log: [],
  };
  startHand(s);
  return s;
}

function startHand(s) {
  const sh = shuffle(R.tiles(), s.rng);
  s.rng = sh.rng;
  s.wall = sh.arr.slice(0, sh.arr.length - R.deadWall);
  s.dead = sh.arr.slice(sh.arr.length - R.deadWall);
  for (const p of s.players) Object.assign(p, { hand: [], melds: [], bonus: [], discards: [] });
  Object.assign(s, { turn: s.dealer, phase: 'discard', drawn: null, lastDiscard: null, claim: null, flags: {}, result: null });
  for (let k = 0; k < 4; k++) {
    const p = s.players[(s.dealer + k) % 4];
    p.hand = s.wall.splice(0, R.handSize);
  }
  for (let k = 0; k < 4; k++) {
    const seat = (s.dealer + k) % 4, p = s.players[seat];
    const bonus = p.hand.filter(R.isBonus);
    p.hand = p.hand.filter(t => !R.isBonus(t));
    p.bonus.push(...bonus);
    for (let i = 0; i < bonus.length; i++) if (!replacement(s, seat)) return;
  }
  draw(s, s.dealer);
  s.drawn = null; // dealer's 14th is part of the deal (heavenly hand uses hand only)
}

// Draw one replacement from the dead wall (top up from live wall end), chaining past bonus tiles.
// Returns false when the hand ended as a draw.
function replacement(s, seat) {
  for (;;) {
    if (!s.dead.length) { exhausted(s); return false; }
    const t = s.dead.pop();
    if (s.wall.length) s.dead.unshift(s.wall.pop());
    if (R.isBonus(t)) { s.players[seat].bonus.push(t); continue; }
    s.players[seat].hand.push(t); s.drawn = t; return true;
  }
}

function draw(s, seat) {
  s.turn = seat; s.phase = 'discard';
  if (!s.wall.length) { exhausted(s); return false; }
  const t = s.wall.shift();
  if (R.isBonus(t)) { s.players[seat].bonus.push(t); return replacement(s, seat); }
  s.players[seat].hand.push(t); s.drawn = t; return true;
}

function exhausted(s) {
  s.phase = 'handOver'; s.claim = null;
  s.result = { winner: null, from: null, selfDrawn: false, score: null, deltas: [0, 0, 0, 0] };
}

const removeOne = (arr, t) => { const i = arr.indexOf(t); if (i < 0) throw new Error('tile missing'); arr.splice(i, 1); };
const same = (a, b) => a.seat === b.seat && a.type === b.type && (a.tile ?? null) === (b.tile ?? null) &&
  JSON.stringify(a.tiles ?? null) === JSON.stringify(b.tiles ?? null);

export function legalActions(s, seat) {
  if (s.phase === 'discard' && seat === s.turn) {
    return [...new Set(s.players[seat].hand)].map(tile => ({ seat, type: 'discard', tile }));
  }
  if (s.phase === 'claim' && s.claim.options[seat] && !s.claim.responses[seat]) return s.claim.options[seat];
  return [];
}

export function whoMustAct(s) {
  if (s.phase === 'discard') return [s.turn];
  if (s.phase === 'claim') return Object.keys(s.claim.options).map(Number).filter(k => !s.claim.responses[k]);
  if (s.phase === 'handOver') return [0];
  return [];
}

export function apply(state, action) {
  if (!legalActions(state, action.seat).some(a => same(a, action))) throw new Error('illegal action: ' + JSON.stringify(action));
  const s = structuredClone(state);
  s.log.push(action);
  ({ discard: doDiscard }[action.type])(s, action);
  return s;
}

function doDiscard(s, { seat, tile }) {
  const p = s.players[seat];
  removeOne(p.hand, tile);
  p.discards.push(tile);
  s.lastDiscard = { seat, tile };
  s.drawn = null;
  s.flags = {};
  const options = {};
  for (let k = 1; k < 4; k++) {
    const o = (seat + k) % 4;
    const acts = R.claimsFor(s, o, tile);
    if (acts.length) options[o] = acts;
  }
  if (Object.keys(options).length) { s.phase = 'claim'; s.claim = { options, responses: {} }; return; }
  draw(s, (seat + 1) % 4);
}
