import { CONFIG, CROWDS, OFFER_WEIGHTS } from './config';
import { pickWeighted, rngFor } from './rng';
import { PLACES, type Place } from './places';
import type { CrowdId, Forecast, Offer, Sky, Temp } from './types';

/** The forecast is always right about weather; the crowd is a range. */
export function forecast(seed: number, day: number, place: Place = PLACES.park): Forecast {
  const w = CONFIG.weather; type W = { sky: Sky; temp: Temp } | null; let one = null as W, two = null as W, sky: Sky = 'sunny', temp: Temp = 'mild', r = rngFor(seed, day, 'weather');
  for (let d = 1; d <= day; d++) {
    r = rngFor(seed, d, 'weather'); sky = pickWeighted(r, w.sky); temp = pickWeighted(r, w.temp[sky]) as Temp;
    // never the same weather three days running
    if (one && two && one.sky === sky && two.sky === sky && one.temp === temp && two.temp === temp) sky = sky === 'cloudy' ? 'sunny' : 'cloudy';
    two = one; one = { sky, temp };
  }
  const [lo, hi] = w.degrees[temp], mid = place.passers * w.footfall[sky] * w.footfallTemp[temp], s = place.spread, five = (n: number) => Math.round(n / 5) * 5;
  return { sky, temp, degrees: Math.round(lo + r() * (hi - lo)), low: five(mid * (1 - s)), high: five(mid * (1 + s)), crowd: crowdFor(seed, day, place) };
}

/** The first day is always an ordinary crowd, and no special crowd comes two days running. */
function crowdFor(seed: number, day: number, place: Place): CrowdId {
  const weights = Object.fromEntries(Object.entries(CROWDS).map(([k, v]) => [k, v.weight * (place.crowds[k as CrowdId] ?? 1)])) as Record<CrowdId, number>; let last: CrowdId = 'mixed';
  for (let d = 2; d <= day; d++) { const c = pickWeighted(rngFor(seed, d, 'who'), weights); last = c === last ? 'mixed' : c; }
  return last;
}
/** Today's offer, if any. Everyone gets the same one. */
export function offerFor(seed: number, day: number): Offer | null {
  const o = CONFIG.offers, r = rngFor(seed, day, 'offer'); if (day < o.firstDay || r() > o.chance) return null;
  const id = pickWeighted(r, OFFER_WEIGHTS), base: Offer = { id, fee: 0, cups: 0, price: 0, prize: 0, target: 0 }, range = ([a, b]: number[], step = 1) => a + Math.floor(r() * ((b - a) / step + 1)) * step;
  if (id === 'coach') return { ...base, cups: range(o.coachCups), price: range(o.coachPrice, 5) };
  if (id === 'judge') return { ...base, fee: o.judgeFee, prize: o.judgePrize, target: o.judgeTarget };
  return { ...base, fee: id === 'lemons' ? o.lemonsFee : o.helperFee };
}
