import { expect, it } from 'vitest';
import { FORM, PERSONAS, PRESETS, SPECIAL_IDS, nextForm } from '../src/sim/config';
import { gossip } from '../src/sim/insights';
import { newMatch, nextDay, playDay, type Match } from '../src/sim/match';
import type { Decision, PersonaId, RivalNote } from '../src/sim/types';
import { parse, fresh } from '../src/store';
import { BOTS, ids, play } from './bots';

const D: Decision = { recipe: PRESETS.classic, cups: 30, price: 120, promote: false };
const days = (m: Match) => { while (m.phase !== 'over') m = nextDay(playDay(m, BOTS.casual.choose(m)).match); return m.rivals[0].log; };

it('over a long run an average player wins about half and a strong one most, but not all', () => {
  const rate = (bot: string, n: number) => { let form = 0, won = 0; for (let i = 0; i < n; i++) { const x = play(BOTS[bot], i * 11 + 5, ids[(i * 7) % 5], undefined, form); if (x.you > x.them) won++; form = nextForm(form, x.you > x.them); } return won / n; };
  const casual = rate('casual', 250), strong = rate('thoughtful', 250);
  expect(casual).toBeGreaterThan(0.45); expect(casual).toBeLessThan(0.68); expect(strong).toBeGreaterThan(0.75); expect(strong).toBeLessThan(0.96);
}, 30000);

it('eases off faster than it sharpens, and stays in range', () => {
  expect(nextForm(0, false)).toBe(0); expect(nextForm(FORM.max, true)).toBe(FORM.max); expect(nextForm(3, false)).toBeLessThan(2); expect(FORM.max * FORM.skill).toBeLessThanOrEqual(0.65);
});

it('even the sharpest rivals slip up, but not most days', () => {
  const slips: RivalNote[] = ['toomany', 'toofew', 'toodear', 'wrongday'];
  for (const form of [0, FORM.max]) { const all = Array.from({ length: 60 }, (_, s) => days(newMatch(s, ids[s % 5], SPECIAL_IDS, form))).flat(), n = all.filter(d => slips.includes(d.decision.note!)).length / all.length; expect(n, `form ${form}`).toBeGreaterThan(0.1); expect(n, `form ${form}`).toBeLessThan(0.3); }
});

it("rivals never react to today's choices or anything they couldn't see", () => {
  for (let seed = 0; seed < 25; seed++) for (const form of [0, FORM.max]) {
    const m = newMatch(seed, undefined, SPECIAL_IDS, form), plan = (d: Decision) => { const x = playDay(m, d).match.rivals[0].log.at(-1)!.decision; return JSON.stringify(x); };
    expect(plan(D)).toBe(plan({ ...D, price: 60, cups: 5, special: 'mint', recipe: PRESETS.premium }));
    // Same price and extra, both with cups left: a different recipe and stock level must change nothing tomorrow except what sales did.
    const v = (recipe: Decision['recipe']) => { const n = structuredClone(nextDay(playDay(m, D).match)); n.you.log[0].decision.recipe = recipe; n.you.cash += 5000; n.you.upgrades = ['cooler']; n.you.reputation = 0.9; return JSON.stringify(playDay(n, D).match.rivals[0].log.at(-1)!.decision); };
    expect(v(PRESETS.budget)).toBe(v(PRESETS.premium));
  }
});

it('what the results say about a rival is true', () => {
  const said = new Set<string>();
  for (let s = 0; s < 120; s++) { let m = newMatch(s, undefined, SPECIAL_IDS, s % 6); while (m.phase !== 'over') { m = playDay(m, BOTS.casual.choose(m)).match; const t = m.rivals[0], d = t.log.at(-1)!, g = gossip(t), o = d.result.moment; if (g && !(o?.act && o.to !== o.from)) { said.add(d.decision.note!); if (d.decision.note === 'toofew') expect(d.result.soldOutAt).not.toBeNull(); if (d.decision.note === 'toomany') expect(d.result.unsold).toBeGreaterThan(5); if (d.decision.note === 'copied') expect(d.decision.special).toBe(m.you.log.at(-2)!.decision.special); expect(g).not.toMatch(/undefined|null|NaN/); } m = nextDay(m); } }
  expect(said.size).toBeGreaterThanOrEqual(6);
});

it('form is saved, kept in range, and old saves start gently', () => {
  expect(parse(JSON.stringify({ ...fresh(), form: 3 })).form).toBe(3); expect(parse(JSON.stringify({ ...fresh(), form: 99 })).form).toBe(FORM.max); const { form, ...old } = fresh(); expect(parse(JSON.stringify(old)).form).toBe(form);
  expect(Object.keys(PERSONAS)).toHaveLength(5 satisfies number); const p: PersonaId = 'bold'; expect(newMatch(1, p).form).toBe(0);
});
