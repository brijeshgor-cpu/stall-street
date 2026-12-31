# Phase 2: Core and Quick Market — implementation plan

**Goal:** a complete, attractive eight-day match against one AI rival that plays offline on a phone.

**Architecture:** `src/sim` is pure TypeScript (no DOM, no Three.js): settings + seed + decisions → day result and a record
per person. `src/render` plays those records in a Three.js scene. `src/ui` is HTML over the canvas. `src/store.ts` saves.

**Tech stack:** TypeScript, Vite, Vitest, Three.js, vite-plugin-pwa. **Spec:** `docs/superpowers/specs/2026-12-31-stall-street-design.md`

## Global constraints
- Money is whole pence everywhere in `src/sim`. All tunable numbers live in `src/sim/config.ts`.
- `src/sim` may not import from `render` or `ui`, or use `Math.random` or `Date`.
- Same seed + same decisions = same result. A player's choice never changes the crowd or a rival's dice.
- Touch targets 44px or more. `prefers-reduced-motion` respected. No external requests at run time.

## Review focus
1. Reloading mid-trade: the day must not replay differently or be lost. (Task 3)
2. Damaged or missing saved data, or storage blocked: start fresh, never a blank page. (Task 3)
3. Nearly no cash: the player can always trade. (Task 2)
4. App sent to the background mid-trade: resumes, no jump or missed sale. (Task 4)
5. No WebGL: menus and results still work. (Task 4)

## Tasks
- [ ] **1. Day engine.** `rng.ts` (`rngFor(seed, day, stream)`), `config.ts`, `types.ts`, `weather.ts` (`forecast(seed, day)`),
  `day.ts` (`simulateDay({seed, day, forecast, stalls})` → `{people, stalls: StallDay[]}`). Tests: dearer price sells fewer; recipe
  changes satisfaction and depends on temperature; short stock loses sales; each upgrade helps; cups sold = buyer records;
  revenue − costs = profit; deterministic.
- [ ] **2. Match and rivals.** `ai.ts` (`decide(persona, view, rng)`), `match.ts` (`newMatch`, `buyUpgrade`, `playDay`, `maxCups`),
  `insights.ts`. Tests: rival's choice is identical whatever the player picks that day; cash ledger adds up over 8 days;
  penniless trader can trade; insights name the real cause. Balance: over seeded matches no fixed strategy wins more than
  60% against the mixed field, and a thoughtful player clearly beats a careless one.
- [ ] **3. Save.** `store.ts` (`load`, `save`), versioned, validated, tolerant of blocked storage. The day is saved before its
  animation starts, so a reload lands on its results.
- [ ] **4. Scene.** `looks.ts`, `props.ts`, `people.ts`, `market.ts`: three looks, sun, cloud, rain, hot and cold; person records
  played at 1×, 2× or skip; upgrades visible on stalls. Geometry merged to keep draw calls low.
- [ ] **5. Interface.** Home, Get ready, Trading, Results, Upgrades, Match result, Looks.
- [ ] **6. Ship.** Installable offline build, browser test of a full match at phone and tablet sizes, CI, private playable link.
