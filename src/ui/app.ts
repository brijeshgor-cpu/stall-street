import { Market } from '../render/market';
import type { StallView } from '../render/stall';
import { RATE } from '../render/rate';
import { nextForm, CONFIG as C, CROWDS, PERSONAS, PRESETS, SPECIALS, SPECIAL_IDS, UPGRADES } from '../sim/config';
import { canMove, careerDay, careerNext, move, newCareer, next, shopBuy, STARS, type Career, type ShopBuy, type StarId } from '../sim/career';
import { DRINKS, PLACES, SHOP_COLORS, STAFF } from '../sim/places';
import { help } from './help';
import { news, VERSION } from './news';
import { Sound } from './sound';
import { momentCard } from './moment';
import { found, goalBars, journey, progress, starRow, upgradeList } from './career';
import { gossip, hindsight, clock, feedback, insights, pounds, tasting } from '../sim/insights';
import { buyUpgrade, canAccept, canBuy, canPromote, costs, fit, isHelped, itemCost, maxCups, newMatch, nextDay, placeOf, playDay, todayForecast, todayOffer, total, unitCost, type Match } from '../sim/match';
import type { DayResult, Decision, DrinkId, Forecast, MenuItem, Offer, PersonaId, PresetId, Moment, Recipe, SpecialId, UpgradeId } from '../sim/types';
import { load, save, unlocked, type Save } from '../store';
import { homeIcon, lockIcon, soundIcon, specialIcon, starIcon, upgradeIcon, weatherIcon } from './icons';

type Screen = 'home' | 'prep' | 'upgrades' | 'trade' | 'results' | 'over' | 'journey' | 'found' | 'help' | 'news';
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const describe = (f: Forecast) => f.temp === 'mild' ? `Mild and ${f.sky}` : `${cap(f.temp)} and ${f.sky}`;
const tip = (f: Forecast) => f.temp === 'hot' ? 'It’s hot: add ice, charge more.' : f.temp === 'cold' ? 'Few want a cold drink: make less, with little ice.'
  : f.sky === 'rainy' ? 'Rain keeps the crowd small.' : f.crowd === 'mixed' ? 'A normal day. A fair price and a balanced recipe do well.' : '';
const offerText = (o: Offer): [string, string, string] => ({
  coach: [`Coach party: ${o.cups} cups at ${o.price}p each`, 'Take the order', `${o.cups} of your cups are theirs`],
  lemons: ['Lemons at half price today', `Pay ${pounds(o.fee)} for the deal`, `Deal done for ${pounds(o.fee)}`],
  judge: [`A critic pays ${pounds(o.prize)} if ${Math.round(o.target * 100)}% are happy`, `Enter for ${pounds(o.fee)}`, `Entered for ${pounds(o.fee)}`],
  helper: ['A friend can serve beside you today', `Hire them for ${pounds(o.fee)}`, `Hired for ${pounds(o.fee)}`],
} as Record<Offer['id'], [string, string, string]>)[o.id];
const sign = (p: number) => `<span class="${p < 0 ? 'neg' : ''}">${pounds(p)}</span>`;

export class App {
  private s: Save = load(); readonly sound = new Sound(this.s.sound); private market: Market | null = null; private screen: Screen = 'home'; private arm: string | null = null; private tab: DrinkId = 'lemonade'; private stars: StarId[] = []; private shopName = 'The Lemon Corner'; private shopColor = SHOP_COLORS[0]; private peek: SpecialId | null = null;
  private play: { result: DayResult; t: number; end: number; start: number; sold: number; early: number; made: number; ask: Moment | null; asking: boolean; turns: number[]; taken: number; queue: { at: number; paid: number }[] } | null = null; private before: Save | null = null; private last = 0; private hold = 0;
  private calm = matchMedia('(prefers-reduced-motion: reduce)');

  constructor(canvas: HTMLCanvasElement, private ui: HTMLElement) {
    try { this.market = new Market(canvas); this.market.calm = this.calm.matches; } catch (e) { console.warn('3D view unavailable; playing without it.', e); canvas.remove(); }
    const fitView = () => this.market?.resize(innerWidth, innerHeight); fitView(); addEventListener('resize', fitView);
    this.calm.addEventListener('change', () => { if (this.market) this.market.calm = this.calm.matches; });
    ui.addEventListener('click', e => this.click(e)); ui.addEventListener('pointerdown', e => this.press(e)); for (const x of ['pointerup', 'pointercancel', 'pointerleave', 'blur']) addEventListener(x, () => this.release());
    ui.addEventListener('contextmenu', e => { if ((e.target as HTMLElement).closest('.stp')) e.preventDefault(); });
    this.go('home'); requestAnimationFrame(t => { this.last = t; this.tick(t); });
  }
  private get career(): Career | null { return this.s.mode === 'career' ? this.s.career : null; }
  private get now(): Match | null { return this.career?.match ?? (this.s.mode === 'quick' ? this.s.match : null); }
  private get m(): Match { return this.now!; }
  private set m(v: Match) { if (this.career) this.s.career = { ...this.career, match: v }; else this.s.match = v; save(this.s); }
  private rivalName() { return PERSONAS[this.m.rivals[0].persona!].name; }
  /** The drink being set up. Stalls only have lemonade. */
  private get item(): Pick<MenuItem, 'recipe' | 'cups' | 'price'> { const d = this.m.you.next; return (this.tab !== 'lemonade' && d.menu?.find(i => i.id === this.tab)) || d; }

  // ---- time
  private tick = (now: number) => {
    const dt = Math.min(0.1, Math.max(0, (now - this.last) / 1000)); this.last = now; const p = this.play; let step = 0;
    if (p?.ask && !p.asking && p.t >= p.ask.at - 0.2) this.ask();
    if (p && !p.asking) { step = dt * RATE * this.s.speed; p.t += step; while (p.turns.length && p.turns[0] <= p.t) { p.turns.shift(); this.dress(); } while (p.sold < p.queue.length && p.queue[p.sold].at <= p.t) { const { paid } = p.queue[p.sold++]; p.taken += paid; this.market?.sale(paid); this.sound.coin(); if (p.sold + p.early === p.made) this.sound.play('soldout'); } this.hud(); const near = p.result.people.filter(x => x.at <= p.t && p.t < (x.served ?? x.at) + 6).length; this.sound.crowd(near); }
    else if (!p) this.sound.crowd(8);
    try { this.market?.frame(dt, p ? p.t : null, step); } catch (e) { console.warn('3D view stopped; playing on without it.', e); this.market = null; }
    if (p && p.t >= p.end) this.finish(); requestAnimationFrame(this.tick);
  };
  /** Trading waits here for a choice. Skip carries on as planned. */
  private ask() { const p = this.play!; p.asking = true; p.t = p.ask!.at - 0.2; this.sound.play('ask'); this.ui.querySelector('.scr .sp')?.insertAdjacentHTML('afterend', momentCard(this.m, p.ask!)); this.ui.querySelector<HTMLElement>('#ask')?.focus({ preventScroll: true }); }
  /** Replay today with the choice made. Everything up to now comes out exactly the same. */
  private answer(act: boolean) { const p = this.play; if (!p?.asking || !this.before) return; const { speed, sound } = this.s; this.s = { ...structuredClone(this.before), speed, sound }; this.ui.querySelector('.ask')?.remove(); this.open(act); }
  private open(act?: boolean) {
    const was = act === undefined ? null : this.play; if (!was) this.before = structuredClone(this.s);
    const c = this.career; let match: Match, result: DayResult;
    if (c) { const r = careerDay(c, this.m.you.next, act); this.s.career = r.career; this.stars = r.fresh; match = r.career.match; result = r.result; } else ({ match, result } = playDay(this.m, this.m.you.next, act));
    if (match.phase === 'over') { const a = total(match.you), b = total(match.rivals[0]), s = this.s; s.played++; if (a > b) { s.won++; const id = match.rivals[0].persona!; if (!s.beaten.includes(id)) s.beaten.push(id); } s.best = Math.max(s.best ?? -1e9, a); if (a !== b) s.form = nextForm(s.form, a > b); }
    this.m = match; // saved now, so a reload lands on the results and the day can't be replayed
    this.dress(); this.market?.begin(result); const [start, end] = [-16, Math.max(182, ...result.people.map(x => x.served ?? 0)) + 9];
    const mo = result.stalls[0].moment ?? null;
    this.play = { result, ask: act === undefined ? mo : null, asking: false, turns: result.stalls.flatMap(x => (x.moment?.act ? [x.moment.at] : [])).sort((a, b) => a - b), t: start, start, end, sold: 0, taken: 0, made: this.m.you.log.at(-1)!.result.made, early: this.m.you.log.at(-1)!.result.presold, queue: result.people.filter(x => x.stall === 0).map(x => ({ at: x.served!, paid: x.paid! })).sort((a, b) => a.at - b.at) }; if (was) { const p = this.play; p.t = was.t; p.sold = p.queue.filter(x => x.at <= p.t).length; p.taken = p.queue.slice(0, p.sold).reduce((n, x) => n + x.paid, 0); p.turns = p.turns.filter(x => x > p.t); this.dress(); this.ui.querySelector<HTMLElement>('[data-h]')?.focus({ preventScroll: true }); return; }
    this.go('trade'); const o = this.m.you.log.at(-1)!; this.sound.play('open'); if (o.result.presold) this.market?.sale(o.ledger.extra);
  }
  private finish() { this.play = null; this.market?.clear(); this.go('results'); this.sound.play(this.stars.length ? 'star' : this.m.you.log.at(-1)!.ledger.profit > 0 ? 'good' : 'bad'); }

  // ---- the scene
  /** What a stall's board says right now. Prices can change at lunchtime. */
  private board(t: Match['you']) { const d = t.log.at(-1); if (!d) return null; const o = d.result.moment; return o?.act && (!this.play || this.play.t >= o.at) ? o.to : d.decision.price; }
  private dress() {
    const now = this.now, sky = now && todayForecast(now); this.sound.scene({ rain: sky?.sky === 'rainy', hot: sky?.temp === 'hot', birds: sky?.sky !== 'rainy' && (!now || now.place === 'park' || now.place === 'street') });
    if (!this.market) return; const mk = this.market, m = this.now, idle = this.s.mode === 'career' && !m; mk.setPlace(m?.place ?? (idle ? 'street' : 'park'));
    const helper = !!m && (m.phase === 'prep' ? !!m.you.next.accept && todayOffer(m)?.id === 'helper' : !!m.you.log.at(-1)!.decision.accept && m.you.log.at(-1)!.offer?.id === 'helper');
    const you: StallView = { you: true, shop: m?.you.shop ?? null, color: m?.you.shop?.color ?? mk.youColor(), price: m ? (m.phase === 'prep' ? m.you.next.price : this.board(m.you)!) : 120, upgrades: m?.you.upgrades ?? [], keeper: 1, special: m ? (m.phase === 'prep' ? m.you.next : m.you.log.at(-1)!.decision).special : null, helper };
    const id: PersonaId = m?.rivals[0]?.persona ?? 'budget', ids = Object.keys(PERSONAS), them = m ? m.rivals.map(r => ({ id: r.persona!, r })) : idle ? [] : [{ id, r: null }];
    mk.setStalls([you, ...them.map(({ id: k, r }): StallView => ({ you: false, shop: r?.shop ? { ...r.shop, name: PERSONAS[k].name } : null, color: mk.rivalColor(k), price: (r && this.board(r)) ?? 95, upgrades: r?.upgrades ?? [], keeper: 2 + ids.indexOf(k) * 2, special: r?.log.at(-1)?.decision.special }))]);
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
    const n: Decision = structuredClone(this.m.you.next), i = (this.tab !== 'lemonade' && n.menu?.find(x => x.id === this.tab)) || n;
    if (k === 'cups') i.cups += d; else if (k === 'price') i.price = Math.round((i.price + d) / 5) * 5; else i.recipe[k as keyof Recipe] += d;
    const was = JSON.stringify(this.m.you.next); this.decide(n); if (JSON.stringify(this.m.you.next) !== was) this.sound.play(d > 0 ? 'up' : 'down');
  }
  private decide(n: Decision) { const m = structuredClone(this.m); m.you.next = fit(m.you, n, todayOffer(m), m.specials, placeOf(m)); this.m = m; this.paint(); this.dress(); }
  private click(e: MouseEvent) {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button'); if (!b || b.disabled) return; const d = b.dataset; this.sound.wake();
    if (d.do === 'sound') { this.s.sound = !this.s.sound; save(this.s); this.sound.set(this.s.sound); this.sound.play('tap'); b.innerHTML = soundIcon(this.s.sound); b.setAttribute('aria-pressed', String(this.s.sound)); return; }
    if (!d.step && !['open', 'skip'].includes(d.do!) && !(d.buy && this.arm === d.buy) && !(d.do === 'next' && this.m.phase === 'over')) this.sound.play('tap');
    if (d.step) { if (e.detail === 0) this.step(d.step, Number(d.d)); return; } // keyboard; touch is handled on press
    if (d.preset) { this.decide({ ...this.m.you.next, recipe: { ...PRESETS[d.preset as PresetId] } }); return; }
    if (d.special) { const id = d.special as SpecialId, n = this.m.you.next; if (!this.m.specials.includes(id)) { this.peek = id; this.paint(); return; } this.peek = null; this.decide({ ...n, special: n.special === id ? null : id }); return; }
    if (d.tab) { this.tab = d.tab as DrinkId; this.go('prep', false); return; }
    if (d.color) { this.keepName(); this.shopColor = d.color; this.ui.querySelectorAll<HTMLElement>('[data-color]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.color === d.color))); return; }
    if (d.buy) { const id = d.buy, at = this.ui.querySelector('.panel')!.scrollTop; if (this.arm !== id) { this.arm = id; this.go('upgrades', false); this.ui.querySelector('.panel')!.scrollTop = at; return; } this.arm = null; this.sound.play('buy'); if (id.startsWith('shop:')) { this.s.career = shopBuy(this.career!, id.slice(5) as ShopBuy); save(this.s); } else this.m = buyUpgrade(this.m, id as UpgradeId); this.dress(); this.go('upgrades', false); this.ui.querySelector('.panel')!.scrollTop = at; return; }
    switch (d.do) {
      case 'new': this.s.mode = 'quick'; this.tab = 'lemonade'; this.m = newMatch(Math.floor(Math.random() * 2 ** 31), undefined, unlocked(this.s), this.s.form); this.go('prep'); break;
      case 'rematch': this.m = newMatch(Math.floor(Math.random() * 2 ** 31), this.m.rivals[0].persona!, unlocked(this.s), this.s.form); this.go('prep'); break;
      case 'resume': this.s.mode = d.v === 'career' ? 'career' : 'quick'; this.tab = 'lemonade'; save(this.s); this.go(this.m.phase === 'prep' ? 'prep' : 'results'); break;
      case 'home': this.go('home'); break;
      case 'career': this.s.mode = 'career'; this.tab = 'lemonade'; this.s.career = newCareer(Math.floor(Math.random() * 2 ** 31), unlocked(this.s)); save(this.s); this.go('prep'); break;
      case 'help': this.go('help'); break;
      case 'news': this.go('news'); break;
      case 'journey': this.arm = null; this.go('journey'); break;
      case 'restart': if (this.arm !== 'restart') { this.arm = 'restart'; this.go('journey', false); } else { this.arm = null; this.s.career = newCareer(Math.floor(Math.random() * 2 ** 31), unlocked(this.s)); this.tab = 'lemonade'; save(this.s); this.go('prep'); } break;
      case 'move': if (next(this.career!) === 'shop') this.go('found'); else { this.s.career = move(this.career!, unlocked(this.s)); save(this.s); this.go('prep'); } break;
      case 'found': this.keepName(); this.s.career = move(this.career!, unlocked(this.s), { name: this.shopName, color: this.shopColor }); save(this.s); this.go('prep'); break;
      case 'promote': this.decide({ ...this.m.you.next, promote: !this.m.you.next.promote }); break;
      case 'offer': this.decide({ ...this.m.you.next, accept: !this.m.you.next.accept }); break;
      case 'upgrades': this.arm = null; this.go('upgrades'); break;
      case 'prep': this.go('prep'); break;
      case 'open': this.open(); break;
      case 'speed': this.s.speed = d.v === '2' ? 2 : 1; save(this.s); this.ui.querySelectorAll('[data-do=speed]').forEach(x => x.setAttribute('aria-pressed', String((x as HTMLElement).dataset.v === d.v))); break;
      case 'skip': this.finish(); break;
      case 'act': this.answer(true); break;
      case 'keep': this.answer(false); break;
      case 'next': if (this.m.phase === 'over') { this.go('over'); this.sound.play(total(this.m.you) > total(this.m.rivals[0]) ? 'win' : 'lose'); } else if (this.career) { const c = this.s.career = careerNext(this.career); save(this.s); this.stars = []; this.go(canMove(c) ? 'journey' : 'prep'); } else { this.m = nextDay(this.m); this.go('prep'); } break;
    }
  }

  private keepName() { this.shopName = this.ui.querySelector<HTMLInputElement>('#shop-name')?.value ?? this.shopName; }

  // ---- screens
  private go(s: Screen, focus = true) {
    this.screen = s; const html = { home: () => this.home(), prep: () => this.prep(), upgrades: () => this.upgrades(), trade: () => this.trade(), results: () => this.results(), over: () => this.over(), journey: () => journey(this.career!, this.arm), help: () => help(), news: () => news(), found: () => found(this.shopColor) }[s]();
    this.ui.innerHTML = `<div class="scr ${s === 'results' || s === 'over' ? 'res' : s}">${html}</div>`; // names people type are only ever set as text
    const nn = this.ui.querySelector('[data-name]'); if (nn) nn.textContent = this.s.career?.match.you.shop?.name ?? ''; const nm = this.ui.querySelector<HTMLInputElement>('#shop-name'); if (nm) nm.value = this.shopName; this.ui.querySelectorAll('[data-shop]').forEach(x => (x.textContent = this.now?.you.shop?.name ?? '')); if (s !== 'trade') this.dress(); this.market?.setView(s === 'home' ? 'home' : s === 'trade' ? 'trade' : 'prep'); this.peek = null; if (s === 'prep') this.paint(); if (s === 'trade') this.hud();
    if (focus) this.ui.querySelector<HTMLElement>('[data-h]')?.focus({ preventScroll: true });
  }
  private home() {
    const { match: m, played, won, best, career: c } = this.s, going = m && !(m.phase === 'over');
    const long = c ? `<button class="alt" data-do="resume" data-v="career">Continue your career<small>${c.match.you.shop ? '<span data-name></span>' : PLACES[c.match.place].name}, day ${c.match.day}</small></button>` : `<button class="alt" data-do="career">Career<small>From one small stall to your own shop</small></button>`;
    return `${this.speaker()}<h1 data-h tabindex="-1">Stall<br>Street</h1><p class="lead">Four quick choices. One busy lunchtime.</p><div class="sp"></div><div class="panel menu">
      ${going ? `<button class="go" data-do="resume" data-v="quick">Continue Quick Market<small>Day ${m.day} of ${m.days} against ${PERSONAS[m.rivals[0].persona!].name}</small></button><button class="alt thin" data-do="new">Start a new Quick Market</button>` : `<button class="go" data-do="new">Quick Market<small>Eight days, one rival, most profit wins</small></button>`}${long}
      ${played ? `<div class="stat"><div class="row"><span>Won <b>${won}</b> of ${played}</span><span>Best profit <b class="num">${pounds(best ?? 0)}</b></span></div>${this.nextUnlock()}</div>` : ''}<div class="duo"><button class="alt thin" data-do="help">How to play</button><button class="alt thin" data-do="news">Version ${VERSION}</button></div></div>`;
  }
  private nextUnlock() { const have = unlocked(this.s), id = SPECIAL_IDS.find(x => !have.includes(x)); return id ? `<p class="sm">${SPECIALS[id].unlock} to unlock ${SPECIALS[id].name.toLowerCase()}${id === 'honey' ? `. ${this.s.beaten.length} of 3 so far` : ''}.</p>` : ''; }
  private prep() {
    const m = this.m, f = todayForecast(m), st = (k: string, d: number, label: string) => `<button data-step="${k}" data-d="${d}" aria-label="${label}">${d < 0 ? '−' : '+'}</button>`, c = this.career, pl = placeOf(m), foe = m.rivals[0], p = foe ? PERSONAS[foe.persona!] : null, y = foe?.log.at(-1), menu = m.you.shop ? m.you.next.menu ?? [] : null, id = this.tab, lem = id === 'lemonade', third = DRINKS[id].third, taste = tasting(m.you, id), o = todayOffer(m), fan = m.specials.find(x => SPECIALS[x].fans[f.crowd]), hint = [CROWDS[f.crowd].tip, fan ? `They love ${SPECIALS[fan].name.toLowerCase()}.` : '', m.you.shop && f.temp === 'cold' ? 'It’s cold: hot lemon sells best.' : tip(f)].filter(Boolean).join(' ');
    return `<div class="card wx">${weatherIcon(f.sky, f.temp)}<div><b data-h tabindex="-1">${describe(f)}, ${f.degrees}°</b><span class="sm">${f.low}–${f.high} people, ${CROWDS[f.crowd].name}</span></div><div class="cash"><b class="num">${pounds(m.you.cash)}</b><span class="sm">${c ? `Day ${m.day}` : `Day ${m.day} of ${m.days}`}</span></div></div>
      <div class="vs">${c ? `<button class="prog ${canMove(c) ? 'ready' : ''}" data-do="journey">${progress(c)}</button>` : `<div><span>You</span><b class="num">${sign(total(m.you))}</b></div><div><span>${p!.name}</span><b class="num">${sign(total(foe))}</b></div>`}<button class="hm" data-do="home" aria-label="Home">${homeIcon}</button></div><div class="sp"></div>
      <div class="panel"><div class="tip">${isHelped(m.you.cash, pl) ? '<b>The neighbours are helping out.</b> No rent today, and your first 10 cups are free.' : c && c.days === 0 ? `<b>${m.you.shop ? 'Welcome to your shop' : `Welcome to ${pl.id === 'street' ? '' : 'the '}${pl.id === 'street' ? pl.name : pl.name.toLowerCase()}`}.</b> ${m.you.shop ? `Set each drink on its own tab. ${p!.name} has opened nearby.` : p ? `You’re up against ${m.rivals.map(r => PERSONAS[r.persona!].name).join(' and ')}.` : 'No rivals here. Learn what people like.'} ${m.you.shop ? '' : hint}` : m.day === 1 ? `<b>You’re up against ${p!.name}.</b> ${p!.style}. ${hint}` : `${hint}${y ? `<span class="ex"> ${p!.name} charged ${pounds(y.decision.price)} yesterday.</span>` : ''}`}</div>
      ${o ? `<button class="tog offer" data-do="offer" id="off"><b>${offerText(o)[0]}</b><span></span></button>` : ''}
      <div>${menu ? `<div class="seg tabs" role="group" aria-label="Drink">${(['lemonade', ...menu.map(i => i.id)] as DrinkId[]).map(k => `<button data-tab="${k}" aria-pressed="${k === id}">${DRINKS[k].short}<small class="num" id="n-${k}"></small></button>`).join('')}</div>` : `<div class="seg" role="group" aria-label="Recipe for one cup">${(Object.keys(PRESETS) as PresetId[]).map(k => `<button data-preset="${k}">${cap(k)}</button>`).join('')}</div>`}
      <div class="mix" id="mix">${(['lemons', 'sugar', 'ice'] as const).map(k => `<div><span class="mx">${k === 'ice' ? third : cap(k)} <b class="num" id="v-${k}"></b></span><div class="stp">${st(k, -1, `Less ${k === 'ice' ? third.toLowerCase() : k}`)}${st(k, 1, `More ${k === 'ice' ? third.toLowerCase() : k}`)}</div>${taste ? `<span class="said ${taste[k].ok ? '' : 'neg'}">${taste[k].text}</span>` : ''}</div>`).join('')}</div></div>
      ${lem ? `<div class="row"><div><b class="lab" id="v-spec"></b><span class="sm" id="s-spec"></span></div><div class="spec" role="group" aria-label="Special ingredient">${SPECIAL_IDS.map(k => m.specials.includes(k) ? `<button data-special="${k}" aria-label="${SPECIALS[k].name}">${specialIcon[k]}</button>` : `<button class="lock" data-special="${k}" aria-label="${SPECIALS[k].name}, locked">${lockIcon}</button>`).join('')}</div></div>` : `<div class="row when"><b class="lab">${DRINKS[id].name}</b><span class="sm">${DRINKS[id].when}</span></div>`}
      <div class="row"><div><b class="lab">Cups to make</b><span class="sm num" id="s-cups"></span></div><div class="stp">${st('cups', -1, 'Fewer cups')}<b class="num" id="v-cups"></b>${st('cups', 1, 'More cups')}</div></div>
      <div class="row"><div><b class="lab">Price</b><span class="sm num" id="s-price"></span></div><div class="stp">${st('price', -5, 'Lower price')}<b class="num" id="v-price"></b>${st('price', 5, 'Raise price')}</div></div>
      <div class="duo"><button class="tog" data-do="promote" id="pro">Promote today<span></span></button><button class="tog" data-do="upgrades">${m.you.shop ? 'Improve your shop' : 'Upgrades'}<span>${m.you.shop ? 'Tables, team, decor' : m.you.upgrades.length ? `${m.you.upgrades.length} owned` : 'From £' + Math.min(...UPGRADES.filter(u => u.quick).map(u => u.price / 100))}</span></button></div>
      <button class="go pin" data-do="open">Open for business<small class="num" id="s-cost"></small></button></div>`;
  }
  /** Refresh the numbers on the prep screen without redrawing it, so a held button keeps working. */
  private paint() {
    if (this.screen !== 'prep') return; const $ = (id: string) => this.ui.querySelector<HTMLElement>(id)!, t = this.m.you, d = t.next, o = todayOffer(this.m), pl = placeOf(this.m), it = this.item, lem = this.tab === 'lemonade', unit = lem ? unitCost(d, o) : itemCost(it as MenuItem, !!d.accept && o?.id === 'lemons'), max = maxCups(t, d, o, pl, this.tab), c = costs(t, d, o, pl), all = c.supplies + c.rent + c.promotion + c.offer, early = d.accept && o ? o.cups : 0, list = [d, ...(t.shop ? d.menu ?? [] : [])], every = list.reduce((n, i) => n + i.cups, 0), mean = list.reduce((n, i) => n + i.cups * i.price, 0) / Math.max(1, every);
    if (t.shop) { this.ui.querySelectorAll<HTMLElement>('[data-tab]').forEach(b => { const k = b.dataset.tab as DrinkId, i = k === 'lemonade' ? d : d.menu!.find(x => x.id === k)!; b.querySelector('small')!.textContent = i.cups ? `${i.cups} at ${pounds(i.price)}` : 'None today'; }); }
    const preset = (Object.keys(PRESETS) as PresetId[]).find(k => JSON.stringify(PRESETS[k]) === JSON.stringify(d.recipe));
    this.ui.querySelectorAll<HTMLElement>('[data-preset]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.preset === preset))); 
    for (const k of ['lemons', 'sugar', 'ice'] as const) $(`#v-${k}`).textContent = String(it.recipe[k]);
    $('#v-cups').textContent = String(it.cups); $('#s-cups').textContent = lem && t.kept ? `${unit}p each, ${t.kept} kept cold` : it.cups >= max ? `${unit}p each, your limit` : `${unit}p each, max ${max}`; $('#v-price').textContent = pounds(it.price);
    const g = it.price - unit; $('#s-price').textContent = g > 0 ? `${g < 100 ? g + 'p' : pounds(g)} profit a cup` : 'Losing money on each cup';
    const pro = $('#pro') as HTMLButtonElement; pro.disabled = !d.promote && !canPromote(t, d, o, pl); pro.classList.toggle('on', d.promote); pro.setAttribute('aria-pressed', String(d.promote)); pro.querySelector('span')!.textContent = d.promote ? 'On, £4' : '£4, draws a crowd';
    const even = Math.max(0, Math.ceil((all - early * (o?.price ?? 0)) / Math.max(1, mean))) + early; $('#s-cost').textContent = every === 0 ? 'Nothing to sell yet' : `Costs ${pounds(all)}, ${even <= every ? `break even at ${even} cups` : 'can’t break even'}`;
    if (lem) { const sp = this.peek ?? d.special, info = sp ? SPECIALS[sp] : null; $('#v-spec').textContent = info ? info.name : 'Add something?'; $('#s-spec').textContent = this.peek ? `${info!.unlock} to unlock` : info ? `${info.cost}p, ${info.hint}` : 'An optional extra';
    this.ui.querySelectorAll<HTMLElement>('[data-special]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.special === d.special))); }
    if (o) { const b = $('#off') as HTMLButtonElement, x = offerText(o), can = canAccept(t, d, o, pl); b.disabled = !d.accept && !can; b.classList.toggle('on', !!d.accept); b.setAttribute('aria-pressed', String(!!d.accept)); b.querySelector('span')!.textContent = d.accept ? x[2] : can ? x[1] : 'You can’t cover this today'; }
    const off = (k: string, s: number, x: boolean) => { const b = this.ui.querySelector<HTMLButtonElement>(`[data-step=${k}][data-d="${s}"]`); if (b) b.disabled = x; };
    off('cups', -1, it.cups <= (lem ? early : 0)); off('cups', 1, it.cups >= max); off('price', -5, it.price <= C.priceMin); off('price', 5, it.price >= C.priceMax); for (const k of ['lemons', 'sugar', 'ice'] as const) { off(k, -1, it.recipe[k] <= 0); off(k, 1, it.recipe[k] >= C.maxLevel); }
  }
  private upgrades() {
    const m = this.m; if (this.career) return `<div class="sp"></div><div class="panel"><div class="row"><h2 data-h tabindex="-1">${m.you.shop ? '<span data-shop></span>' : 'Upgrades'}</h2><b class="num" style="font-size:20px">${pounds(m.you.cash)}</b></div><p class="sm">Yours to keep${m.you.shop ? '' : ', even when you move'}. Leave enough cash for tomorrow’s stock.</p>${upgradeList(this.career, this.arm)}<button class="go pin" data-do="prep">Back to work</button></div>`;
    return `<div class="sp"></div><div class="panel"><div class="row"><h2 data-h tabindex="-1">Upgrades</h2><b class="num" style="font-size:20px">${pounds(m.you.cash)}</b></div><p class="sm">Yours for the rest of the match. The price counts against your profit, so buy early or not at all.</p>
      ${UPGRADES.filter(u => u.quick).map(u => `<div class="up">${upgradeIcon[u.id] ?? ''}<div><b>${u.name}</b><span class="sm">${u.benefit}</span></div>${m.you.upgrades.includes(u.id) ? '<span class="own">Owned</span>' : `<button data-buy="${u.id}" ${canBuy(m, m.you, u.id) ? '' : 'disabled'} aria-label="Buy ${u.name} for ${pounds(u.price)}">${this.arm === u.id ? 'Buy it?' : '£' + u.price / 100}</button>`}</div>`).join('')}
      <button class="go" data-do="prep">Back to your stall</button></div>`;
  }
  private trade() {
    const r = this.m.rivals[0]?.log.at(-1), many = this.m.rivals.length > 1;
    return `<h2 data-h tabindex="-1" style="position:absolute;opacity:0">Trading</h2><div class="hud"><div class="card"><span class="sm">Sold</span><b class="num" id="h-sold"></b></div><div class="card"><span class="sm">Left</span><b class="num" id="h-left"></b></div><div class="card"><span class="sm">Takings</span><b class="num" id="h-cash"></b></div></div><div class="sp"></div>
      <div class="card" style="display:grid;gap:10px"><div class="row"><b class="num" id="h-time" style="font-size:20px"></b><span class="sm num">${!r ? PLACES[this.m.place].name : many ? '<span id="h-riv"></span>' : `${this.rivalName()}: <span id="h-riv"></span> sold at <span id="h-rp"></span>`}</span></div><div class="bar"><i id="h-bar"></i></div>
      <div class="seg"><button data-do="speed" data-v="1" aria-pressed="${this.s.speed === 1}">1×</button><button data-do="speed" data-v="2" aria-pressed="${this.s.speed === 2}">2×</button><button data-do="skip">Skip</button>${this.speaker()}</div></div>`;
  }
  private speaker() { return `<button class="spk" data-do="sound" aria-label="Sound" aria-pressed="${this.s.sound}">${soundIcon(this.s.sound)}</button>`; }
  private hud() {
    const p = this.play; if (!p || this.screen !== 'trade') return; const d = this.m.you.log.at(-1)!, set = (id: string, v: string) => { const e = this.ui.querySelector(id); if (e && e.textContent !== v) e.textContent = v; };
    const gone = p.sold + p.early, paid = p.early ? d.ledger.extra : 0; set('#h-sold', String(gone)); set('#h-left', gone >= d.result.made ? 'None' : String(d.result.made - gone)); set('#h-cash', pounds(p.taken + paid)); const t = Math.min(C.dayMinutes, Math.max(0, p.t)); set('#h-time', p.t >= C.dayMinutes ? 'Closing up' : clock(Math.floor(t / 5) * 5));
    const n = (k: number) => p.result.people.filter(x => x.stall === k && x.served! <= p.t).length, foes = this.m.rivals; if (foes[0]) set('#h-rp', pounds(this.board(foes[0])!)); set('#h-riv', foes.length > 1 ? foes.map((x, i) => `${PERSONAS[x.persona!].name} ${n(i + 1)}`).join(', ') + ' sold' : String(n(1))); const b = this.ui.querySelector<HTMLElement>('#h-bar'); if (b) b.style.transform = `scaleX(${t / C.dayMinutes})`;
  }
  private standings() {
    const m = this.m, a = total(m.you), b = total(m.rivals[0]), top = Math.max(1, a, b), w = (x: number) => Math.max(2, (x / top) * 100);
    return `<div class="race"><div class="row"><b>You</b><span class="num">${pounds(a)}</span></div><div class="bar"><i class="you" style="width:${w(a)}%"></i></div><div class="row"><b>${this.rivalName()}</b><span class="num">${pounds(b)}</span></div><div class="bar"><i class="them" style="width:${w(b)}%"></i></div></div>`;
  }
  private results() {
    const m = this.m, c = this.career, d = m.you.log.at(-1)!, best = m.rivals.slice().sort((a, b) => b.log.at(-1)!.ledger.profit - a.log.at(-1)!.ledger.profit)[0], kept = m.you.kept, waste = d.result.unsold - kept, by = Object.entries(d.result.by), l = d.ledger, line = (a: string, b: string, c = '') => `<span class="${c}">${a}</span><span class="num ${c}">${b}</span>`, minus = (p: number) => (p ? '−' + pounds(p) : pounds(0));
    return `<div class="sp"></div><div class="panel"><div class="row" style="align-items:flex-end"><div><h2 data-h tabindex="-1" style="font-size:16px;font-weight:600">Day ${d.day} profit</h2><div class="big num">${sign(l.profit)}</div></div><div style="text-align:right"><span class="sm">Happy customers</span><b class="num" style="font-size:26px;display:block;line-height:1.1">${d.result.sold ? Math.round(d.result.satisfaction * 100) + '%' : 'None yet'}</b></div></div>
      <div class="led">${by.length > 1 ? by.map(([k, b]) => line(DRINKS[k as DrinkId].name, `${b!.sold + (k === 'lemonade' ? d.result.presold : 0)} of ${b!.made}`)).join('') : line('Cups sold', `${d.result.sold + d.result.presold} of ${d.result.made}`)}${line('Revenue', pounds(l.revenue))}${l.extra ? line(d.offer?.id === 'judge' ? 'including the critic’s prize' : 'including the coach party', pounds(l.extra), 'sub') : ''}${d.result.cakes ? line(`including ${d.result.cakes} slices of ${STAFF.lena.name}’s cake`, pounds(d.result.cakes * 60), 'sub') : ''}${line('Supplies', minus(l.supplies))}${line('Rent', minus(l.rent))}${l.promotion ? line('Promotion', minus(l.promotion)) : ''}${l.offer ? line({ judge: 'Critic’s entry fee', lemons: 'Lemon deal', helper: 'Helper', coach: '' }[d.offer!.id], minus(l.offer)) : ''}${l.upgrades ? line('Upgrades', minus(l.upgrades)) : ''}${line('Total costs', minus(l.costs), 't')}${line('Cash', pounds(l.cash))}${waste > 0 ? line('Unsold, thrown away', `${waste} ${waste === 1 ? 'cup' : 'cups'}`) : ''}${kept ? line('Kept in the fridge', `${kept} ${kept === 1 ? 'cup' : 'cups'}`) : ''}</div>
      ${this.stars.map(s => `<div class="tip new">${starIcon(true)}<div><b>You earned a star</b>${STARS[s]}.</div></div>`).join('')}<div class="why">${[hindsight(m.you), ...insights(m.you, best)].filter(i => !!i).map(i => `<div class="tip"><b>${i.title}</b>${i.text}</div>`).join('')}</div>
      <div class="says" aria-label="What customers said">${feedback(m.you).map(x => `<span>“${x.text}” × ${x.n}</span>`).join('')}</div>
      ${c ? (next(c) ? `<div class="goals">${goalBars(c)}</div>` : `<div class="row"><b>Shop rating</b>${starRow(c)}</div>`) : this.standings()}${m.rivals.map(t => { const r = t.log.at(-1)!; return `<p class="sm num">${PERSONAS[t.persona!].name} sold ${r.result.sold + r.result.presold}${r.decision.special ? ` with ${SPECIALS[r.decision.special].name.toLowerCase()}` : ''} at ${pounds(r.decision.price)} and ${r.ledger.profit < 0 ? 'lost' : 'made'} ${pounds(Math.abs(r.ledger.profit))} today.${gossip(t) && ` <b class="gos">${gossip(t)}</b>`}</p>`; }).join('')}
      <button class="go pin" data-do="next">${m.phase === 'over' ? 'See who won' : 'Next day'}</button></div>`;
  }
  private over() {
    const m = this.m, a = total(m.you), b = total(m.rivals[0]), n = this.rivalName(), top = Math.max(1, ...m.you.log.map(d => d.ledger.profit), ...m.rivals[0].log.map(d => d.ledger.profit)), h = (p: number) => Math.max(0, (p / top) * 100), fresh = unlocked(this.s).filter(x => !m.specials.includes(x));
    return `<div class="sp"></div><div class="panel"><h2 data-h tabindex="-1" style="font-size:34px;line-height:1.05;font-weight:900">${a > b ? `You beat ${n}` : a === b ? 'It’s a draw' : `${n} won this one`}</h2><p>${a > b ? `By ${pounds(a - b)} over eight days.${this.s.form > (m.form ?? 0) ? ' Your next rival will be a little sharper.' : ''}` : a === b ? 'Not a penny in it.' : `By ${pounds(b - a)}. ${this.s.form < (m.form ?? 0) ? 'Your next rival will go a little easier.' : this.s.won ? 'You’ll get them next time.' : 'Try matching your price and ice to the weather, and buy one upgrade early.'}`}</p>
      ${fresh.map(x => `<div class="tip new">${specialIcon[x]}<div><b>${SPECIALS[x].name} unlocked</b>${cap(SPECIALS[x].hint)}. Use it from your next match.</div></div>`).join('')}${this.standings()}<div><b>Profit each day</b><div class="chart" role="img" aria-label="Daily profit, you then ${n}: ${m.you.log.map((d, i) => `day ${d.day} ${pounds(d.ledger.profit)} and ${pounds(m.rivals[0].log[i].ledger.profit)}`).join('; ')}">${m.you.log.map((d, i) => `<div><i class="you" style="height:${h(d.ledger.profit)}%"></i><i class="them" style="height:${h(m.rivals[0].log[i].ledger.profit)}%"></i><span>${d.day}</span></div>`).join('')}</div><div class="key"><span><i class="you"></i>You</span><span><i class="them"></i>${n}</span></div></div>
      <button class="go" data-do="new">New match, new rival</button><div class="duo"><button class="alt" data-do="rematch">Rematch</button><button class="alt" data-do="home">Home</button></div></div>`;
  }
  /** For automated tests. */
  show(s: Screen) { this.go(s); }
  seek(minute: number) { if (this.play) this.play.t = minute; }
  get asking() { return this.play?.asking ? this.play.ask : null; }
  get debug() { return { market: this.market?.stats, playing: !!this.play, save: this.s }; }
}
