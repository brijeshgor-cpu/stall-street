import { expect, it } from 'vitest';
import { CONFIG, SPECIAL_IDS } from '../src/sim/config';
import { gossip, hindsight } from '../src/sim/insights';
import { newMatch, nextDay, playDay, type Match } from '../src/sim/match';
import type { MomentId } from '../src/sim/types';
import { momentCard } from '../src/ui/moment';
import { BOTS, ids } from './bots';

/** Every day of many matches, played by a decent player. */
function* days(n: number, bot = 'thoughtful'): Generator<Match> { for (let s = 0; s < n; s++) { let m = newMatch(s, ids[s % 5], SPECIAL_IDS, s % 6); while (m.phase !== 'over') { m.you.next = BOTS[bot].choose(m); yield m; m = nextDay(playDay(m, m.you.next).match); } } }
const seen: Partial<Record<MomentId, { n: number; up: number; down: number }>> = {}; let total = 0, asked = 0;

it('a choice never changes anything that has already happened', () => {
  for (const m of days(120)) {
    total++; const a = playDay(m, m.you.next, true), k = playDay(m, m.you.next, false), o = k.result.stalls[0].moment; if (!o) { expect(a.result).toEqual(k.result); continue; }
    asked++; expect(m.day).toBeGreaterThan(1); expect({ ...a.result.stalls[0].moment, act: false }).toEqual(o);
    const past = (r: typeof a) => r.result.people.filter(p => p.at < o.at); expect(past(a)).toEqual(past(k)); expect(past(k).length).toBeGreaterThan(5);
    const g = a.match.you.log.at(-1)!.ledger.profit - k.match.you.log.at(-1)!.ledger.profit, q = seen[o.id] ??= { n: 0, up: 0, down: 0 }; q.n++; if (g > 0) q.up++; if (g < 0) q.down++;
    expect(a.match.you.log.at(-1)!.swing).toBe(g); expect(k.match.you.log.at(-1)!.swing).toBe(-g || 0);
  }
}, 30000);
it('comes up often enough to matter, but not every day', () => { expect(asked / total).toBeGreaterThan(0.25); expect(asked / total).toBeLessThan(0.65); });
it('has no answer that is always right for a price', () => { for (const id of ['scarce', 'slow', 'undercut'] as const) { const q = seen[id]!; expect(q.n, id).toBeGreaterThan(10); expect(q.up / q.n, id).toBeGreaterThan(0.12); expect(q.down / q.n, id).toBeGreaterThan(0.12); } expect(seen.queue!.n).toBeGreaterThan(5); });

it('ignoring it is the same as carrying on, apart from the note in the results', () => {
  for (const m of days(15)) { const a = playDay(m, m.you.next), b = playDay(m, m.you.next, false); delete b.match.you.log.at(-1)!.swing; expect(a).toEqual(b); expect(hindsight(a.match.you)).toBeNull(); }
});
it('money and cups still add up, and prices stay legal', () => {
  for (const bot of ['casual', 'always classic']) for (const m of days(25, bot)) { const r = playDay(m, m.you.next, true); for (const [k, t] of [r.match.you, ...r.match.rivals].entries()) { const d = t.log.at(-1)!, x = d.result; expect(x.sold + x.presold + x.unsold).toBe(x.made); expect(r.result.people.filter(p => p.stall === k).reduce((n, p) => n + p.paid!, 0)).toBe(x.takings); if (x.moment) { expect(x.moment.to).toBeGreaterThanOrEqual(CONFIG.priceMin); expect(x.moment.to).toBeLessThanOrEqual(CONFIG.priceMax); expect(x.moment.to % 5).toBe(0); } } }
});
it('rivals have moments too, and don’t always act', () => {
  let act = 0, keep = 0; for (const m of days(40, 'casual')) { const t = playDay(m, m.you.next).match.rivals[0], o = t.log.at(-1)!.result.moment; if (o) { if (o.act) act++; else keep++; } if (o?.act && o.from !== o.to) expect(gossip(t)).toMatch(/price to £/); } expect(act).toBeGreaterThan(20); expect(keep).toBeGreaterThan(20);
});
it('every question and verdict reads properly', () => {
  for (const m of days(40)) for (const act of [true, false]) { const r = playDay(m, m.you.next, act), o = r.result.stalls[0].moment; if (!o) continue; const s = momentCard(r.match, o) + hindsight(r.match.you)!.text; expect(s).not.toMatch(/undefined|NaN|null|\b1 cups|\b0 cups/); if (o.id !== 'queue') expect(o.to, o.id).not.toBe(o.from); }
});
