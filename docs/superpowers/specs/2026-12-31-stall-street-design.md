# Stall Street: design (approved 2026-12-31)

Visual proposal: https://claude.ai/artifact/3C6r3YaJ6t3reu3T2YwenV

## Intent
A casual, mobile-first market tycoon. Simple to learn, quick to play, replayable. Smart economy underneath, four
decisions on top. Inspired by the feel of Lemonade Tycoon, with none of its art, interface or branding.

**Goals:** understood within a minute; a day prepared in 10–20 seconds; a trading day in 15–25 seconds; good decisions
rewarded; looks like a premium mobile game; works offline.
**Not goals (yet):** coffee, ice cream and smoothies; accounts; online play.
**Must never have:** pay-to-win, waiting timers, ingredient shopping, maintenance, employee contracts.

## Decided with the owner
- Name: Stall Street. Repository: `brijeshgor-cpu/stall-street`.
- One look: Noon poster (chosen after playtesting; Paper market and Toy town were removed).
- Quick Market ships in Phase 2 with the core.

## Approaches considered
- **Three.js + TypeScript (chosen).** Real light, shadow and weather; content is assembled in code. Needs care on old phones.
- PixiJS sprites. Lightest, but every stall, person and weather state would need drawing.
- Unity or Godot. Best tooling, but a large download and harder to test automatically.

## Rules
- Weather is sky (sunny, cloudy, rainy) and temperature (cold, mild, hot). The forecast is always right about weather and
  gives a range for the crowd.
- Each passer-by: notices a stall → wants a drink → compares stalls with walking on → waits, or leaves → rates it.
- Unsold lemonade is thrown away. Costs are supplies, rent, promotion and upgrades. Total profit = cash − starting cash.
- Rivals use the same rules and engine. They see the forecast, their own books and yesterday's public prices, never the
  player's current choices.
- A trader who runs out of money gets free rent and up to 10 free cups that day. No dead ends.
- The simulation runs first and yields a record for every person. The animation plays that record; it never invents a sale.

## Phases
2. Core and Quick Market. 3. Career: eight upgrades, six locations, reputation, unlocks. 4. Market Wars, Daily Challenge,
up to three rivals. 5. Sound, haptics, accessibility, performance, balance.

## Added after the first playtest
- **Crowd of the day:** about 60% of passers-by share a type (joggers, pupils, office staff, tourists) shown in the forecast. Each shifts the ideal sugar and ice, fair price or patience. Day 1 is always mixed.
- **Special ingredient:** one optional extra per cup. Mint from the start; strawberry after a finished match, ginger after a win, honey after beating three rivals. Kept between matches; the rival gets the same set.
- **Offers:** from day 3, on about 45% of days, everyone gets the same yes or no offer: coach party, half-price lemons, food critic or a hired helper. `tests/extras.test.ts` holds the rule that no extra is right every day.
- **Career, first version:** `src/sim/places.ts` holds the locations, drinks, staff, decor and prices; `src/sim/career.ts` the goals, moves, shop purchases and stars. Cash, upgrades and part of your reputation carry over. An £800 deposit opens the shop: up to three drinks sharing one storage limit, tables (25p a seat), two staff, decor that suits certain crowds, and the rival you've beaten most as a neighbour. Upgrades are an investment here, so they don't count against profit. Rivals sharpen by place (`skill`); there is no difficulty setting. Still to come: seafront, business district, festival and regulars.
- **Measured pace** (`tests/careerbots.ts`): about 26 days to the shop for a good player and 43 for an average one.
- **Help guide:** `src/ui/help.ts`, with screenshots taken by `e2e/shots.mjs`. Its starting prices and ice are tested to beat most rivals.
- **Rivals that adapt (0.7):** `form` (0 to 5) goes up one for a Quick Market win and down two for a loss, and sets the rival's `skill`, which leans their recipe, price, stock and upgrades towards `RIVAL_GOOD`. It's fixed for the length of a match. Rivals see only your price board, your extra and a sold-out sign, from yesterday. About one day in five they slip up, however sharp they are, and the results say so. Measured over a long run: an average player wins about 55% of matches and a strong one about 89%.
- **Sound (0.8):** `src/ui/sound.ts` makes every sound from tones and noise, so nothing is downloaded and it works offline. It starts at the first tap (browsers insist), stops when the app is in the background, and is purely extra: the game plays the same without it. No vibration, by choice. `node e2e/match.mjs sound` checks levels, length, muting and playing without audio.
- **Lunchtime moments (0.9):** `simulateDay` checks each stall as people arrive and may offer one choice a day (long queue, few cups left, slow trade, or a rival's price cut). The check uses only what has happened so far and the crowd is drawn in advance, so replaying a day with a different answer leaves everything before it identical. The app plays the day unanswered, pauses, then replays with the answer. Skipping or reloading means carrying on as planned. `swing` in the day's log compares the choice with the other one. Rivals get moments at the same rate and act on 60% of them. A sudden shower was left out on purpose: the forecast is always right.
- **Menu (0.9):** the buttons sit on the scene with no panel, and a quiet market background plays outside trading after the first tap.
- **No background noise (0.10):** the crowd, rain and birds were removed after playtesting found them annoying. Sounds now only answer something that happens.
