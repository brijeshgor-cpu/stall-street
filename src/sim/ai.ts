import { CONFIG as C, PRESETS, RIVAL_ERROR as E, USUAL_SHARE, cupCost, upgradeInfo, type Persona } from './config';
import { maxCupsFor } from './day';
import type { Rng } from './rng';
import type { Decision, Forecast, StallDay, UpgradeId } from './types';

/** All a rival may know. The player's choices for today aren't here, so they can't leak. */
export interface RivalView {
  day: number; days: number; forecast: Forecast; cash: number; reputation: number; upgrades: UpgradeId[];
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
  const slip = (size: number) => 1 + (r() * 2 - 1) * size;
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
  let price = C.location.refPrice * C.weather.price[v.forecast.temp] ** E.weather * p.price * (1 + Math.max(-0.2, Math.min(0.3, nudge))) * slip(E.price);
  const cheapest = Math.min(...v.pricesYesterday);
  if (p.undercut && cheapest < price) price = Math.max(price * 0.85, cheapest - p.undercut); // won't follow a price war to the bottom
  price = Math.round(Math.max(price, unit * 1.5) / 5) * 5;
  const cups = Math.round(Math.min(maxCupsFor(v.upgrades), usual(v.forecast) * (share / weight) * p.stock * slip(E.stock)) / 5) * 5;
  const promote = r() < p.promo && v.cash > p.reserve;
  return { recipe, cups: Math.max(5, cups), price, promote };
}
