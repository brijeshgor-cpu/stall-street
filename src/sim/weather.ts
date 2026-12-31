import { CONFIG } from './config';
import { pickWeighted, rngFor } from './rng';
import type { Forecast, Temp } from './types';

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
  return { sky, temp, degrees: Math.round(lo + r() * (hi - lo)), low: five(mid * (1 - s)), high: five(mid * (1 + s)) };
}
