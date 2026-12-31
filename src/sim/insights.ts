import { CONFIG as C, PERSONAS, SPECIALS } from './config';
import type { Trader } from './match';
import type { Comment, Recipe } from './types';

export interface Insight { title: string; text: string }
export const pounds = (p: number) => `${p < 0 ? '−' : ''}£${(Math.abs(p) / 100).toFixed(2)}`;
export const clock = (min: number) => { const m = Math.round(C.opensAt + min); return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; };
export const COMMENTS: Record<Comment, string> = {
  'great-value': 'Great value', excellent: 'Excellent lemonade', 'too-sweet': 'Too sweet', 'too-sour': 'Too sour', watery: 'A bit watery', 'needs-ice': 'Not cold enough',
  'too-icy': 'Too much ice', pricey: 'Too expensive', slow: 'Service was too slow', fine: 'Hit the spot', 'loved-special': 'Loved the extra', 'odd-special': 'Odd flavour',
};
const TASTE: Partial<Record<Comment, Insight>> = {
  'too-sweet': { title: 'It was too sweet', text: 'Use less sugar, or more lemon to balance it.' },
  'too-sour': { title: 'It was too sour', text: 'Add a little sugar to balance the lemons.' },
  watery: { title: 'It tasted watery', text: 'More lemons would make people happier, and happy customers come back.' },
  'needs-ice': { title: 'It wasn’t cold enough', text: 'Add more ice when it’s warm.' },
  'too-icy': { title: 'There was too much ice', text: 'Cut the ice when it’s cool.' },
};

/** What customers said, most common first, including people who left. */
export function feedback(t: Trader): { text: string; n: number }[] {
  const { result: r, decision: d } = t.log.at(-1)!, extra = d.special ? SPECIALS[d.special].name.toLowerCase() : '';
  const all = Object.entries(r.comments).map(([k, n]) => ({ text: k === 'loved-special' ? `Loved the ${extra}` : k === 'odd-special' ? `Not sure about the ${extra}` : COMMENTS[k as Comment], n: n! }));
  const put = (text: string, n: number) => { const e = all.find(a => a.text === text); if (e) e.n += n; else if (n) all.push({ text, n }); };
  put('Ran out of stock', r.lostSoldOut); put('Service was too slow', r.lostQueue); put('Too expensive', r.lostPrice);
  return all.filter(a => a.n >= 2).sort((a, b) => b.n - a.n).slice(0, 3);
}

/** What yesterday's customers made of each ingredient. Null before the first sale. */
export function tasting(t: Trader): Record<keyof Recipe, { text: string; ok: boolean }> | null {
  const r = t.log.at(-1)?.result; if (!r?.sold) return null;
  const say = (...cs: [Comment, string][]) => { const top = cs.map(([k, text]) => ({ text, n: r.comments[k] ?? 0 })).sort((a, b) => b.n - a.n)[0]; return top.n >= Math.max(2, r.sold * 0.12) ? { text: top.text, ok: false } : { text: 'No complaints', ok: true }; };
  return { lemons: say(['watery', 'Too weak']), sugar: say(['too-sweet', 'Too sweet'], ['too-sour', 'Too sour']), ice: say(['needs-ice', 'Too warm'], ['too-icy', 'Too icy']) };
}

/** One or two reasons for how the day went, biggest money effect first. */
export function insights(t: Trader, rival: Trader): Insight[] {
  const { result: r, decision: d, forecast: f, ledger: l, offer } = t.log.at(-1)!, o = rival.log.at(-1)!, out: (Insight & { w: number })[] = [];
  const unit = r.made ? l.supplies / r.made : 0, margin = Math.max(0, d.price - unit), name = PERSONAS[rival.persona!].name;
  const add = (w: number, title: string, text: string) => out.push({ w, title, text });
  if (r.lostSoldOut > 2) add(r.lostSoldOut * margin, `You ran out at ${clock(r.soldOutAt ?? 0)}`, `${r.lostSoldOut} more people wanted a cup. Make more, or charge a little more, on a day like this.`);
  if (r.lostQueue > 2) add(r.lostQueue * margin, 'The queue cost you sales', `${r.lostQueue} people gave up on the wait. ${t.upgrades.includes('dispenser') ? 'A higher price would shorten the queue and earn more a cup.' : 'A dispenser would serve them faster.'}`);
  if (r.lostPrice > Math.max(4, r.sold * 0.25)) add(r.lostPrice * margin * 0.6, `${pounds(d.price)} put people off`, `${r.lostPrice} people would have bought at a lower price.${o.decision.price < d.price ? ` ${name} charged ${pounds(o.decision.price)}.` : ''}`);
  if (r.unsold > Math.max(4, r.made * 0.2)) add(r.unsold * unit * 1.5, `You threw away ${r.unsold} cups`, `That’s ${pounds(Math.round(r.unsold * unit))} of supplies. Make fewer when the crowd is small or it’s cold.`);
  const taste = Object.entries(r.comments).filter(([k]) => k in TASTE).sort((a, b) => b[1]! - a[1]!)[0];
  if (taste && taste[1]! > r.sold * 0.25) { const x = TASTE[taste[0] as Comment]!; add(taste[1]! * 25, x.title, x.text); }
  if (d.special && (r.comments['odd-special'] ?? 0) > r.sold * 0.25) { const n = SPECIALS[d.special]; add((r.comments['odd-special'] ?? 0) * 25, `The ${n.name.toLowerCase()} didn’t suit today`, `It’s ${n.hint}. Leave it out when the day doesn’t fit.`); }
  if (d.accept && offer?.id === 'judge') add(1e6, l.extra ? 'The critic loved your stall' : 'The critic wasn’t won over', l.extra ? `You won ${pounds(l.extra)} for a ${pounds(offer.fee)} entry.` : `They wanted ${Math.round(offer.target * 100)}% happy customers and found ${Math.floor(r.satisfaction * 100)}%.`);
  if (d.accept && offer?.id === 'coach') add(offer.cups * (offer.price - unit) * 0.8, `The coach party paid ${pounds(l.extra)}`, r.lostSoldOut > 2 && offer.price < d.price ? `You later ran out, and those ${offer.cups} cups would have sold for more.` : 'Those cups were sold before you opened, whatever the weather.');
  if (!out.length && d.special && (r.comments['loved-special'] ?? 0) > r.sold * 0.4) add(1, `The ${SPECIALS[d.special].name.toLowerCase()} went down well`, 'People pay more for a cup they love. Try a higher price with it.');
  if (!out.length && r.satisfaction > 0.8 && r.sold + r.presold >= r.made * 0.95) add(1, 'Customers loved it', 'They’d pay a bit more. Try raising your price.');
  if (!out.length && f.temp === 'cold') add(1, 'A quiet day for everyone', 'Cold weather keeps people away. Spending little is the way to win a day like this.');
  if (!out.length) add(1, 'A solid day', `You matched the crowd well with ${r.made} cups at ${pounds(d.price)}.`);
  return out.sort((a, b) => b.w - a.w).slice(0, 2).map(({ title, text }) => ({ title, text }));
}
