import { CONFIG, CROWDS, OFFER_WEIGHTS } from './config';
import { pickWeighted, rngFor } from './rng';
import type { CrowdId, Forecast, Offer, Temp } from './types';

/** The forecast is always right about weather; the crowd is a range. */
export function forecast(seed: number, day: number): Forecast {
  const w = CONFIG.weather, roll = (d: number) => {
    const r = rngFor(seed, d, 'weather');
    const sky = pickWeighted(r, w.sky);
    return { sky, temp: pickWeighted(r, w.temp[sky]) as Temp, r };
  };
  let { sky, temp, r } = roll(day);
  // never the same weather three days running
  if (day > 2) {
    const a = forecast(seed, day - 1), b = forecast(seed, day - 2);
    if (a.sky === sky && b.sky === sky && a.temp === temp && b.temp === temp) sky = sky === 'cloudy' ? 'sunny' : 'cloudy';
  }
  const [lo, hi] = w.degrees[temp];
  const mid = CONFIG.location.passers * w.footfall[sky] * w.footfallTemp[temp], s = CONFIG.location.spread;
  const five = (n: number) => Math.round(n / 5) * 5;
  return { sky, temp, degrees: Math.round(lo + r() * (hi - lo)), low: five(mid * (1 - s)), high: five(mid * (1 + s)), crowd: crowdFor(seed, day) };
}

/** The first day is always an ordinary crowd, and no special crowd comes two days running. */
function crowdFor(seed: number, day: number): CrowdId {
  if (day <= 1) return 'mixed';
  const c = pickWeighted(rngFor(seed, day, 'who'), Object.fromEntries(Object.entries(CROWDS).map(([k, v]) => [k, v.weight])) as Record<CrowdId, number>);
  return c === crowdFor(seed, day - 1) ? 'mixed' : c;
}
/** Today's offer, if any. Everyone gets the same one. */
export function offerFor(seed: number, day: number): Offer | null {
  const o = CONFIG.offers, r = rngFor(seed, day, 'offer'); if (day < o.firstDay || r() > o.chance) return null;
  const id = pickWeighted(r, OFFER_WEIGHTS), base: Offer = { id, fee: 0, cups: 0, price: 0, prize: 0, target: 0 }, range = ([a, b]: number[], step = 1) => a + Math.floor(r() * ((b - a) / step + 1)) * step;
  if (id === 'coach') return { ...base, cups: range(o.coachCups), price: range(o.coachPrice, 5) };
  if (id === 'judge') return { ...base, fee: o.judgeFee, prize: o.judgePrize, target: o.judgeTarget };
  return { ...base, fee: id === 'lemons' ? o.lemonsFee : o.helperFee };
}
