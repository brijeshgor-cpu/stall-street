# Stall Street

A casual, mobile-first market tycoon. Pick a recipe, how much to make and a price for the weather, then watch lunchtime
happen. Quick Market: eight days against one of five rivals, highest profit wins.

## Run it
```
npm install
npm run dev        # play locally
./check.sh         # types, tests (rules and balance), build
npm run e2e        # plays the built game in a browser (needs Playwright's Chromium); add full, sizes, days or flat for one part
```
**Modes:** Quick Market (eight days, one rival) and Career (Maple Road, the park and the high street, then your own shop).

**Play it:** https://brijeshgor-cpu.github.io/stall-street/

GitHub Pages serves the repo root, so the built game is committed there. After a change, run `npm run release` and commit.
For each release, add an entry to the top of `src/versions.json` and set the same version in `package.json`. Players see it under the version number on the menu, and [CHANGELOG.md](CHANGELOG.md) is written from it.
The help guide's pictures come from the game itself: run `npm run shots` after changing how it looks.
Don't edit the root `index.html`, `assets/` or `sw.js` by hand.

`npm run build` writes the whole game to `dist/`. It's static, works from any folder and plays offline once loaded.

## How it's put together
- `src/sim` is the economy: pure TypeScript, whole pence, seeded. Every tunable number is in `src/sim/config.ts`.
  `simulateDay` returns the totals and a record for every person who passed.
- `src/render` plays those records in Three.js. It never invents a sale. One look, Noon poster, with its colours in `looks.ts`.
- `src/ui` is HTML over the scene. `src/store.ts` saves after every choice.
- Rivals (`src/sim/ai.ts`) receive only a `RivalView`: the forecast, their own books and yesterday's public prices.

After changing a number, run `SHOW=1 npm run balance -- --disable-console-intercept` to see every strategy's win rate.

Design: `docs/superpowers/specs/`. Plan: `docs/superpowers/plans/`.
