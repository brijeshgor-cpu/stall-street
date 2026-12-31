import * as T from 'three';
import { Kit, free } from './kit';

export const VARIANTS = 14;
/** One customer on screen. Shapes are shared between everyone with the same variant. */
export interface Figure { g: T.Group; b: T.Group; legs: T.Object3D[]; cup: T.Object3D; umbrella: T.Object3D; v: number; phase: number; x: number; z: number; fresh: boolean }

export class People {
  private body: T.Group[] = []; private leg: T.Group[] = []; private cup: T.Group; private umb: T.Group[] = []; private pool: Figure[] = []; private made = 0;
  constructor(private k: Kit, private parent: T.Object3D) {
    for (let i = 0; i < VARIANTS; i++) { this.body.push(k.bake(this.makeBody(i, false))); this.leg.push(k.ink ? k.bake(this.makeLeg(i)) : new T.Group()); }
    const c = new T.Group(); k.cyl(c, 0.085, 0.062, 0.23, '#ffe57a', 0, 0, 0, {}, 10); k.cyl(c, 0.014, 0.014, 0.22, k.look.rivals.budget, 0.02, 0.16, 0, { line: false }, 6); this.cup = k.bake(c);
    for (let i = 0; i < 5; i++) { const u = new T.Group(); k.add(u, new T.ConeGeometry(0.6, 0.34, 8), k.look.cloth[i], 0, 0, 0); k.cyl(u, 0.02, 0.02, 0.9, k.look.white, 0, -0.4, 0, { line: false }, 6); this.umb.push(k.bake(u)); }
  }
  keeper(i: number) { return this.k.bake(this.makeBody(i, true)); }
  get(v: number): Figure {
    const i = this.pool.findIndex(f => f.v === v); let f: Figure;
    if (i >= 0) f = this.pool.splice(i, 1)[0];
    else {
      const g = new T.Group(), b = new T.Group(); g.add(b); b.scale.setScalar(0.92 + ((v * 37) % 10) / 45); b.add(this.body[v].clone());
      const legs = this.k.ink ? [-0.09, 0.09].map(x => { const l = this.leg[v].clone(); l.position.set(x, 0.72, 0); b.add(l); return l; }) : [];
      const cup = this.cup.clone(); cup.position.set(0.27, 0.72, 0.18); b.add(cup); const umbrella = this.umb[(v * 3 + 1) % 5].clone(); umbrella.position.set(0.12, 1.78, 0); b.add(umbrella);
      f = { g, b, legs, cup, umbrella, v, phase: this.made++ * 1.7, x: 0, z: 0, fresh: true }; this.parent.add(g);
    }
    f.g.visible = true; f.cup.visible = false; f.fresh = true; return f;
  }
  release(f: Figure) { f.g.visible = false; this.pool.push(f); }
  pose(f: Figure, x: number, z: number, dir: number, t: number, moving: boolean) {
    const { k } = this, w = Math.sin(t * 11 + f.phase); f.x = x; f.z = z; f.g.position.set(x, 0.12, z);
    if (k.paper) { f.g.rotation.y = Math.PI / 4; f.b.rotation.z = moving ? w * 0.09 : 0; f.b.position.y = moving ? Math.abs(w) * 0.07 : 0; }
    else { f.g.rotation.y = dir; f.b.position.y = moving ? Math.abs(w) * (k.toy ? 0.09 : 0.03) : 0; f.b.rotation.z = moving && k.toy ? w * 0.08 : 0; f.legs.forEach((l, j) => (l.rotation.x = moving ? w * (j ? 0.55 : -0.55) : 0)); }
  }
  dispose() { [...this.body, ...this.leg, this.cup, ...this.umb].forEach(free); }

  private makeLeg(i: number) { const { k } = this, l = new T.Group(); k.cyl(l, 0.06, 0.05, 0.7, i % 2 ? k.look.dark : k.look.cloth[(i * 2 + 3) % 7], 0, -0.35, 0, { line: false }, 8); k.box(l, 0.1, 0.07, 0.2, k.look.dark, 0, -0.68, 0.04, { line: false }); return l; }
  private makeBody(i: number, keeper: boolean) {
    const { k } = this, L = k.look, b = new T.Group(), sk = L.skin[(i * 3 + 1) % 4], cl = keeper ? L.white : L.cloth[(i * 3 + 1) % 7], cl2 = L.cloth[(i * 2 + 3) % 7], hr = L.hair[(i * 5 + (i >> 2)) % 4];
    if (k.paper) {
      const body = (q: number) => { const s = new T.Shape(), w = 0.27 + q, h = 0.62 + q * 0.5; s.moveTo(-w, -q); s.lineTo(w, -q); s.lineTo(w * 0.72, h - 0.12); s.quadraticCurveTo(w * 0.6, h, 0, h); s.quadraticCurveTo(-w * 0.6, h, -w * 0.72, h - 0.12); return s; };
      const disc = (r: number) => { const s = new T.Shape(); s.absarc(0, 0, r, 0, Math.PI * 2, false); return s; }, put = (s: T.Shape, z: number, x: number, y: number, c: string) => k.add(b, k.ext(s, 0.025), c, x, y, z);
      put(body(0.05), 0, 0, 0.36, L.white); put(disc(0.25), 0, 0, 1.14, L.white); put(k.rr(0.36, 0.44, 0.05), 0, 0, 0.2, L.white);
      for (const x of [-0.09, 0.09]) put(k.rr(0.1, 0.34, 0.03), 0.03, x, 0.2, '#33505c');
      put(body(0), 0.035, 0, 0.36, cl); put(disc(0.2), 0.035, 0, 1.14, sk);
      const h = new T.Shape(); h.absarc(0, 0, 0.205, -0.1, Math.PI + 0.1, false); h.quadraticCurveTo(0, i % 2 ? 0.16 : 0.02, 0.2, -0.02); put(h, 0.065, 0, 1.16, hr); if (i % 3 === 1) put(disc(0.09), 0.03, 0, 1.4, hr);
      for (const x of [-0.07, 0.07]) put(disc(0.02), 0.07, x, 1.1, '#33343c'); if (i % 2) put(k.rr(0.42, 0.1, 0.02), 0.065, 0, 0.62, cl2); if (keeper) put(k.rr(0.3, 0.4, 0.05), 0.07, 0, 0.6, L.you);
    } else if (k.toy) {
      const pts = [[0, 0], [0.25, 0], [0.29, 0.06], [0.27, 0.35], [0.19, 0.72], [0.12, 0.84], [0, 0.86]].map(([x, y]) => new T.Vector2(x, y));
      k.add(b, new T.LatheGeometry(new T.SplineCurve(pts).getPoints(18), 20), cl); k.cyl(b, 0.255, 0.285, 0.13, cl2, 0, 0.2, 0, {}, 20); k.ball(b, 0.24, sk, 0, 1.02, 0);
      k.add(b, new T.SphereGeometry(0.255, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), hr, 0, 1.05, -0.02, { rx: -0.28 }); if (i % 3 === 1) k.ball(b, 0.1, hr, 0, 1.3, -0.1);
      for (const x of [-0.08, 0.08]) k.add(b, new T.SphereGeometry(0.024, 6, 6), '#2c2a33', x, 1.02, 0.225, { cast: false }); for (const x of [-0.14, 0.14]) k.add(b, new T.SphereGeometry(0.035, 6, 6), '#ff9c8a', x, 0.96, 0.195, { cast: false, s: [1, 0.7, 0.4] });
    } else {
      if (keeper) for (const x of [-0.09, 0.09]) { const l = this.makeLeg(i); l.position.set(x, 0.72, 0); b.add(l); }
      k.cyl(b, 0.13, 0.24, 0.66, cl, 0, 0.98, 0); k.ball(b, 0.16, sk, 0, 1.46, 0); k.add(b, new T.SphereGeometry(0.175, 14, 9, 0, Math.PI * 2, 0, Math.PI * 0.52), hr, 0, 1.49, -0.02, { rx: -0.25 });
      if (i % 2) { const h = i % 4 === 1 ? L.white : L.you; k.cyl(b, 0.32, 0.32, 0.03, h, 0, 1.57, 0, {}, 18); k.cyl(b, 0.15, 0.17, 0.13, h, 0, 1.63, 0); }
      for (const s of [-1, 1]) k.cyl(b, 0.04, 0.04, 0.5, cl, s * 0.21, 1.02, 0, { rz: s * 0.28, line: false }, 8);
    }
    return b;
  }
}
