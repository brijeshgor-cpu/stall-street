import { CONFIG as C, PERSONAS, SPECIALS } from './config';
import type { Trader } from './match';
import { DRINKS } from './places';
import type { Comment, DrinkId, Recipe } from './types';

export interface Insight { title: string; text: string }
export const pounds = (p: number) => `${p < 0 ? '−' : ''}£${(Math.abs(p) / 100).toFixed(2).replace(/\B(?=(\d{3})+\.)/g, ',')}`;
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

const OTHER: Record<Exclude<DrinkId, 'lemonade'>, [string, string, string, string]> = { warm: ['Not enough ginger', 'Too much ginger', 'Add more ginger, above all when it’s cold.', 'Use less ginger when it’s mild.'], fizz: ['A bit flat', 'Too fizzy', 'Add more fizz.', 'Use a little less fizz.'] };
const words = (k: Comment, id: DrinkId): string => (id === 'lemonade' ? COMMENTS[k] : k === 'needs-ice' ? OTHER[id][0] : k === 'too-icy' ? OTHER[id][1] : k === 'excellent' ? `Excellent ${DRINKS[id].name.toLowerCase()}` : COMMENTS[k]);

/** What customers said, most common first, including people who left. */
export function feedback(t: Trader): { text: string; n: number }[] {
  const { result: r, decision: d } = t.log.at(-1)!, extra = d.special ? SPECIALS[d.special].name.toLowerCase() : '';
  const all: { text: string; n: number }[] = [];
  const put = (text: string, n: number) => { const e = all.find(a => a.text === text); if (e) e.n += n; else if (n) all.push({ text, n }); };
  for (const [id, b] of Object.entries(r.by)) for (const [k, n] of Object.entries(b!.comments)) put(k === 'loved-special' ? `Loved the ${extra}` : k === 'odd-special' ? `Not sure about the ${extra}` : words(k as Comment, id as DrinkId), n!);
  put('No free table', r.noTable);
  put('Ran out of stock', r.lostSoldOut); put('Service was too slow', r.lostQueue); put('Too expensive', r.lostPrice);
  return all.filter(a => a.n >= 2).sort((a, b) => b.n - a.n).slice(0, 3);
}

/** How your lunchtime choice turned out, against what the other one would have earned. */
export function hindsight(t: Trader): Insight | null {
  const { swing, result: { moment: m } } = t.log.at(-1)!; if (!m || swing === undefined) return null;
  const [did, other] = { queue: ['serving faster', 'keeping your pace'], scarce: ['raising the price', 'leaving the price alone'], slow: ['dropping the price', 'holding your price'], undercut: ['matching their price', 'holding your price'] }[m.id], [mine, not] = m.act ? [did, other] : [other, did];
  return { title: swing >= 20 ? 'Good call' : swing <= -20 ? 'That call cost you' : 'It made little difference', text: `${cap(mine)} earned ${Math.abs(swing) < 20 ? 'about the same as' : `${pounds(Math.abs(swing))} ${swing > 0 ? 'more' : 'less'} than`} ${not} would have.${m.act && m.id === 'queue' ? ' Rushing left people a little less happy.' : ''}` };
}
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/** A rival's slip, or what they picked up from you. Only said when it made a difference. */
export function gossip(t: Trader): string {
  const { decision: d, result: r } = t.log.at(-1)!, waste = r.unsold > r.made * 0.25, out = r.soldOutAt !== null, m = r.moment;
  if (m?.act && m.to !== m.from) return `They ${m.to < m.from ? 'cut' : 'raised'} their price to ${pounds(m.to)} at ${clock(m.at)}.`;
  switch (d.note) {
    case 'toomany': return waste ? `They made far too many and threw away ${r.unsold}.` : '';
    case 'toofew': return out ? `They made too few and ran out by ${clock(r.soldOutAt!)}.` : '';
    case 'toodear': return r.lostPrice > 4 ? 'They got greedy, and people walked away from the price.' : '';
    case 'wrongday': return 'They got the ice wrong for the weather.';
    case 'cheaper': return 'They cut their price after seeing yours.';
    case 'copied': return d.special ? `They’ve borrowed your ${SPECIALS[d.special].name.toLowerCase()} idea.` : '';
    case 'busier': return 'They saw you sell out, so they made more.';
    default: return '';
  }
}

/** What yesterday's customers made of each ingredient. Null before the first sale. */
export function tasting(t: Trader, id: DrinkId = 'lemonade'): Record<keyof Recipe, { text: string; ok: boolean }> | null {
  const r = t.log.at(-1)?.result.by[id]; if (!r?.sold) return null;
  const say = (...cs: [Comment, string][]) => { const top = cs.map(([k, text]) => ({ text, n: r.comments[k] ?? 0 })).sort((a, b) => b.n - a.n)[0]; return top.n >= Math.max(2, r.sold * 0.12) ? { text: top.text, ok: false } : { text: 'No complaints', ok: true }; };
  return { lemons: say(['watery', 'Too weak']), sugar: say(['too-sweet', 'Too sweet'], ['too-sour', 'Too sour']), ice: id === 'lemonade' ? say(['needs-ice', 'Too warm'], ['too-icy', 'Too icy']) : say(['needs-ice', 'Too little'], ['too-icy', 'Too much']) };
}

/** One or two reasons for how the day went, biggest money effect first. */
export function insights(t: Trader, rival?: Trader): Insight[] {
  const { result: r, decision: d, forecast: f, ledger: l, offer } = t.log.at(-1)!, o = rival?.log.at(-1), out: (Insight & { w: number })[] = [];
  const unit = r.made ? l.supplies / r.made : 0, margin = Math.max(0, d.price - unit), name = rival ? PERSONAS[rival.persona!].name : '';
  const add = (w: number, title: string, text: string) => out.push({ w, title, text });
  if (r.lostSoldOut > 2) add(r.lostSoldOut * margin, `You ran out at ${clock(r.soldOutAt ?? 0)}`, `${r.lostSoldOut} more people wanted a cup. Make more, or charge a little more, on a day like this.`);
  if (r.lostQueue > 2) add(r.lostQueue * margin, 'The queue cost you sales', `${r.lostQueue} people gave up on the wait. ${t.upgrades.includes('dispenser') ? t.shop && !t.shop.staff.includes('priya') ? 'Priya would serve them faster.' : 'A higher price would shorten the queue and earn more a cup.' : 'A dispenser would serve them faster.'}`);
  if (r.lostPrice > Math.max(4, r.sold * 0.25)) add(r.lostPrice * margin * 0.6, `${pounds(r.moment?.act ? Math.max(d.price, r.moment.to) : d.price)} put people off`, `${r.lostPrice} people would have bought at a lower price.${o && o.decision.price < d.price ? ` ${name} charged ${pounds(o.decision.price)}.` : ''}`);
  const waste = r.unsold - (t.shop || t.upgrades.includes('fridge') ? t.kept : 0);
  if (waste > Math.max(4, r.made * 0.2)) add(waste * unit * 1.5, `You threw away ${waste} cups`, `That’s ${pounds(Math.round(waste * unit))} of supplies. Make fewer when the crowd is small or it’s cold.`);
  if (t.shop) {
    if (r.noTable > Math.max(4, r.sold * 0.12)) add(r.noTable * d.price * 0.25, `${r.noTable} people found no free table`, 'They bought a drink but would have been happier sitting down. Another table would help.');
    const ids = Object.keys(r.by) as DrinkId[], gone = ids.find(i => r.by[i]!.made > 4 && r.by[i]!.sold >= r.by[i]!.made), left = ids.find(i => i !== gone && r.by[i]!.made - r.by[i]!.sold > r.by[i]!.made * 0.3);
    if (gone && left && r.soldOutAt === null) add(r.sold * margin * 0.12, `The ${DRINKS[gone].name.toLowerCase()} sold out first`, `You had ${DRINKS[left].name.toLowerCase()} left over. Shift some cups across on a day like this.`);
    for (const i of ids.filter(x => x !== 'lemonade')) { const c = r.by[i]!.comments, a = c['needs-ice'] ?? 0, b = c['too-icy'] ?? 0, n = Math.max(a, b); if (n > Math.max(3, r.by[i]!.sold * 0.3)) add(n * 25, `${DRINKS[i].name}: ${OTHER[i as 'warm'][a > b ? 0 : 1].toLowerCase()}`, OTHER[i as 'warm'][a > b ? 2 : 3]); }
  }
  const taste = Object.entries(r.by.lemonade?.comments ?? {}).filter(([k]) => k in TASTE).sort((a, b) => b[1]! - a[1]!)[0];
  if (taste && taste[1]! > r.by.lemonade!.sold * 0.3) { const x = TASTE[taste[0] as Comment]!; add(taste[1]! * 25, x.title, x.text); }
  if (d.special && (r.comments['odd-special'] ?? 0) > r.sold * 0.25) { const n = SPECIALS[d.special]; add((r.comments['odd-special'] ?? 0) * 25, `The ${n.name.toLowerCase()} didn’t suit today`, `It’s ${n.hint}. Leave it out when the day doesn’t fit.`); }
  if (d.accept && offer?.id === 'judge') add(1e6, l.extra ? 'The critic loved your stall' : 'The critic wasn’t won over', l.extra ? `You won ${pounds(l.extra)} for a ${pounds(offer.fee)} entry.` : `They wanted ${Math.round(offer.target * 100)}% happy customers and found ${Math.floor(r.satisfaction * 100)}%.`);
  if (d.accept && offer?.id === 'coach') add(offer.cups * (offer.price - unit) * 0.8, `The coach party paid ${pounds(l.extra)}`, r.lostSoldOut > 2 && offer.price < d.price ? `You later ran out, and those ${offer.cups} cups would have sold for more.` : 'Those cups were sold before you opened, whatever the weather.');
  if (!out.length && d.special && (r.comments['loved-special'] ?? 0) > r.sold * 0.4) add(1, `The ${SPECIALS[d.special].name.toLowerCase()} went down well`, 'People pay more for a cup they love. Try a higher price with it.');
  if (!out.length && r.satisfaction > 0.8 && r.sold + r.presold >= r.made * 0.95) add(1, 'Customers loved it', 'They’d pay a bit more. Try raising your price.');
  if (!out.length && f.temp === 'cold') add(1, 'A quiet day for everyone', 'Cold weather keeps people away. Spending little is the way to win a day like this.');
  if (!out.length) add(1, 'A solid day', `You matched the crowd well with ${r.made} cups at ${pounds(d.price)}.`);
  return out.sort((a, b) => b.w - a.w).slice(0, 2).map(({ title, text }) => ({ title, text }));
}
