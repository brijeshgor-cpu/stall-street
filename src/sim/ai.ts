import { CONFIG as C, CROWDS, PRESETS, SPECIALS, RIVAL_ERROR as E, USUAL_SHARE, cupCost, upgradeInfo, type Persona } from './config';
import { maxCupsFor } from './day';
import type { Place } from './places';
import type { Rng } from './rng';
import type { Decision, Forecast, MenuItem, Offer, SpecialId, StallDay, UpgradeId } from './types';

/** All a rival may know. The player's choices for today aren't here, so they can't leak. */
export interface RivalView {
  day: number; days: number; forecast: Forecast; cash: number; reputation: number; upgrades: UpgradeId[]; specials: SpecialId[]; offer: Offer | null; place: Place; shop: boolean;
  own: { forecast: Forecast; decision: Decision; result: StallDay }[];
  /** Prices other stalls showed yesterday. */
  pricesYesterday: number[];
}

const usual = (f: Forecast) => ((f.low + f.high) / 2) * USUAL_SHARE[f.temp];

export function chooseUpgrade(p: Persona, v: RivalView): UpgradeId | null {
  if (v.day < E.firstUpgradeDay || v.day > v.days - 3) return null; // finds its feet first; later it's too late to earn it back
  for (const id of p.wants) if (!v.upgrades.includes(id) && v.cash - upgradeInfo(id).price >= p.reserve) return id;
  return null;
}

export function decide(p: Persona, v: RivalView, r: Rng): Decision {
  const slip = (size: number) => 1 + (r() * 2 - 1) * size * (1 - v.place.skill);
  let nudge = 0, share = 1, weight = 1;
  for (const d of v.own) {
    const wanted = d.result.sold + d.result.lostSoldOut * 0.8 + d.result.lostQueue * 0.4;
    share += wanted / usual(d.forecast); weight++;
    if (d.result.soldOutAt !== null && d.result.soldOutAt < C.dayMinutes * 0.75) nudge += 0.05 * p.learn;
    else if (d.result.lostQueue > d.result.sold * 0.15) nudge += 0.05 * p.learn;
    else if (d.result.sold < d.result.made * 0.6) nudge -= 0.05 * p.learn;
  }
  const recipe = { ...PRESETS[p.recipe], ice: p.ice[v.forecast.temp] };
  const unit = cupCost(recipe);
  let price = v.place.refPrice * C.weather.price[v.forecast.temp] ** (E.weather + (1 - E.weather) * v.place.skill) * p.price * (1 + Math.max(-0.2, Math.min(0.3, nudge))) * slip(E.price);
  const cheapest = Math.min(...v.pricesYesterday);
  if (p.undercut && cheapest < price) price = Math.max(price * 0.85, cheapest - p.undercut); // won't follow a price war to the bottom
  price = Math.round(Math.max(price, unit * 1.5) / 5) * 5;
  const cups = Math.round(Math.min(maxCupsFor(v.upgrades, v.shop), usual(v.forecast) * (share / weight) * p.stock * slip(E.stock)) / 5) * 5;
  const promote = r() < p.promo && v.cash > p.reserve;
  // Rivals see the same crowd, ingredients and offers. They only half act on them, as people do.
  const crowd = CROWDS[v.forecast.crowd];
  if (r() < E.noticeCrowd + 0.4 * v.place.skill) { recipe.sugar = Math.max(0, Math.min(C.maxLevel, recipe.sugar + Math.round(crowd.sugar * 0.7))); price = Math.round((price * crowd.price ** 0.6) / 5) * 5; }
  const worth = (s: SpecialId) => SPECIALS[s].weather[v.forecast.temp] + C.crowdShare * (SPECIALS[s].fans[v.forecast.crowd] ?? 0) - SPECIALS[s].cost / 250 + (r() - 0.5) * E.special * (1 - v.place.skill);
  const best = v.specials.map(s => ({ s, w: worth(s) })).sort((a, b) => b.w - a.w)[0], special = best && best.w > 0.05 ? best.s : null;
  if (special) price = Math.round((price * 1.05) / 5) * 5;
  const menu: MenuItem[] | undefined = v.shop ? [{ id: 'warm', recipe: { lemons: 3, sugar: 3, ice: 3 }, cups: Math.round(cups * { cold: 0.9, mild: 0.3, hot: 0 }[v.forecast.temp]), price: Math.round((v.place.refPrice * p.price * { cold: 1.2, mild: 1.05, hot: 1 }[v.forecast.temp] * slip(E.price)) / 5) * 5 }] : undefined;
  return offerChoice({ recipe, cups: Math.max(5, cups), price, promote, special, accept: false, ...(menu && { menu }) }, v, r() < E.missOffer);
}

/** Take an offer when a quick sum says it pays. */
function offerChoice(d: Decision, v: RivalView, miss: boolean): Decision {
  const o = v.offer; if (!o || miss) return d;
  const max = maxCupsFor(v.upgrades, v.shop), last = v.own.at(-1)?.result, unit = cupCost(d.recipe, d.special ?? null);
  const yes = o.id === 'coach' ? o.price > unit + 15 && max - d.cups >= o.cups * 0.5 : o.id === 'lemons' ? d.cups * d.recipe.lemons * C.ingredients.lemons * 0.5 > o.fee
    : o.id === 'judge' ? (last?.satisfaction ?? 0) > o.target : usual(v.forecast) > 42 || (last?.lostQueue ?? 0) > 8;
  return yes ? { ...d, accept: true, cups: Math.min(max, d.cups + o.cups) } : d;
}
