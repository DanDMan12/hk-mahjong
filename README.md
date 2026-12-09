# HK Mahjong Trainer

A free, offline Hong Kong mahjong game for learning: three bots (Easy/Normal/Hard), a Help panel showing the hands you're close to, a live coach, a danger meter, undo and open hands in Practice mode, a chess.com-style end-of-hand review, stats and a scoring reference.

Rules: popular Hong Kong home rules — 144 tiles with flowers, 3 fan minimum, 10 fan cap, half-spicy points, discarder pays all. All adjustable in Settings. Design: `docs/design.md`.

## Run locally

Any static file server works (ES modules need http, not file://):

```sh
python -m http.server 8080
# open http://localhost:8080
```

Tests: `npm test` (Node 24, no dependencies).

## Put it on your phone (GitHub Pages)

1. Push this folder to a GitHub repository.
2. Repository → Settings → Pages → Deploy from branch → `main`, folder `/ (root)`.
3. Open the Pages URL in Chrome on Android → menu ⋮ → **Add to Home screen** (or "Install app").
4. It runs full-screen and works offline after the first load.

**Updating:** after changing any file, bump `CACHE` in `sw.js` (e.g. `hkmj-v2`) so installed copies fetch the new version. `npm test` fails if a new JS/CSS file isn't listed in `sw.js`.

## Developer pages

- `dev/tiles.html` — every tile face.
- `dev/phone.html?dev=1&seed=3&auto=12` — the table at phone width after 12 of your moves (played by the bot brain). Add `&end=1` to stop at the hand result, `&review=1` for the review, `&help=1`, `&open=1`, `&danger=1`, `&screen=reference|settings|stats`.
- `dev/selftest.html` — clicks through the real app (new game, discard, undo, help, open hands, danger, resume, review, next hand) and prints PASS/FAIL.
- `dev/shot.sh name "query"` — headless Chrome screenshot of `dev/phone.html?query`.
