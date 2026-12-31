import { Market } from '../render/market';
import type { StallView } from '../render/stall';
import { RATE } from '../render/rate';
import { CONFIG as C, CROWDS, PERSONAS, PRESETS, SPECIALS, SPECIAL_IDS, UPGRADES } from '../sim/config';
import { clock, feedback, insights, pounds, tasting } from '../sim/insights';
import { buyUpgrade, canAccept, canBuy, canPromote, costs, fit, isHelped, maxCups, newMatch, nextDay, playDay, todayForecast, todayOffer, total, unitCost, type Match } from '../sim/match';
import type { DayResult, Decision, Forecast, Offer, PersonaId, PresetId, Recipe, SpecialId, UpgradeId } from '../sim/types';
import { load, save, unlocked, type Save } from '../store';
import { homeIcon, lockIcon, specialIcon, upgradeIcon, weatherIcon } from './icons';

type Screen = 'home' | 'prep' | 'upgrades' | 'trade' | 'results' | 'over';
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const describe = (f: Forecast) => f.temp === 'mild' ? `Mild and ${f.sky}` : `${cap(f.temp)} and ${f.sky}`;
const tip = (f: Forecast) => f.temp === 'hot' ? 'Thirsty weather: add ice and charge more.' : f.temp === 'cold' ? 'Few want a cold drink: make less, with little ice.'
  : f.sky === 'rainy' ? 'Rain keeps the crowd small.' : f.crowd === 'mixed' ? 'A normal day. A fair price and a balanced recipe do well.' : '';
const offerText = (o: Offer): [string, string, string] => ({
  coach: [`Coach party: ${o.cups} cups at ${o.price}p each`, 'Take the order', `${o.cups} of your cups are theirs`],
  lemons: ['Lemons at half price today', `Pay ${pounds(o.fee)} for the deal`, `Deal done for ${pounds(o.fee)}`],
  judge: [`A critic pays ${pounds(o.prize)} if ${Math.round(o.target * 100)}% are happy`, `Enter for ${pounds(o.fee)}`, `Entered for ${pounds(o.fee)}`],
  helper: ['A friend can serve beside you today', `Hire them for ${pounds(o.fee)}`, `Hired for ${pounds(o.fee)}`],
} as Record<Offer['id'], [string, string, string]>)[o.id];
const sign = (p: number) => `<span class="${p < 0 ? 'neg' : ''}">${pounds(p)}</span>`;

export class App {
  private s: Save = load(); private market: Market | null = null; private screen: Screen = 'home'; private arm: UpgradeId | null = null; private peek: SpecialId | null = null;
  private play: { result: DayResult; t: number; end: number; start: number; sold: number; early: number; queue: number[] } | null = null; private last = 0; private hold = 0;
  private calm = matchMedia('(prefers-reduced-motion: reduce)');

  constructor(canvas: HTMLCanvasElement, private ui: HTMLElement) {
    try { this.market = new Market(canvas); this.market.calm = this.calm.matches; } catch (e) { console.warn('3D view unavailable; playing without it.', e); canvas.remove(); }
    const fitView = () => this.market?.resize(innerWidth, innerHeight); fitView(); addEventListener('resize', fitView);
    this.calm.addEventListener('change', () => { if (this.market) this.market.calm = this.calm.matches; });
    ui.addEventListener('click', e => this.click(e)); ui.addEventListener('pointerdown', e => this.press(e)); for (const x of ['pointerup', 'pointercancel', 'pointerleave', 'blur']) addEventListener(x, () => this.release());
    ui.addEventListener('contextmenu', e => { if ((e.target as HTMLElement).closest('.stp')) e.preventDefault(); });
    this.go('home'); requestAnimationFrame(t => { this.last = t; this.tick(t); });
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
    this.play = { result, t: start, start, end, sold: 0, early: this.m.you.log.at(-1)!.result.presold, queue: result.people.filter(x => x.stall === 0).map(x => x.served!).sort((a, b) => a - b) }; this.go('trade'); const o = this.m.you.log.at(-1)!; if (o.result.presold) this.market?.sale(o.ledger.extra);
  }
  private finish() { this.play = null; this.market?.clear(); this.go('results'); }

  // ---- the scene
  private dress() {
    if (!this.market) return; const mk = this.market, m = this.s.match;
    const you: StallView = { you: true, color: mk.youColor(), price: m ? (m.phase === 'prep' ? m.you.next.price : m.you.log.at(-1)!.decision.price) : 120, upgrades: m?.you.upgrades ?? [], keeper: 1, special: m ? (m.phase === 'prep' ? m.you.next : m.you.log.at(-1)!.decision).special : null, helper: !!m && (m.phase === 'prep' ? !!m.you.next.accept && todayOffer(m)?.id === 'helper' : !!m.you.log.at(-1)!.decision.accept && m.you.log.at(-1)!.offer?.id === 'helper') };
    const id: PersonaId = m?.rivals[0].persona ?? 'budget', r = m?.rivals[0], ids = Object.keys(PERSONAS);
    mk.setStalls([you, { you: false, color: mk.rivalColor(id), price: r?.log.at(-1)?.decision.price ?? 95, upgrades: r?.upgrades ?? [], keeper: 2 + ids.indexOf(id) * 2, special: r?.log.at(-1)?.decision.special }]);
    mk.setWeather(m ? todayForecast(m) : { sky: 'sunny', temp: 'mild', degrees: 20, low: 0, high: 0, crowd: 'mixed' });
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
  private decide(n: Decision) { const m = structuredClone(this.m); m.you.next = fit(m.you, n, todayOffer(m), m.specials); this.m = m; this.paint(); this.dress(); }
  private click(e: MouseEvent) {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button'); if (!b || b.disabled) return; const d = b.dataset;
    if (d.step) { if (e.detail === 0) this.step(d.step, Number(d.d)); return; } // keyboard; touch is handled on press
    if (d.preset) { this.decide({ ...this.m.you.next, recipe: { ...PRESETS[d.preset as PresetId] } }); return; }
    if (d.special) { const id = d.special as SpecialId, n = this.m.you.next; if (!this.m.specials.includes(id)) { this.peek = id; this.paint(); return; } this.peek = null; this.decide({ ...n, special: n.special === id ? null : id }); return; }
    if (d.buy) { const id = d.buy as UpgradeId; if (this.arm !== id) { this.arm = id; this.go('upgrades', false); return; } this.arm = null; this.m = buyUpgrade(this.m, id); this.dress(); this.go('upgrades', false); return; }
    switch (d.do) {
      case 'new': this.m = newMatch(Math.floor(Math.random() * 2 ** 31), undefined, unlocked(this.s)); this.go('prep'); break;
      case 'rematch': this.m = newMatch(Math.floor(Math.random() * 2 ** 31), this.m.rivals[0].persona!, unlocked(this.s)); this.go('prep'); break;
      case 'resume': this.go(this.m.phase === 'prep' ? 'prep' : 'results'); break;
      case 'home': this.go('home'); break;
      case 'promote': this.decide({ ...this.m.you.next, promote: !this.m.you.next.promote }); break;
      case 'offer': this.decide({ ...this.m.you.next, accept: !this.m.you.next.accept }); break;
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
    this.ui.innerHTML = `<div class="scr ${s === 'results' || s === 'over' ? 'res' : s}">${html}</div>`; if (s !== 'trade') this.dress(); this.market?.setView(s === 'home' ? 'home' : s === 'trade' ? 'trade' : 'prep'); this.peek = null; if (s === 'prep') this.paint(); if (s === 'trade') this.hud();
    if (focus) this.ui.querySelector<HTMLElement>('[data-h]')?.focus({ preventScroll: true });
  }
  private home() {
    const { match: m, played, won, best } = this.s, going = m && !(m.phase === 'over');
    return `<h1 data-h tabindex="-1">Stall<br>Street</h1><p class="lead">Four quick choices. One busy lunchtime.</p><div class="sp"></div><div class="panel">
      ${going ? `<button class="go" data-do="resume">Continue<small>Day ${m.day} of ${m.days} against ${this.rivalName()}</small></button><button class="alt" data-do="new">Start a new match</button>` : `<button class="go" data-do="new">Quick Market<small>Eight days, one rival, most profit wins</small></button>`}
      ${played ? `<div class="row"><span>Won <b>${won}</b> of ${played}</span><span>Best profit <b class="num">${pounds(best ?? 0)}</b></span></div>${this.nextUnlock()}` : ''}</div>`;
  }
  private nextUnlock() { const have = unlocked(this.s), id = SPECIAL_IDS.find(x => !have.includes(x)); return id ? `<p class="sm">${SPECIALS[id].unlock} to unlock ${SPECIALS[id].name.toLowerCase()}${id === 'honey' ? `. ${this.s.beaten.length} of 3 so far` : ''}.</p>` : ''; }
  private prep() {
    const m = this.m, f = todayForecast(m), st = (k: string, d: number, label: string) => `<button data-step="${k}" data-d="${d}" aria-label="${label}">${d < 0 ? '−' : '+'}</button>`, p = PERSONAS[m.rivals[0].persona!], y = m.rivals[0].log.at(-1), taste = tasting(m.you), o = todayOffer(m), fan = m.specials.find(x => SPECIALS[x].fans[f.crowd]), hint = [CROWDS[f.crowd].tip, fan ? `They love ${SPECIALS[fan].name.toLowerCase()}.` : '', tip(f)].filter(Boolean).join(' ');
    return `<div class="card wx">${weatherIcon(f.sky, f.temp)}<div><b data-h tabindex="-1">${describe(f)}, ${f.degrees}°</b><span class="sm">${f.low}–${f.high} people, ${CROWDS[f.crowd].name}</span></div><div class="cash"><b class="num">${pounds(m.you.cash)}</b><span class="sm">Day ${m.day} of ${m.days}</span></div></div>
      <div class="vs"><div><span>You</span><b class="num">${sign(total(m.you))}</b></div><div><span>${p.name}</span><b class="num">${sign(total(m.rivals[0]))}</b></div><button data-do="home" aria-label="Home">${homeIcon}</button></div><div class="sp"></div>
      <div class="panel"><div class="tip">${isHelped(m.you.cash) ? '<b>The neighbours are helping out.</b> No rent today, and your first 10 cups are free.' : m.day === 1 ? `<b>You’re up against ${p.name}</b> ${p.style}. ${hint}` : `${hint}${y ? `<span class="ex"> ${p.name} charged ${pounds(y.decision.price)} yesterday.</span>` : ''}`}</div>
      ${o ? `<button class="tog offer" data-do="offer" id="off"><b>${offerText(o)[0]}</b><span></span></button>` : ''}
      <div><div class="row"><b class="lab">Recipe for one cup</b><span class="sm">${taste ? 'Yesterday’s verdict below' : 'Start here, then adjust'}</span></div><div class="seg" style="margin-top:6px">${(Object.keys(PRESETS) as PresetId[]).map(k => `<button data-preset="${k}">${cap(k)}</button>`).join('')}</div>
      <div class="mix" id="mix">${(['lemons', 'sugar', 'ice'] as const).map(k => `<div><span class="mx">${cap(k)} <b class="num" id="v-${k}"></b></span><div class="stp">${st(k, -1, `Less ${k}`)}${st(k, 1, `More ${k}`)}</div>${taste ? `<span class="said ${taste[k].ok ? '' : 'neg'}">${taste[k].text}</span>` : ''}</div>`).join('')}</div></div>
      <div class="row"><div><b class="lab" id="v-spec"></b><span class="sm" id="s-spec"></span></div><div class="spec" role="group" aria-label="Special ingredient">${SPECIAL_IDS.map(k => m.specials.includes(k) ? `<button data-special="${k}" aria-label="${SPECIALS[k].name}">${specialIcon[k]}</button>` : `<button class="lock" data-special="${k}" aria-label="${SPECIALS[k].name}, locked">${lockIcon}</button>`).join('')}</div></div>
      <div class="row"><div><b class="lab">Cups to make</b><span class="sm num" id="s-cups"></span></div><div class="stp">${st('cups', -1, 'Fewer cups')}<b class="num" id="v-cups"></b>${st('cups', 1, 'More cups')}</div></div>
      <div class="row"><div><b class="lab">Price</b><span class="sm num" id="s-price"></span></div><div class="stp">${st('price', -5, 'Lower price')}<b class="num" id="v-price"></b>${st('price', 5, 'Raise price')}</div></div>
      <div class="duo"><button class="tog" data-do="promote" id="pro">Promote today<span></span></button><button class="tog" data-do="upgrades">Upgrades<span>${m.you.upgrades.length ? `${m.you.upgrades.length} owned` : 'From £' + Math.min(...UPGRADES.filter(u => u.quick).map(u => u.price / 100))}</span></button></div>
      <button class="go pin" data-do="open">Open for business<small class="num" id="s-cost"></small></button></div>`;
  }
  /** Refresh the numbers on the prep screen without redrawing it, so a held button keeps working. */
  private paint() {
    if (this.screen !== 'prep') return; const $ = (id: string) => this.ui.querySelector<HTMLElement>(id)!, t = this.m.you, d = t.next, o = todayOffer(this.m), unit = unitCost(d, o), max = maxCups(t, d, o), c = costs(t, d, o), all = c.supplies + c.rent + c.promotion + c.offer, early = d.accept && o ? o.cups : 0;
    const preset = (Object.keys(PRESETS) as PresetId[]).find(k => JSON.stringify(PRESETS[k]) === JSON.stringify(d.recipe));
    this.ui.querySelectorAll<HTMLElement>('[data-preset]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.preset === preset))); 
    for (const k of ['lemons', 'sugar', 'ice'] as const) $(`#v-${k}`).textContent = String(d.recipe[k]);
    $('#v-cups').textContent = String(d.cups); $('#s-cups').textContent = d.cups >= max ? `${unit}p each, your limit` : `${unit}p each, max ${max}`; $('#v-price').textContent = pounds(d.price);
    const g = d.price - unit; $('#s-price').textContent = g > 0 ? `${g < 100 ? g + 'p' : pounds(g)} profit a cup` : 'Losing money on each cup';
    const pro = $('#pro') as HTMLButtonElement; pro.disabled = !d.promote && !canPromote(t, d, o); pro.classList.toggle('on', d.promote); pro.setAttribute('aria-pressed', String(d.promote)); pro.querySelector('span')!.textContent = d.promote ? 'On, £4' : '£4, draws a crowd';
    const even = Math.max(0, Math.ceil((all - early * (o?.price ?? 0)) / d.price)) + early; $('#s-cost').textContent = d.cups === 0 ? 'Nothing to sell yet' : `Costs ${pounds(all)}, ${even <= d.cups ? `break even at ${even} cups` : 'can’t break even'}`;
    const sp = this.peek ?? d.special, info = sp ? SPECIALS[sp] : null; $('#v-spec').textContent = info ? info.name : 'Add something?'; $('#s-spec').textContent = this.peek ? `${info!.unlock} to unlock` : info ? `${info.cost}p, ${info.hint}` : 'An optional extra';
    this.ui.querySelectorAll<HTMLElement>('[data-special]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.special === d.special)));
    if (o) { const b = $('#off') as HTMLButtonElement, x = offerText(o), can = canAccept(t, d, o); b.disabled = !d.accept && !can; b.classList.toggle('on', !!d.accept); b.setAttribute('aria-pressed', String(!!d.accept)); b.querySelector('span')!.textContent = d.accept ? x[2] : can ? x[1] : 'You can’t cover this today'; }
    const off = (k: string, s: number, x: boolean) => { const b = this.ui.querySelector<HTMLButtonElement>(`[data-step=${k}][data-d="${s}"]`); if (b) b.disabled = x; };
    off('cups', -1, d.cups <= early); off('cups', 1, d.cups >= max); off('price', -5, d.price <= C.priceMin); off('price', 5, d.price >= C.priceMax); for (const k of ['lemons', 'sugar', 'ice'] as const) { off(k, -1, d.recipe[k] <= 0); off(k, 1, d.recipe[k] >= C.maxLevel); }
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
    const gone = p.sold + p.early, paid = p.early ? d.ledger.extra : 0; set('#h-sold', String(gone)); set('#h-left', gone >= d.result.made ? 'None' : String(d.result.made - gone)); set('#h-cash', pounds(p.sold * d.decision.price + paid)); const t = Math.min(C.dayMinutes, Math.max(0, p.t)); set('#h-time', p.t >= C.dayMinutes ? 'Closing up' : clock(Math.floor(t / 5) * 5));
    set('#h-riv', String(p.result.people.filter(x => x.stall === 1 && x.served! <= p.t).length)); const b = this.ui.querySelector<HTMLElement>('#h-bar'); if (b) b.style.transform = `scaleX(${t / C.dayMinutes})`;
  }
  private standings() {
    const m = this.m, a = total(m.you), b = total(m.rivals[0]), top = Math.max(1, a, b), w = (x: number) => Math.max(2, (x / top) * 100);
    return `<div class="race"><div class="row"><b>You</b><span class="num">${pounds(a)}</span></div><div class="bar"><i class="you" style="width:${w(a)}%"></i></div><div class="row"><b>${this.rivalName()}</b><span class="num">${pounds(b)}</span></div><div class="bar"><i class="them" style="width:${w(b)}%"></i></div></div>`;
  }
  private results() {
    const m = this.m, d = m.you.log.at(-1)!, r = m.rivals[0].log.at(-1)!, l = d.ledger, line = (a: string, b: string, c = '') => `<span class="${c}">${a}</span><span class="num ${c}">${b}</span>`, minus = (p: number) => (p ? '−' + pounds(p) : pounds(0));
    return `<div class="sp"></div><div class="panel"><div class="row" style="align-items:flex-end"><div><h2 data-h tabindex="-1" style="font-size:16px;font-weight:600">Day ${d.day} profit</h2><div class="big num">${sign(l.profit)}</div></div><div style="text-align:right"><span class="sm">Happy customers</span><b class="num" style="font-size:26px;display:block;line-height:1.1">${d.result.sold ? Math.round(d.result.satisfaction * 100) + '%' : 'None yet'}</b></div></div>
      <div class="led">${line('Cups sold', `${d.result.sold + d.result.presold} of ${d.result.made}`)}${line('Revenue', pounds(l.revenue))}${l.extra ? line(d.offer?.id === 'judge' ? 'including the critic’s prize' : 'including the coach party', pounds(l.extra), 'sub') : ''}${line('Supplies', minus(l.supplies))}${line('Rent', minus(l.rent))}${l.promotion ? line('Promotion', minus(l.promotion)) : ''}${l.offer ? line({ judge: 'Critic’s entry fee', lemons: 'Lemon deal', helper: 'Helper', coach: '' }[d.offer!.id], minus(l.offer)) : ''}${l.upgrades ? line('Upgrades', minus(l.upgrades)) : ''}${line('Total costs', minus(l.costs), 't')}${line('Cash', pounds(l.cash))}${d.result.unsold ? line('Unsold, thrown away', `${d.result.unsold} ${d.result.unsold === 1 ? 'cup' : 'cups'}`) : ''}</div>
      <div class="why">${insights(m.you, m.rivals[0]).map(i => `<div class="tip"><b>${i.title}</b>${i.text}</div>`).join('')}</div>
      <div class="says" aria-label="What customers said">${feedback(m.you).map(x => `<span>“${x.text}” × ${x.n}</span>`).join('')}</div>
      ${this.standings()}<p class="sm num">${this.rivalName()} sold ${r.result.sold + r.result.presold}${r.decision.special ? ` with ${SPECIALS[r.decision.special].name.toLowerCase()}` : ''} at ${pounds(r.decision.price)} and ${r.ledger.profit < 0 ? 'lost' : 'made'} ${pounds(Math.abs(r.ledger.profit))} today.</p>
      <button class="go pin" data-do="next">${m.phase === 'over' ? 'See who won' : 'Next day'}</button></div>`;
  }
  private over() {
    const m = this.m, a = total(m.you), b = total(m.rivals[0]), n = this.rivalName(), top = Math.max(1, ...m.you.log.map(d => d.ledger.profit), ...m.rivals[0].log.map(d => d.ledger.profit)), h = (p: number) => Math.max(0, (p / top) * 100), fresh = unlocked(this.s).filter(x => !m.specials.includes(x));
    return `<div class="sp"></div><div class="panel"><h2 data-h tabindex="-1" style="font-size:34px;line-height:1.05;font-weight:900">${a > b ? `You beat ${n}` : a === b ? 'It’s a draw' : `${n} won this one`}</h2><p>${a > b ? `By ${pounds(a - b)} over eight days.` : a === b ? 'Not a penny in it.' : `By ${pounds(b - a)}. ${this.s.won ? 'You’ll get them next time.' : 'Try matching your price and ice to the weather, and buy one upgrade early.'}`}</p>
      ${fresh.map(x => `<div class="tip new">${specialIcon[x]}<div><b>${SPECIALS[x].name} unlocked</b>${cap(SPECIALS[x].hint)}. Use it from your next match.</div></div>`).join('')}${this.standings()}<div><b>Profit each day</b><div class="chart" role="img" aria-label="Daily profit, you then ${n}: ${m.you.log.map((d, i) => `day ${d.day} ${pounds(d.ledger.profit)} and ${pounds(m.rivals[0].log[i].ledger.profit)}`).join('; ')}">${m.you.log.map((d, i) => `<div><i class="you" style="height:${h(d.ledger.profit)}%"></i><i class="them" style="height:${h(m.rivals[0].log[i].ledger.profit)}%"></i><span>${d.day}</span></div>`).join('')}</div><div class="key"><span><i class="you"></i>You</span><span><i class="them"></i>${n}</span></div></div>
      <button class="go" data-do="new">New match, new rival</button><div class="duo"><button class="alt" data-do="rematch">Rematch</button><button class="alt" data-do="home">Home</button></div></div>`;
  }
  /** For automated tests. */
  show(s: Screen) { this.go(s); }
  seek(minute: number) { if (this.play) this.play.t = minute; }
  get debug() { return { market: this.market?.stats, playing: !!this.play, save: this.s }; }
}
