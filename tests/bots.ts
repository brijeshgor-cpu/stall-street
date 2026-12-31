import { CROWDS, PERSONAS, PRESETS, SPECIALS, SPECIAL_IDS, specialBonus } from '../src/sim/config';
import { chooseUpgrade, decide, type RivalView } from '../src/sim/ai';
import { buyUpgrade, newMatch, nextDay, playDay, todayForecast, todayOffer, total, type Match } from '../src/sim/match';
import { PLACES } from '../src/sim/places';
import { rngFor } from '../src/sim/rng';
import type { Decision, PersonaId, SpecialId, UpgradeId } from '../src/sim/types';

export type Bot = { want?: (m: Match) => UpgradeId | null; choose: (m: Match) => Decision };
export const ids = Object.keys(PERSONAS) as PersonaId[];
const view = (m: Match): RivalView => ({ day: m.day, days: m.days, forecast: todayForecast(m), cash: m.you.cash, reputation: m.you.reputation, upgrades: m.you.upgrades, specials: m.specials, offer: todayOffer(m), place: { ...PLACES[m.place], skill: 0 }, shop: false, own: m.you.log, seen: [], pricesYesterday: m.rivals.flatMap(r => r.log.at(-1)?.decision.price ?? []) });
/** Plays one of the rival styles from the player's seat, using the same public view. */
const as = (id: PersonaId): Bot => ({ want: m => chooseUpgrade(PERSONAS[id], view(m)), choose: m => decide(PERSONAS[id], view(m), rngFor(m.seed, m.day, 'bot')) });
const fixed = (d: Partial<Decision>): Bot => ({ choose: () => ({ recipe: PRESETS.classic, cups: 40, price: 120, promote: false, ...d }) });
export const BOTS: Record<string, Bot> = {
  ...Object.fromEntries(ids.map(i => [`style ${i}`, as(i)])),
  'always cheapest': fixed({ recipe: PRESETS.budget, price: 75 }),
  'always classic': fixed({}),
  'always premium': fixed({ recipe: PRESETS.premium, price: 150 }),
  'always promote': fixed({ promote: true, price: 130 }),
  /** A new player who glances at the weather and never buys an upgrade. */
  casual: { choose: m => { const t = todayForecast(m).temp; return { recipe: PRESETS.classic, price: { cold: 105, mild: 125, hot: 150 }[t], cups: { cold: 20, mild: 30, hot: 32 }[t], promote: false }; } },
  /** A good player: suits recipe, price and stock to the day, and invests early. */
  thoughtful: { want: m => (m.day > 4 ? null : (['signage', 'cooler', 'dispenser'] as const).find(u => !m.you.upgrades.includes(u)) ?? null), choose: m => {
    const f = todayForecast(m), mid = (f.low + f.high) / 2, up = (m.you.upgrades.includes('signage') ? 1.15 : 1), k = CROWDS[f.crowd], o = todayOffer(m);
    const worth = (s: keyof typeof SPECIALS) => specialBonus(s, f.temp, 'mixed') + 0.6 * (SPECIALS[s].fans[f.crowd] ?? 0) - SPECIALS[s].cost / 250, special = m.specials.slice().sort((a, b) => worth(b) - worth(a))[0];
    const use = worth(special) > 0.05 ? special : null, lift = use ? 1 + (specialBonus(use, f.temp, 'mixed') + 0.6 * (SPECIALS[use].fans[f.crowd] ?? 0)) * 0.75 : 1;
    const cups = Math.round(mid * up * { cold: 0.23, mild: 0.27, hot: 0.24 }[f.temp]), coach = o?.id === 'coach' && f.temp !== 'hot';
    return { recipe: { lemons: f.temp === 'cold' ? 3 : 5, sugar: 3 + Math.round(k.sugar * 0.6 - (use ? SPECIALS[use].sweet : 0)), ice: { cold: 1, mild: 3, hot: 4 }[f.temp] }, price: Math.round({ cold: 105, mild: 145, hot: 190 }[f.temp] * k.price ** 0.6 * lift), cups: cups + (coach ? o.cups : 0), promote: false, special: use, accept: coach || o?.id === 'judge' };
  } },
};
export function play(bot: Bot, seed: number, rival: PersonaId, specials: SpecialId[] = SPECIAL_IDS, form = 0) {
  let m = newMatch(seed, rival, specials, form);
  while (m.phase !== 'over') { const w = bot.want?.(m); if (w) m = buyUpgrade(m, w); m = nextDay(playDay(m, bot.choose(m)).match); }
  return { you: total(m.you), them: total(m.rivals[0]) };
}
export type Row = { win: number; avg: number } & Record<string, number>;
/** Win rate and average profit of each strategy against every rival style, over the same seeds. */
export function table(n: number, names = Object.keys(BOTS)): Record<string, Row> {
  return Object.fromEntries(names.map(name => {
    let w = 0, money = 0; const by: Record<string, number> = {};
    for (const r of ids) { let k = 0; for (let s = 0; s < n; s++) { const x = play(BOTS[name], s * 7 + 1, r); if (x.you > x.them) k++; money += x.you; } by[r] = k / n; w += k; }
    return [name, { win: w / n / ids.length, avg: money / n / ids.length / 100, ...by }];
  }));
}
