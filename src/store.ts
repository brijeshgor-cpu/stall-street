import { STARS, type Career } from './sim/career';
import { ORDER } from './sim/places';
import { fit, placeOf, todayOffer, type Match } from './sim/match';
import { CONFIG, FORM, PERSONAS, SPECIALS } from './sim/config';
import type { SpecialId } from './sim/types';

export interface Save { v: 1; match: Match | null; career: Career | null; mode: 'quick' | 'career'; speed: 1 | 2; sound: boolean; played: number; won: number; best: number | null; beaten: string[]; /** Recent Quick Market results, which set how sharp the next rival is. */ form: number }
const KEY = 'stall-street';
export const fresh = (): Save => ({ v: 1, match: null, career: null, mode: 'quick', speed: 1, sound: true, played: 0, won: 0, best: null, beaten: [], form: 0 });

/** Extra ingredients earned so far. Kept for good, and shared with whoever you play. */
export const unlocked = (s: Pick<Save, 'played' | 'won' | 'beaten'>): SpecialId[] => ['mint', ...(s.played >= 1 ? ['strawberry' as const] : []), ...(s.won >= 1 ? ['ginger' as const] : []), ...(s.beaten.length >= 3 ? ['honey' as const] : [])];

const num = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
function goodTrader(t: any): boolean {
  return !!t && num(t.cash) && num(t.reputation) && num(t.spent) && Array.isArray(t.upgrades) && Array.isArray(t.log) && !!t.next?.recipe && num(t.next.price) && num(t.next.cups)
    && t.log.every((d: any) => num(d?.ledger?.profit) && num(d?.result?.sold) && !!d?.decision?.recipe && !!d?.forecast);
}
function goodMatch(m: any): m is Match {
  return !!m && m.v === 2 && Array.isArray(m.specials) && m.specials.every((x: any) => x in SPECIALS) && num(m.seed) && num(m.day) && m.day >= 1 && m.day <= m.days && m.days === CONFIG.days && ['prep', 'results', 'over'].includes(m.phase)
    && goodTrader(m.you) && Array.isArray(m.rivals) && m.rivals.length > 0 && m.rivals.every((r: any) => goodTrader(r) && r.persona in PERSONAS)
    && m.you.log.length === (m.phase === 'prep' ? m.day - 1 : m.day) && m.rivals.every((r: any) => r.log.length === m.you.log.length);
}
const obj = (x: any) => !!x && typeof x === 'object' && !Array.isArray(x);
function goodCareer(c: any): c is Career {
  const m = c?.match; if (c?.v !== 1 || !m || m.v !== 2 || m.mode !== 'career' || !ORDER.includes(m.place) || !['prep', 'results'].includes(m.phase)) return false;
  const shop = (s: any) => obj(s) && typeof s.name === 'string' && /^#[0-9a-f]{6}$/i.test(s.color) && num(s.tables) && Array.isArray(s.staff) && Array.isArray(s.decor);
  return num(m.seed) && num(m.day) && num(c.made) && num(c.days) && num(c.allMade) && obj(c.beaten) && Array.isArray(c.stars) && c.stars.every((x: any) => x in STARS) && Array.isArray(m.specials) && m.specials.every((x: any) => x in SPECIALS)
    && goodTrader(m.you) && num(m.you.kept) && (m.place === 'shop') === !!m.you.shop && (!m.you.shop || (shop(m.you.shop) && Array.isArray(m.you.next.menu))) && Array.isArray(m.rivals) && m.rivals.every((r: any) => goodTrader(r) && r.persona in PERSONAS) && (m.phase === 'prep' || (m.you.log.length > 0 && m.rivals.every((r: any) => r.log.length > 0)));
}
/** Matches saved before Career existed don't have its fields. */
const older = (m: any) => { if (m?.v === 2 && !m.place) { m.place = 'park'; for (const t of [m.you, ...(m.rivals ?? [])]) if (t) { t.kept ??= 0; t.shop ??= null; for (const d of t.log ?? []) if (d?.result) { d.result.takings ??= d.ledger?.revenue ?? 0; d.result.cakes ??= 0; d.result.noTable ??= 0; d.result.by ??= { lemonade: { made: d.result.made, sold: d.result.sold, comments: d.result.comments } }; } } } return m; };
/** Read whatever is there and keep only the parts that make sense. */
export function parse(text: string | null): Save {
  const s = fresh();
  try {
    const d = JSON.parse(text ?? 'null');
    if (!d || d.v !== 1) return s;
    if (d.speed === 2) s.speed = 2; if (d.sound === false) s.sound = false;
    if (num(d.played)) s.played = d.played; if (num(d.won)) s.won = d.won; if (num(d.best)) s.best = d.best; if (num(d.form)) s.form = Math.max(0, Math.min(FORM.max, d.form));
    if (Array.isArray(d.beaten)) s.beaten = d.beaten.filter((x: unknown) => typeof x === 'string' && x in PERSONAS);
    if (d.mode === 'career') s.mode = 'career';
    if (goodCareer(d.career)) { const c: Career = d.career, m = c.match; m.you.next = fit(m.you, m.you.next, m.phase === 'prep' ? todayOffer(m) : null, m.specials, placeOf(m)); s.career = c; }
    if (goodMatch(older(d.match))) { const m: Match = d.match; m.you.next = fit(m.you, m.you.next, m.phase === 'prep' ? todayOffer(m) : null, m.specials); s.match = m; }
  } catch { /* damaged save: start fresh */ }
  return s;
}
export function load(): Save { try { return parse(localStorage.getItem(KEY)); } catch { return fresh(); } }
export function save(s: Save) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage blocked or full: play on without saving */ } }
