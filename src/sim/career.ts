import { PERSONAS } from './config';
import { cushion, fit, newMatch, nextDay, placeOf, playDay, trader, type Match } from './match';
import { DECOR, DEPOSIT, FIRST_MENU, MAX_STAFF, ORDER, PLACES, SHOP, STAFF } from './places';
import { rngFor } from './rng';
import type { DayResult, DecorId, Decision, PersonaId, PlaceId, Shop, SpecialId, StaffId } from './types';

export type StarId = 'menu' | 'busy' | 'happy' | 'profit' | 'earned';
export const STARS: Record<StarId, string> = { menu: 'Sell three different drinks in a day', busy: 'Serve 130 customers in a day', happy: 'Finish a day with 90% happy customers', profit: 'Make £200 profit in a day', earned: 'Make £2,500 in your shop' };
export interface Career {
  v: 1; match: Match;
  /** Trading profit and days at this location, then over the whole career. */
  made: number; days: number; allMade: number;
  /** Days you out-earned each rival. The one you've beaten most opens a shop near yours. */
  beaten: Partial<Record<PersonaId, number>>;
  stars: StarId[];
}
export const next = (c: Career): PlaceId | null => ORDER[ORDER.indexOf(c.match.place) + 1] ?? null;
const KEEP = 10; // days of history: all the game ever looks back on

function settle(c: Career, place: PlaceId, specials: SpecialId[]) {
  const m = c.match, p = PLACES[place], r = rngFor(m.seed, place, 'rivals'), all = Object.keys(PERSONAS) as PersonaId[];
  const favourite = (Object.entries(c.beaten) as [PersonaId, number][]).sort((a, b) => b[1] - a[1])[0]?.[0], picks: PersonaId[] = place === 'shop' && favourite ? [favourite] : [];
  while (picks.length < p.rivals) { const x = all[Math.floor(r() * all.length)]; if (!picks.includes(x)) picks.push(x); }
  m.place = place; m.specials = [...specials]; m.phase = 'prep'; m.you.log = [];
  m.rivals = picks.map(id => ({ ...trader(id), cash: 10000 + p.rent * 4, reputation: 0.5 + p.skill * 0.35, upgrades: [...p.rivalKit], shop: place === 'shop' ? { name: PERSONAS[id].name, color: '', tables: 3, staff: ['priya'], decor: ['lights'], fizz: false } : null }));
  c.made = 0; c.days = 0;
}
export function newCareer(seed: number, specials: SpecialId[] = ['mint']): Career {
  const m = newMatch(seed); m.mode = 'career'; m.days = 1e6; m.you.cash = 3000; m.you.next.cups = 20;
  const c: Career = { v: 1, match: m, made: 0, days: 0, allMade: 0, beaten: {}, stars: [] }; settle(c, 'street', specials); m.you.next = fit(m.you, m.you.next, null, specials, placeOf(m)); return c;
}
export interface Goal { label: string; have: number; need: number; kind: 'money' | 'percent' }
export function goals(c: Career): Goal[] {
  const g = placeOf(c.match).goal, to = next(c), you = c.match.you, out: Goal[] = []; if (!to) return out;
  if (g.made) out.push({ label: 'Profit made here', have: Math.max(0, c.made), need: g.made, kind: 'money' });
  if (to === 'shop') out.push({ label: 'Shop deposit saved', have: you.cash, need: DEPOSIT, kind: 'money' });
  out.push({ label: 'Reputation', have: you.reputation, need: g.rep, kind: 'percent' }); return out;
}
export const canMove = (c: Career) => c.match.phase === 'prep' && !!next(c) && goals(c).every(g => g.have >= g.need);

export function move(c: Career, specials: SpecialId[], shop?: { name: string; color: string }): Career {
  if (!canMove(c)) return c;
  const n = structuredClone(c), to = next(n)!, you = n.match.you; settle(n, to, specials);
  you.reputation = 0.5 + (you.reputation - 0.5) * 0.6; you.kept = 0; // some people have heard of you
  if (to === 'shop') {
    you.cash -= DEPOSIT; you.cash += 6000; // the landlord's welcome: enough to stock up on day one
    you.shop = { name: (shop?.name ?? '').trim().slice(0, 16) || 'The Lemon Corner', color: shop?.color ?? '#ffd92e', tables: SHOP.tables, staff: [], decor: [], fizz: false }; you.next = { ...you.next, menu: structuredClone(FIRST_MENU) };
  }
  you.next = fit(you, { ...you.next, accept: false }, null, n.match.specials, placeOf(n.match)); return n;
}
export function careerDay(c: Career, yours: Decision, act?: boolean): { career: Career; result: DayResult; fresh: StarId[] } {
  const { match, result } = playDay(c.match, yours, act), n: Career = { ...structuredClone({ ...c, match: null }), match }, d = match.you.log.at(-1)!, p = d.ledger.profit;
  n.made += p; n.allMade += p; n.days++; match.rivals.forEach(r => { if (p > r.log.at(-1)!.ledger.profit) n.beaten[r.persona!] = (n.beaten[r.persona!] ?? 0) + 1; });
  const got: Record<StarId, boolean> = { menu: Object.values(d.result.by).filter(b => b!.sold > 0).length >= 3, busy: d.result.sold >= 130, happy: d.result.sold >= 30 && d.result.satisfaction >= 0.9, profit: p >= 20000, earned: n.made >= 250000 };
  const fresh = match.you.shop ? (Object.keys(STARS) as StarId[]).filter(s => got[s] && !c.stars.includes(s)) : []; n.stars = [...c.stars, ...fresh];
  for (const t of [match.you, ...match.rivals]) t.log = t.log.slice(-KEEP);
  return { career: n, result, fresh };
}
export const careerNext = (c: Career): Career => ({ ...c, match: nextDay(c.match) });

export type ShopBuy = 'table' | 'fizz' | StaffId | DecorId;
export function shopPrice(s: Shop, b: ShopBuy): number | null {
  if (b === 'table') return s.tables < SHOP.maxTables ? SHOP.tablePrice : null; if (b === 'fizz') return s.fizz ? null : SHOP.fizzPrice;
  if (b in STAFF) return s.staff.includes(b as StaffId) || s.staff.length >= MAX_STAFF ? null : STAFF[b as StaffId].price; return s.decor.includes(b as DecorId) ? null : DECOR[b as DecorId].price;
}
export function canShopBuy(c: Career, b: ShopBuy) { const s = c.match.you.shop, p = s && shopPrice(s, b); return c.match.phase === 'prep' && !!p && c.match.you.cash - p >= cushion(placeOf(c.match)); }
export function shopBuy(c: Career, b: ShopBuy): Career {
  if (!canShopBuy(c, b)) return c;
  const n = structuredClone(c), you = n.match.you, s = you.shop!; you.cash -= shopPrice(s, b)!;
  if (b === 'table') s.tables++; else if (b === 'fizz') s.fizz = true; else if (b in STAFF) s.staff.push(b as StaffId); else s.decor.push(b as DecorId);
  you.next = fit(you, you.next, null, n.match.specials, placeOf(n.match)); return n;
}
