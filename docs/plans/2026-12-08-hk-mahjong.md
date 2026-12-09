# HK Mahjong Trainer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A free offline PWA for learning Hong Kong mahjong solo against 3 bots, with help, coach, danger meter, undo (Practice), stats, match scoring and a chess.com-style end-of-hand review.

**Architecture:** Pure, DOM-free logic (`core/`, `rules/hk/`, `engine/`, `bots/`, `store/`) driven by `apply(state, action) → state` with a seeded RNG, so a game replays exactly from seed + action log. Rules live behind a ruleset object (`rules/hk/index.js`). A thin DOM UI (`ui/`) renders state and submits actions.

**Tech Stack:** Plain HTML/CSS/JS ES modules, SVG, `localStorage`, service worker. Tests: `node --test` (Node 24). No dependencies.

**Spec:** `docs/design.md` (read it; rules, fan table and payouts are copied from it below where tasks need exact values).

## Global Constraints

- No frameworks, no npm dependencies, no build step. `package.json` exists only for `"type": "module"` and `"test": "node --test"`.
- Logic files must not touch `document`/`window`; only `js/ui/` and `js/main.js` may.
- No network use during play. Works offline after first load.
- Tiles are our own SVG drawings in the traditional style; no images copied from the reference app.
- Defaults: minimum fan 3 (setting 0–3), fan cap 10 (setting 8/10/13), discarder pays all (setting: pays half), match length East round (setting: full four rounds).
- Practice mode: undo + open hands allowed. Real mode: neither; only Real hands count toward stats.
- Coaching text never calls a deal-in "wrong"; only certain facts are "Mistake"/"Missed win".
- Portrait phone layout first; must also work on desktop.

## Shared definitions (every task uses these)

**Tile kinds** are 2-char strings: `m1–m9` Characters 萬, `p1–p9` Dots 筒, `s1–s9` Bamboo 索, winds `we ws ww wn`, dragons `dr dg dw` (紅中 發財 白板), flowers `f1–f4` (梅蘭菊竹) and seasons `f5–f8` (春夏秋冬); bonus tile `fN` belongs to seat wind `(N-1)%4` (0=E,1=S,2=W,3=N). 34 non-bonus kinds, index order as listed.

**Seats** are fixed screen positions: 0 bottom (human), 1 right, 2 top, 3 left. Turn order is `(seat+1)%4`. Each seat has `wind` 0–3 (E,S,W,N).

**Meld:** `{type: 'chow'|'pung'|'kong', tiles: Kind[], concealed: boolean, from: seat|null}`.

**Action:** plain object with `seat` and `type` ∈ `discard{tile}`, `pass`, `chow{tiles}` (the two from hand), `pung`, `kong` (exposed from discard), `win`, `concealedKong{tile}`, `addKong{tile}`, `selfWin`, `nextHand`.

**State** (plain JSON): `{version:1, seed, rng, settings, mode:'practice'|'real', ruleset:'hk', players:[{name, bot:null|'easy'|'normal'|'hard', wind, hand:Kind[], melds:Meld[], bonus:Kind[], discards:Kind[], score}], dealer, prevailing, handNo, dice:[[a,b]×4], wall:Kind[], dead:Kind[], turn, phase:'discard'|'claim'|'handOver'|'matchOver', drawn:Kind|null, lastDiscard:{seat,tile}|null, claim:{options:{[seat]:Action[]}, responses:{[seat]:Action}}|null, flags:{afterKong, robbable, firstGoAround}, result:null|HandResult, log:Action[]}`.

**HandResult:** `{winner:seat|null, from:seat|null, selfDrawn, score:{fan, limit, patterns:[{id,fan}], replaced:[{id,by}]}, deltas:[n,n,n,n]}`.

## Review Focus

1. A bonus tile or kong whose replacement is itself a bonus tile, or arrives when the live wall is empty → chain replacements; an empty wall ends the hand as a draw, never crashes.
2. The claim window must wait for the human while bots answer instantly; two players able to win on one discard → only the first in turn order after the discarder wins.
3. Undo after bots have acted, or right after a new hand starts → returns to the human's previous decision (Practice only); Real mode rejects undo.
4. Reloading mid claim-window restores the same prompt; a corrupt or older-version save starts a fresh match without crashing.
5. Hands that decompose several ways (e.g. `m1×3 m2×3 m3×3`) → scoring uses the highest-fan decomposition.

---

### Task 1: Project setup, tiles, RNG

**Files:**
- Create: `package.json`, `.gitignore`, `js/core/tiles.js`, `js/core/rng.js`
- Test: `test/tiles.test.js`, `test/rng.test.js`

**Interfaces:**
- Produces: `KINDS: Kind[34]`, `BONUS: Kind[8]`, `idx(kind)→0..33`, `toCounts(tiles)→number[34]` (ignores bonus), `fromCounts(counts)→Kind[]`, `sortTiles(tiles)→Kind[]`, `suit(kind)→'m'|'p'|'s'|'w'|'d'|'f'`, `num(kind)→1..9|null`, `isHonor(kind)`, `isTerminal(kind)`, `isBonus(kind)`, `tileName(kind)→{en, zh}`, `fullSet()→Kind[144]`.
- Produces: `nextRandom(rngState:number)→{value:[0,1), rng:number}` (mulberry32), `shuffle(arr, rngState)→{arr, rng}` (Fisher–Yates, non-mutating).

- [ ] **Step 1:** `git init`; write `package.json` `{"name":"hk-mahjong","private":true,"type":"module","scripts":{"test":"node --test"}}`; commit with design doc and `docs/reference/`.
- [ ] **Step 2: Failing tests**
```js
assert.equal(fullSet().length, 144);
assert.equal(toCounts(fullSet()).reduce((a,b)=>a+b), 136);
assert.deepEqual(sortTiles(['dr','m2','we','p1','m1']), ['m1','m2','p1','we','dr']);
assert.deepEqual(tileName('m7'), {en:'7 Characters', zh:'七萬'});
assert.deepEqual(tileName('dg'), {en:'Green Dragon', zh:'發'});
assert.deepEqual(tileName('f5'), {en:'Spring (Season 1)', zh:'春'});
assert.ok(isTerminal('s9') && !isTerminal('we') && isHonor('we'));
// rng
const a = nextRandom(42), b = nextRandom(42); assert.equal(a.value, b.value);
assert.notEqual(shuffle([...fullSet()], 1).arr.join(), shuffle([...fullSet()], 2).arr.join());
```
- [ ] **Step 3:** Run `npm test` → FAIL (modules missing).
- [ ] **Step 4:** Implement both files.
- [ ] **Step 5:** `npm test` → PASS. Commit `feat: tiles and seeded rng`.

---

### Task 2: HK hand decomposition

**Files:** Create `js/rules/hk/decompose.js`; Test `test/hk-decompose.test.js`

**Interfaces:**
- Consumes: Task 1 tile helpers.
- Produces: `decompositions(counts:number[34])→Array<{pair:Kind, sets:Array<{type:'chow'|'pung', tiles:Kind[]}>}>` (all distinct ways the concealed tiles form n sets + 1 pair; `[]` if none); `isThirteenOrphans(counts)→boolean`; `isNineGates(counts)→boolean` (14 tiles of one suit containing 1112345678999).

- [ ] **Step 1: Failing tests**
```js
const c = t => toCounts(t);
assert.equal(decompositions(c(['m1','m1','m1','m2','m2','m2','m3','m3','m3','p4','p5','p6','s9','s9'])).length, 2); // pungs vs chows
assert.equal(decompositions(c(['m1','m2','m4','p1','p1'])).length, 0);
assert.equal(decompositions(c(['dr','dr'])).length, 1); // 4 melds exposed, pair only
assert.ok(isThirteenOrphans(c(['m1','m9','p1','p9','s1','s9','we','ws','ww','wn','dr','dg','dw','m1'])));
assert.ok(isNineGates(c(['p1','p1','p1','p2','p3','p4','p5','p6','p7','p8','p9','p9','p9','p5'])));
```
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement: recursive over counts — pick pair, then from the lowest nonzero index take pung or (suited, ≤7) chow.
- [ ] **Step 4:** Run → PASS. Commit `feat(hk): hand decomposition`.

---

### Task 3: HK fan scoring and pattern catalog

**Files:** Create `js/rules/hk/patterns.js` (catalog data), `js/rules/hk/score.js`; Test `test/hk-score.test.js`

**Interfaces:**
- Consumes: Task 2.
- Produces: `CATALOG: Array<{id, en, zh, fan:number|'limit', desc, tags:string[], replaces:string[], example:Kind[][]}>` (groups of tiles for the reference screen); `scoreHand(ctx)→{fan, limit:boolean, patterns:[{id,fan}], replaced:[{id,by}]}|null` (null if not a winning hand), where `ctx = {hand:Kind[] (concealed incl. winning tile), melds:Meld[], bonus:Kind[], winTile, selfDrawn, seatWind, prevailing, cap, flags:{lastTile, robbedKong, kongReplacement, kongOnKong, heavenly, earthly}}`; `canWin(ctx, minFan)→boolean`.

Fan values and replacements, exactly from the spec: limit — `thirteenOrphans, greatWinds, allHonours, nineGates, fourConcealedPungs` (all four pungs concealed: self-drawn, or the discard completed the pair), `allTerminals, allKongs, heavenly, earthly, eightFlowers`; 8 — `greatDragons, kongOnKong`; 7 `fullFlush`; 6 `smallWinds`; 5 `smallDragons`; 3 `allPungs, halfFlush, sevenFlowers`; 2 `kongReplacement` (replaces `selfDrawn`), `flowerSet`/`seasonSet` (each replaces own flower/season of that set); 1 `commonHand, mixedTerminals, dragonPung` (each), `seatWind, prevailingWind, selfDrawn, concealed, noFlowers, ownFlower, ownSeason, lastTile, robbedKong`. `fullFlush` replaces `halfFlush`; `greatDragons`/`smallDragons` replace `dragonPung`; `smallWinds` replaces `seatWind`/`prevailingWind`. A limit hand scores `cap`. Otherwise sum, capped at `cap`. `concealed` and `selfDrawn` stack. Score every decomposition, return the highest.

- [ ] **Step 1: Failing tests**
```js
const base = {melds:[], bonus:[], selfDrawn:false, seatWind:0, prevailing:0, cap:10, flags:{}};
// all pungs + half flush + red dragon + concealed, wrong-seat flower
let r = scoreHand({...base, hand:['m1','m1','m1','m5','m5','m5','m9','m9','m9','dr','dr','dr','ww','ww'], winTile:'m9', bonus:['f2']});
assert.equal(r.fan, 8);
assert.deepEqual(r.patterns.map(p=>p.id).sort(), ['allPungs','concealed','dragonPung','halfFlush']);
// full flush replaces half flush, capped at 10
r = scoreHand({...base, hand:['s1','s2','s3','s4','s5','s6','s7','s8','s9','s2','s2','s2','s5','s5'], winTile:'s5', selfDrawn:true});
assert.equal(r.fan, 10); assert.deepEqual(r.replaced, [{id:'halfFlush', by:'fullFlush'}]);
// ambiguous: chows reading wins
r = scoreHand({...base, hand:['m1','m1','m1','m2','m2','m2','m3','m3','m3','p4','p5','p6','s9','s9'], winTile:'p6', bonus:['f1']});
assert.ok(r.patterns.some(p=>p.id==='commonHand'));
// limit respects cap
const orphans = ['m1','m9','p1','p9','s1','s9','we','ws','ww','wn','dr','dg','dw','m1'];
assert.equal(scoreHand({...base, hand:orphans, winTile:'m1'}).fan, 10);
assert.equal(scoreHand({...base, hand:orphans, winTile:'m1', cap:13}).fan, 13);
// minimum fan
const chicken = {...base, hand:['m1','m2','m3','p1','p1','p1','s4','s5','s6','s7','s8','s9','we','we'], winTile:'s9', bonus:['f3'], melds:[]};
assert.equal(canWin({...chicken, melds:[{type:'pung',tiles:['p1','p1','p1'],concealed:false,from:1}], hand:chicken.hand.slice(0,3).concat(chicken.hand.slice(6))}, 3), false);
assert.equal(scoreHand({...base, hand:['m1','m2'], winTile:'m2'}), null);
```
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement catalog (with `example` hands and `desc` text for every pattern) and `scoreHand`.
- [ ] **Step 4:** Run → PASS. Commit `feat(hk): fan scoring`.

---

### Task 4: HK payouts and ruleset object

**Files:** Create `js/rules/hk/payout.js`, `js/rules/hk/index.js`; Test `test/hk-payout.test.js`

**Interfaces:**
- Produces: `basePoints(fan)→number` with table `0:1,1:2,2:4,3:8,4:16,5:24,6:32,7:48,8:64,9:96,10:128,11:192,12:256,13:384`; `payout({winner, from, selfDrawn, fan, discardRule:'all'|'half', liable:seat|null})→number[4]` (sums to 0). Self-drawn: each pays 2P (or liable pays 6P). Discard 'all': discarder pays 4P. Discard 'half': discarder 2P, others P each.
- Produces: `hk` ruleset object: `{id:'hk', tiles: fullSet, deadWall:16, handSize:13, isBonus, decompositions, scoreHand, canWin, payout, catalog:CATALOG, claimsFor(state, seat, tile)→Action[]}`. `claimsFor` returns legal `win/kong/pung/chow` actions (chow only if `seat === (discarder+1)%4`; each distinct chow option separately) plus `pass`.

- [ ] **Step 1: Failing tests**
```js
assert.deepEqual(payout({winner:0, from:null, selfDrawn:true, fan:4, discardRule:'all'}), [96,-32,-32,-32]);
assert.deepEqual(payout({winner:0, from:2, selfDrawn:false, fan:4, discardRule:'all'}), [64,0,-64,0]);
assert.deepEqual(payout({winner:0, from:2, selfDrawn:false, fan:4, discardRule:'half'}), [64,-16,-32,-16]);
assert.deepEqual(payout({winner:1, from:null, selfDrawn:true, fan:3, discardRule:'all', liable:3}), [0,48,0,-48]);
// claimsFor: chow only from previous seat
```
plus a `claimsFor` test: a state where seat 1 holds `m2 m3` and seat 0 discards `m4` → seat 1 gets a chow option; seat 2 with `m2 m3` gets none.
- [ ] **Step 2–4:** FAIL → implement → PASS. Commit `feat(hk): payouts and ruleset`.

---

### Task 5: Game core — setup, deal, draw, discard

**Files:** Create `js/core/game.js`; Test `test/game-setup.test.js`

**Interfaces:**
- Consumes: `hk` ruleset, rng.
- Produces: `newMatch({seed, mode, settings, names:string[4], bots:(null|'easy'|'normal'|'hard')[4]})→State` (rolls two dice per seat into `state.dice`, highest total is East — re-roll ties — winds assigned counter-clockwise from East, then deals hand 1); `apply(state, action)→State` (pure: `structuredClone` first; throws `Error('illegal action')` for anything not in `legalActions`); `legalActions(state, seat)→Action[]`; `whoMustAct(state)→seat[]`.
- Behaviour in this task: shuffle 144, live wall = first 128, dead = last 16; deal 13 each (dealer then draws the 14th); bonus tiles go to `bonus` and are replaced from the end of `dead`, and `dead` is topped up from the end of `wall` (chained); `discard` moves the tile to `discards`, opens a claim window if anyone has a claim, else the next seat draws; empty live wall when a draw is needed → `phase:'handOver'`, `result.winner:null`.

- [ ] **Step 1: Failing tests**
```js
const s = newMatch({seed:7, mode:'practice', settings:DEFAULTS, names:['You','A','B','C'], bots:[null,'easy','easy','easy']});
assert.equal(s.players.map(p=>p.wind).filter(w=>w===0).length, 1);
const tileCount = st => st.wall.length + st.dead.length + st.players.reduce((n,p)=>n+p.hand.length+p.bonus.length+p.discards.length+p.melds.flatMap(m=>m.tiles).length,0);
assert.equal(tileCount(s), 144);
assert.equal(s.players[s.dealer].hand.length, 14);
assert.ok(s.players.every(p => p.hand.every(t => !isBonus(t))));
assert.equal(s.dead.length, 16);
assert.deepEqual(newMatch({...same args}), s);           // deterministic
// a dealer discard → next seat has 14 tiles or a claim window is open
// Review Focus 1: rig wall so every replacement is a bonus tile until the wall empties → phase 'handOver', winner null, no throw
```
- [ ] **Step 2–4:** FAIL → implement → PASS. Commit `feat(core): setup, deal, draw, discard`.

---

### Task 6: Game core — claims, kongs, wins, hand end, match end

**Files:** Modify `js/core/game.js`; Test `test/game-claims.test.js`

**Interfaces:**
- Produces (on `apply`): claim window collects one response per seat in `claim.options`; resolves when all have responded: win > pung/kong > chow; several wins → first in turn order after the discarder. Exposed kong/concealed kong/add kong draw a replacement from `dead` (top up from `wall`) and set `flags.afterKong`; `addKong` first opens a robbing window offering only `win` to others. `win`/`selfWin` only legal when `hk.canWin(ctx, settings.minFan)`. Hand end fills `result` (scoring + `payout`, applying 12-tile liability: if the winner self-draws with 4 exposed melds, the player who discarded the tile for the 4th meld is `liable`), adds deltas to `score`, sets `phase:'handOver'`. `nextHand` rotates: dealer stays if dealer won or hand drawn; otherwise passes to `(dealer+1)%4` with winds shifting; when the deal returns to the round's first dealer, `prevailing++`; `phase:'matchOver'` after East round (or after North round when `settings.matchLength==='full'`).

- [ ] **Step 1: Failing tests** (build rigged states by hand)
```js
// pung beats chow
// two seats can win on one discard from seat 0 → seat 1 wins, not seat 3 (Review Focus 2)
// claim window stays open (phase 'claim') until the human responds even after all bots passed
// addKong offers 'win' to a seat waiting on that tile; win marks flags.robbedKong
// win below minFan is not in legalActions
// after a win: deltas sum to 0 and scores updated
// nextHand: non-dealer win → dealer = (dealer+1)%4; drawn hand → dealer unchanged
// 12-tile liability → payout liable seat pays all
```
- [ ] **Step 2–4:** FAIL → implement → PASS. Commit `feat(core): claims, kongs, wins, rotation`.

---

### Task 7: Engine — shanten and useful tiles

**Files:** Create `js/engine/shanten.js`; Test `test/shanten.test.js`

**Interfaces:**
- Produces: `shanten(counts, meldCount, {allowed?:Set<Kind>, shape?:'any'|'pungs'|'chows'})→number` (−1 = complete; 13-orphans considered only when `meldCount===0` and no constraint); tiles outside `allowed` count as dead weight; `usefulTiles(counts, meldCount, visibleCounts, opts)→Array<{tile, left}>` (tiles that lower shanten and how many unseen copies remain).

- [ ] **Step 1: Failing tests**
```js
assert.equal(shanten(toCounts(['m1','m2','m3','p4','p5','p6','s7','s8','s9','we','we','we','dr','dr']), 0), -1);
assert.equal(shanten(toCounts(['m1','m2','m3','p4','p5','p6','s7','s8','s9','we','we','we','dr']), 0), 0);
assert.equal(shanten(toCounts(['m1','m9','p1','p9','s1','s9','we','ws','ww','wn','dr','dg','m5']), 0), 1);
assert.ok(shanten(toCounts(['m1','m2','m3','p4','p5','p6']), 2, {allowed:new Set(['m1','m2','m3','m4','m5','m6','m7','m8','m9'])}) > 0);
assert.deepEqual(usefulTiles(toCounts(['m1','m2','m3','p4','p5','p6','s7','s8','s9','we','we','we','dr']), 0, new Array(34).fill(0)).map(u=>u.tile), ['dr']);
```
- [ ] **Step 2–4:** FAIL → implement (standard recursive set/partial-set count) → PASS. Commit `feat(engine): shanten`.

---

### Task 8: Engine — targets, help, discard ranking, danger

**Files:** Create `js/engine/analysis.js`; Test `test/analysis.test.js`

**Interfaces:**
- Consumes: Tasks 3, 7.
- Produces:
  - `targets(state, seat)→Array<{id, name, fan, tilesAway, need:Kind[]}>`, sorted by tilesAway then fan desc. A target is a catalog pattern (or combo) reachable with fan ≥ `settings.minFan` counting fan already locked in (bonus tiles, scoring melds). Each target maps to `shanten(..., {allowed, shape})`; `tilesAway = shanten+1`; `need` = useful tiles under that constraint. Used by the Help button.
  - `rankDiscards(state, seat)→Array<{tile, tilesAway, useful, bestTarget, danger, value}>` (one entry per distinct tile in hand, best first). `value` combines min target distance (dominant), useful-tile count and target fan; danger subtracts when an opponent looks ready.
  - `danger(state, seat, tile)→0..1`: 0 if all 4 copies are visible or every opponent discarded it after their last claim; higher for tiles near opponents' exposed suits/winds, honours with copies unseen, middle tiles late in the hand.
  - `opponentReadiness(state, seat, opp)→0..1` from exposed melds count, discard flush patterns and turn number.

- [ ] **Step 1: Failing tests**
```js
// a hand one tile from all-pungs+half-flush lists that target first with tilesAway 1 and the right tile in need
// rankDiscards on a hand with one isolated honour among complete sets ranks that honour first
// danger of a tile with 4 copies visible === 0
// danger of a tile the opponent just discarded (and hasn't claimed since) === 0 for that opponent
// with minFan 3, a chicken-shape hand with no fan route is not offered as a target
```
- [ ] **Step 2–4:** FAIL → implement → PASS. Commit `feat(engine): targets, ranking, danger`.

---

### Task 9: Bots and full-game simulation

**Files:** Create `js/bots/bots.js`; Test `test/bots.test.js`

**Interfaces:**
- Produces: `chooseAction(state, seat, rngState)→{action, rng}` using `state.players[seat].bot`:
  - easy: discard picks from the top 3 of `rankDiscards` at random; pungs 50% of the time when offered; always wins when it can; no defence.
  - normal: top of `rankDiscards` with danger weight 0; claims when the claim lowers best-target distance; always wins.
  - hard: normal plus danger weight scaled by max `opponentReadiness`; folds (lowest danger) when an opponent's readiness > 0.7 and own tilesAway ≥ 3.

- [ ] **Step 1: Failing tests**
```js
// simulation: 200 hands, 4 hard bots, seeds 1..200 → no throws; tile count 144 throughout; score sum 0 after each hand; every hand ends
// 50 hands each level: wins(hard) ≥ wins(easy) in a 4-seat mixed table over 400 hands (sanity, not a strict benchmark)
```
- [ ] **Step 2–4:** FAIL → implement → PASS. Commit `feat(bots): easy/normal/hard`.

---

### Task 10: Review and coach

**Files:** Create `js/engine/review.js`; Test `test/review.test.js`

**Interfaces:**
- Produces: `reviewHand(startState, actions)→Array<{index, state, chosen:Action, best:Action, label:'Best'|'Good'|'Inaccuracy'|'Mistake'|'Missed win'|'Risky', reason:string}>` for seat 0's decisions only (replays the log with `apply`, evaluating with what seat 0 could see). `coachCheck(state, action)→null|{label, reason, best}` — same evaluation for one pending human action; returns null for Best/Good.
- Labels: `Missed win` if `selfWin`/`win` was legal and not taken. `Mistake` if chosen discard's min tilesAway is higher than best's with no fan gain. `Inaccuracy` if same distance but useful tiles < 70% of best's. `Risky` if chosen tile's danger ≥ 0.6 and a tile with danger ≤ 0.2 existed whose tilesAway is no worse by more than 1. Otherwise `Best` (equals top choice) or `Good`. Reason strings name tiles with `tileName().en`, e.g. "Discarding 5 Dots kept you 2 tiles from Half Flush; 7 Bamboo kept you 1 away."

- [ ] **Step 1: Failing tests**
```js
// passing on a legal win → 'Missed win'
// discarding a tile from a complete set while an isolated honour exists → 'Mistake' with best = the honour
// choosing the top-ranked discard → 'Best'
// never produces a 'Mistake' label for a deal-in alone (only 'Risky')
```
- [ ] **Step 2–4:** FAIL → implement → PASS. Commit `feat(engine): review and coach`.

---

### Task 11: Store — save/resume, settings, stats, undo

**Files:** Create `js/store/store.js`; Test `test/store.test.js`

**Interfaces:**
- Consumes: `apply`, `newMatch`.
- Produces: `DEFAULTS = {minFan:3, cap:10, discardRule:'all', matchLength:'east', botLevel:'normal', coach:true, danger:false, openHands:false}`; `saveGame(storage, state)`, `loadGame(storage)→State|null` (null on missing/corrupt/`version !== 1`); `loadSettings(storage)`, `saveSettings(storage, s)`; `recordHand(storage, state)` (Real mode only; per hand: `{date, won, fan, dealtIn, mistakes}`); `getStats(storage)→{hands, wins, winRate, avgFan, dealIns, mistakesPerHand, recent:[…last 50]}`; `undo(state)→State` — Practice only (throws in Real): replays `newMatch` + `log` minus everything from seat 0's last decision onward. `storage` is any object with `getItem/setItem` (tests pass a Map-backed stub).

- [ ] **Step 1: Failing tests**
```js
// save → load round-trips deep-equal
// loadGame with '{bad json' or {version:0} → null (Review Focus 4)
// state saved in phase 'claim' reloads with the same claim.options for seat 0 (Review Focus 4)
// undo in practice after seat 0 discard + several bot turns → state equals the one before seat 0's discard (Review Focus 3)
// undo in real mode throws
// recordHand ignores practice games
```
- [ ] **Step 2–4:** FAIL → implement → PASS. Commit `feat(store): save, settings, stats, undo`.

---

### Task 12: SVG tiles

**Files:** Create `js/ui/tiles-svg.js`, `css/tiles.css`, `dev/tiles.html` (gallery of all 42 tiles + back)

**Interfaces:**
- Produces: `tileSvg(kind, {size?:'hand'|'table'|'small'})→string` (SVG markup; cream face, rounded corners, small index label top-right: `7`, `S`, `R`, `G`, `W`, `F1`…), `tileBackSvg()→string`, `tileEl(kind, opts)→HTMLElement` (wraps svg, `data-kind`, `title`/long-press name from `tileName`).
- Art: characters = number glyph in black on top (一…九) + red 萬 below; dots = blue/red/green circle patterns in the traditional layouts for 1–9 (1 Dots a large ornamental medallion); bamboo = green sticks in traditional layouts (1 Bamboo a bird, 5/7/9 with red centre sticks); winds 東南西北 black; 中 red, 發 green, 白 as a blue framed rectangle; flowers/seasons with a coloured flower and the character + number.

- [ ] **Step 1:** Build `dev/tiles.html` gallery; open it in Chrome (claude-in-chrome), screenshot, and compare against `docs/reference/*.png`. Expected: all 42 faces readable at hand size on a 390px-wide viewport, styled like the reference.
- [ ] **Step 2:** Commit `feat(ui): svg tiles`.

---

### Task 13: Table UI and game loop

**Files:** Create `index.html`, `css/app.css`, `js/main.js`, `js/ui/table.js`, `js/ui/dialogs.js`

**Interfaces:**
- Consumes: `newMatch`, `apply`, `legalActions`, `whoMustAct`, `chooseAction`, store.
- Produces: `render(state, uiOpts)` (pure DOM rewrite of `#app`), `runLoop()` in main.js: after each human action, apply bot actions one at a time with a 600 ms delay, save after every action, stop when `whoMustAct` includes seat 0 or the phase is handOver/matchOver.
- Screens: start screen (New Practice game / New Real game / Resume / Settings / Stats / Scoring reference); dice dialog (animated roll per seat, shows who is East); table as in `docs/reference/table.png` (prevailing wind chip, tiles-remaining counter, opponent backs or faces in open-hands mode, seat labels `Name 南 S 🤖 13`, active seat highlighted, discards in each player's area, exposed melds and bonus tiles); "Your hand" tray (tap to select, tap again to discard; drawn tile set slightly apart); claim prompt buttons only for legal actions (Win / Kong / Pung / Chow (choose which) / Pass); status text ("Waiting…", "Your turn"); hand-result dialog with fan breakdown (including replaced patterns "Half Flush → replaced by Full Flush") and point changes; match-over standings.

- [ ] **Step 1:** Implement; serve with `npx --yes http-server -p 8080 -c-1` (or `python -m http.server 8080`) and play a full hand in Chrome on a 390×844 viewport. Expected: no console errors, bots play, claims prompt, a hand reaches the result dialog, reload resumes.
- [ ] **Step 2:** Commit `feat(ui): table and game loop`.

---

### Task 14: Learning UI, modes, settings, stats, reference, review

**Files:** Create `js/ui/panels.js`, `css/panels.css`; Modify `js/ui/table.js`, `js/main.js`

**Interfaces:**
- Consumes: `targets`, `rankDiscards`, `danger`, `coachCheck`, `reviewHand`, `undo`, store stats, `hk.catalog`.
- Produces:
  - **Help** button: panel listing `targets(state,0)` (name, fan, "2 tiles away", needed tiles drawn small).
  - **Coach**: when on, before applying a human action call `coachCheck`; if non-null, show a toast with reason and "Do it anyway / Take it back" (no action applied until chosen).
  - **Danger meter**: when on, tint hand tiles green→red by `danger`.
  - **Undo** button and **open hands** toggle visible only in Practice.
  - **Review** button on the hand-result dialog: step-through list (prev/next), board snapshot at each decision, label chip coloured by label, reason text, "your move" vs "better move" tiles.
  - **Settings** screen for every key in `DEFAULTS`; **Stats** screen from `getStats` (numbers + a simple last-50 win/mistake trend as inline SVG bars); **Scoring reference** screen from `hk.catalog`, grouped by fan, styled like `docs/reference/scoring-reference.png`.
  - Long-press (500 ms) / hover on any tile shows `tileName` (en + zh).

- [ ] **Step 1:** Implement; play-test in Chrome: Practice hand using Help, coach toast, danger tint, undo, open hands, then Review; Real hand where undo/open hands are absent and stats update. Expected: each works, no console errors.
- [ ] **Step 2:** Commit `feat(ui): learning tools, settings, stats, review`.

---

### Task 15: PWA and delivery

**Files:** Create `manifest.webmanifest`, `sw.js`, `icons/icon-192.png`, `icons/icon-512.png` (render from an SVG tile, e.g. 中), `README.md` (how to run locally, deploy to GitHub Pages, install on Android)

**Interfaces:**
- `sw.js`: cache-first for an explicit list of app files with a `CACHE = 'hkmj-v1'` name; bump to update.

- [ ] **Step 1:** Implement; in Chrome DevTools Application tab confirm manifest valid and service worker active; go offline, reload → app still loads.
- [ ] **Step 2:** `npm test` all green. Commit `feat: pwa`.
- [ ] **Step 3:** Ask the user before any GitHub push (needs their GitHub account); then publish to GitHub Pages and give them the link + "Add to Home screen" steps.
