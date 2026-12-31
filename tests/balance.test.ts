import { expect, it } from 'vitest';
import { ids, table } from './bots';

// 400 matches per strategy: enough to pin a win rate to about 5 points either way.
const T = table(Number(process.env.N ?? 80));
if (process.env.SHOW) console.table(Object.fromEntries(Object.entries(T).map(([k, v]) => [k, Object.fromEntries(Object.entries(v).map(([a, b]) => [a, +b.toFixed(2)]))])));

it('no fixed strategy wins more than 60% against the mixed field', () => {
  for (const [name, t] of Object.entries(T)) if (name !== 'casual' && name !== 'thoughtful') expect(t.win, name).toBeLessThanOrEqual(0.6);
});
it('every rival style can win and lose', () => { for (const i of ids) { expect(T[`style ${i}`].win, i).toBeGreaterThan(0.3); expect(T[`style ${i}`].avg, i).toBeGreaterThan(80); } });
it('skill pays: autopilot loses, reading the weather wins, investing wins big', () => {
  expect(T['always classic'].win).toBeLessThan(0.3); expect(T.casual.win).toBeGreaterThan(0.6); expect(T.thoughtful.avg).toBeGreaterThan(T.casual.avg + 20);
});
it('but even autopilot makes money', () => expect(T['always classic'].avg).toBeGreaterThan(50));
it('undercutting everyone is not a winning plan', () => expect(T['always cheapest'].win).toBeLessThan(0.3));
