import { canMove, canShopBuy, goals, next, shopPrice, STARS, type Career, type Goal, type ShopBuy, type StarId } from '../sim/career';
import { PERSONAS, UPGRADES } from '../sim/config';
import { pounds } from '../sim/insights';
import { canBuy, placeOf } from '../sim/match';
import { DECOR, DEPOSIT, MAX_STAFF, ORDER, PLACES, SHOP, SHOP_COLORS, STAFF } from '../sim/places';
import type { DecorId, StaffId, UpgradeId } from '../sim/types';
import { placeIcon, shopIcon, starIcon, upgradeIcon } from './icons';

const show = (g: Goal, x: number) => (g.kind === 'money' ? pounds(Math.floor(x / 100) * 100).slice(0, -3) : `${Math.floor(x * 100 + 1e-6)}%`);
export const goalBars = (c: Career) => goals(c).map(g => `<div class="goal"><div class="row"><span>${g.label}</span><b class="num">${show(g, g.have)} of ${show(g, g.need)}</b></div><div class="bar"><i class="${g.have >= g.need ? 'met' : ''}" style="width:${Math.max(2, Math.min(100, (g.have / g.need) * 100))}%"></i></div></div>`).join('');
export const starRow = (c: Career) => `<span class="stars" role="img" aria-label="${c.stars.length} of 5 stars">${Object.keys(STARS).map((_, i) => starIcon(i < c.stars.length)).join('')}</span>`;
/** The one-line version on the setup screen. */
export function progress(c: Career): string {
  const to = next(c); if (!to) return `<span>Shop rating</span>${starRow(c)}`; if (canMove(c)) return `<b>Ready for ${to === 'shop' ? 'your own shop' : `the ${PLACES[to].name.toLowerCase()}`}</b><b>Go</b>`;
  const g = goals(c), left = g.find(x => x.have < x.need)!; return `<span>${left.kind === 'money' ? (to === 'shop' ? 'Shop savings' : 'Goal') : 'Reputation'}</span><b class="num">${show(left, left.have)} of ${show(left, left.need)}</b>`;
}
export function journey(c: Career, arm: string | null): string {
  const m = c.match, here = ORDER.indexOf(m.place), to = next(c), go = canMove(c), rivals = m.rivals.map(r => PERSONAS[r.persona!].name).join(' and ');
  return `<div class="sp"></div><div class="panel"><div class="row"><h2 data-h tabindex="-1">${go ? 'You’re ready to move on' : 'Your journey'}</h2><span class="sm">Day ${m.day}</span></div>
    <ol class="path">${ORDER.map((id, i) => `<li class="${i === here ? 'here' : i < here ? 'done' : ''}">${placeIcon[id]}<div><b>${id === 'shop' && m.you.shop ? '<span data-shop></span>' : PLACES[id].name}</b><span class="sm">${i < here ? 'Done' : i === here ? (rivals ? `You’re here, with ${rivals}` : 'You’re here') : PLACES[id].blurb}</span></div></li>`).join('')}</ol>
    ${to ? `<div class="goals">${goalBars(c)}</div>` : `<div class="goals">${(Object.keys(STARS) as StarId[]).map(s => `<div class="want ${c.stars.includes(s) ? 'got' : ''}">${starIcon(c.stars.includes(s))}<span>${STARS[s]}</span></div>`).join('')}</div>`}
    ${go ? `<p class="sm">${to === 'shop' ? `The deposit is ${pounds(DEPOSIT)}. You keep your upgrades and special ingredients.` : 'You keep your cash and upgrades. Some of your reputation comes with you.'}</p><button class="go" data-do="move">${to === 'shop' ? 'Open your shop' : `Move to the ${PLACES[to!].name.toLowerCase()}`}</button><button class="alt" data-do="prep">Stay here for now</button>` : `<button class="go" data-do="prep">Back to work</button><button class="link" data-do="restart">${arm === 'restart' ? 'Tap again to erase this career' : 'Start again from the beginning'}</button>`}</div>`;
}
export const found = (color: string) => `<div class="sp"></div><div class="panel"><h2 data-h tabindex="-1">Your own shop</h2><label class="field"><span>Name above the door</span><input id="shop-name" maxlength="16" autocomplete="off" enterkeyhint="done"></label>
  <div><b class="lab" style="margin-bottom:6px">Colour</b><div class="swatch" role="group" aria-label="Colour">${SHOP_COLORS.map((c, i) => `<button data-color="${c}" aria-label="${['Yellow', 'Red', 'Blue', 'Green', 'Pink'][i]}" aria-pressed="${c === color}" style="--c:${c}"></button>`).join('')}</div></div>
  <button class="go" data-do="found">Open the doors<small>Pays the ${pounds(DEPOSIT)} deposit</small></button><button class="alt" data-do="prep">Not yet</button></div>`;

const label = (id: UpgradeId, shop: boolean, name: string) => (shop ? { stall: 'Longer counter', kiosk: 'Premium fittings' }[id as string] ?? name : name);
const benefit = (id: UpgradeId, shop: boolean, text: string) => (id === 'cooler' && shop ? `Make up to ${SHOP.cupsCooler} drinks, not ${SHOP.cups}` : text);
export function upgradeList(c: Career, arm: string | null): string {
  const m = c.match, s = m.you.shop, row = (icon: string, name: string, text: string, price: number | null, key: string, can: boolean, state = '') => `<div class="up">${icon}<div><b>${name}</b><span class="sm">${text}</span></div>${price === null ? `<span class="own">${state || 'Owned'}</span>` : `<button data-buy="${key}" ${can ? '' : 'disabled'} aria-label="Buy ${name} for ${pounds(price)}">${arm === key ? 'Buy it?' : '£' + price / 100}</button>`}</div>`;
  const buy = (b: ShopBuy, icon: string, name: string, text: string, state = '') => row(icon, name, text, shopPrice(s!, b), `shop:${b}`, canShopBuy(c, b), state);
  const ups = UPGRADES.filter(u => placeOf(m).upgrades.includes(u.id)), rows = ups.sort((a, b) => Number(m.you.upgrades.includes(a.id)) - Number(m.you.upgrades.includes(b.id))).map(u => row(upgradeIcon[u.id] ?? '', label(u.id, !!s, u.name), benefit(u.id, !!s, u.benefit), m.you.upgrades.includes(u.id) ? null : u.price, u.id, canBuy(m, m.you, u.id))).join('');
  if (!s) return rows;
  return `<h3>Menu and seating</h3>${buy('table', shopIcon.table, `Table ${Math.min(SHOP.maxTables, s.tables + 1)}`, `Seats two, and each pays 25p more to sit in. You have ${s.tables}`, `All ${SHOP.maxTables}`)}${buy('fizz', shopIcon.fizz, 'Fizz machine', 'Adds lemon fizz, a dearer third drink')}
    <h3>Team <span class="sm">${s.staff.length} of ${MAX_STAFF} hired</span></h3>${(Object.keys(STAFF) as StaffId[]).map(x => buy(x, shopIcon[x], STAFF[x].name, STAFF[x].benefit, s.staff.includes(x) ? 'Hired' : 'Team full')).join('')}
    <h3>Decoration</h3>${(Object.keys(DECOR) as DecorId[]).map(x => buy(x, shopIcon[x], DECOR[x].name, DECOR[x].benefit)).join('')}<h3>Equipment</h3>${rows}`;
}
