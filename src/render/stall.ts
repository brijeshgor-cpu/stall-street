import * as T from 'three';
import type { UpgradeId } from '../sim/types';
import { Kit, free } from './kit';
import type { People } from './people';

export interface StallView { color: string; you: boolean; price: number; upgrades: UpgradeId[]; keeper: number }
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
  constructor(private k: Kit, private people: People, readonly x: number, readonly z: number) {
    this.g.position.set(x, 0.06, z);
    this.board = new T.Mesh(new T.PlaneGeometry(0.86, 0.43), new T.MeshBasicMaterial({ toneMapped: false })); this.board.position.set(0, 0.5, 0.856); this.g.add(this.board);
  }
  update(v: StallView) {
    const key = [v.color, v.you, v.keeper, ...v.upgrades].join(); if (key !== this.key) { this.key = key; this.build(v); }
    this.sign(priceText(v.price), v.you);
  }
  sign(text: string, you: boolean) {
    if (text === this.text) return; this.text = text; const L = this.k.look, m = this.board.material; m.map?.dispose();
    m.map = you ? textTexture(text, L.board, L.boardText) : textTexture(text, L.white, L.board); m.needsUpdate = true;
  }
  private build(v: StallView) {
    if (this.body) { this.g.remove(this.body); free(this.body); } if (this.keeper) { this.g.remove(this.keeper); free(this.keeper); }
    const { k } = this, L = k.look, g = new T.Group(), c = v.color, w = 2.7, has = (u: UpgradeId) => v.upgrades.includes(u);
    k.box(g, w, 0.95, 0.7, k.ink ? L.white : L.wood, 0, 0.5, 0.42); k.box(g, w + 0.2, 0.1, 0.9, v.you ? L.white : L.wood2, 0, 1.02, 0.42);
    for (let i = 0; i < 5; i++) k.box(g, 0.28, 0.72, 0.03, i % 2 ? L.white : c, -w / 2 + 0.3 + (i * (w - 0.6)) / 4, 0.48, 0.79, { edge: false });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box(g, 0.09, 2.35, 0.09, k.ink ? L.dark : L.wood2, sx * (w / 2 - 0.04), 1.17, sz * 0.7, { edge: false });
    const n = 8, sw = (w + 0.5) / n, aw = new T.Group(); aw.position.set(0, 2.55, 0.15); g.add(aw);
    for (let i = 0; i < n; i++) { const col = i % 2 ? L.white : c, px = -(w + 0.5) / 2 + sw * (i + 0.5), s = new T.Shape(); k.box(aw, sw * (k.toy ? 0.99 : 1), 0.07, 2, col, px, 0, 0, { rx: 0.36 }); s.moveTo(-sw / 2, 0); s.lineTo(sw / 2, 0); s.lineTo(sw / 2, -0.16); s.absarc(0, -0.16, sw / 2, 0, Math.PI, true); k.add(aw, k.ext(s, 0.04), col, px, -0.34, 0.93); }
    const lemon = (x: number, y: number, z: number, r: number) => { const m = k.ball(g, r, L.lemon, x, y, z, { s: [1.32, 1, 1], rz: 0.25 }); for (const s of [-1, 1]) k.ball(m, r * 0.28, L.lemon, s * r * 0.92, 0, 0); if (r > 0.2) k.ball(m, r * 0.4, L.leaf[1], -r * 0.75, r * 0.72, 0, { s: [1.3, 0.3, 0.7], rz: 0.5 }); };
    const glass = (x: number, z: number) => { k.cyl(g, 0.075, 0.06, 0.2, '#ffe57a', x, 1.17, z, {}, 12); k.cyl(g, 0.012, 0.012, 0.2, c, x + 0.02, 1.3, z, { rz: -0.25, line: false }, 6); };
    k.cyl(g, 0.17, 0.2, 0.44, '#ffe57a', -0.75, 1.29, 0.42, {}, 16); k.cyl(g, 0.18, 0.18, 0.05, L.white, -0.75, 1.53, 0.42, {}, 16); glass(-0.35, 0.6); glass(-0.12, 0.5);
    if (has('dispenser')) { k.box(g, 0.44, 0.5, 0.36, L.lemon, 0.28, 1.42, 0.42); k.box(g, 0.5, 0.08, 0.42, k.look.dark, 0.28, 1.7, 0.42); k.box(g, 0.5, 0.08, 0.42, k.look.dark, 0.28, 1.12, 0.42); k.box(g, 0.1, 0.12, 0.12, k.look.dark, 0.28, 1.3, 0.66); } else glass(0.1, 0.62);
    if (has('juicer')) { k.cyl(g, 0.14, 0.17, 0.26, L.rivals.adaptive, 1.12, 1.2, 0.5); k.add(g, new T.ConeGeometry(0.13, 0.2, 12), L.white, 1.12, 1.42, 0.5); }
    k.box(g, 0.56, 0.22, 0.42, L.wood2, 0.72, 1.17, 0.36); for (const [a, b, h] of [[0.58, 0.28, 0], [0.76, 0.28, 0], [0.9, 0.32, 0], [0.64, 0.46, 0], [0.82, 0.48, 0], [0.72, 0.38, 0.14]]) lemon(a, 1.32 + h, b, 0.09);
    if (has('cooler')) { k.box(g, 0.75, 0.55, 0.55, k.look.cloth[1], 1.95, 0.3, 0.35); k.box(g, 0.82, 0.14, 0.62, L.white, 1.95, 0.64, 0.35); k.box(g, 0.3, 0.06, 0.04, L.white, 1.95, 0.4, 0.65, { edge: false }); }
    if (has('signage')) { k.box(g, 0.08, 2.1, 0.08, L.wood2, -1.95, 1.05, 0.6, { edge: false }); const s = new T.Shape(); s.moveTo(-0.6, -0.24); s.lineTo(0.35, -0.24); s.lineTo(0.62, 0); s.lineTo(0.35, 0.24); s.lineTo(-0.6, 0.24); k.add(g, k.ext(s, 0.07), c, -1.95, 1.95, 0.62, { edge: k.paper }); for (const x of [-0.38, -0.14, 0.1]) k.ball(g, 0.07, L.white, -1.95 + x, 1.95, 0.7, { cast: false }); }
    if (v.you) lemon(0, 3.32, -0.1, 0.52); else { k.ball(g, 0.3, c, 0, 3.05, -0.2); k.cyl(g, 0.03, 0.03, 0.5, L.white, 0, 2.8, -0.2, {}, 6); }
    k.box(g, 0.96, 0.53, 0.04, L.white, 0, 0.5, 0.83, { edge: false });
    this.body = k.bake(g); this.g.add(this.body);
    this.keeper = this.people.keeper(v.keeper); this.keeper.position.set(-0.1, 0.05, -0.25); this.keeper.rotation.y = k.paper ? Math.PI / 4 : 0; this.g.add(this.keeper);
  }
  dispose() { if (this.body) free(this.body); if (this.keeper) free(this.keeper); this.board.geometry.dispose(); this.board.material.map?.dispose(); this.board.material.dispose(); }
}
