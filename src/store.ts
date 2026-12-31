import { fit, type Match } from './sim/match';
import { CONFIG, PERSONAS } from './sim/config';

export type LookId = 'paper' | 'toy' | 'ink';
export interface Save { v: 1; match: Match | null; look: LookId; speed: 1 | 2; played: number; won: number; best: number | null; beaten: string[] }
const KEY = 'stall-street';
export const fresh = (): Save => ({ v: 1, match: null, look: 'paper', speed: 1, played: 0, won: 0, best: null, beaten: [] });

const num = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
function goodTrader(t: any): boolean {
  return !!t && num(t.cash) && num(t.reputation) && num(t.spent) && Array.isArray(t.upgrades) && Array.isArray(t.log) && !!t.next?.recipe && num(t.next.price) && num(t.next.cups)
    && t.log.every((d: any) => num(d?.ledger?.profit) && num(d?.result?.sold) && !!d?.decision?.recipe && !!d?.forecast);
}
function goodMatch(m: any): m is Match {
  return !!m && m.v === 1 && num(m.seed) && num(m.day) && m.day >= 1 && m.day <= m.days && m.days === CONFIG.days && ['prep', 'results', 'over'].includes(m.phase)
    && goodTrader(m.you) && Array.isArray(m.rivals) && m.rivals.length > 0 && m.rivals.every((r: any) => goodTrader(r) && r.persona in PERSONAS)
    && m.you.log.length === (m.phase === 'prep' ? m.day - 1 : m.day) && m.rivals.every((r: any) => r.log.length === m.you.log.length);
}
/** Read whatever is there and keep only the parts that make sense. */
export function parse(text: string | null): Save {
  const s = fresh();
  try {
    const d = JSON.parse(text ?? 'null');
    if (!d || d.v !== 1) return s;
    if (['paper', 'toy', 'ink'].includes(d.look)) s.look = d.look;
    if (d.speed === 2) s.speed = 2;
    if (num(d.played)) s.played = d.played; if (num(d.won)) s.won = d.won; if (num(d.best)) s.best = d.best;
    if (Array.isArray(d.beaten)) s.beaten = d.beaten.filter((x: unknown) => typeof x === 'string' && x in PERSONAS);
    if (goodMatch(d.match)) { const m: Match = d.match; m.you.next = fit(m.you, m.you.next); s.match = m; }
  } catch { /* damaged save: start fresh */ }
  return s;
}
export function load(): Save { try { return parse(localStorage.getItem(KEY)); } catch { return fresh(); } }
export function save(s: Save) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage blocked or full: play on without saving */ } }
