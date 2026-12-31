import type { Sky, Temp, UpgradeId } from '../sim/types';
const S = (b: string) => `<svg viewBox="0 0 48 48" aria-hidden="true">${b}</svg>`;
const cloud = (c: string, y = 0) => `<path transform="translate(0 ${y})" d="M13 35a9 9 0 0 1 0-18 12 12 0 0 1 22-3 10.5 10.5 0 0 1 1 21z" fill="${c}"/>`;
const rays = '<g stroke="#ffb81f" stroke-width="4" stroke-linecap="round"><path d="M24 4v4M24 40v4M4 24h4M40 24h4M10 10l3 3M35 35l3 3M38 10l-3 3M13 35l-3 3"/></g>';
export const weatherIcon = (s: Sky, t: Temp) => s === 'sunny' ? S(`${rays}<circle cx="24" cy="24" r="10.5" fill="${t === 'hot' ? '#ff9a2e' : '#ffc93c'}"/>`)
  : s === 'cloudy' ? S(`<circle cx="33" cy="15" r="8" fill="#ffc93c"/>${cloud('#a9bcc4', 3)}`)
  : S(`${cloud('#7f97a3', -5)}<g stroke="#4fa9cf" stroke-width="3.5" stroke-linecap="round"><path d="M15 35l-2 7M25 35l-2 7M35 35l-2 7"/></g>`);
const c = { y: '#ffc93c', g: '#3f9a6b', d: '#17352d', b: '#4fa9cf', r: '#ef6a5b', o: '#d89a5b' };
export const upgradeIcon: Partial<Record<UpgradeId, string>> = {
  cooler: S(`<rect x="7" y="18" width="34" height="22" rx="4" fill="${c.b}"/><rect x="5" y="11" width="38" height="9" rx="4" fill="#fff" stroke="${c.b}" stroke-width="2"/><path d="M19 28h10" stroke="#fff" stroke-width="4" stroke-linecap="round"/>`),
  juicer: S(`<path d="M12 28h24l-4 13H16z" fill="${c.g}"/><path d="M9 24h30v5H9z" fill="${c.d}"/><ellipse cx="24" cy="16" rx="11" ry="8" fill="${c.y}"/>`),
  signage: S(`<path d="M22 26h4v18h-4z" fill="${c.o}"/><path d="M6 8h29l8 9-8 9H6z" fill="${c.r}"/><path d="M13 17h16" stroke="#fff" stroke-width="4" stroke-linecap="round"/>`),
  dispenser: S(`<rect x="11" y="5" width="26" height="22" rx="4" fill="${c.y}"/><path d="M20 27h8v5h-8z" fill="${c.d}"/><path d="M18 34h12l-2 10h-8z" fill="${c.b}"/>`),
};
export const homeIcon = S('<path d="M8 22 24 8l16 14v18H28V29h-8v11H8z" fill="currentColor"/>');
