import * as T from 'three';
import type { Shop, SpecialId, UpgradeId } from '../sim/types';
import { Kit, free } from './kit';
import { L } from './looks';
import type { People } from './people';

export interface StallView { color: string; you: boolean; price: number; upgrades: UpgradeId[]; keeper: number; special?: SpecialId | null; helper?: boolean; shop?: Shop | null }
/** Table positions beside the shop, in the order they're bought. */
export const TABLES: [number, number][] = [[-3.5, 0.45], [-5, 0.45], [-3.5, -1], [-5, -1], [-6.5, 0.45], [-6.5, -1]];
export const priceText = (p: number) => `£${(p / 100).toFixed(2)}`;

/** Text on a rounded or square panel, drawn sharp enough for phones. */
export function textTexture(text: string, bg: string, fg: string, w = 256, h = 128, size = 88, round = 0) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d')!;
  g.fillStyle = bg; if (round) { g.beginPath(); g.roundRect(4, 4, w - 8, h - 8, round); g.fill(); } else g.fillRect(0, 0, w, h);
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  do g.font = `800 ${size}px "Gabarito Variable", sans-serif`; while (g.measureText(text).width > w * 0.88 && (size -= 4) > 20);
  g.fillText(text, w / 2, h / 2 + size * 0.06); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}

export class Stall {
  readonly g = new T.Group(); private body: T.Group | null = null; private keeper: T.Group | null = null; private board: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>; private key = ''; private text = '';
  private name: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>;
  constructor(private k: Kit, private people: People) {
    this.name = new T.Mesh(new T.PlaneGeometry(3.6, 0.62), new T.MeshBasicMaterial({ toneMapped: false })); this.name.visible = false; this.g.add(this.name);
    this.board = new T.Mesh(new T.PlaneGeometry(0.86, 0.43), new T.MeshBasicMaterial({ toneMapped: false })); this.board.position.set(0, 0.5, 0.856); this.g.add(this.board);
  }
  update(v: StallView) {
    const key = [v.color, v.you, v.keeper, v.special, v.helper, ...v.upgrades, JSON.stringify(v.shop ?? 0)].join(); if (key !== this.key) { this.key = key; this.build(v); }
    this.sign(priceText(v.price), v.you);
  }
  sign(text: string, you: boolean) {
    if (text === this.text) return; this.text = text; const m = this.board.material; m.map?.dispose();
    m.map = you ? textTexture(text, L.board, L.boardText) : textTexture(text, L.white, L.board); m.needsUpdate = true;
  }
  private build(v: StallView) {
    if (this.body) { this.g.remove(this.body); free(this.body); } if (this.keeper) { this.g.remove(this.keeper); free(this.keeper); }
    this.name.visible = !!v.shop; if (v.shop) { this.shop(v, v.shop); return; }
    const { k } = this, g = new T.Group(), c = v.color, w = v.upgrades.includes('stall') ? 3.2 : 2.7, juice = L.drink[v.special ?? 'none'], has = (u: UpgradeId) => v.upgrades.includes(u);
    k.box(g, w, 0.95, 0.7, L.white, 0, 0.5, 0.42); k.box(g, w + 0.2, 0.1, 0.9, v.you ? L.white : L.wood2, 0, 1.02, 0.42);
    for (let i = 0; i < 5; i++) k.box(g, 0.28, 0.72, 0.03, i % 2 ? L.white : c, -w / 2 + 0.3 + (i * (w - 0.6)) / 4, 0.48, 0.79);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box(g, 0.09, 2.35, 0.09, L.dark, sx * (w / 2 - 0.04), 1.17, sz * 0.7);
    const n = 8, sw = (w + 0.5) / n, aw = new T.Group(); aw.position.set(0, 2.55, 0.15); g.add(aw);
    for (let i = 0; i < n; i++) { const col = i % 2 ? L.white : c, px = -(w + 0.5) / 2 + sw * (i + 0.5), s = new T.Shape(); k.box(aw, sw, 0.07, 2, col, px, 0, 0, { rx: 0.36 }); s.moveTo(-sw / 2, 0); s.lineTo(sw / 2, 0); s.lineTo(sw / 2, -0.16); s.absarc(0, -0.16, sw / 2, 0, Math.PI, true); k.add(aw, k.ext(s, 0.04), col, px, -0.34, 0.93); }
    const lemon = (x: number, y: number, z: number, r: number) => { const m = k.ball(g, r, L.lemon, x, y, z, { s: [1.32, 1, 1], rz: 0.25 }); for (const s of [-1, 1]) k.ball(m, r * 0.28, L.lemon, s * r * 0.92, 0, 0); if (r > 0.2) k.ball(m, r * 0.4, L.leaf[1], -r * 0.75, r * 0.72, 0, { s: [1.3, 0.3, 0.7], rz: 0.5 }); };
    const glass = (x: number, z: number) => { k.cyl(g, 0.075, 0.06, 0.2, juice, x, 1.17, z, {}, 12); k.cyl(g, 0.012, 0.012, 0.2, c, x + 0.02, 1.3, z, { rz: -0.25, line: false }, 6); };
    k.cyl(g, 0.17, 0.2, 0.44, juice, -0.75, 1.29, 0.42, {}, 16); k.cyl(g, 0.18, 0.18, 0.05, L.white, -0.75, 1.53, 0.42, {}, 16); glass(-0.35, 0.6); glass(-0.12, 0.5);
    if (has('dispenser')) { k.box(g, 0.44, 0.5, 0.36, L.lemon, 0.28, 1.42, 0.42); k.box(g, 0.5, 0.08, 0.42, L.dark, 0.28, 1.7, 0.42); k.box(g, 0.5, 0.08, 0.42, L.dark, 0.28, 1.12, 0.42); k.box(g, 0.1, 0.12, 0.12, L.dark, 0.28, 1.3, 0.66); } else glass(0.1, 0.62);
    if (has('juicer')) { k.cyl(g, 0.14, 0.17, 0.26, L.rivals.adaptive, 1.12, 1.2, 0.5); k.add(g, new T.ConeGeometry(0.13, 0.2, 12), L.white, 1.12, 1.42, 0.5); }
    k.box(g, 0.56, 0.22, 0.42, L.wood2, 0.72, 1.17, 0.36); for (const [a, b, h] of [[0.58, 0.28, 0], [0.76, 0.28, 0], [0.9, 0.32, 0], [0.64, 0.46, 0], [0.82, 0.48, 0], [0.72, 0.38, 0.14]]) lemon(a, 1.32 + h, b, 0.09);
    if (has('cooler')) { k.box(g, 0.75, 0.55, 0.55, L.cloth[1], 1.95, 0.3, 0.35); k.box(g, 0.82, 0.14, 0.62, L.white, 1.95, 0.64, 0.35); k.box(g, 0.3, 0.06, 0.04, L.white, 1.95, 0.4, 0.65); }
    if (has('signage')) { k.box(g, 0.08, 2.1, 0.08, L.wood2, -1.95, 1.05, 0.6); const s = new T.Shape(); s.moveTo(-0.6, -0.24); s.lineTo(0.35, -0.24); s.lineTo(0.62, 0); s.lineTo(0.35, 0.24); s.lineTo(-0.6, 0.24); k.add(g, k.ext(s, 0.07), c, -1.95, 1.95, 0.62); for (const x of [-0.38, -0.14, 0.1]) k.ball(g, 0.07, L.white, -1.95 + x, 1.95, 0.7, { cast: false }); }
    if (has('fridge')) { k.box(g, 0.7, 1.7, 0.6, L.white, 1.85, 0.87, -0.7); k.box(g, 0.05, 0.6, 0.05, L.dark, 1.62, 1.1, -0.38); k.box(g, 0.72, 0.05, 0.62, L.cloth[1], 1.85, 1.2, -0.7); }
    if (has('kiosk')) { k.box(g, w + 0.1, 1.5, 0.08, c, 0, 0.8, -0.72); for (const x of [-1, 1]) k.ball(g, 0.13, L.you, x * (w / 2 - 0.04), 2.75, 0.75); k.box(g, w + 0.24, 0.12, 0.06, L.you, 0, 0.92, 0.86); }
    if (v.you) lemon(0, 3.32, -0.1, 0.52); else { k.ball(g, 0.3, c, 0, 3.05, -0.2); k.cyl(g, 0.03, 0.03, 0.5, L.white, 0, 2.8, -0.2, {}, 6); }
    k.box(g, 0.96, 0.53, 0.04, L.white, 0, 0.5, 0.83);
    this.body = k.bake(g); this.g.add(this.body);
    this.keeper = new T.Group(); this.keeper.add(this.people.keeper(v.keeper)); if (v.helper || has('staff')) { const h = this.people.keeper(v.keeper + 3); h.position.x = 0.75; this.keeper.add(h); } this.keeper.position.set(-0.1, 0.05, -0.25); this.g.add(this.keeper);
  }
  /** A proper shop: counter window, door, name board, and tables outside. */
  private shop(v: StallView, s: Shop) {
    const { k } = this, g = new T.Group(), c = v.color, juice = L.drink[v.special ?? 'none'], has = (u: UpgradeId) => v.upgrades.includes(u), wall = '#fff1cf', X = 0.75; // the building sits a little right of the counter
    const m = this.name.material; m.map?.dispose(); m.map = textTexture(s.name, L.board, v.you ? L.boardText : '#ffffff', 768, 132, 96); m.needsUpdate = true; this.name.position.set(X, 2.98, 0.86);
    k.box(g, 4.6, 0.12, 2.9, L.wood, X, 0.03, -0.75); k.box(g, 4.6, 3.3, 0.14, wall, X, 1.65, -2.1); k.box(g, 0.14, 3.3, 2.8, wall, X + 2.23, 1.65, -0.7); k.box(g, 0.14, 3.3, 2.8, wall, X - 2.23, 1.65, -0.7);
    k.box(g, 4.6, 0.95, 0.14, wall, X, 2.92, 0.72); k.box(g, 4.8, 0.16, 3.1, L.white, X, 3.42, -0.7); k.box(g, 3.8, 0.76, 0.08, L.board, X, 2.98, 0.8);
    k.box(g, 2.8, 0.95, 0.7, L.white, -0.05, 0.5, 0.42); k.box(g, 2.95, 0.1, 0.9, L.wood2, -0.05, 1.02, 0.42); for (let i = 0; i < 5; i++) k.box(g, 0.28, 0.72, 0.03, i % 2 ? L.white : c, -1.1 + i * 0.52, 0.48, 0.79);
    k.box(g, 0.14, 2.5, 0.14, wall, 1.48, 1.25, 0.72); k.box(g, 1.1, 2.3, 0.1, c, 2.2, 1.15, 0.7); k.box(g, 0.7, 1.1, 0.12, '#5fc0e0', 2.2, 1.5, 0.72, { line: false }); k.ball(g, 0.06, L.you, 1.85, 1.05, 0.8);
    for (let i = 0; i < 9; i++) k.box(g, 0.5, 0.07, 0.95, i % 2 ? L.white : c, X - 2 + i * 0.5, 2.4, 1.15, { rx: 0.42 });
    for (let i = 0; i < 2; i++) { k.box(g, 2.6, 0.06, 0.3, L.wood, -0.05, 1.5 + i * 0.5, -1.9); for (let j = 0; j < 7; j++) k.cyl(g, 0.09, 0.09, 0.28, Object.values(L.drink)[(i * 3 + j) % 7], -1.1 + j * 0.35, 1.68 + i * 0.5, -1.9, {}, 10); }
    const lemon = (x: number, y: number, z: number, r: number) => { const b = k.ball(g, r, L.lemon, x, y, z, { s: [1.32, 1, 1], rz: 0.25 }); for (const q of [-1, 1]) k.ball(b, r * 0.28, L.lemon, q * r * 0.92, 0, 0); if (r > 0.2) k.ball(b, r * 0.4, L.leaf[1], -r * 0.75, r * 0.72, 0, { s: [1.3, 0.3, 0.7], rz: 0.5 }); };
    k.cyl(g, 0.17, 0.2, 0.44, juice, -1.1, 1.29, 0.42, {}, 16); k.cyl(g, 0.18, 0.18, 0.05, L.white, -1.1, 1.53, 0.42, {}, 16); k.cyl(g, 0.2, 0.2, 0.36, L.drink.warm, -0.65, 1.25, 0.42, {}, 16); k.cyl(g, 0.07, 0.2, 0.1, L.dark, -0.65, 1.48, 0.42);
    if (s.fizz) { k.cyl(g, 0.14, 0.14, 0.5, L.drink.fizz, -0.25, 1.32, 0.42); k.cyl(g, 0.05, 0.1, 0.14, L.dark, -0.25, 1.62, 0.42); }
    if (has('dispenser')) { k.box(g, 0.44, 0.5, 0.36, L.lemon, 0.28, 1.36, 0.42); k.box(g, 0.5, 0.08, 0.42, L.dark, 0.28, 1.64, 0.42); }
    if (s.staff.includes('lena')) { k.cyl(g, 0.26, 0.26, 0.05, L.white, 0.8, 1.16, 0.45); k.cyl(g, 0.2, 0.2, 0.18, '#f59bb0', 0.8, 1.27, 0.45); k.ball(g, 0.05, '#e2412f', 0.8, 1.4, 0.45); } else for (const [a, b] of [[0.7, 0], [0.92, 0.05], [0.8, 0.18]]) lemon(a, 1.16 + b, 0.42, 0.09);
    if (v.you) lemon(X, 4, -0.7, 0.62); else k.ball(g, 0.4, c, X, 3.85, -0.7);
    TABLES.slice(0, v.you ? s.tables : 0).forEach(([x, z]) => { k.cyl(g, 0.34, 0.34, 0.06, L.white, x, 0.72, z, {}, 18); k.cyl(g, 0.05, 0.05, 0.7, L.dark, x, 0.36, z); k.cyl(g, 0.2, 0.22, 0.05, L.dark, x, 0.04, z); for (const q of [-1, 1]) { k.cyl(g, 0.17, 0.17, 0.07, c, x + q * 0.5, 0.46, z); k.cyl(g, 0.035, 0.035, 0.45, L.dark, x + q * 0.5, 0.22, z); } });
    const d = (x: string) => s.decor.includes(x as never);
    if (d('plants')) for (const x of [-1.75, 3.25]) { k.box(g, 0.5, 0.45, 0.5, L.wood, x, 0.24, 0.95); k.ball(g, 0.36, L.leaf[2], x, 0.75, 0.95); k.ball(g, 0.24, L.leaf[0], x + 0.08, 1.08, 0.95); for (const q of [-0.18, 0.14]) k.ball(g, 0.07, '#f59bb0', x + q, 0.9, 1.22, { line: false }); }
    if (d('lights') && v.you) { const x0 = -7.4, x1 = -1.55; for (const z of [1.15, -1.75]) { k.cyl(g, 0.05, 0.05, 2.7, L.dark, x0, 1.35, z); for (let i = 0; i <= 12; i++) { const q = i / 12; k.ball(g, 0.1, ['#ffd92e', '#ffffff', '#f59bb0'][i % 3], x0 + (x1 - x0) * q, 2.65 - Math.sin(q * Math.PI) * 0.45, z); } } }
    if (d('toys')) { const x = 4, z = -0.4; k.box(g, 0.55, 0.5, 0.55, '#e2412f', x, 0.28, z); k.box(g, 0.5, 0.5, 0.5, L.you, x + 0.62, 0.28, z + 0.2); k.box(g, 0.45, 0.45, 0.45, '#1f8fc4', x + 0.25, 0.77, z + 0.05); k.ball(g, 0.26, '#f59bb0', x + 0.2, 0.3, z + 1); }
    if (d('mural')) for (const [y, z, q] of [[1.7, -0.1, 0.52], [2.35, -1.25, 0.4], [0.95, -1.3, 0.36]]) { k.cyl(g, q, q, 0.06, L.you, X + 2.32, y, z, { rz: Math.PI / 2 }, 20); k.cyl(g, q * 0.8, q * 0.8, 0.07, '#fff6c8', X + 2.33, y, z, { rz: Math.PI / 2, line: false }, 20); for (let i = 0; i < 3; i++) k.box(g, 0.08, q * 1.5, 0.04, L.you, X + 2.34, y, z, { rx: (i * Math.PI) / 3, line: false }); }
    if (has('signage')) { const q = new T.Shape(); q.absarc(0, 0, 0.42, 0, Math.PI * 2); k.box(g, 0.06, 0.06, 0.7, L.dark, X - 2.3, 2.5, 1.05); k.add(g, k.ext(q, 0.08), L.you, X - 2.3, 2.05, 1.3); }
    k.box(g, 0.96, 0.53, 0.04, L.white, 0, 0.5, 0.83); this.body = k.bake(g); this.g.add(this.body);
    const n = 1 + s.staff.length + (has('staff') ? 1 : 0) + (v.helper ? 1 : 0); this.keeper = new T.Group(); for (let i = 0; i < n; i++) { const f = this.people.keeper(v.keeper + i * 3); f.position.x = i ? -0.95 + (i - 1) * 0.62 + (i > 1 ? 0.62 : 0) : -0.3; this.keeper.add(f); } this.keeper.position.set(0, 0.08, -0.25); this.g.add(this.keeper);
  }
}
