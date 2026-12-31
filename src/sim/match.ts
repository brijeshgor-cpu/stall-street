import { chooseUpgrade, decide, type RivalView } from './ai';
import { CONFIG as C, PERSONAS, PRESETS, UPGRADES, cupCost, upgradeInfo } from './config';
import { maxCupsFor, simulateDay } from './day';
import { rngFor } from './rng';
import type { DayResult, Decision, Forecast, Ledger, PersonaId, StallDay, UpgradeId } from './types';
import { forecast } from './weather';

export interface DayLog { day: number; forecast: Forecast; decision: Decision; result: StallDay; ledger: Ledger }
export interface Trader {
  persona: PersonaId | null; cash: number; reputation: number; upgrades: UpgradeId[];
  /** Upgrades bought since the last trading day, charged to the next day's books. */
  spent: number; next: Decision; log: DayLog[];
}
export interface Match { v: 1; mode: 'quick'; seed: number; day: number; days: number; phase: 'prep' | 'results' | 'over'; you: Trader; rivals: Trader[] }

const trader = (persona: PersonaId | null): Trader => ({
  persona, cash: C.startCash, reputation: C.reputation.start, upgrades: [], spent: 0, log: [],
  next: { recipe: { ...PRESETS.classic }, cups: 30, price: 120, promote: false },
});

export function newMatch(seed: number, persona?: PersonaId): Match {
  const ids = Object.keys(PERSONAS) as PersonaId[];
  return { v: 1, mode: 'quick', seed, day: 1, days: C.days, phase: 'prep', you: trader(null), rivals: [trader(persona ?? ids[Math.floor(rngFor(seed, 'rival')() * ids.length)])] };
}
export const todayForecast = (m: Match) => forecast(m.seed, m.day);
export const total = (t: Trader) => t.log.reduce((s, d) => s + d.ledger.profit, 0);
export const isHelped = (cash: number) => cash < C.help.below;

/** Most cups a trader can make today, given storage and cash. */
export function maxCups(t: Trader, d: Decision): number {
  const help = isHelped(t.cash), unit = cupCost(d.recipe);
  const money = t.cash - (help ? 0 : C.location.rent) - (d.promote ? C.promotion : 0);
  return Math.max(help ? C.help.freeCups : 0, Math.min(maxCupsFor(t.upgrades), Math.floor(money / unit) + (help ? C.help.freeCups : 0)));
}
export const canPromote = (t: Trader, d: Decision) => t.cash - (isHelped(t.cash) ? 0 : C.location.rent) - C.promotion >= (isHelped(t.cash) ? 0 : 5 * cupCost(d.recipe));

/** Make a decision legal: whole numbers, in range and affordable. */
export function fit(t: Trader, d: Decision): Decision {
  const n = (x: number, a: number, b: number) => Math.min(b, Math.max(a, Math.round(Number.isFinite(x) ? x : a)));
  const recipe = { lemons: n(d.recipe.lemons, 0, C.maxLevel), sugar: n(d.recipe.sugar, 0, C.maxLevel), ice: n(d.recipe.ice, 0, C.maxLevel) };
  const out = { recipe, cups: 0, price: n(d.price, C.priceMin, C.priceMax), promote: d.promote && canPromote(t, { ...d, recipe }) };
  out.cups = n(d.cups, 0, maxCups(t, out));
  return out;
}
export function costs(t: Trader, d: Decision) {
  const help = isHelped(t.cash), paid = Math.max(0, d.cups - (help ? C.help.freeCups : 0));
  return { supplies: paid * cupCost(d.recipe), rent: help ? 0 : C.location.rent, promotion: d.promote ? C.promotion : 0, helped: help };
}

export function canBuy(m: Match, t: Trader, id: UpgradeId) {
  // keep enough back to trade tomorrow
  return m.phase === 'prep' && UPGRADES.some(u => u.id === id && u.quick) && !t.upgrades.includes(id) && t.cash - upgradeInfo(id).price >= C.help.below;
}
function buy(t: Trader, id: UpgradeId) { const p = upgradeInfo(id).price; t.cash -= p; t.spent += p; t.upgrades.push(id); }
export function buyUpgrade(m: Match, id: UpgradeId): Match {
  if (!canBuy(m, m.you, id)) return m;
  const n = structuredClone(m); buy(n.you, id); n.you.next = fit(n.you, n.you.next); return n;
}

function viewFor(m: Match, i: number, f: Forecast): RivalView {
  const t = m.rivals[i], others = [m.you, ...m.rivals.filter((_, k) => k !== i)];
  return { day: m.day, days: m.days, forecast: f, cash: t.cash, reputation: t.reputation, upgrades: [...t.upgrades], own: t.log.map(({ forecast, decision, result }) => ({ forecast, decision, result })),
    pricesYesterday: others.flatMap(o => o.log.at(-1)?.decision.price ?? []) };
}

/** Rivals choose first, from public information only. Then everyone trades with the same crowd. */
export function playDay(m: Match, yours: Decision): { match: Match; result: DayResult } {
  if (m.phase !== 'prep') throw new Error('This day has already been traded');
  const n = structuredClone(m), f = todayForecast(m);
  const plans = n.rivals.map((t, i) => {
    const p = PERSONAS[t.persona!];
    const want = chooseUpgrade(p, viewFor(m, i, f));
    if (want && canBuy(n, t, want)) buy(t, want);
    return fit(t, decide(p, { ...viewFor(m, i, f), cash: t.cash, upgrades: t.upgrades }, rngFor(m.seed, m.day, 'rival', i)));
  });
  const all = [n.you, ...n.rivals], decisions = [fit(n.you, yours), ...plans];
  const result = simulateDay({ seed: m.seed, day: m.day, forecast: f, stalls: all.map((t, i) => ({ decision: decisions[i], upgrades: t.upgrades, reputation: t.reputation })) });
  all.forEach((t, i) => {
    const d = decisions[i], r = result.stalls[i], c = costs(t, d), revenue = r.sold * d.price;
    t.cash += revenue - c.supplies - c.rent - c.promotion;
    const sum = c.supplies + c.rent + c.promotion + t.spent;
    t.log.push({ day: m.day, forecast: f, decision: d, result: r, ledger: { revenue, supplies: c.supplies, rent: c.rent, promotion: c.promotion, upgrades: t.spent, costs: sum, profit: revenue - sum, cash: t.cash, helped: c.helped } });
    t.spent = 0; t.reputation = r.reputation; t.next = d;
  });
  n.phase = m.day >= m.days ? 'over' : 'results';
  return { match: n, result };
}
export function nextDay(m: Match): Match {
  if (m.phase !== 'results') return m;
  const n = structuredClone(m); n.day++; n.phase = 'prep'; n.you.next = fit(n.you, n.you.next); return n;
}
