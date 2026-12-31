import { PERSONAS } from '../sim/config';
import { clock, pounds } from '../sim/insights';
import type { Match } from '../sim/match';
import type { Moment } from '../sim/types';

/** The question put to the player part-way through trading. */
export function momentCard(m: Match, o: Moment): string {
  // Counted as the top of the screen does: people in the queue haven't been served yet.
  const d = m.you.log.at(-1)!, shop = !!m.you.shop, n = o.left + o.waiting, cups = `${n} ${n === 1 ? 'cup' : 'cups'}`, queuing = o.waiting ? ` and ${o.waiting} ${o.waiting === 1 ? 'person' : 'people'} queuing` : '', sold = d.result.made - n, time = clock(Math.floor(o.at / 5) * 5), hold = ['keep', shop ? 'Keep prices as they are' : `Stay at ${pounds(o.from)}`, 'Carry on as planned'];
  const to = (verb: string) => (shop ? `${verb} all prices` : `${verb} to ${pounds(o.to)}`), note = (s: string) => (shop ? `Lemonade to ${pounds(o.to)}. ${s}` : s), rival = o.by ? PERSONAS[m.rivals[o.by - 1].persona!].name : '';
  const [title, text, act, why, keep] = {
    queue: ['The queue is getting long', `${o.waiting} people are waiting and you still have ${cups} to sell.`, 'Serve faster', 'Shorter waits, less care', ['keep', 'Keep your pace', 'Happier customers']],
    scarce: ['Cups are running low', `It’s only ${time}. You have ${cups} left${queuing}.`, to('Raise'), note('Earn more, but some will walk'), hold],
    slow: ['Trade is slow', `You’ve sold ${sold} of ${d.result.made} by ${time}.`, to('Drop'), note('Sell more, earn less on each'), hold],
    undercut: [`${rival} cut their price`, `They’re now at ${pounds(o.by ? m.rivals[o.by - 1].log.at(-1)!.result.moment!.to : 0)}. You have ${cups} left.`, shop ? 'Cut all prices' : `Match ${pounds(o.to)}`, note('Compete, but earn less on each'), hold],
  }[o.id] as [string, string, string, string, string[]];
  return `<div class="card ask" role="group" aria-labelledby="ask"><h3 id="ask" tabindex="-1">${title}</h3><p>${text}</p><div class="duo"><button class="tog" data-do="act">${act}<span>${why}</span></button><button class="tog" data-do="keep">${keep[1]}<span>${keep[2]}</span></button></div></div>`;
}
