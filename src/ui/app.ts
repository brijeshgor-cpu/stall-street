import { Market } from '../render/market';
import type { StallView } from '../render/stall';
import { RATE } from '../render/rate';
import { CONFIG as C, PERSONAS, PRESETS, UPGRADES, cupCost } from '../sim/config';
import { clock, feedback, insights, pounds } from '../sim/insights';
import { buyUpgrade, canBuy, canPromote, costs, fit, isHelped, maxCups, newMatch, nextDay, playDay, todayForecast, total, type Match } from '../sim/match';
import type { DayResult, Decision, Forecast, PersonaId, PresetId, Recipe, UpgradeId } from '../sim/types';
import { load, save, type LookId, type Save } from '../store';
import { homeIcon, upgradeIcon, weatherIcon } from './icons';

type Screen = 'home' | 'prep' | 'upgrades' | 'trade' | 'results' | 'over';
const LOOK_NAMES: Record<LookId, string> = { paper: 'Paper market', toy: 'Toy town', ink: 'Noon poster' };
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const describe = (f: Forecast) => f.temp === 'mild' ? `Mild and ${f.sky}` : `${cap(f.temp)} and ${f.sky}`;
const tip = (f: Forecast) => f.temp === 'hot' ? 'Thirsty weather. Add ice, and people will pay more.' : f.temp === 'cold' ? 'Few people want a cold drink. Make less and go easy on the ice.'
  : f.sky === 'rainy' ? 'Rain keeps the crowd small. Don’t make too much.' : 'A normal day. A fair price and a balanced recipe do well.';
const sign = (p: number) => `<span class="${p < 0 ? 'neg' : ''}">${pounds(p)}</span>`;

export class App {
  private s: Save = load(); private market: Market | null = null; private screen: Screen = 'home'; private custom = false; private arm: UpgradeId | null = null;
  private play: { result: DayResult; t: number; end: number; start: number; sold: number; queue: number[] } | null = null; private last = 0; private hold = 0;
  private calm = matchMedia('(prefers-reduced-motion: reduce)');

  constructor(canvas: HTMLCanvasElement, private ui: HTMLElement) {
    try { this.market = new Market(canvas, this.s.look); this.market.calm = this.calm.matches; } catch (e) { console.warn('3D view unavailable; playing without it.', e); canvas.remove(); }
    const fitView = () => this.market?.resize(innerWidth, innerHeight); fitView(); addEventListener('resize', fitView);
    this.calm.addEventListener('change', () => { if (this.market) this.market.calm = this.calm.matches; });
    ui.addEventListener('click', e => this.click(e)); ui.addEventListener('pointerdown', e => this.press(e)); for (const x of ['pointerup', 'pointercancel', 'pointerleave', 'blur']) addEventListener(x, () => this.release());
    ui.addEventListener('contextmenu', e => { if ((e.target as HTMLElement).closest('.stp')) e.preventDefault(); });
    document.documentElement.dataset.look = this.s.look; this.go('home'); requestAnimationFrame(t => { this.last = t; this.tick(t); });
  }
  private get m(): Match { return this.s.match!; }
  private set m(v: Match) { this.s.match = v; save(this.s); }
  private rivalName() { return PERSONAS[this.m.rivals[0].persona!].name; }

  // ---- time
  private tick = (now: number) => {
    const dt = Math.min(0.1, Math.max(0, (now - this.last) / 1000)); this.last = now; const p = this.play; let step = 0;
    if (p) { step = dt * RATE * this.s.speed; p.t += step; while (p.sold < p.queue.length && p.queue[p.sold] <= p.t) { p.sold++; this.market?.sale(this.m.you.log.at(-1)!.decision.price); } this.hud(); }
    try { this.market?.frame(dt, p ? p.t : null, step); } catch (e) { console.warn('3D view stopped; playing on without it.', e); this.market = null; }
    if (p && p.t >= p.end) this.finish(); requestAnimationFrame(this.tick);
  };
  private open() {
    const { match, result } = playDay(this.m, this.m.you.next);
    if (match.phase === 'over') { const a = total(match.you), b = total(match.rivals[0]), s = this.s; s.played++; if (a > b) { s.won++; const id = match.rivals[0].persona!; if (!s.beaten.includes(id)) s.beaten.push(id); } s.best = Math.max(s.best ?? -1e9, a); }
    this.m = match; // saved now, so a reload lands on the results and the day can't be replayed
    this.dress(); this.market?.begin(result); const [start, end] = [-16, Math.max(182, ...result.people.map(x => x.served ?? 0)) + 9];
    this.play = { result, t: start, start, end, sold: 0, queue: result.people.filter(x => x.stall === 0).map(x => x.served!).sort((a, b) => a - b) }; this.go('trade');
  }
  private finish() { this.play = null; this.market?.clear(); this.go('results'); }

  // ---- the scene
  private dress() {
    if (!this.market) return; const mk = this.market, m = this.s.match;
    const you: StallView = { you: true, color: mk.youColor(), price: m ? (m.phase === 'prep' ? m.you.next.price : m.you.log.at(-1)!.decision.price) : 120, upgrades: m?.you.upgrades ?? [], keeper: 1 };
    const id: PersonaId = m?.rivals[0].persona ?? 'budget', r = m?.rivals[0], ids = Object.keys(PERSONAS);
    mk.setStalls([you, { you: false, color: mk.rivalColor(id), price: r?.log.at(-1)?.decision.price ?? 95, upgrades: r?.upgrades ?? [], keeper: 2 + ids.indexOf(id) * 2 }]);
    mk.setWeather(m ? todayForecast(m) : { sky: 'sunny', temp: 'mild', degrees: 20, low: 0, high: 0 });
    document.documentElement.style.setProperty('--them', mk.rivalColor(id));
  }

  // ---- input
  private press(e: PointerEvent) {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-step]'); if (!b || (b as HTMLButtonElement).disabled) return; const k = b.dataset.step!, d = Number(b.dataset.d); this.release(); this.step(k, d);
    let wait = 340; const again = () => { this.step(k, d); wait = Math.max(55, wait * 0.8); this.hold = window.setTimeout(again, wait); }; this.hold = window.setTimeout(again, 380);
  }
  private release() { clearTimeout(this.hold); }
  private step(k: string, d: number) {
    const n: Decision = structuredClone(this.m.you.next);
    if (k === 'cups') n.cups = Math.round((n.cups + d) / 1); else if (k === 'price') n.price = Math.round((n.price + d) / 5) * 5; else n.recipe[k as keyof Recipe] += d;
    this.decide(n);
  }
  private decide(n: Decision) { const m = structuredClone(this.m); m.you.next = fit(m.you, n); this.m = m; this.paint(); this.dress(); }
  private click(e: MouseEvent) {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button'); if (!b || b.disabled) return; const d = b.dataset;
    if (d.step) { if (e.detail === 0) this.step(d.step, Number(d.d)); return; } // keyboard; touch is handled on press
    if (d.look) { this.s.look = d.look as LookId; save(this.s); document.documentElement.dataset.look = d.look; try { this.market?.setLook(this.s.look); } catch { this.market = null; } this.dress(); this.go(this.screen, false); return; }
    if (d.preset) { this.decide({ ...this.m.you.next, recipe: { ...PRESETS[d.preset as PresetId] } }); return; }
    if (d.buy) { const id = d.buy as UpgradeId; if (this.arm !== id) { this.arm = id; this.go('upgrades', false); return; } this.arm = null; this.m = buyUpgrade(this.m, id); this.dress(); this.go('upgrades', false); return; }
    switch (d.do) {
      case 'new': this.m = newMatch(Math.floor(Math.random() * 2 ** 31)); this.custom = false; this.go('prep'); break;
      case 'rematch': this.m = newMatch(Math.floor(Math.random() * 2 ** 31), this.m.rivals[0].persona!); this.go('prep'); break;
      case 'resume': this.go(this.m.phase === 'prep' ? 'prep' : 'results'); break;
      case 'home': this.go('home'); break;
      case 'custom': this.custom = !this.custom; this.paint(); break;
      case 'promote': this.decide({ ...this.m.you.next, promote: !this.m.you.next.promote }); break;
      case 'upgrades': this.arm = null; this.go('upgrades'); break;
      case 'prep': this.go('prep'); break;
      case 'open': this.open(); break;
      case 'speed': this.s.speed = d.v === '2' ? 2 : 1; save(this.s); this.ui.querySelectorAll('[data-do=speed]').forEach(x => x.setAttribute('aria-pressed', String((x as HTMLElement).dataset.v === d.v))); break;
      case 'skip': this.finish(); break;
      case 'next': if (this.m.phase === 'over') this.go('over'); else { this.m = nextDay(this.m); this.go('prep'); } break;
    }
  }

  // ---- screens
  private go(s: Screen, focus = true) {
    this.screen = s; const html = { home: () => this.home(), prep: () => this.prep(), upgrades: () => this.upgrades(), trade: () => this.trade(), results: () => this.results(), over: () => this.over() }[s]();
    this.ui.innerHTML = `<div class="scr ${s === 'results' || s === 'over' ? 'res' : s}">${html}</div>`; if (s !== 'trade') this.dress(); this.market?.setView(s === 'home' ? 'home' : s === 'trade' ? 'trade' : 'prep'); if (s === 'prep') this.paint(); if (s === 'trade') this.hud();
    if (focus) this.ui.querySelector<HTMLElement>('[data-h]')?.focus({ preventScroll: true });
  }
  private home() {
    const { match: m, played, won, best } = this.s, going = m && !(m.phase === 'over');
    return `<h1 data-h tabindex="-1">Stall<br>Street</h1><p class="lead">Four quick choices. One busy lunchtime.</p><div class="sp"></div><div class="panel">
      ${going ? `<button class="go" data-do="resume">Continue<small>Day ${m.day} of ${m.days} against ${this.rivalName()}</small></button><button class="alt" data-do="new">Start a new match</button>` : `<button class="go" data-do="new">Quick Market<small>Eight days, one rival, most profit wins</small></button>`}
      ${played ? `<div class="row"><span>Won <b>${won}</b> of ${played}</span><span>Best profit <b class="num">${pounds(best ?? 0)}</b></span></div>` : ''}
      <div class="looks" role="group" aria-label="Look">${(Object.keys(LOOK_NAMES) as LookId[]).map(k => `<button data-look="${k}" aria-pressed="${k === this.s.look}">${LOOK_NAMES[k]}</button>`).join('')}</div></div>`;
  }
  private prep() {
    const m = this.m, f = todayForecast(m), st = (k: string, d: number, label: string) => `<button data-step="${k}" data-d="${d}" aria-label="${label}">${d < 0 ? '−' : '+'}</button>`, p = PERSONAS[m.rivals[0].persona!], y = m.rivals[0].log.at(-1);
    return `<div class="card wx">${weatherIcon(f.sky, f.temp)}<div><b data-h tabindex="-1">${describe(f)}, ${f.degrees}°</b><span class="sm">${f.low}–${f.high} people passing</span></div><div class="cash"><b class="num">${pounds(m.you.cash)}</b><span class="sm">Day ${m.day} of ${m.days}</span></div></div>
      <div class="vs"><div><span>You</span><b class="num">${sign(total(m.you))}</b></div><div><span>${p.name}</span><b class="num">${sign(total(m.rivals[0]))}</b></div><button data-do="home" aria-label="Home">${homeIcon}</button></div><div class="sp"></div>
      <div class="panel"><div class="tip">${isHelped(m.you.cash) ? '<b>The neighbours are helping out.</b> No rent today, and your first 10 cups are free.' : m.day === 1 ? `<b>You’re up against ${p.name}</b> ${p.style}. ${tip(f)}` : y ? `${tip(f)} ${p.name} charged ${pounds(y.decision.price)} yesterday.` : tip(f)}</div>
      <div><div class="row"><b class="lab">Recipe</b><button class="link" data-do="custom" id="cus"></button></div><div class="seg" style="margin-top:6px">${(Object.keys(PRESETS) as PresetId[]).map(k => `<button data-preset="${k}">${cap(k)}</button>`).join('')}</div>
      <div class="mix" id="mix">${(['lemons', 'sugar', 'ice'] as const).map(k => `<div><span class="mx">${cap(k)} <b class="num" id="v-${k}"></b></span><div class="stp">${st(k, -1, `Less ${k}`)}${st(k, 1, `More ${k}`)}</div></div>`).join('')}</div></div>
      <div class="row"><div><b class="lab">Cups to make</b><span class="sm num" id="s-cups"></span></div><div class="stp">${st('cups', -1, 'Fewer cups')}<b class="num" id="v-cups"></b>${st('cups', 1, 'More cups')}</div></div>
      <div class="row"><div><b class="lab">Price</b><span class="sm num" id="s-price"></span></div><div class="stp">${st('price', -5, 'Lower price')}<b class="num" id="v-price"></b>${st('price', 5, 'Raise price')}</div></div>
      <div class="duo"><button class="tog" data-do="promote" id="pro">Promote today<span></span></button><button class="tog" data-do="upgrades">Upgrades<span>${m.you.upgrades.length ? `${m.you.upgrades.length} owned` : 'From £' + Math.min(...UPGRADES.filter(u => u.quick).map(u => u.price / 100))}</span></button></div>
      <div><div class="row sm num" style="margin-bottom:7px"><span id="s-cost"></span><span id="s-even"></span></div><button class="go" data-do="open">Open for business</button></div></div>`;
  }
  /** Refresh the numbers on the prep screen without redrawing it, so a held button keeps working. */
  private paint() {
    if (this.screen !== 'prep') return; const $ = (id: string) => this.ui.querySelector<HTMLElement>(id)!, t = this.m.you, d = t.next, unit = cupCost(d.recipe), max = maxCups(t, d), c = costs(t, d), all = c.supplies + c.rent + c.promotion;
    const preset = (Object.keys(PRESETS) as PresetId[]).find(k => JSON.stringify(PRESETS[k]) === JSON.stringify(d.recipe));
    this.ui.querySelectorAll<HTMLElement>('[data-preset]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.preset === preset))); $('#mix').hidden = !this.custom; $('#cus').textContent = this.custom ? 'Done' : preset ? 'Adjust' : 'Your recipe'; $('#cus').setAttribute('aria-expanded', String(this.custom));
    for (const k of ['lemons', 'sugar', 'ice'] as const) $(`#v-${k}`).textContent = String(d.recipe[k]);
    $('#v-cups').textContent = String(d.cups); $('#s-cups').textContent = d.cups >= max ? `${unit}p each, your limit` : `${unit}p each, max ${max}`; $('#v-price').textContent = pounds(d.price);
    const g = d.price - unit; $('#s-price').textContent = g > 0 ? `${g < 100 ? g + 'p' : pounds(g)} profit a cup` : 'Losing money on each cup';
    const pro = $('#pro') as HTMLButtonElement; pro.disabled = !d.promote && !canPromote(t, d); pro.classList.toggle('on', d.promote); pro.setAttribute('aria-pressed', String(d.promote)); pro.querySelector('span')!.textContent = d.promote ? 'On, £4' : '£4, draws a crowd';
    $('#s-cost').textContent = `Today’s costs ${pounds(all)}`; const even = Math.ceil(all / d.price); $('#s-even').textContent = d.cups === 0 ? 'Nothing to sell' : even <= d.cups ? `Break even at ${even} cups` : 'Can’t break even';
    const off = (k: string, s: number, x: boolean) => { const b = this.ui.querySelector<HTMLButtonElement>(`[data-step=${k}][data-d="${s}"]`); if (b) b.disabled = x; };
    off('cups', -1, d.cups <= 0); off('cups', 1, d.cups >= max); off('price', -5, d.price <= C.priceMin); off('price', 5, d.price >= C.priceMax); for (const k of ['lemons', 'sugar', 'ice'] as const) { off(k, -1, d.recipe[k] <= 0); off(k, 1, d.recipe[k] >= C.maxLevel); }
  }
  private upgrades() {
    const m = this.m;
    return `<div class="sp"></div><div class="panel"><div class="row"><h2 data-h tabindex="-1">Upgrades</h2><b class="num" style="font-size:20px">${pounds(m.you.cash)}</b></div><p class="sm">Yours for the rest of the match. The price counts against your profit, so buy early or not at all.</p>
      ${UPGRADES.filter(u => u.quick).map(u => `<div class="up">${upgradeIcon[u.id] ?? ''}<div><b>${u.name}</b><span class="sm">${u.benefit}</span></div>${m.you.upgrades.includes(u.id) ? '<span class="own">Owned</span>' : `<button data-buy="${u.id}" ${canBuy(m, m.you, u.id) ? '' : 'disabled'} aria-label="Buy ${u.name} for ${pounds(u.price)}">${this.arm === u.id ? 'Buy it?' : '£' + u.price / 100}</button>`}</div>`).join('')}
      <button class="go" data-do="prep">Back to your stall</button></div>`;
  }
  private trade() {
    const r = this.m.rivals[0].log.at(-1)!;
    return `<h2 data-h tabindex="-1" style="position:absolute;opacity:0">Trading</h2><div class="hud"><div class="card"><span class="sm">Sold</span><b class="num" id="h-sold"></b></div><div class="card"><span class="sm">Left</span><b class="num" id="h-left"></b></div><div class="card"><span class="sm">Takings</span><b class="num" id="h-cash"></b></div></div><div class="sp"></div>
      <div class="card" style="display:grid;gap:10px"><div class="row"><b class="num" id="h-time" style="font-size:20px"></b><span class="sm num">${this.rivalName()}: <span id="h-riv"></span> sold at ${pounds(r.decision.price)}</span></div><div class="bar"><i id="h-bar"></i></div>
      <div class="seg"><button data-do="speed" data-v="1" aria-pressed="${this.s.speed === 1}">1×</button><button data-do="speed" data-v="2" aria-pressed="${this.s.speed === 2}">2×</button><button data-do="skip">Skip</button></div></div>`;
  }
  private hud() {
    const p = this.play; if (!p || this.screen !== 'trade') return; const d = this.m.you.log.at(-1)!, set = (id: string, v: string) => { const e = this.ui.querySelector(id); if (e && e.textContent !== v) e.textContent = v; };
    set('#h-sold', String(p.sold)); set('#h-left', p.sold >= d.result.made ? 'None' : String(d.result.made - p.sold)); set('#h-cash', pounds(p.sold * d.decision.price)); const t = Math.min(C.dayMinutes, Math.max(0, p.t)); set('#h-time', p.t >= C.dayMinutes ? 'Closing up' : clock(Math.floor(t / 5) * 5));
    set('#h-riv', String(p.result.people.filter(x => x.stall === 1 && x.served! <= p.t).length)); const b = this.ui.querySelector<HTMLElement>('#h-bar'); if (b) b.style.transform = `scaleX(${t / C.dayMinutes})`;
  }
  private standings() {
    const m = this.m, a = total(m.you), b = total(m.rivals[0]), top = Math.max(1, a, b), w = (x: number) => Math.max(2, (x / top) * 100);
    return `<div class="race"><div class="row"><b>You</b><span class="num">${pounds(a)}</span></div><div class="bar"><i class="you" style="width:${w(a)}%"></i></div><div class="row"><b>${this.rivalName()}</b><span class="num">${pounds(b)}</span></div><div class="bar"><i class="them" style="width:${w(b)}%"></i></div></div>`;
  }
  private results() {
    const m = this.m, d = m.you.log.at(-1)!, r = m.rivals[0].log.at(-1)!, l = d.ledger, line = (a: string, b: string, c = '') => `<span class="${c}">${a}</span><span class="num ${c}">${b}</span>`, minus = (p: number) => (p ? '−' + pounds(p) : pounds(0));
    return `<div class="sp"></div><div class="panel"><div class="row" style="align-items:flex-end"><div><h2 data-h tabindex="-1" style="font-size:16px;font-weight:600">Day ${d.day} profit</h2><div class="big num">${sign(l.profit)}</div></div><div style="text-align:right"><span class="sm">Happy customers</span><b class="num" style="font-size:26px;display:block;line-height:1.1">${d.result.sold ? Math.round(d.result.satisfaction * 100) + '%' : 'None yet'}</b></div></div>
      <div class="led">${line('Cups sold', `${d.result.sold} of ${d.result.made}`)}${line('Revenue', pounds(l.revenue))}${line('Supplies', minus(l.supplies))}${line('Rent', minus(l.rent))}${l.promotion ? line('Promotion', minus(l.promotion)) : ''}${l.upgrades ? line('Upgrades', minus(l.upgrades)) : ''}${line('Total costs', minus(l.costs), 't')}${line('Cash', pounds(l.cash))}${d.result.unsold ? line('Unsold, thrown away', `${d.result.unsold} ${d.result.unsold === 1 ? 'cup' : 'cups'}`) : ''}</div>
      <div class="why">${insights(m.you, m.rivals[0]).map(i => `<div class="tip"><b>${i.title}</b>${i.text}</div>`).join('')}</div>
      <div class="says" aria-label="What customers said">${feedback(m.you).map(x => `<span>“${x.text}” × ${x.n}</span>`).join('')}</div>
      ${this.standings()}<p class="sm num">${this.rivalName()} sold ${r.result.sold} at ${pounds(r.decision.price)} and made ${pounds(r.ledger.profit)} today.</p>
      <button class="go" data-do="next">${m.phase === 'over' ? 'See who won' : 'Next day'}</button></div>`;
  }
  private over() {
    const m = this.m, a = total(m.you), b = total(m.rivals[0]), n = this.rivalName(), top = Math.max(1, ...m.you.log.map(d => d.ledger.profit), ...m.rivals[0].log.map(d => d.ledger.profit)), h = (p: number) => Math.max(0, (p / top) * 100);
    return `<div class="sp"></div><div class="panel"><h2 data-h tabindex="-1" style="font-size:34px;line-height:1.05;font-weight:900">${a > b ? `You beat ${n}` : a === b ? 'It’s a draw' : `${n} won this one`}</h2><p>${a > b ? `By ${pounds(a - b)} over eight days.` : a === b ? 'Not a penny in it.' : `By ${pounds(b - a)}. ${this.s.won ? 'You’ll get them next time.' : 'Try matching your price and ice to the weather, and buy one upgrade early.'}`}</p>
      ${this.standings()}<div><b>Profit each day</b><div class="chart" role="img" aria-label="Daily profit, you then ${n}: ${m.you.log.map((d, i) => `day ${d.day} ${pounds(d.ledger.profit)} and ${pounds(m.rivals[0].log[i].ledger.profit)}`).join('; ')}">${m.you.log.map((d, i) => `<div><i class="you" style="height:${h(d.ledger.profit)}%"></i><i class="them" style="height:${h(m.rivals[0].log[i].ledger.profit)}%"></i><span>${d.day}</span></div>`).join('')}</div><div class="key"><span><i class="you"></i>You</span><span><i class="them"></i>${n}</span></div></div>
      <button class="go" data-do="new">New match, new rival</button><div class="duo"><button class="alt" data-do="rematch">Rematch</button><button class="alt" data-do="home">Home</button></div></div>`;
  }
  /** For automated tests. */
  seek(minute: number) { if (this.play) this.play.t = minute; }
  get debug() { return { market: this.market?.stats, playing: !!this.play, save: this.s }; }
}
