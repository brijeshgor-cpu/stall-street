import { describe, expect, it } from 'vitest';
import { simulateDay } from '../src/sim/day';
import { CONFIG, PRESETS } from '../src/sim/config';
import type { Decision, Forecast, StallInput, UpgradeId } from '../src/sim/types';

const F = (temp: Forecast['temp'] = 'mild', sky: Forecast['sky'] = 'sunny'): Forecast => ({ sky, temp, degrees: 20, low: 110, high: 130, crowd: 'mixed' });
const stall = (d: Partial<Decision> = {}, upgrades: UpgradeId[] = []): StallInput => ({ decision: { recipe: PRESETS.classic, cups: 40, price: 120, promote: false, ...d }, upgrades, reputation: 0.5 });
/** Average of one stall's figure over many days, against an ordinary rival. */
function avg(me: StallInput, pick: (d: ReturnType<typeof simulateDay>['stalls'][0]) => number, f = F(), n = 150) {
  let s = 0;
  for (let i = 0; i < n; i++) s += pick(simulateDay({ seed: i, day: 1, forecast: f, stalls: [me, stall()] }).stalls[0]);
  return s / n;
}
const sold = (d: { sold: number }) => d.sold, sat = (d: { satisfaction: number }) => d.satisfaction;

describe('price', () => {
  it('sells steadily fewer cups as the price rises', () => {
    const s = [80, 110, 140, 180, 240].map(price => avg(stall({ price, cups: 200 }), sold));
    for (let i = 1; i < s.length; i++) expect(s[i]).toBeLessThan(s[i - 1] * 0.95);
  });
  it('has a best price that is neither the lowest nor the highest', () => {
    const p = [50, 80, 110, 130, 150, 200, 260].map(price => avg(stall({ price }), sold) * price);
    const best = p.indexOf(Math.max(...p));
    expect(best).toBeGreaterThan(1); expect(best).toBeLessThan(6);
  });
  it('does not hand every customer to the cheapest stall', () => {
    let dear = 0;
    for (let i = 0; i < 100; i++) dear += simulateDay({ seed: i, day: 1, forecast: F(), stalls: [stall({ price: 80, recipe: PRESETS.budget, cups: 200 }), stall({ price: 130, recipe: PRESETS.premium, cups: 200 })] }).stalls[1].sold;
    expect(dear / 100).toBeGreaterThan(12);
  });
});

describe('recipe', () => {
  it('changes satisfaction', () => expect(avg(stall({ recipe: PRESETS.premium }), sat)).toBeGreaterThan(avg(stall({ recipe: PRESETS.budget }), sat) + 0.08));
  it('should suit the weather: icy wins in heat, light ice wins in cold', () => {
    const icy = { lemons: 3, sugar: 2, ice: 5 }, warm = { lemons: 3, sugar: 2, ice: 1 };
    expect(avg(stall({ recipe: icy }), sat, F('hot'))).toBeGreaterThan(avg(stall({ recipe: warm }), sat, F('hot')) + 0.05);
    expect(avg(stall({ recipe: warm }), sat, F('cold'))).toBeGreaterThan(avg(stall({ recipe: icy }), sat, F('cold')) + 0.05);
  });
  it('gets "too sweet" when it is too sweet', () => {
    const d = simulateDay({ seed: 4, day: 1, forecast: F(), stalls: [stall({ recipe: { lemons: 3, sugar: 5, ice: 3 } }), stall()] }).stalls[0];
    expect(d.comments['too-sweet']! / d.sold).toBeGreaterThan(0.4);
  });
});

describe('stock', () => {
  it('limits sales and turns people away', () => {
    const d = simulateDay({ seed: 1, day: 1, forecast: F('hot'), stalls: [stall({ cups: 10 }), stall()] }).stalls[0];
    expect(d.sold).toBe(10); expect(d.lostSoldOut).toBeGreaterThan(5); expect(d.soldOutAt).not.toBeNull();
  });
  it('sends some of them to the rival', () => {
    const run = (cups: number) => { let n = 0; for (let i = 0; i < 60; i++) n += simulateDay({ seed: i, day: 1, forecast: F(), stalls: [stall({ cups }), stall({ cups: 200 })] }).stalls[1].sold; return n; };
    expect(run(5)).toBeGreaterThan(run(200) * 1.03);
  });
});

describe('weather', () => {
  it('heat sells more than cold', () => expect(avg(stall({ cups: 200 }), sold, F('hot'))).toBeGreaterThan(avg(stall({ cups: 200 }), sold, F('cold')) * 1.6));
});

describe('upgrades each give a measurable benefit', () => {
  const big = { cups: 65 };
  it('signage', () => expect(avg(stall(big, ['signage']), sold)).toBeGreaterThan(avg(stall(big), sold) * 1.05));
  it('juicer', () => expect(avg(stall(big, ['juicer']), sat)).toBeGreaterThan(avg(stall(big), sat) + 0.05));
  it('dispenser', () => expect(avg(stall(big, ['dispenser']), d => d.lostQueue, F('hot'))).toBeLessThan(avg(stall(big), d => d.lostQueue, F('hot')) * 0.7));
  it('staff', () => expect(avg(stall(big, ['staff']), sold, F('hot'))).toBeGreaterThan(avg(stall(big), sold, F('hot')) * 1.05));
  it('larger stall', () => expect(avg(stall(big, ['stall']), d => d.lostQueue, F('hot'))).toBeLessThan(avg(stall(big), d => d.lostQueue, F('hot'))));
  it('kiosk', () => expect(avg(stall({ cups: 65, price: 150 }, ['kiosk']), sold)).toBeGreaterThan(avg(stall({ cups: 65, price: 150 }), sold) * 1.1));
  it('promotion', () => expect(avg(stall({ ...big, promote: true }), sold)).toBeGreaterThan(avg(stall(big), sold) * 1.05));
});

describe('records', () => {
  const a = { seed: 9, day: 3, forecast: F('hot'), stalls: [stall({ cups: 30 }), stall({ price: 90 })] };
  it('match the totals, so the animation can show the truth', () => {
    const d = simulateDay(a);
    expect(d.people.length).toBe(d.passers);
    d.stalls.forEach((s, k) => {
      expect(d.people.filter(p => p.stall === k).length).toBe(s.sold);
      expect(s.sold + s.presold + s.unsold).toBe(s.made);
      expect(Object.values(s.comments).reduce((x, y) => x + y, 0)).toBe(s.sold);
      const lost = (w: string) => d.people.filter(p => p.lost?.stall === k && p.lost.why === w).length;
      expect(lost('price')).toBe(s.lostPrice);
    });
    for (const p of d.people) if (p.stall !== null) expect(p.served!).toBeGreaterThan(p.joined!);
  });
  it('repeat exactly for the same seed and choices', () => expect(simulateDay(a)).toEqual(simulateDay(a)));
  it('keep the same crowd whatever is decided', () => {
    const b = simulateDay({ ...a, stalls: [stall({ price: 300, promote: true }), stall()] });
    expect(b.people.map(p => [p.at, p.dir])).toEqual(simulateDay(a).people.map(p => [p.at, p.dir]));
  });
  it('serves nobody after the last cup', () => expect(simulateDay({ ...a, stalls: [stall({ cups: 0 }), stall()] }).stalls[0].sold).toBe(0));
});
it('keeps preset costs as designed', () => expect(CONFIG.ingredients).toEqual({ lemons: 6, sugar: 2, ice: 2, cup: 8 }));
