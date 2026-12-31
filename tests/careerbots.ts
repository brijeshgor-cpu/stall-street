import { CROWDS, PRESETS, SPECIALS, SPECIAL_IDS, specialBonus, upgradeInfo } from '../src/sim/config';
import { canMove, careerDay, careerNext, move, newCareer, shopBuy, canShopBuy, type Career, type ShopBuy } from '../src/sim/career';
import { buyUpgrade, canBuy, placeOf, todayForecast, todayOffer } from '../src/sim/match';
import { DRINKS, PLACES } from '../src/sim/places';
import type { Decision, MenuItem, PlaceId, SpecialId, Temp, UpgradeId } from '../src/sim/types';

const usual: Record<Temp, number> = { cold: 0.23, mild: 0.27, hot: 0.24 };
export interface CareerBot { skill: 'casual' | 'good'; menu?: boolean; staff?: boolean | 'lena'; decor?: boolean; tables?: boolean }
const alone = (p: PlaceId) => (PLACES[p].rivals === 0 ? 1.45 : PLACES[p].rivals === 2 ? 0.8 : 1);

/** A sensible player: casual ones use one recipe and round prices, good ones suit everything to the day. */
export function choose(c: Career, b: CareerBot): Decision {
  const m = c.match, p = placeOf(m), f = todayForecast(m), o = todayOffer(m), k = CROWDS[f.crowd], mid = (f.low + f.high) / 2, scale = p.refPrice / 120, up = m.you.upgrades.includes('signage') ? 1.15 : 1, rep = 0.75 + m.you.reputation * 0.5;
  const shop = m.you.shop, seats = shop ? 1.15 + shop.tables * 0.07 : 1, kiosk = m.you.upgrades.includes('kiosk') ? 1.1 : 1;
  if (b.skill === 'casual') {
    const cups = Math.round(mid * usual[f.temp] * alone(m.place) * up * rep * seats), price = Math.round({ cold: 105, mild: 125, hot: 150 }[f.temp] * scale / 5) * 5;
    const menu: MenuItem[] = shop && b.menu !== false ? [{ id: 'warm', recipe: { lemons: 3, sugar: 3, ice: 3 }, cups: Math.round(cups * { cold: 0.9, mild: 0.3, hot: 0 }[f.temp]), price: 150 }, ...(shop.fizz ? [{ id: 'fizz' as const, recipe: { lemons: 4, sugar: 3, ice: 4 }, cups: Math.round(cups * { cold: 0.1, mild: 0.35, hot: 0.45 }[f.temp]), price: 190 }] : [])] : [];
    return { recipe: PRESETS.classic, price, cups: Math.round(cups * (menu.length > 1 ? { cold: 0.6, mild: 0.75, hot: 0.8 }[f.temp] : 1)), promote: false, menu };
  }
  const worth = (s: SpecialId) => specialBonus(s, f.temp, 'mixed') + 0.6 * (SPECIALS[s].fans[f.crowd] ?? 0) - SPECIALS[s].cost / 250, special = m.specials.slice().sort((x, y) => worth(y) - worth(x))[0], use = worth(special) > 0.05 ? special : null, lift = use ? 1.12 : 1;
  const cups = Math.round(mid * usual[f.temp] * alone(m.place) * up * rep * seats * 1.05), sugar = Math.round(3 + p.sweet + k.sugar * 0.6), price = Math.round(({ cold: 105, mild: 145, hot: 190 }[f.temp] * scale * k.price ** 0.6 * lift * kiosk * (shop ? 1.03 + shop.tables * 0.015 : 1)) / 5) * 5;
  const menu: MenuItem[] = shop && b.menu !== false ? [{ id: 'warm', recipe: { lemons: 4, sugar, ice: Math.round(DRINKS.warm.ideal[f.temp]) }, cups: Math.round(cups * { cold: 1.1, mild: 0.35, hot: 0 }[f.temp]), price: Math.round(({ cold: 175, mild: 160, hot: 130 }[f.temp] * scale * k.price ** 0.6) / 5) * 5 },
    ...(shop.fizz ? [{ id: 'fizz' as const, recipe: { lemons: 5, sugar, ice: Math.round(DRINKS.fizz.ideal[f.temp]) }, cups: Math.round(cups * { cold: 0.1, mild: 0.45, hot: 0.5 }[f.temp]), price: Math.round(({ cold: 140, mild: 195, hot: 240 }[f.temp] * scale * k.price ** 0.6) / 5) * 5 }] : [])] : [];
  const lem = Math.round(cups * (menu.length > 1 ? { cold: 0.5, mild: 0.75, hot: 0.8 }[f.temp] : shop && b.menu !== false ? { cold: 0.6, mild: 0.85, hot: 1 }[f.temp] : 1)), coach = o?.id === 'coach' && f.temp !== 'hot';
  return { recipe: { lemons: f.temp === 'cold' ? 3 : 5, sugar: Math.round(sugar - (use ? SPECIALS[use].sweet : 0)), ice: { cold: 1, mild: 3, hot: 4 }[f.temp] }, price, cups: lem + (coach ? o!.cups : 0), promote: false, special: use, accept: coach || (o?.id === 'judge' && f.temp !== 'hot'), menu };
}
const WANT: UpgradeId[] = ['signage', 'cooler', 'dispenser', 'juicer', 'stall', 'staff', 'fridge', 'kiosk'];
export function spend(c: Career, b: CareerBot): Career {
  const u = WANT.find(x => !c.match.you.upgrades.includes(x) && placeOf(c.match).upgrades.includes(x)), high = c.match.place === 'high';
  // once the deposit is close, saving beats spending
  if (u && canBuy(c.match, c.match.you, u) && !(high && c.match.you.cash > 30000 && b.skill === 'good') && !(b.skill === 'casual' && upgradeInfo(u).price * 2 > c.match.you.cash)) c = { ...c, match: buyUpgrade(c.match, u) };
  const buys: ShopBuy[] = [...(b.tables === false ? [] : ['table' as const]), ...(b.menu === false ? [] : ['fizz' as const]), ...(b.staff === false ? [] : b.staff === 'lena' ? ['lena' as const] : ['priya' as const, 'tom' as const]), ...(b.decor === false ? [] : ['lights' as const, 'mural' as const])];
  for (const x of buys) if (canShopBuy(c, x)) { c = shopBuy(c, x); break; }
  return c;
}
export interface Stage { place: PlaceId; days: number; perDay: number; lossDays: number; rep: number; satisfaction: number; cash: number }
/** Plays a career until the shop has been open for `shopDays`, or `max` days pass. */
export function career(seed: number, b: CareerBot, shopDays = 30, max = 160) {
  let c = newCareer(seed, SPECIAL_IDS.slice(0, b.skill === 'good' ? 4 : 2)), day = 0; const out: Stage[] = []; let loss = 0, sat = 0, low = Infinity; const star: Record<string, number> = {};
  const done = () => { const m = c.match; out.push({ place: m.place, days: c.days, perDay: c.made / Math.max(1, c.days) / 100, lossDays: loss, rep: m.you.reputation, satisfaction: sat / Math.max(1, c.days), cash: m.you.cash / 100 }); loss = 0; sat = 0; };
  while (day < max) {
    if (canMove(c)) { done(); c = move(c, c.match.specials); }
    c = spend(c, b);
    const r = careerDay(c, choose(c, b)); c = r.career; day++; const l = c.match.you.log.at(-1)!; if (l.ledger.profit < 0) loss++; sat += l.result.satisfaction; low = Math.min(low, c.match.you.cash); r.fresh.forEach(s => (star[s] = c.days));
    if (c.match.place === 'shop' && c.days >= shopDays) break;
    c = careerNext(c);
  }
  done(); return { stages: out, days: day, low: low / 100, star, c };
}
