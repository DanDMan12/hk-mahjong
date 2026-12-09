# Hong Kong Mahjong Trainer — Design

Date: 2026-12-08

Reference screenshots: `docs/reference/table.png` (game table) and `docs/reference/scoring-reference.png` (scoring reference screen).

## Intent

A free, no-paywall mahjong game for learning Hong Kong mahjong, playable on Android and desktop. For the user only (maybe friends later); never published to a store. The user is a beginner. The point is learning: the game must explain fan, show what hands are reachable, and review mistakes afterwards (like chess.com's game review). Playing against bots is the vehicle, not the goal.

Ruleset: the Hong Kong home/parlour rules most commonly played in Hong Kong and in Canada's Cantonese communities (researched 2026-12-08: zh/en Wikipedia HK scoring pages, mahjong.wikidot.com, mahjonghouse.app). There is no single official rulebook; where sources differ, the most common choice is the default and the alternatives are settings.

## Goals

- Play Hong Kong mahjong solo against 3 bots (Easy / Normal / Hard, set per game).
- Look and feel close to the reference screenshots: dark green UI, green felt table with a wooden rim, cream tiles with traditional art (red/black characters, blue/red circle dots, green bamboo with a bird on 1 Bamboo, Chinese characters for winds and dragons, plus flower and season tiles in the same style), opponent hands as tile backs on the three sides, seat labels like `Benjamin 南 S 🤖 13`, a "Prevailing wind" chip, a "Tiles Remaining" counter, a "Your hand" tray with a small index number/letter in each tile's corner, a "Waiting..." status.
- Dice roll at the start to decide who is East.
- **Ruleset is a module.** Everything rules-specific (tile set, deal, legal claims, winning patterns, fan table, payouts) sits behind one ruleset interface, so American, Riichi etc. can be added later. Only HK is built now.
- **Two modes:**
  - **Practice**: every aid available, including undo and open hands.
  - **Real**: no undo, no open hands. Help, coach and danger meter stay available (they're how the user learns). Only Real games count toward stats.
- Learning features:
  1. **Tile names**: long-press (mobile) / hover (desktop) shows the English and Chinese name.
  2. **Help button**: lists the winning hands you're closest to, how many tiles away, which tiles you need, and their fan value.
  3. **Live coach** (toggle): warns before a clearly bad discard or a skipped good claim/win, with the reason.
  4. **Danger meter** (toggle): tints your tiles by estimated risk of dealing into an opponent's win.
  5. **Undo** (Practice only): take back your last decision.
  6. **Open hands** (Practice only, toggle): show bots' tiles.
  7. **End-of-hand review**: steps through every decision you made, flags misplays with the better move and why.
- **Save/resume**: game state persists locally; closing and reopening resumes.
- **Stats** (Real games): hands played/won, win rate, average fan, deal-ins, mistakes per hand, trend over time.
- **Full match scoring**: running points tally per player across hands. Setting: East round only (default) or full four rounds.
- **Scoring reference screen**: every fan pattern grouped by fan value, with description, tags ("Concealed only", "Scored alone") and an example hand drawn with real tiles, as in the reference screenshot.
- **Settings**: minimum fan (0–3, default 3), fan cap (8 / 10 / 13, default 10), discard payment (discarder pays all / pays half, default pays all), match length, bot difficulty, coach and danger toggles.

## Non-goals

- Online multiplayer (wanted later; see Architecture for the seam). Accounts, servers.
- Puzzles/drills (dropped by the user).
- Other rulesets now.
- APK/store release.

## Anti-goals

- Any paywall, ad, account or network dependency during play.
- Copying the reference app's image files, name or branding. Tiles are our own SVG drawings in the traditional style.
- Coaching that's wrong. A confident wrong hint is worse than none for a learner; when the engine isn't sure, it says less.

## Constraints

- Plain HTML/CSS/JavaScript (ES modules), no framework, no build step. Tiles in SVG.
- PWA (manifest + service worker): installs to the Android home screen, works offline. Hosted on GitHub Pages.
- Portrait phone layout (as in the reference) and desktop.
- Logic modules testable with `node --test` (Node 24), no DOM dependency.
- Persistence: `localStorage`.

## Approaches considered

- **A. Plain web app / PWA (chosen by the user).** No dependencies, fastest to iterate and play-test, installs from a link. No APK, but Capacitor can wrap it later.
- B. TypeScript + Vite: type safety, but a build step and toolchain for little gain at this size.
- C. Godot/Flutter: real APK/exe, but heavy and slow to iterate, nothing a turn-based tile game needs.

## Rules (HK)

### Tiles and play

- 144 tiles: 3 suits (Characters 萬, Dots 筒, Bamboo 索) × 1–9 × 4; 4 winds × 4; 3 dragons × 4; 4 flowers (梅蘭菊竹) and 4 seasons (春夏秋冬), numbered 1–4 matching seats E, S, W, N.
- Deal 13 each; East draws first. 16-tile dead wall; flower and kong replacements come from it and it's topped back up from the end of the live wall *(builder's call, common practice)*. "Tiles Remaining" shows the live wall. Exhausted live wall = drawn hand.
- Flowers are revealed and replaced immediately (including at the deal).
- Claims: chow (only from the player before you), pung, exposed kong, concealed kong, add-to-pung kong. Win > pung/kong > chow. Two players winning on one discard: only the first in turn order from the discarder wins (截糊) *(builder's call, common)*.
- Robbing a kong allowed. No restriction on winning off a tile you passed earlier.
- Win = 4 sets + pair, or Thirteen Orphans. Seven pairs is not a standard HK hand and is not included.
- Seats: dice roll decides East; then S, W, N counter-clockwise. Dealer stays dealer on a win or a drawn hand, otherwise the deal passes *(builder's call, common)*. Round ends when every player has dealt; then the prevailing wind advances.

### Fan table (default cap 10, setting 8 / 13)

Limit hands score the cap ("爆棚") no matter the cap setting.

| Fan | Pattern | Notes |
|---|---|---|
| Limit | Thirteen Orphans 十三么 | concealed |
| Limit | Great Four Winds 大四喜 | |
| Limit | All Honours 字一色 | |
| Limit | Nine Gates 九子連環 | concealed, one suit |
| Limit | Four Concealed Pungs 坎坎糊 | |
| Limit | All Terminals 清么九 (1s and 9s only) | |
| Limit | All Kongs 十八羅漢 | |
| Limit | Heavenly Hand 天糊 / Earthly Hand 地糊 | |
| Limit | Eight flowers 八仙過海 | wins on the spot |
| 8 | Great Three Dragons 大三元 | |
| 8 | Kong on Kong 槓上槓 | |
| 7 | Full Flush 清一色 | one suit, no honours |
| 6 | Small Four Winds 小四喜 | |
| 5 | Small Three Dragons 小三元 | |
| 3 | All Pungs 對對糊 | |
| 3 | Half Flush 混一色 | |
| 3 | Seven flowers robbing the eighth 七搶一 | wins on the spot |
| 2 | Win on kong replacement 槓上開花 | includes self-drawn |
| 2 | Full set of 4 flowers or 4 seasons 一台花 | each set |
| 1 | Common Hand 平糊 (all chows) | |
| 1 | Mixed Terminals 花么九 | |
| 1 | Each dragon pung/kong 三元牌 | |
| 1 | Seat wind pung/kong 門風 | |
| 1 | Prevailing wind pung/kong 圈風 | |
| 1 | Self-drawn 自摸 | |
| 1 | Concealed hand 門前清 | no claimed sets |
| 1 | No flowers 無花 | |
| 1 | Own flower / own season 正花 | each |
| 1 | Win on last tile 海底撈月, robbing a kong 搶槓 | each |
| 0 | Chicken hand 雞糊 | wins only if min fan is 0 |

**How patterns combine** (all expressed in the data; each pattern can list the patterns it replaces):
- Fans add up, capped at the cap setting.
- Full Flush replaces Half Flush. Great/Small Three Dragons replace the individual dragon pungs. Small Four Winds replaces seat/prevailing wind pungs. Win on kong replacement replaces Self-drawn. Full set of 4 flowers replaces own flower in that set. Limit hands score flat.
- Concealed hand and Self-drawn stack (門前清自摸 = 2) *(builder's call, most common)*.
- The breakdown shown to the player lists every pattern scored, plus any that were replaced and by what.

### Payouts (data; "half-spicy" 半辣)

Fan → base P: 0→1, 1→2, 2→4, 3→8, 4→16, 5→24, 6→32, 7→48, 8→64, 9→96, 10→128, 11→192, 12→256, 13→384.

- Self-drawn: each opponent pays 2P.
- Win off discard, **discarder pays all (全銃, default)**: discarder pays 4P.
- Win off discard, **pays half (半銃, setting)**: discarder pays 2P, each other opponent pays P.
- 12-tile liability 十二張落地: if a player let the winner complete a fourth exposed set by discarding to them, and the winner later self-draws, that player pays everyone's share *(builder's call, the common HK liability rule)*.
- No dealer bonus. No payment on a drawn hand.

## Architecture

```
index.html, manifest.webmanifest, sw.js
css/
js/
  core/      tiles, seeded RNG, wall, game state machine (rules-agnostic)
  rules/hk/  HK ruleset: tile set, legal claims, decomposition, patterns, fan, payouts, pattern catalog
  engine/    analysis shared by help, coach, danger, review, bots:
             shanten, ukeire, pattern distance, discard ranking, danger estimate
  bots/      easy / normal / hard policies on engine/
  ui/        table, SVG tiles, hand tray, dialogs (dice, claim, help, review, stats, settings, scoring reference)
  store/     save/resume, settings, stats (localStorage)
test/        node --test suites for core, rules/hk, engine
```

**Ruleset interface** (what core/, engine/ and ui/ may ask a ruleset): tile set; deal sizes and dead wall; bonus-tile handling; legal claims for a discard; is-winning + decompositions; fan breakdown with named patterns and replacements; payouts; pattern catalog (name, Chinese name, fan, description, tags, example hand).

**Actions in, state out.** The game is a pure function `apply(state, action) → state`, where an action is a plain object (`{seat, type: 'discard', tile}`). Human UI and bots both submit actions; the RNG is seeded so a game replays exactly from its seed + action log. Save/resume, undo, review and future online multiplayer (send actions over the network) all build on this log.

### Bots

- **Easy**: discards mostly to reduce shanten, with noise; claims some pungs; no defence; doesn't chase fan.
- **Normal**: minimises shanten and maximises ukeire; claims sensibly; aims for the minimum fan.
- **Hard**: Normal plus targets higher-fan patterns when close, and folds (discards low-danger tiles) when an opponent looks ready and its own hand is far.

### Review

After each hand, each of the human's decisions is re-evaluated by the full engine using only what the human could know. Labels: Best, Good, Inaccuracy, Mistake, Missed win. Each flag shows the better move and a one-line reason.

Danger is an estimate (few tiles are ever certainly safe in HK). The review calls a deal-in "risky", never "wrong", and flags it only when the tile's estimated danger was high **and** a much lower-danger tile existed that didn't badly hurt the hand. Only certain facts (a missed win, a discard that increased shanten with no fan gain) are called mistakes outright.

## Left to the builder

- Engine thresholds for coach/review labels, danger heuristics, bot noise: tune by play-testing.
- Bot names, animation timing, optional sounds.
- SVG tile art details, within the traditional style described above.
- Desktop layout breakpoints.
