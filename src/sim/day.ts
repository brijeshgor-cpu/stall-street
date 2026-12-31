import { CONFIG as C, CROWDS, MOMENT as M, SPECIALS, specialBonus } from './config';
import { DECOR, DRINKS, PLACES, SHOP, type Place } from './places';
import { gumbel, normal, rngFor } from './rng';
import type { Comment, CrowdId, DayResult, DrinkId, Forecast, LostWhy, MomentId, Person, Recipe, SpecialId, StallDay, StallInput, UpgradeId } from './types';

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const has = (s: StallInput, u: UpgradeId) => s.upgrades.includes(u);

export interface Palate { sugar: number; ice?: number; kind?: CrowdId }
/** How good a cup is to one person in today's weather, 0 to 1. */
export function quality(r: Recipe, temp: Forecast['temp'], juicer: boolean, p: Palate = { sugar: 0 }, special: SpecialId | null = null, place: Place = PLACES.park, drink: DrinkId = 'lemonade') {
  const t = C.taste, sweet = r.sugar + (special ? SPECIALS[special].sweet : 0) - (t.sugarBase + t.sugarPerLemon * r.lemons + place.sweet + p.sugar);
  const ice = r.ice - (DRINKS[drink].ideal[temp] + (drink === 'warm' ? 0 : p.ice ?? 0)), extra = specialBonus(special, temp, p.kind ?? 'mixed'), lemon = t.lemon[r.lemons] + (juicer ? C.juicer : 0);
  return { q: clamp(lemon + extra - t.sugarPenalty * sweet * sweet - t.icePenalty * ice * ice), sweet, ice, lemon, extra };
}
export const maxCupsFor = (upgrades: UpgradeId[], shop = false) => { const big = upgrades.includes('cooler'); return shop ? (big ? SHOP.cupsCooler : SHOP.cups) : big ? C.cups.cooler : C.baseCups; };

export function simulateDay(a: { seed: number; day: number; forecast: Forecast; stalls: StallInput[]; place?: Place; /** Asked when a stall has a moment: true to act. Left out, nobody has any. */ choose?: (stall: number, id: MomentId) => boolean; /** Which stalls may have one today. A rival's price cut can always prompt one. */ may?: boolean[] }): DayResult {
  const { forecast: f, stalls, place = PLACES.park } = a, r = rngFor(a.seed, a.day, 'crowd'), who = rngFor(a.seed, a.day, 'kinds'), cafe = rngFor(a.seed, a.day, 'cafe'), ch = C.choice;
  const passers = Math.round(f.low + r() * (f.high - f.low));

  // Draw the whole crowd first, so it's identical whatever anyone decides.
  const crowd = Array.from({ length: passers }, (_, id) => {
    const rush = r() < 0.55;
    const at = clamp(rush ? 75 + normal(r) * 27 : r() * C.dayMinutes, 1, C.dayMinutes - 2);
    const kind: CrowdId = who() < C.crowdShare ? f.crowd : 'mixed', K = CROWDS[kind];
    return { id, kind, ice: K.ice, at, dir: (r() < 0.5 ? 1 : -1) as 1 | -1, budget: K.price * Math.exp(normal(r) * ch.budgetSpread), sugar: K.sugar + normal(r) * C.taste.sugarPersonal,
      patience: K.patience * Math.max(5, C.service.patience + normal(r) * C.service.patienceSpread), stay: gumbel(r), see: stalls.map(() => r()), like: stalls.map(() => gumbel(r)),
      sits: cafe() < SHOP.wantSeat, stays: SHOP.stay + (cafe() - 0.5) * SHOP.stayVary, cake: cafe() < SHOP.cakeShare, mood: [0, gumbel(cafe), gumbel(cafe)] };
  }).sort((x, y) => x.at - y.at || x.id - y.id);

  const S = stalls.map(s => {
    const d = s.decision, shop = s.shop ?? null, items = [{ id: 'lemonade' as DrinkId, recipe: d.recipe, special: d.special ?? null, price: d.price, cups: d.cups, left: d.cups - (s.presold ?? 0) },
      ...(shop ? d.menu ?? [] : []).filter(m => m.cups > 0).map(m => ({ ...m, id: m.id as DrinkId, special: null, left: m.cups }))], made = items.reduce((n, i) => n + i.cups, 0);
    return {
      s, shop, items, sat: [] as number[], queue: [] as number[], lanes: Array(1 + (shop ? 1 : 0) + (has(s, 'staff') ? 1 : 0) + (s.helper ? 1 : 0)).fill(0) as number[], seats: Array(shop ? shop.tables * 2 : 0).fill(0) as number[],
      serve: C.service.minutes * (has(s, 'dispenser') ? C.service.dispenser : 1) * (shop?.staff.includes('priya') ? 0.5 : 1), max: has(s, 'stall') ? C.service.queueMaxLarge : C.service.queueMax,
      mood: 0,
      notice: clamp(ch.notice + (has(s, 'signage') ? ch.noticeSign : 0) + (d.promote ? ch.noticePromo : 0) + ch.noticeRep * (s.reputation - 0.5), 0.05, 0.97),
      d: { made, sold: 0, presold: s.presold ?? 0, unsold: 0, lostQueue: 0, lostSoldOut: 0, lostPrice: 0, soldOutAt: null, satisfaction: 0, reputation: s.reputation, comments: {}, longestQueue: 0, takings: 0, cakes: 0, noTable: 0,
        by: Object.fromEntries(items.map(i => [i.id, { made: i.cups, sold: 0, comments: {} }])) } as StallDay,
    };
  });

  // Moments are judged only on what has happened so far, so a choice can never change the past.
  const moments = (at: number) => { for (let k = S.length - 1; k >= 0; k--) {
    const x = S[k], left = x.items.reduce((n, i) => n + i.left, 0); if (x.d.moment || at < M.from || at > M.until || left <= 0) continue;
    const waiting = x.queue.filter(t => t > at).length, by = S.findIndex((o, j) => j !== k && o.d.moment?.act && o.d.moment.to < o.d.moment.from && o.d.moment.to < x.items[0].price * 0.95);
    const id: MomentId | null = by >= 0 ? 'undercut' : !a.may?.[k] ? null : waiting >= x.max * M.queue && left * x.serve / x.lanes.length >= (C.dayMinutes - at) * M.queueLeft ? 'queue' : at < M.until - 15 && left >= 2 && left <= x.d.made * M.scarce ? 'scarce' : at >= M.slowAt && left >= 8 && x.d.sold < x.d.made * (at / C.dayMinutes) * (k ? M.rivalSlow : M.slow) ? 'slow' : null;
    if (!id) continue;
    const act = a.choose!(k, id), round = (p: number) => Math.min(C.priceMax, Math.max(C.priceMin, Math.round(p / 5) * 5)), from = x.items[0].price, rate = id === 'scarce' ? M.raise : id === 'slow' ? M.cut : id === 'undercut' ? S[by].items[0].price / from : 1, to = round(from * rate);
    x.d.moment = { id, at, act, left, waiting, from, to, ...(id === 'undercut' && { by }) }; if (!act) continue;
    if (rate !== 1) for (const i of x.items) i.price = round(i.price * rate); if (id === 'queue') { x.serve *= M.rushServe; x.mood = -M.rushMood; } if (id === 'scarce') x.mood = -M.raiseMood;
  } };

  const people: Person[] = crowd.map((c, i) => {
    if (a.choose) moments(c.at);
    const p: Person = { id: i, kind: c.kind, at: c.at, dir: c.dir, stall: null };
    const opts = S.map((x, k) => {
      x.queue = x.queue.filter(t => t > c.at);
      const wait = Math.max(0, Math.min(...x.lanes) - c.at), patience = c.patience * (has(x.s, 'stall') ? C.service.patienceLarge : 1), seat = c.sits ? x.seats.findIndex(t => t <= c.at) : -1;
      const pull = ch.base + ch.reputation * (x.s.reputation - 0.5) - ch.wait * Math.min(1, wait / patience) ** 2 + (seat >= 0 ? SHOP.seatPull : 0) + (x.shop?.staff.includes('tom') ? SHOP.tomPull : 0)
        + (x.shop?.decor ?? []).reduce((n, d) => n + SHOP.decorPull + (DECOR[d].fan === c.kind ? SHOP.decorFan : 0), 0);
      const items = x.items.map((it, j) => {
        const D = DRINKS[it.id], Q = quality(it.recipe, f.temp, has(x.s, 'juicer'), c, it.special, place, it.id), fair = place.refPrice * D.ref * D.warmth[f.temp] * c.budget * (has(x.s, 'kiosk') ? C.kioskPrice : 1) * (seat >= 0 ? SHOP.seatPrice : 1);
        const score = (price: number) => pull + D.thirst[f.temp] + ch.quality * (Q.q - ch.qualityMid) - ch.price * (price / fair - 1) + (j ? c.like[k] * 0.6 + c.mood[j] * 0.6 : c.like[k]) * ch.noise;
        return { it, Q, fair, score, u: score(it.price) };
      }).sort((m, n) => n.u - m.u);
      return { k, x, items, wait, patience, seat, seen: c.see[k] < x.notice, u: items[0].u };
    });
    const stay = c.stay * ch.noise;
    const wanted = opts.filter(o => o.seen && o.u > stay).sort((m, n) => n.u - m.u);
    const lose = (k: number, why: LostWhy) => { p.lost ??= { stall: k, why }; const d = S[k].d; if (why === 'queue') d.lostQueue++; else if (why === 'soldout') d.lostSoldOut++; else d.lostPrice++; };

    for (const o of wanted) {
      const x = o.x, pick = o.items.find(q => q.it.left > 0 && q.u > stay);
      if (!pick) { lose(o.k, 'soldout'); x.sat.push(C.satisfaction.lost); continue; }
      if (x.queue.length >= x.max || o.wait > o.patience) { lose(o.k, 'queue'); x.sat.push(C.satisfaction.lost); continue; }
      const lane = x.lanes.indexOf(Math.min(...x.lanes)), start = Math.max(c.at, x.lanes[lane]), end = start + x.serve, by = x.d.by[pick.it.id]!;
      x.lanes[lane] = end; x.queue.push(end); pick.it.left--; x.d.sold++; by.sold++;
      x.d.longestQueue = Math.max(x.d.longestQueue, x.queue.length);
      if (x.items.every(q => q.left <= 0)) x.d.soldOutAt = end;
      const z = C.satisfaction, price = pick.it.price / pick.fair, w = Math.min(1, o.wait / o.patience), tom = x.shop?.staff.includes('tom') ? 0.08 : 0, crowded = x.shop && c.sits && o.seat < 0;
      const sat = clamp(z.base + z.quality * (pick.Q.q - ch.qualityMid) - z.price * (price - z.priceMid) - z.wait * w * w + tom + x.mood - (crowded ? 0.05 : 0));
      const comment = remark(sat, pick.Q, price, w), cake = !!x.shop?.staff.includes('lena') && c.cake, paid = pick.it.price + (cake ? SHOP.cake : 0) + (o.seat >= 0 ? SHOP.sitIn : 0);
      Object.assign(p, { stall: o.k, joined: c.at, served: end, satisfaction: sat, comment, drink: pick.it.id, paid });
      if (crowded) x.d.noTable++;
      if (o.seat >= 0) { x.seats[o.seat] = end + c.stays; Object.assign(p, { seat: o.seat, leaves: end + c.stays }); }
      x.d.takings += paid; if (cake) x.d.cakes++;
      x.sat.push(sat); x.d.comments[comment] = (x.d.comments[comment] ?? 0) + 1; by.comments[comment] = (by.comments[comment] ?? 0) + 1;
      break;
    }
    if (p.stall === null && !wanted.length) {
      const near = opts.filter(o => o.seen && o.items.some(q => q.score(q.it.price * ch.priceTest) > stay)).sort((m, n) => n.u - m.u)[0];
      if (near) lose(near.k, 'price');
    }
    return p;
  });

  S.forEach((x, k) => {
    const bought = people.filter(p => p.stall === k);
    x.d.unsold = x.items.reduce((n, i) => n + i.left, 0);
    x.d.satisfaction = bought.length ? bought.reduce((s, p) => s + p.satisfaction!, 0) / bought.length : 0;
    if (x.sat.length) x.d.reputation = clamp(x.s.reputation + C.reputation.speed * Math.min(1, x.sat.length / 12) * (x.sat.reduce((s, v) => s + v, 0) / x.sat.length - x.s.reputation));
  });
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
