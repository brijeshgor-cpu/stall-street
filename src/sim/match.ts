import { chooseUpgrade, decide, type RivalView } from './ai';
import { CONFIG as C, FORM, MOMENT, PERSONAS, PRESETS, SPECIALS, cupCost, upgradeInfo } from './config';
import { maxCupsFor, simulateDay } from './day';
import { DRINKS, FIRST_MENU, NEW_FIZZ, PLACES, type Place } from './places';
import { rngFor } from './rng';
import type { DayResult, Decision, DrinkId, Forecast, Ledger, MenuItem, Offer, PersonaId, PlaceId, Shop, SpecialId, StallDay, UpgradeId } from './types';
import { forecast, offerFor } from './weather';

export interface DayLog { day: number; forecast: Forecast; decision: Decision; result: StallDay; /** Pence your lunchtime choice earned compared with the other option. */ swing?: number; ledger: Ledger; offer: Offer | null }
export interface Trader {
  persona: PersonaId | null; cash: number; reputation: number; upgrades: UpgradeId[];
  /** Upgrades bought since the last trading day, charged to the next day's books. */
  spent: number; next: Decision; log: DayLog[];
  /** Lemonade kept cold overnight by a refrigerator. */
  kept: number; shop: Shop | null;
}
/** specials: the extra ingredients everyone in this match can use. */
export interface Match { v: 2; specials: SpecialId[]; mode: 'quick' | 'career'; /** How well the player has been doing, which sets how sharp a Quick Market rival is. */ form?: number; place: PlaceId; seed: number; day: number; days: number; phase: 'prep' | 'results' | 'over'; you: Trader; rivals: Trader[] }

export const trader = (persona: PersonaId | null): Trader => ({
  persona, cash: C.startCash, reputation: C.reputation.start, upgrades: [], spent: 0, log: [], kept: 0, shop: null,
  next: { recipe: { ...PRESETS.classic }, cups: 30, price: 120, promote: false, special: null, accept: false },
});

export function newMatch(seed: number, persona?: PersonaId, specials: SpecialId[] = ['mint'], form = 0): Match {
  const ids = Object.keys(PERSONAS) as PersonaId[];
  return { v: 2, specials: [...specials], mode: 'quick', place: 'park', form, seed, day: 1, days: C.days, phase: 'prep', you: trader(null), rivals: [trader(persona ?? ids[Math.floor(rngFor(seed, 'rival')() * ids.length)])] };
}
export const placeOf = (m: Match): Place => PLACES[m.place];
export const todayForecast = (m: Match) => forecast(m.seed, m.day, placeOf(m));
export const todayOffer = (m: Match) => offerFor(m.seed, m.day);
export const total = (t: Trader) => t.log.reduce((s, d) => s + d.ledger.profit, 0);
/** The neighbours step in when cash is too low to trade. Dearer pitches need a bigger cushion, or rent alone would sink you. */
export const cushion = (p: Place = PLACES.park) => C.help.below + 2 * Math.max(0, p.rent - PLACES.park.rent);
export const isHelped = (cash: number, p: Place = PLACES.park) => cash < cushion(p);

/** Supplies for one cup, with today's offer if it's taken. */
export const unitCost = (d: Decision, o: Offer | null = null) => cupCost(d.recipe, d.special ?? null, !!d.accept && o?.id === 'lemons');
export const itemCost = (i: Pick<MenuItem, 'id' | 'recipe'>, half = false) => { const c = DRINKS[i.id].costs; return c.cup + i.recipe.lemons * c.lemons * (half ? 0.5 : 1) + i.recipe.sugar * c.sugar + i.recipe.ice * c.third; };
const half = (d: Decision, o: Offer | null) => !!d.accept && o?.id === 'lemons';
const fee = (d: Decision, o: Offer | null) => (d.accept && o ? o.fee : 0);
const rentOf = (t: Trader, p: Place) => (isHelped(t.cash, p) ? 0 : p.rent);
/** Lemonade cups that cost nothing today. */
const freeCups = (t: Trader, p: Place) => (isHelped(t.cash, p) ? C.help.freeCups : 0) + t.kept;

/** Most cups of one drink a trader can make today, given storage, cash and the rest of the menu. */
export function maxCups(t: Trader, d: Decision, o: Offer | null = null, p: Place = PLACES.park, id: DrinkId = 'lemonade'): number {
  const others = (t.shop ? d.menu ?? [] : []).filter(i => i.id !== id), lem = id !== 'lemonade', free = freeCups(t, p), h = half(d, o);
  const spent = others.reduce((n, i) => n + i.cups * itemCost(i, h), 0) + (lem ? Math.max(0, d.cups - free) * unitCost(d, o) : 0), room = maxCupsFor(t.upgrades, !!t.shop) - others.reduce((n, i) => n + i.cups, 0) - (lem ? d.cups : 0);
  const money = t.cash - rentOf(t, p) - (d.promote ? C.promotion : 0) - fee(d, o) - spent, mine = lem ? d.menu?.find(i => i.id === id) : null;
  if (lem) return mine ? Math.max(0, Math.min(room, Math.floor(money / itemCost(mine, h)))) : 0;
  return Math.max(isHelped(t.cash, p) ? Math.min(room, C.help.freeCups) : 0, Math.min(room, Math.floor(Math.max(0, money) / unitCost(d, o)) + free));
}
const spare = (t: Trader, d: Decision, p: Place) => t.cash - rentOf(t, p) - (isHelped(t.cash, p) ? 0 : 5 * cupCost(d.recipe, d.special ?? null));
export const canPromote = (t: Trader, d: Decision, o: Offer | null = null, p: Place = PLACES.park) => spare(t, d, p) >= C.promotion + fee(d, o);
export const canAccept = (t: Trader, d: Decision, o: Offer | null, p: Place = PLACES.park) => !!o && spare(t, d, p) >= o.fee + (d.promote ? C.promotion : 0) && maxCups(t, { ...d, accept: true }, o, p) >= o.cups;

/** Make a decision legal: whole numbers, in range and affordable. */
export function fit(t: Trader, d: Decision, o: Offer | null = null, specials: SpecialId[] = Object.keys(SPECIALS) as SpecialId[], p: Place = PLACES.park): Decision {
  const n = (x: number, a: number, b: number) => Math.min(b, Math.max(a, Math.round(Number.isFinite(x) ? x : a))), mix = (r: Decision['recipe']) => ({ lemons: n(r.lemons, 0, C.maxLevel), sugar: n(r.sugar, 0, C.maxLevel), ice: n(r.ice, 0, C.maxLevel) });
  const recipe = mix(d.recipe), special = d.special && specials.includes(d.special) ? d.special : null, asked = (id: MenuItem['id'], first: MenuItem) => d.menu?.find(i => i.id === id) ?? first;
  const base: Decision = { ...d, recipe, special, accept: false, menu: [] };
  const promote = d.promote && canPromote(t, base, null, p), accept = !!d.accept && canAccept(t, { ...base, promote }, o, p);
  const out: Decision = { ...(t.persona && d.note && { note: d.note }), recipe, special, cups: 0, price: n(d.price, C.priceMin, C.priceMax), promote, accept };
  out.cups = n(d.cups, accept ? o!.cups : 0, maxCups(t, out, o, p)); // promised cups have to be made
  if (t.shop) for (const i of [asked('warm', FIRST_MENU[0]), ...(t.shop.fizz ? [asked('fizz', NEW_FIZZ)] : [])]) {
    const item = { id: i.id, recipe: mix(i.recipe), cups: 0, price: n(i.price, C.priceMin, C.priceMax) }; out.menu = [...(out.menu ?? []), item]; item.cups = n(i.cups, 0, maxCups(t, out, o, p, i.id));
  }
  return out;
}
export function costs(t: Trader, d: Decision, o: Offer | null = null, p: Place = PLACES.park) {
  const h = half(d, o), paid = Math.max(0, d.cups - freeCups(t, p)), menu = (t.shop ? d.menu ?? [] : []).reduce((n, i) => n + i.cups * itemCost(i, h), 0);
  return { supplies: paid * unitCost(d, o) + menu, offer: fee(d, o), rent: rentOf(t, p), promotion: d.promote ? C.promotion : 0, helped: isHelped(t.cash, p) };
}

export function canBuy(m: Match, t: Trader, id: UpgradeId) {
  // keep enough back to trade tomorrow
  return m.phase === 'prep' && (m.mode === 'career' ? placeOf(m).upgrades.includes(id) : upgradeInfo(id).quick) && !t.upgrades.includes(id) && t.cash - upgradeInfo(id).price >= cushion(placeOf(m));
}
/** Quick Market charges upgrades to the day's profit. In a career they're an investment, so only cash changes. */
function buy(m: Match, t: Trader, id: UpgradeId) { const p = upgradeInfo(id).price; t.cash -= p; if (m.mode === 'quick') t.spent += p; t.upgrades.push(id); }
export function buyUpgrade(m: Match, id: UpgradeId): Match {
  if (!canBuy(m, m.you, id)) return m;
  const n = structuredClone(m); buy(n, n.you, id); n.you.next = fit(n.you, n.you.next, todayOffer(n), n.specials, placeOf(n)); return n;
}

function viewFor(m: Match, i: number, f: Forecast): RivalView {
  const t = m.rivals[i], others = [m.you, ...m.rivals.filter((_, k) => k !== i)];
  return { day: m.day, days: m.days, forecast: f, specials: [...m.specials], offer: todayOffer(m), place: m.mode === 'quick' ? { ...placeOf(m), skill: (m.form ?? 0) * FORM.skill } : placeOf(m), shop: !!t.shop, cash: t.cash, reputation: t.reputation, upgrades: [...t.upgrades], own: t.log.map(({ forecast, decision, result }) => ({ forecast, decision, result })),
    pricesYesterday: others.flatMap(o => o.log.at(-1)?.decision.price ?? []),
    seen: others.flatMap(o => { const l = o.log.at(-1); return l ? [{ price: l.decision.price, special: l.decision.special ?? null, soldOut: l.result.soldOutAt !== null }] : []; }) };
}

/** Play today. `act` is your answer to a lunchtime moment; left out, the day runs as planned. */
export function playDay(m: Match, yours: Decision, act?: boolean): { match: Match; result: DayResult } {
  const out = trade(m, yours, !!act); if (act !== undefined && out.result.stalls[0].moment) { const d = out.match.you.log.at(-1)!; d.swing = d.ledger.profit - trade(m, yours, !act).match.you.log.at(-1)!.ledger.profit; } return out;
}
/** Rivals choose first, from public information only. Then everyone trades with the same crowd. */
function trade(m: Match, yours: Decision, act: boolean): { match: Match; result: DayResult } {
  if (m.phase !== 'prep') throw new Error('This day has already been traded');
  const n = structuredClone(m), p0 = placeOf(m), f = todayForecast(m), offer = todayOffer(m);
  const plans = n.rivals.map((t, i) => {
    const p = PERSONAS[t.persona!];
    const want = chooseUpgrade(p, viewFor(m, i, f));
    if (want && canBuy(n, t, want)) buy(n, t, want);
    return fit(t, decide(p, { ...viewFor(m, i, f), cash: t.cash, upgrades: t.upgrades }, rngFor(m.seed, m.day, 'rival', i)), offer, m.specials, p0);
  });
  const all = [n.you, ...n.rivals], decisions = [fit(n.you, yours, offer, m.specials, p0), ...plans];
  const result = simulateDay({ seed: m.seed, day: m.day, forecast: f, place: p0, may: all.map((_, i) => m.day >= MOMENT.firstDay && rngFor(m.seed, m.day, 'moment', i)() < MOMENT.chance),
    choose: (k, id) => k === 0 ? act : rngFor(m.seed, m.day, 'nerve', k, id)() < MOMENT.rivalActs, stalls: all.map((t, i) => ({ decision: decisions[i], upgrades: t.upgrades, reputation: t.reputation, presold: decisions[i].accept ? offer!.cups : 0, helper: !!decisions[i].accept && offer!.id === 'helper', shop: t.shop })) });
  all.forEach((t, i) => {
    const d = decisions[i], r = result.stalls[i], c = costs(t, d, offer, p0), took = d.accept ? offer! : null;
    const extra = took ? took.cups * took.price + (took.prize && r.sold && r.satisfaction >= took.target ? took.prize : 0) : 0, revenue = r.takings + extra;
    t.cash += revenue - c.supplies - c.rent - c.promotion - c.offer;
    const sum = c.supplies + c.rent + c.promotion + c.offer + t.spent;
    t.log.push({ day: m.day, forecast: f, decision: d, result: r, offer, ledger: { revenue, extra, offer: c.offer, supplies: c.supplies, rent: c.rent, promotion: c.promotion, upgrades: t.spent, costs: sum, profit: revenue - sum, cash: t.cash, helped: c.helped } });
    t.spent = 0; t.reputation = r.reputation; t.next = d;
    const lem = r.by.lemonade!; t.kept = t.upgrades.includes('fridge') ? Math.floor((lem.made - lem.sold - r.presold) / 2) : 0;
  });
  n.phase = m.day >= m.days ? 'over' : 'results';
  return { match: n, result };
}
export function nextDay(m: Match): Match {
  if (m.phase !== 'results') return m;
  const n = structuredClone(m); n.day++; n.phase = 'prep'; n.you.next = fit(n.you, { ...n.you.next, accept: false }, null, n.specials, placeOf(n)); return n;
}
