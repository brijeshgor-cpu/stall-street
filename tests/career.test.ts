import { describe, expect, test } from 'vitest';
import { PRESETS } from '../src/sim/config';
import { canMove, canShopBuy, careerDay, careerNext, goals, move, newCareer, shopBuy, type Career } from '../src/sim/career';
import { costs, fit, maxCups, newMatch, placeOf, playDay, todayForecast } from '../src/sim/match';
import { DEPOSIT, ORDER, PLACES, SHOP } from '../src/sim/places';
import type { Decision } from '../src/sim/types';
import { fresh, parse } from '../src/store';
import { ids, play, type Bot } from './bots';
import { career } from './careerbots';

const ready = (c: Career): Career => { const n = structuredClone(c); n.made = 1e6; n.match.you.cash = 200000; n.match.you.reputation = 0.9; return n; };
const shopAt = (seed = 5) => { let c = newCareer(seed); while (c.match.place !== 'shop') c = move(ready(c), ['mint'], { name: 'Zest', color: '#e2412f' }); return c; };
const rich = (c: Career) => { const n = structuredClone(c); n.match.you.cash = 200000; return n; };

describe('moving on', () => {
  test('the first street has no rival, and each move adds what it promises', () => {
    let c = newCareer(3); expect(c.match.place).toBe('street'); expect(c.match.rivals).toHaveLength(0); expect(canMove(c)).toBe(false); expect(move(c, ['mint'])).toBe(c);
    for (const id of ORDER.slice(1)) { c = move(ready(c), ['mint'], { name: '', color: '#ffd92e' }); expect(c.match.place).toBe(id); expect(c.match.rivals).toHaveLength(PLACES[id].rivals); expect(new Set(c.match.rivals.map(r => r.persona)).size).toBe(PLACES[id].rivals); expect(c.made).toBe(0); }
    expect(c.match.you.shop!.name).toBe('The Lemon Corner'); expect(goals(c)).toHaveLength(0);
  });
  test('the shop costs the deposit and needs it saved first', () => {
    let c = newCareer(3); c = move(ready(c), ['mint']); c = move(ready(c), ['mint']); const poor = ready(c); poor.match.you.cash = DEPOSIT - 1; expect(canMove(poor)).toBe(false);
    const up = ready(c); up.match.you.upgrades = ['cooler']; const s = move(up, ['mint']); expect(s.match.you.cash).toBeLessThan(200000 - DEPOSIT + 10000); expect(s.match.you.upgrades).toEqual(['cooler']);
  });
  test('the rival you beat most opens the shop near yours', () => { let c = newCareer(3); while (c.match.place !== 'high') c = move(ready(c), ['mint']); c = ready(c); c.beaten = { careful: 2, bold: 7 }; expect(move(c, ['mint']).match.rivals[0].persona).toBe('bold'); });
});

describe('the shop', () => {
  test('the whole menu shares one storage limit and one purse', () => {
    const c = rich(shopAt()), t = c.match.you, p = placeOf(c.match), big: Decision = { ...t.next, cups: 999, menu: [{ id: 'warm', recipe: { lemons: 3, sugar: 3, ice: 3 }, cups: 999, price: 150 }] };
    const a = fit(t, big, null, ['mint'], p); expect(a.cups + a.menu!.reduce((n, i) => n + i.cups, 0)).toBeLessThanOrEqual(SHOP.cups);
    t.cash = 9000; const b = fit(t, { ...big, cups: 30 }, null, ['mint'], p), k = costs(t, b, null, p); expect(k.supplies + k.rent).toBeLessThanOrEqual(9000); expect(b.menu![0].cups).toBe(maxCups(t, b, null, p, 'warm'));
  });
  test('fizz needs its machine', () => { const c = rich(shopAt()), fizz = { id: 'fizz' as const, recipe: { lemons: 3, sugar: 3, ice: 4 }, cups: 9, price: 180 }, ask = (x: Career) => fit(x.match.you, { ...x.match.you.next, menu: [fizz] }, null, ['mint'], placeOf(x.match)).menu!.some(i => i.id === 'fizz'); expect(ask(c)).toBe(false); expect(ask(shopBuy(c, 'fizz'))).toBe(true); });
  test('tables stop at six, the team at two, and nothing is sold twice', () => {
    let c = rich(shopAt()); for (let i = 0; i < 9; i++) c = shopBuy(c, 'table'); expect(c.match.you.shop!.tables).toBe(SHOP.maxTables);
    for (const s of ['priya', 'tom', 'lena', 'mural', 'mural'] as const) c = shopBuy(c, s); expect(c.match.you.shop!.staff).toEqual(['priya', 'tom']); expect(c.match.you.shop!.decor).toEqual(['mural']);
    const broke = shopAt(); broke.match.you.cash = 3000; expect(canShopBuy(broke, 'table')).toBe(false);
  });
  test('sales, cups and takings add up across drinks, cake and tables', () => {
    let c = rich(shopAt(11)); for (const b of ['fizz', 'lena', 'table', 'table'] as const) c = shopBuy(c, b);
    for (let i = 0; i < 6; i++) {
      const n = c.match.you.next, r = careerDay(c, { ...n, cups: 40, menu: n.menu!.map(x => ({ ...x, cups: 20 })) }), d = r.career.match.you.log.at(-1)!.result, mine = r.result.people.filter(p => p.stall === 0), by = Object.values(d.by);
      expect(by.reduce((a, b) => a + b!.sold, 0)).toBe(d.sold); expect(by.reduce((a, b) => a + b!.made, 0)).toBe(d.made); expect(d.sold + d.presold + d.unsold).toBe(d.made); expect(mine).toHaveLength(d.sold); expect(mine.reduce((a, p) => a + p.paid!, 0)).toBe(d.takings);
      const seats: Record<number, number> = {}; for (const p of mine.filter(x => x.seat !== undefined).sort((a, b) => a.at - b.at)) { expect(p.seat!).toBeLessThan(c.match.you.shop!.tables * 2); expect(p.at).toBeGreaterThanOrEqual(seats[p.seat!] ?? 0); seats[p.seat!] = p.leaves!; }
      c = careerNext(r.career);
    }
  });
});

describe('keeping it fair', () => {
  test('a refrigerator keeps half the unsold lemonade, free tomorrow', () => { const c = newCareer(4), t = c.match.you; t.upgrades.push('fridge'); t.cash = 20000; const r = careerDay(c, { ...t.next, cups: 32, price: 300 }).career.match.you, d = r.log[0].result; expect(d.unsold).toBeGreaterThan(5); expect(r.kept).toBe(Math.floor(d.unsold / 2)); expect(costs(r, { ...r.next, cups: r.kept }, null, PLACES.street).supplies).toBe(0); });
  test('someone broke can always climb back, everywhere', () => {
    for (const id of ORDER) for (let seed = 1; seed < 7; seed++) {
      let c = newCareer(seed); while (c.match.place !== id) c = move(ready(c), ['mint']); c.match.you.cash = -500; c.match.you.reputation = 0.35;
      for (let d = 0; d < 25; d++) { const t = todayForecast(c.match).temp; c = careerNext(careerDay(c, { ...c.match.you.next, recipe: { ...PRESETS.classic, ice: { cold: 1, mild: 3, hot: 4 }[t] }, price: 125, cups: { cold: 15, mild: 25, hot: 30 }[t] }).career); }
      expect(c.match.you.cash, `${id} seed ${seed}`).toBeGreaterThan(1500);
    }
  });
  test('good and average players both reach the shop in a sensible time', () => {
    const days = (skill: 'good' | 'casual') => { const all = [1, 2, 3, 4, 5, 6].map(s => career(s * 17, { skill }, 1, 90)); all.forEach(a => expect(a.c.match.place).toBe('shop')); return all.reduce((n, a) => n + a.days - 1, 0) / all.length; };
    const good = days('good'), casual = days('casual'); expect(good).toBeGreaterThan(18); expect(good).toBeLessThan(36); expect(casual).toBeGreaterThan(good); expect(casual).toBeLessThan(60);
  }, 30000);
  test('what you buy for the shop earns its price back within a month', () => {
    const made = (o: object) => { let n = 0; for (let s = 1; s < 13; s++) n += career(s * 13 + 3, { skill: 'good', ...o }, 30).stages.at(-1)!.perDay; return n / 12; }, all = made({});
    expect((all - made({ tables: false })) * 30).toBeGreaterThan(100); expect((all - made({ staff: false })) * 30).toBeGreaterThan(160); expect((all - made({ decor: false })) * 30).toBeGreaterThan(85); expect((all - made({ menu: false })) * 30).toBeGreaterThan(90);
  }, 60000);
  test('the help guide’s starting points beat most rivals', () => {
    const guide: Bot = { choose: m => { const f = todayForecast(m), t = f.temp; return { recipe: { ...PRESETS.classic, ice: { cold: 1, mild: 3, hot: 4 }[t] }, price: { cold: 105, mild: 130, hot: 160 }[t], cups: Math.round((f.low + f.high) / 8), promote: false }; } };
    let w = 0; for (const r of ids) for (let s = 0; s < 30; s++) { const x = play(guide, s * 7 + 1, r, ['mint']); if (x.you > x.them) w++; } expect(w / 150).toBeGreaterThan(0.5);
  }, 20000);
});

describe('saving', () => {
  test('a career survives a save, at every stage', () => { let c = newCareer(8); for (let i = 0; i < 4; i++) { c = careerNext(careerDay(c, c.match.you.next).career); const s = parse(JSON.stringify({ ...fresh(), mode: 'career', career: c })); expect(s.career).toEqual(c); expect(s.mode).toBe('career'); c = move(ready(c), ['mint'], { name: 'Zest', color: '#e2412f' }); } });
  test('a damaged career is dropped without touching the rest', () => { const c: any = shopAt(); c.match.you.shop.color = '"><script>'; const s = parse(JSON.stringify({ ...fresh(), won: 3, career: c })); expect(s.career).toBeNull(); expect(s.won).toBe(3); });
  test('a Quick Market match saved before Career existed carries on', () => {
    const m: any = playDay(newMatch(9), newMatch(9).you.next).match; delete m.place; for (const t of [m.you, ...m.rivals]) { delete t.kept; delete t.shop; for (const d of t.log) for (const k of ['by', 'takings', 'cakes', 'noTable']) delete d.result[k]; }
    const s = parse(JSON.stringify({ v: 1, match: m, speed: 1, played: 2, won: 1, best: 500, beaten: [] })); expect(s.match?.place).toBe('park'); expect(s.match!.you.log[0].result.by.lemonade!.made).toBe(m.you.log[0].result.made);
  });
});
