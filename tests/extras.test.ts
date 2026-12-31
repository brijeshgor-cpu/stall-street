import { describe, expect, it } from 'vitest';
import { CROWDS, SPECIALS, SPECIAL_IDS, specialBonus, CONFIG } from '../src/sim/config';
import { simulateDay } from '../src/sim/day';
import { canAccept, fit, newMatch, nextDay, playDay, todayOffer, unitCost, type Match } from '../src/sim/match';
import { forecast, offerFor } from '../src/sim/weather';
import { unlocked } from '../src/store';
import type { CrowdId, Decision, OfferId, SpecialId, Temp } from '../src/sim/types';
import { BOTS, play, type Bot } from './bots';

const D = (d: Partial<Decision> = {}): Decision => ({ recipe: { lemons: 3, sugar: 3, ice: 3 }, cups: 30, price: 120, promote: false, special: null, accept: false, ...d });
const temps: Temp[] = ['cold', 'mild', 'hot'], crowds = Object.keys(CROWDS) as CrowdId[];
/** A match on a day with the offer we want. */
const withOffer = (id: OfferId, from = 0): Match => { for (let s = from; ; s++) for (let d = 3; d <= 8; d++) if (offerFor(s, d)?.id === id) { const m = newMatch(s); m.day = d; return m; } };

describe('crowd of the day', () => {
  const mean = (crowd: CrowdId, d: Partial<Decision>, pick: 'sold' | 'satisfaction' | 'lostQueue') => { let n = 0; for (let i = 0; i < 120; i++) n += simulateDay({ seed: i, day: 2, forecast: { sky: 'sunny', temp: 'mild', degrees: 20, low: 110, high: 130, crowd }, stalls: [{ decision: D({ cups: 200, ...d }), upgrades: [], reputation: 0.5 }] }).stalls[0][pick]; return n / 120; };
  it('changes the best recipe', () => {
    const dry = { recipe: { lemons: 4, sugar: 1, ice: 3 } }, sweet = { recipe: { lemons: 4, sugar: 5, ice: 3 } };
    expect(mean('joggers', dry, 'satisfaction')).toBeGreaterThan(mean('joggers', sweet, 'satisfaction') + 0.03); expect(mean('school', sweet, 'satisfaction')).toBeGreaterThan(mean('school', dry, 'satisfaction') + 0.03);
  });
  it('changes the best price and patience', () => {
    expect(mean('office', { price: 160 }, 'sold')).toBeGreaterThan(mean('school', { price: 160 }, 'sold') * 1.15); expect(mean('office', { price: 100 }, 'lostQueue')).toBeGreaterThan(mean('mixed', { price: 100 }, 'lostQueue'));
  });
  it('starts ordinary, varies, and never repeats back to back', () => {
    const seen = new Set<string>();
    for (let s = 0; s < 60; s++) { expect(forecast(s, 1).crowd).toBe('mixed'); for (let d = 2; d <= 8; d++) { const c = forecast(s, d).crowd; seen.add(c); if (c !== 'mixed') expect(forecast(s, d - 1).crowd).not.toBe(c); } }
    expect(seen.size).toBe(5);
  });
});

describe('special ingredients', () => {
  const value = (s: SpecialId, t: Temp, c: CrowdId) => specialBonus(s, t, 'mixed') + CONFIG.crowdShare * (SPECIALS[s].fans[c] ?? 0) - SPECIALS[s].cost / 250;
  it('are each the best choice on some days and a mistake on others', () => {
    const best = new Set<string>(); for (const t of temps) for (const c of crowds) best.add(SPECIAL_IDS.slice().sort((a, b) => value(b, t, c) - value(a, t, c))[0]);
    expect(best.size).toBe(4); for (const s of SPECIAL_IDS) expect(temps.some(t => value(s, t, 'mixed') < 0), s).toBe(true);
  });
  it('reward choosing over habit', () => {
    const T = BOTS.thoughtful, avg = (b: Bot) => { let n = 0; for (let i = 0; i < 60; i++) n += play(b, i * 7 + 1, 'careful').you; return n / 6000; }, chosen = avg(T);
    for (const special of SPECIAL_IDS) expect(chosen, special).toBeGreaterThan(avg({ want: T.want, choose: m => ({ ...T.choose(m), special }) }) + 10);
  });
  it('are the same for both sides, and locked ones cannot be used', () => {
    for (let s = 0; s < 40; s++) { let m = newMatch(s, 'premium', ['mint']); while (m.phase !== 'over') m = nextDay(playDay(m, D({ special: 'honey' })).match); expect(m.you.log.every(d => d.decision.special === null)).toBe(true); for (const d of m.rivals[0].log) expect([null, 'mint']).toContain(d.decision.special); }
  });
  it('unlock by playing', () => {
    expect(unlocked({ played: 0, won: 0, beaten: [] })).toEqual(['mint']); expect(unlocked({ played: 1, won: 0, beaten: [] })).toEqual(['mint', 'strawberry']); expect(unlocked({ played: 5, won: 4, beaten: ['a', 'b', 'c'] })).toEqual(SPECIAL_IDS);
  });
});

describe('offers', () => {
  it('coach party: sold before opening, paid at the agreed price', () => {
    const m = withOffer('coach'), o = todayOffer(m)!, l = playDay(m, D({ accept: true, cups: 5 })).match.you.log[0];
    expect(l.decision.cups).toBe(o.cups); expect(l.result.presold).toBe(o.cups); expect(l.result.sold).toBe(0); expect(l.ledger.extra).toBe(o.cups * o.price); expect(l.ledger.revenue).toBe(o.cups * o.price);
  });
  it('half-price lemons: cheaper cups for a fee', () => { const m = withOffer('lemons'), o = todayOffer(m)!; expect(unitCost(D({ accept: true }), o)).toBe(unitCost(D()) - 9); expect(playDay(m, D({ accept: true })).match.you.log[0].ledger.offer).toBe(o.fee); });
  it('critic: pays only when customers are happy enough', () => {
    for (let s = 0, n = 0; n < 40; s += 7, n++) { const m = withOffer('judge', s), o = todayOffer(m)!, l = playDay(m, D({ accept: true, price: 60 + (n % 5) * 40 })).match.you.log[0]; expect(l.ledger.extra).toBe(l.result.sold && l.result.satisfaction >= o.target ? o.prize : 0); }
  });
  it('helper: fewer people give up', () => {
    let a = 0, b = 0; for (let s = 0; s < 400; s += 10) { const m = withOffer('helper', s), d = D({ cups: 32, price: 80 }); a += playDay(m, d).match.you.log[0].result.lostQueue; b += playDay(m, { ...d, accept: true }).match.you.log[0].result.lostQueue; } expect(b).toBeLessThan(a * 0.6);
  });
  it('cannot be taken when you can’t deliver, or when there isn’t one', () => {
    const m = withOffer('coach'), o = todayOffer(m); m.you.cash = 1200; const dear = D({ accept: true, recipe: { lemons: 5, sugar: 5, ice: 5 } }); expect(canAccept(m.you, dear, o)).toBe(false); expect(fit(m.you, dear, o).accept).toBe(false); expect(playDay(newMatch(1), D({ accept: true })).match.you.log[0].decision.accept).toBe(false);
  });
  it('is not carried into the next day', () => { const m = withOffer('lemons'); m.days = 9; expect(nextDay(playDay(m, D({ accept: true })).match).you.next.accept).toBe(false); });
});
it('a new player with only mint still gets a fair fight', () => {
  let w = 0; for (const r of ['budget', 'premium', 'careful', 'bold', 'adaptive'] as const) for (let i = 0; i < 40; i++) { const x = play(BOTS.casual, i * 7 + 1, r, ['mint']); if (x.you > x.them) w++; } expect(w / 200).toBeGreaterThan(0.5); expect(w / 200).toBeLessThan(0.85);
});
