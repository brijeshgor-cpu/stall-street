import type { DecorId, PlaceId, StaffId, Sky, SpecialId, Temp, UpgradeId } from '../sim/types';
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
  fridge: S(`<rect x="12" y="4" width="24" height="40" rx="4" fill="#fff" stroke="${c.b}" stroke-width="3"/><path d="M12 19h24" stroke="${c.b}" stroke-width="3"/><path d="M18 10v5M18 24v8" stroke="${c.d}" stroke-width="3" stroke-linecap="round"/>`),
  stall: S(`<path d="M5 20 9 7h30l4 13z" fill="${c.r}"/><path d="M8 20h4v23H8zM36 20h4v23h-4z" fill="${c.d}"/><path d="M5 28h38v9H5z" fill="${c.o}"/>`),
  staff: S(`<circle cx="17" cy="15" r="7" fill="${c.o}"/><path d="M5 42c0-22 24-22 24 0z" fill="${c.g}"/><path d="M36 12v14M29 19h14" stroke="${c.d}" stroke-width="4" stroke-linecap="round"/>`),
  kiosk: S(`<path d="m24 5 5.5 12 13 1.500-9.500 9 2.500 13L24 34l-11.500 6.500 2.500-13-9.500-9 13-1.500z" fill="${c.y}"/>`),
};
export const homeIcon = S('<path d="M8 22 24 8l16 14v18H28V29h-8v11H8z" fill="currentColor"/>');
export const specialIcon: Record<SpecialId, string> = {
  mint: S('<path d="M24 42V20" stroke="#0b6157" stroke-width="3.5" stroke-linecap="round"/><path d="M24 26C10 27 6 17 8 8c11 0 17 7 16 18zM24 32c0-11 6-17 16-17 1 10-5 17-16 17z" fill="#14927c"/>'),
  strawberry: S('<path d="M24 43C12 36 7 26 10 18c3-6 11-5 14-2 3-3 11-4 14 2 3 8-2 18-14 25z" fill="#e2412f"/><path d="M14 13l10 3 10-3-5-3 1-5-6 4-6-4 1 5z" fill="#0f7a6c"/><g fill="#ffe9a8"><circle cx="17" cy="23" r="1.6"/><circle cx="25" cy="25" r="1.6"/><circle cx="32" cy="22" r="1.6"/><circle cx="21" cy="32" r="1.6"/><circle cx="29" cy="32" r="1.6"/></g>'),
  ginger: S('<path d="M9 31c-4-6 2-12 8-10 0-7 9-10 13-4 7-3 13 4 9 10-2 4-6 4-9 3-1 8-9 10-13 4-3 2-6 0-8-3z" fill="#d9913f"/><path d="M17 21c1 3 0 6-2 8M30 17c-2 3-2 8 0 13" fill="none" stroke="#8c5a22" stroke-width="2.5" stroke-linecap="round"/>'),
  honey: S('<path d="M10 17h28v20a6 6 0 0 1-6 6H16a6 6 0 0 1-6-6z" fill="#ffb31a"/><path d="M8 9h32v9H8z" fill="#8c3b2a"/><path d="M16 25h16v9H16z" fill="#fff6df"/>'),
};
export const lockIcon = S('<path d="M15 22v-6a9 9 0 0 1 18 0v6" fill="none" stroke="currentColor" stroke-width="4"/><rect x="10" y="21" width="28" height="20" rx="5" fill="currentColor"/>');

const face = (skin: string, hair: string, top: string, extra = '') => S(`<path d="M8 45c0-20 32-20 32 0z" fill="${top}"/><circle cx="24" cy="20" r="10" fill="${skin}"/><path d="M13 20c-1-18 23-18 22 0-6-1-9-4-11-7-2 4-6 6-11 7z" fill="${hair}"/>${extra}`);
export const shopIcon: Record<StaffId | DecorId | 'table' | 'fizz', string> = {
  table: S('<ellipse cx="24" cy="18" rx="18" ry="6" fill="#d89a5b"/><path d="M22 22h4v17h-4z" fill="#22264f"/><path d="M14 38h20v4H14z" fill="#22264f"/>'),
  fizz: S('<path d="M12 12h24l-4 31H16z" fill="#b9d94a"/><g fill="#fff"><circle cx="20" cy="33" r="2.500"/><circle cx="27" cy="26" r="2.500"/><circle cx="21" cy="20" r="2"/></g><path d="m27 16 5-13" stroke="#e2412f" stroke-width="3.500" stroke-linecap="round"/>'),
  priya: face('#a5623c', '#22264f', '#e2412f', '<path d="m38 6-6 9h5l-3 8 9-11h-5l3-6z" fill="#ffc93c"/>'), tom: face('#f7c49a', '#f2a93b', '#12917f', '<path d="M20 23c2 3 6 3 8 0" stroke="#22264f" stroke-width="2.500" fill="none" stroke-linecap="round"/>'),
  lena: face('#e09a68', '#8c3b2a', '#f59bb0', '<path d="M31 34h13v9H31z" fill="#fff6df"/><path d="M31 34h13v4H31z" fill="#e2412f"/>'),
  plants: S('<path d="M12 28h24l-3 16H15z" fill="#e8623a"/><path d="M24 28C8 26 8 12 10 8c10 2 14 10 14 20zM24 28c0-12 5-18 15-19 1 10-4 18-15 19z" fill="#14927c"/>'), lights: S('<path d="M3 12c12 14 30 14 42 0" fill="none" stroke="#22264f" stroke-width="3"/><circle cx="11" cy="24" r="5" fill="#ffc93c"/><circle cx="24" cy="29" r="5" fill="#f59bb0"/><circle cx="37" cy="24" r="5" fill="#ffc93c"/>'),
  toys: S('<path d="M5 25h17v18H5z" fill="#e2412f"/><path d="M26 25h17v18H26z" fill="#1f8fc4"/><path d="M15 6h18v17H15z" fill="#ffc93c"/>'), mural: S('<rect x="4" y="6" width="40" height="36" rx="4" fill="#1f8fc4"/><circle cx="24" cy="24" r="13" fill="#ffc93c"/><circle cx="24" cy="24" r="9.500" fill="#fff6c8"/><path d="M24 15v18M16 19.500l16 9M32 19.500l-16 9" stroke="#ffc93c" stroke-width="2.500"/>'),
};
export const placeIcon: Record<PlaceId, string> = {
  street: S('<path d="M8 23h32v20H8z" fill="#f59bb0"/><path d="M3 25 24 6l21 19z" fill="#b93c2a"/><path d="M20 30h8v13h-8z" fill="#22264f"/>'), park: S('<path d="M21 26h6v18h-6z" fill="#8c3b2a"/><ellipse cx="24" cy="18" rx="17" ry="13" fill="#0f7a6c"/><ellipse cx="29" cy="13" rx="9" ry="6" fill="#14927c"/>'),
  high: S('<path d="M5 13h17v30H5z" fill="#ee7a22"/><path d="M22 5h20v38H22z" fill="#8a4fa3"/><g fill="#fff6df"><path d="M9 18h9v5H9zM9 28h9v5H9zM27 11h10v5H27zM27 21h10v5H27zM27 31h10v5H27z"/></g>'), shop: S('<path d="M7 20h34v23H7z" fill="#fff1cf"/><path d="M4 21 8 8h32l4 13z" fill="#ffc93c"/><path d="M15 8h6v13h-6zM27 8h6v13h-6z" fill="#fff"/><path d="M11 26h14v10H11z" fill="#1f8fc4"/><path d="M29 26h8v17h-8z" fill="#22264f"/>'),
};
export const starIcon = (on: boolean) => S(`<path d="m24 4 6 13 14 1.500-10.500 9.500 3 14L24 35l-12.500 7 3-14L4 18.500 18 17z" fill="${on ? '#ffb81f' : '#eadcb8'}"/>`);
const SPEAKER = '<path d="M7 18h8l11-9v30l-11-9H7z" fill="currentColor"/>', HALF = '<path d="M32 17q6 7 0 14M37 11q11 13 0 26" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>', CROSS = '<path d="m32 18 11 12m0-12L32 30" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>';
export const soundIcon = (on: boolean) => S(SPEAKER + (on ? HALF : CROSS));
