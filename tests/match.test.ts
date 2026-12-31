import { describe, expect, it } from 'vitest';
import { CONFIG, PRESETS } from '../src/sim/config';
import { insights } from '../src/sim/insights';
import { buyUpgrade, canBuy, fit, maxCups, newMatch, nextDay, playDay, total, type Match } from '../src/sim/match';
import type { Decision, PersonaId } from '../src/sim/types';

const D = (d: Partial<Decision> = {}): Decision => ({ recipe: PRESETS.classic, cups: 30, price: 120, promote: false, ...d });
const run = (m: Match, choose: (m: Match) => Decision) => { while (m.phase !== 'over') { m = playDay(m, choose(m)).match; m = nextDay(m); } return m; };

describe('fair rivals', () => {
  it('decide the same thing today whatever you pick today', () => {
    for (const p of ['budget', 'premium', 'careful', 'bold', 'adaptive'] as PersonaId[]) {
      let m = newMatch(11, p); m = nextDay(playDay(m, D()).match);
      const a = playDay(m, D({ price: 40, cups: 40 })).match.rivals[0].log[1].decision, b = playDay(m, D({ price: 390, cups: 5, promote: true })).match.rivals[0].log[1].decision;
      expect(a).toEqual(b);
    }
  });
  it('start equal and stay within the same limits', () => {
    const m = run(newMatch(5, 'bold'), () => D()), r = m.rivals[0];
    for (const d of r.log) { expect(d.decision.cups).toBeLessThanOrEqual(CONFIG.cups.cooler); expect(d.ledger.cash).toBeGreaterThanOrEqual(0); }
  });
  it('change with experience', () => {
    const m = run(newMatch(3, 'adaptive'), () => D());
    expect(new Set(m.rivals[0].log.map(d => d.decision.price)).size).toBeGreaterThan(2);
  });
});

describe('money', () => {
  it('adds up every day, for everyone, over a whole match', () => {
    for (let s = 0; s < 40; s++) {
      let m = newMatch(s); m = buyUpgrade(m, 'juicer');
      m = run(m, x => D({ price: 100 + s, promote: x.day % 2 === 0, cups: 40, accept: true, special: 'mint' }));
      for (const t of [m.you, ...m.rivals]) {
        expect(t.log).toHaveLength(8);
        expect(total(t)).toBe(t.cash - CONFIG.startCash);
        for (const { ledger: l, result: r, decision: d } of t.log) {
          expect(l.revenue).toBe(r.takings + l.extra); if (!r.moment?.act) expect(r.takings).toBe(r.sold * d.price); expect(l.costs).toBe(l.supplies + l.rent + l.promotion + l.offer + l.upgrades);
          expect(l.profit).toBe(l.revenue - l.costs); for (const v of Object.values(l)) if (typeof v === 'number') expect(Number.isInteger(v)).toBe(true);
        }
      }
    }
  });
  it('never lets you overspend', () => {
    const m = newMatch(1); m.you.cash = 2000;
    const d = fit(m.you, D({ cups: 999, recipe: PRESETS.premium, promote: true }));
    expect(playDay(m, d).match.you.cash).toBeGreaterThanOrEqual(0); expect(d.cups).toBeLessThan(40);
  });
  it('always lets a penniless trader trade', () => {
    const m = newMatch(1); m.you.cash = 0;
    expect(maxCups(m.you, D())).toBe(10);
    const l = playDay(m, D({ cups: 40 })).match.you.log[0];
    expect(l.decision.cups).toBe(10); expect(l.ledger.costs).toBe(0); expect(l.ledger.cash).toBeGreaterThan(0);
  });
  it('blocks an upgrade that would leave nothing to trade with', () => { const m = newMatch(1); m.you.cash = 3000; expect(canBuy(m, m.you, 'juicer')).toBe(false); expect(buyUpgrade(m, 'juicer')).toBe(m); });
  it('ignores nonsense input', () => expect(fit(newMatch(1).you, D({ price: NaN, cups: -4, recipe: { lemons: 99, sugar: -1, ice: 2.4 } }))).toEqual({ price: 20, cups: 0, promote: false, special: null, accept: false, recipe: { lemons: 5, sugar: 0, ice: 2 } }));
});

describe('flow', () => {
  it('lasts eight days and cannot replay a day', () => {
    const m = playDay(newMatch(2), D()).match;
    expect(() => playDay(m, D())).toThrow(); expect(nextDay(m).day).toBe(2); expect(run(newMatch(2), () => D()).phase).toBe('over');
  });
  it('carries yesterday’s choices forward', () => expect(nextDay(playDay(newMatch(2), D({ price: 135, cups: 22 })).match).you.next).toMatchObject({ price: 135, cups: 22 }));
});

describe('insights name the real cause', () => {
  const day = (d: Partial<Decision>, seed: number) => { const m = playDay(newMatch(seed, 'careful'), D(d)).match; return insights(m.you, m.rivals[0]).map(i => i.title).join(' | '); };
  const hit = (d: Partial<Decision>, re: RegExp) => { let n = 0; for (let s = 0; s < 30; s++) if (re.test(day(d, s))) n++; return n; };
  it('selling out', () => expect(hit({ cups: 5 }, /ran out/)).toBeGreaterThan(24));
  it('waste', () => expect(hit({ cups: 40, price: 260 }, /threw away/)).toBeGreaterThan(24));
  it('price', () => expect(hit({ cups: 20, price: 200 }, /put people off/)).toBeGreaterThan(20));
  it('taste', () => expect(hit({ recipe: { lemons: 2, sugar: 5, ice: 3 } }, /too sweet/)).toBeGreaterThan(15));
});

it('yesterday’s verdict points at the ingredient that was wrong', async () => {
  const { tasting } = await import('../src/sim/insights');
  const m = newMatch(8), say = (recipe: { lemons: number; sugar: number; ice: number }) => tasting(playDay(m, { recipe, cups: 30, price: 100, promote: false }).match.you)!;
  expect(tasting(m.you)).toBeNull();
  expect(say({ lemons: 3, sugar: 5, ice: 3 }).sugar.text).toBe('Too sweet'); expect(say({ lemons: 5, sugar: 0, ice: 3 }).sugar.text).toBe('Too sour'); expect(say({ lemons: 0, sugar: 1, ice: 3 }).lemons.text).toBe('Too weak');
});
