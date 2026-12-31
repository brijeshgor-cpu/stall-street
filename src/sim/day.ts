import { CONFIG as C, CROWDS, SPECIALS, specialBonus } from './config';
import { gumbel, normal, rngFor } from './rng';
import type { Comment, CrowdId, DayResult, Forecast, LostWhy, Person, Recipe, SpecialId, StallDay, StallInput, UpgradeId } from './types';

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const has = (s: StallInput, u: UpgradeId) => s.upgrades.includes(u);

export interface Palate { sugar: number; ice?: number; kind?: CrowdId }
/** How good a cup is to one person in today's weather, 0 to 1. */
export function quality(r: Recipe, temp: Forecast['temp'], juicer: boolean, p: Palate = { sugar: 0 }, special: SpecialId | null = null) {
  const t = C.taste, sweet = r.sugar + (special ? SPECIALS[special].sweet : 0) - (t.sugarBase + t.sugarPerLemon * r.lemons + C.location.sweet + p.sugar), ice = r.ice - (C.weather.ice[temp] + (p.ice ?? 0)), extra = specialBonus(special, temp, p.kind ?? 'mixed');
  const lemon = t.lemon[r.lemons] + (juicer ? C.juicer : 0);
  return { q: clamp(lemon + extra - t.sugarPenalty * sweet * sweet - t.icePenalty * ice * ice), sweet, ice, lemon, extra };
}
export const maxCupsFor = (upgrades: UpgradeId[]) => (upgrades.includes('cooler') ? C.cups.cooler : C.baseCups);

export function simulateDay(a: { seed: number; day: number; forecast: Forecast; stalls: StallInput[] }): DayResult {
  const { forecast: f, stalls } = a, r = rngFor(a.seed, a.day, 'crowd'), who = rngFor(a.seed, a.day, 'kinds'), ch = C.choice;
  const passers = Math.round(f.low + r() * (f.high - f.low));

  // Draw the whole crowd first, so it's identical whatever anyone decides.
  const crowd = Array.from({ length: passers }, (_, id) => {
    const rush = r() < 0.55;
    const at = clamp(rush ? 75 + normal(r) * 27 : r() * C.dayMinutes, 1, C.dayMinutes - 2);
    const kind: CrowdId = who() < C.crowdShare ? f.crowd : 'mixed', K = CROWDS[kind];
    return { id, kind, ice: K.ice, at, dir: (r() < 0.5 ? 1 : -1) as 1 | -1, budget: K.price * Math.exp(normal(r) * ch.budgetSpread), sugar: K.sugar + normal(r) * C.taste.sugarPersonal,
      patience: K.patience * Math.max(5, C.service.patience + normal(r) * C.service.patienceSpread), stay: gumbel(r), see: stalls.map(() => r()), like: stalls.map(() => gumbel(r)) };
  }).sort((x, y) => x.at - y.at || x.id - y.id);

  const S = stalls.map(s => ({
    s, left: s.decision.cups - (s.presold ?? 0), sat: [] as number[], queue: [] as number[], lanes: Array(1 + (has(s, 'staff') ? 1 : 0) + (s.helper ? 1 : 0)).fill(0) as number[],
    serve: C.service.minutes * (has(s, 'dispenser') ? C.service.dispenser : 1), max: has(s, 'stall') ? C.service.queueMaxLarge : C.service.queueMax,
    notice: clamp(ch.notice + (has(s, 'signage') ? ch.noticeSign : 0) + (s.decision.promote ? ch.noticePromo : 0) + ch.noticeRep * (s.reputation - 0.5), 0.05, 0.97),
    d: { made: s.decision.cups, sold: 0, presold: s.presold ?? 0, unsold: 0, lostQueue: 0, lostSoldOut: 0, lostPrice: 0, soldOutAt: null, satisfaction: 0, reputation: s.reputation, comments: {}, longestQueue: 0 } as StallDay,
  }));

  const people: Person[] = crowd.map((c, i) => {
    const p: Person = { id: i, kind: c.kind, at: c.at, dir: c.dir, stall: null };
    const ref = C.location.refPrice * C.weather.price[f.temp] * c.budget;
    const opts = S.map((x, k) => {
      x.queue = x.queue.filter(t => t > c.at);
      const Q = quality(x.s.decision.recipe, f.temp, has(x.s, 'juicer'), c, x.s.decision.special ?? null), fair = ref * (has(x.s, 'kiosk') ? C.kioskPrice : 1);
      const wait = Math.max(0, Math.min(...x.lanes) - c.at), patience = c.patience * (has(x.s, 'stall') ? C.service.patienceLarge : 1);
      const score = (price: number) => ch.base + C.weather.thirst[f.temp] + ch.quality * (Q.q - ch.qualityMid) - ch.price * (price / fair - 1)
        + ch.reputation * (x.s.reputation - 0.5) - ch.wait * Math.min(1, wait / patience) ** 2 + c.like[k] * ch.noise;
      return { k, x, Q, fair, wait, patience, seen: c.see[k] < x.notice, score, u: score(x.s.decision.price) };
    });
    const stay = c.stay * ch.noise;
    const wanted = opts.filter(o => o.seen && o.u > stay).sort((m, n) => n.u - m.u);
    const lose = (k: number, why: LostWhy) => { p.lost ??= { stall: k, why }; const d = S[k].d; if (why === 'queue') d.lostQueue++; else if (why === 'soldout') d.lostSoldOut++; else d.lostPrice++; };

    for (const o of wanted) {
      const x = o.x;
      if (x.left <= 0) { lose(o.k, 'soldout'); x.sat.push(C.satisfaction.lost); continue; }
      if (x.queue.length >= x.max || o.wait > o.patience) { lose(o.k, 'queue'); x.sat.push(C.satisfaction.lost); continue; }
      const lane = x.lanes.indexOf(Math.min(...x.lanes)), start = Math.max(c.at, x.lanes[lane]), end = start + x.serve;
      x.lanes[lane] = end; x.queue.push(end); x.left--; x.d.sold++;
      x.d.longestQueue = Math.max(x.d.longestQueue, x.queue.length);
      if (x.left === 0) x.d.soldOutAt = end;
      const z = C.satisfaction, price = x.s.decision.price / o.fair, w = Math.min(1, o.wait / o.patience);
      const sat = clamp(z.base + z.quality * (o.Q.q - ch.qualityMid) - z.price * (price - z.priceMid) - z.wait * w * w);
      const comment = remark(sat, o.Q, price, w);
      Object.assign(p, { stall: o.k, joined: c.at, served: end, satisfaction: sat, comment });
      x.sat.push(sat); x.d.comments[comment] = (x.d.comments[comment] ?? 0) + 1;
      break;
    }
    if (p.stall === null && !wanted.length) {
      const near = opts.filter(o => o.seen && o.score(o.x.s.decision.price * ch.priceTest) > stay).sort((m, n) => n.u - m.u)[0];
      if (near) lose(near.k, 'price');
    }
    return p;
  });

  for (const x of S) {
    const bought = people.filter(p => p.stall === S.indexOf(x));
    x.d.unsold = x.left;
    x.d.satisfaction = bought.length ? bought.reduce((s, p) => s + p.satisfaction!, 0) / bought.length : 0;
    if (x.sat.length) x.d.reputation = clamp(x.s.reputation + C.reputation.speed * Math.min(1, x.sat.length / 12) * (x.sat.reduce((s, v) => s + v, 0) / x.sat.length - x.s.reputation));
  }
  return { people, stalls: S.map(x => x.d), passers };
}

function remark(sat: number, Q: { sweet: number; ice: number; lemon: number; extra: number; q: number }, price: number, wait: number): Comment {
  const issues: [Comment, number][] = [
    ['too-sweet', Q.sweet > 0 ? 0.055 * Q.sweet ** 2 : 0], ['too-sour', Q.sweet < 0 ? 0.055 * Q.sweet ** 2 : 0],
    ['needs-ice', Q.ice < 0 ? 0.036 * Q.ice ** 2 : 0], ['too-icy', Q.ice > 0 ? 0.036 * Q.ice ** 2 : 0],
    ['odd-special', Q.extra < -0.04 ? 0.09 - Q.extra * 0.4 : 0], ['watery', Math.max(0, 0.62 - Q.lemon)], ['pricey', Math.max(0, 0.32 * (price - 1.02))], ['slow', 0.2 * wait * wait],
  ];
  const [c, v] = issues.sort((a, b) => b[1] - a[1])[0];
  if (v > 0.1 || (sat < 0.62 && v > 0.04)) return c;
  if (Q.extra > 0.08) return 'loved-special';
  if (Q.q > 0.74) return 'excellent';
  return price < 0.88 ? 'great-value' : 'fine';
}
