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
    init: { seed, mode, settings: { ...settings }, names: [...names], bots: [...bots] },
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

const noMelds = s => s.players.every(p => !p.melds.length);

function selfWinContext(s, seat) {
  const p = s.players[seat];
  const heavenly = seat === s.dealer && !p.discards.length && noMelds(s);
  const flags = {
    kongReplacement: !!s.flags.afterKong && !s.flags.kongOnKong, kongOnKong: !!s.flags.kongOnKong,
    lastTile: !s.wall.length && !s.flags.afterKong, heavenly,
  };
  return R.winContext(s, seat, s.drawn ?? p.hand[p.hand.length - 1], { selfDrawn: true, flags });
}

export function legalActions(s, seat) {
  if (s.phase === 'discard' && seat === s.turn) {
    const p = s.players[seat];
    const acts = [...new Set(p.hand)].map(tile => ({ seat, type: 'discard', tile }));
    const heavenly = seat === s.dealer && !p.discards.length && noMelds(s);
    if ((s.drawn || heavenly) && R.canWin(selfWinContext(s, seat), s.settings.minFan)) acts.unshift({ seat, type: 'selfWin' });
    if (s.dead.length) {
      for (const t of new Set(p.hand)) {
        if (p.hand.filter(x => x === t).length === 4) acts.push({ seat, type: 'concealedKong', tile: t });
        if (p.melds.some(m => m.type === 'pung' && m.tiles[0] === t)) acts.push({ seat, type: 'addKong', tile: t });
      }
    }
    return acts;
  }
  if (s.phase === 'claim' && s.claim.options[seat] && !s.claim.responses[seat]) return s.claim.options[seat];
  if (s.phase === 'handOver' && seat === 0) return [{ seat, type: 'nextHand' }];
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
  const fn = { discard: doDiscard, selfWin: doSelfWin, concealedKong: doConcealedKong, addKong: doAddKong, nextHand: doNextHand }[action.type] ?? doClaim;
  fn(s, action);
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

function doClaim(s, action) {
  s.claim.responses[action.seat] = action;
  if (whoMustAct(s).length) return;
  const { responses, rob } = s.claim;
  const from = s.lastDiscard.seat, tile = s.lastDiscard.tile;
  const resp = Object.values(responses);
  const wins = resp.filter(a => a.type === 'win').sort((a, b) => (a.seat - from + 4) % 4 - (b.seat - from + 4) % 4);
  s.claim = null;
  if (wins.length) {
    const w = wins[0].seat;
    const dealerP = s.players[s.dealer];
    const flags = {
      robbedKong: !!rob, lastTile: !s.wall.length,
      earthly: from === s.dealer && dealerP.discards.length === 1 && !s.players[w].discards.length && noMelds(s),
    };
    const ctx = R.winContext(s, w, tile, { flags });
    if (rob) removeOne(s.players[from].hand, tile); else s.players[from].discards.pop();
    s.players[w].hand.push(tile);
    return finishWin(s, w, from, ctx);
  }
  if (rob) return completeAddKong(s, from, tile);
  const take = resp.find(a => a.type === 'kong' || a.type === 'pung') ?? resp.find(a => a.type === 'chow');
  if (!take) return draw(s, (from + 1) % 4);
  const p = s.players[take.seat];
  s.players[from].discards.pop();
  const own = take.type === 'chow' ? take.tiles : Array(take.type === 'kong' ? 3 : 2).fill(tile);
  own.forEach(t => removeOne(p.hand, t));
  const tiles = take.type === 'chow' ? [...take.tiles, tile].sort() : [...own, tile];
  p.melds.push({ type: take.type, tiles, concealed: false, from });
  Object.assign(s, { turn: take.seat, phase: 'discard', drawn: null, flags: {} });
  if (take.type === 'kong') { s.flags.afterKong = true; replacement(s, take.seat); }
}

function doSelfWin(s, { seat }) {
  finishWin(s, seat, null, selfWinContext(s, seat));
}

function finishWin(s, winner, from, ctx) {
  const score = R.scoreHand(ctx);
  const selfDrawn = from === null;
  const exposed = s.players[winner].melds.filter(m => !m.concealed);
  const liable = selfDrawn && exposed.length === 4 && exposed[3].from !== null ? exposed[3].from : null;
  const deltas = R.payout({ winner, from, selfDrawn, fan: score.fan, discardRule: s.settings.discardRule, liable });
  s.players.forEach((p, i) => { p.score += deltas[i]; });
  Object.assign(s, { phase: 'handOver', claim: null, result: { winner, from, selfDrawn, liable, score, deltas } });
}

function doConcealedKong(s, { seat, tile }) {
  const p = s.players[seat];
  for (let i = 0; i < 4; i++) removeOne(p.hand, tile);
  p.melds.push({ type: 'kong', tiles: [tile, tile, tile, tile], concealed: true, from: null });
  kongReplacement(s, seat);
}

function kongReplacement(s, seat) {
  const again = !!s.flags.afterKong;
  s.flags = { afterKong: true, kongOnKong: again };
  replacement(s, seat);
}

function doAddKong(s, { seat, tile }) {
  s.lastDiscard = { seat, tile };
  s.flags = { ...s.flags, robbable: true };
  const options = {};
  for (let k = 1; k < 4; k++) {
    const o = (seat + k) % 4;
    const acts = R.claimsFor(s, o, tile);
    if (acts.length) options[o] = acts;
  }
  delete s.flags.robbable;
  if (Object.keys(options).length) { s.phase = 'claim'; s.claim = { options, responses: {}, rob: true }; return; }
  completeAddKong(s, seat, tile);
}

function completeAddKong(s, seat, tile) {
  const p = s.players[seat];
  removeOne(p.hand, tile);
  const m = p.melds.find(m => m.type === 'pung' && m.tiles[0] === tile);
  m.type = 'kong'; m.tiles.push(tile);
  s.turn = seat; s.phase = 'discard';
  kongReplacement(s, seat);
}

function doNextHand(s) {
  const { winner } = s.result;
  if (winner !== null && winner !== s.dealer) {
    s.dealer = (s.dealer + 1) % 4;
    if (s.dealer === s.firstDealer) s.prevailing++;
  }
  if (s.prevailing > (s.settings.matchLength === 'full' ? 3 : 0)) { s.phase = 'matchOver'; return; }
  s.players.forEach((p, i) => { p.wind = (i - s.dealer + 4) % 4; });
  s.handNo++;
  startHand(s);
}

// Rebuild a match from its start parameters and action log.
export function replay(init, actions) {
  return actions.reduce(apply, newMatch(init));
}
