import { expect, it } from 'vitest';
import { PRESETS } from '../src/sim/config';
import { newMatch, playDay } from '../src/sim/match';
import { fresh, load, parse, save } from '../src/store';

const played = () => playDay(newMatch(7), { recipe: PRESETS.classic, cups: 30, price: 120, promote: false }).match;
it('restores a traded day at its results, so it cannot be replayed', () => {
  const m = played(), s = parse(JSON.stringify({ ...fresh(), match: m }));
  expect(s.match).toEqual(m); expect(s.match!.phase).toBe('results');
});
it('starts fresh from missing, damaged or foreign data', () => { for (const t of [null, '', '{', '[]', '5', '{"v":9}']) expect(parse(t)).toEqual(fresh()); });
it('drops a broken match but keeps settings', () => {
  const m: any = played(); m.you.cash = null;
  const s = parse(JSON.stringify({ ...fresh(), won: 3, match: m })); expect(s.match).toBeNull(); expect(s.won).toBe(3);
});
it('survives blocked storage', () => { expect(() => save(fresh())).not.toThrow(); expect(load()).toEqual(fresh()); });
