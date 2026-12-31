import type { Sky, SpecialId, Temp, UpgradeId } from '../sim/types';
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
export const specialIcon: Record<SpecialId, string> = {
  mint: S('<path d="M24 42V20" stroke="#0b6157" stroke-width="3.5" stroke-linecap="round"/><path d="M24 26C10 27 6 17 8 8c11 0 17 7 16 18zM24 32c0-11 6-17 16-17 1 10-5 17-16 17z" fill="#14927c"/>'),
  strawberry: S('<path d="M24 43C12 36 7 26 10 18c3-6 11-5 14-2 3-3 11-4 14 2 3 8-2 18-14 25z" fill="#e2412f"/><path d="M14 13l10 3 10-3-5-3 1-5-6 4-6-4 1 5z" fill="#0f7a6c"/><g fill="#ffe9a8"><circle cx="17" cy="23" r="1.6"/><circle cx="25" cy="25" r="1.6"/><circle cx="32" cy="22" r="1.6"/><circle cx="21" cy="32" r="1.6"/><circle cx="29" cy="32" r="1.6"/></g>'),
  ginger: S('<path d="M9 31c-4-6 2-12 8-10 0-7 9-10 13-4 7-3 13 4 9 10-2 4-6 4-9 3-1 8-9 10-13 4-3 2-6 0-8-3z" fill="#d9913f"/><path d="M17 21c1 3 0 6-2 8M30 17c-2 3-2 8 0 13" fill="none" stroke="#8c5a22" stroke-width="2.5" stroke-linecap="round"/>'),
  honey: S('<path d="M10 17h28v20a6 6 0 0 1-6 6H16a6 6 0 0 1-6-6z" fill="#ffb31a"/><path d="M8 9h32v9H8z" fill="#8c3b2a"/><path d="M16 25h16v9H16z" fill="#fff6df"/>'),
};
export const lockIcon = S('<path d="M15 22v-6a9 9 0 0 1 18 0v6" fill="none" stroke="currentColor" stroke-width="4"/><rect x="10" y="21" width="28" height="20" rx="5" fill="currentColor"/>');
