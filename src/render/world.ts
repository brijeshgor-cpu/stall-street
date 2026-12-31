import * as T from 'three';
import { Kit, at, noise } from './kit';
import { L } from './looks';

const PI = Math.PI;
/** Local park: paths, pond, trees, bench and lamps. Everything here is static and baked. */
export function park(k: Kit): T.Group {
  const root = new T.Group(), r = noise();
  const flat = (s: T.Shape, c: string, y: number, x = 0, z = 0, ry = 0) => { const g = k.ext(s, 0.05); g.rotateX(-PI / 2); k.add(root, g, c, x, y, z, { cast: false, line: false, ry }); };
  const band = (w: number) => { const s = new T.Shape(), n = 70, l = 84; for (let i = 0; i <= n; i++) { const x = -l / 2 + (l * i) / n, y = w / 2; i ? s.lineTo(x, y) : s.moveTo(x, y); } for (let i = n; i >= 0; i--) { const x = -l / 2 + (l * i) / n; s.lineTo(x, -w / 2); } return s; };
  const blob = (q: number, w: number, p: number) => { const s = new T.Shape(); for (let i = 0; i <= 60; i++) { const a = (i / 60) * PI * 2, e = q * (1 + w * Math.sin(a * 3 + p) + w * 0.6 * Math.sin(a * 2)), x = Math.cos(a) * e * 1.35, y = Math.sin(a) * e; i ? s.lineTo(x, y) : s.moveTo(x, y); } return s; };

  k.add(root, new T.BoxGeometry(110, 0.2, 110), L.grass, 0, -0.1, 0, { cast: false, line: false });
  flat(band(7.6), L.grass2, 0, 0, 1.2);
  flat(band(4.1), L.pathEdge, 0.03, 0, 1.9); flat(band(3.75), L.path, 0.07, 0, 1.9);
  flat(band(2.6), L.pathEdge, 0.03, -8.4, -42.4, PI / 2); flat(band(2.3), L.path, 0.07, -8.4, -42.4, PI / 2);
  for (let i = -24; i < 25; i++) k.add(root, new T.BoxGeometry(0.05, 0.02, 3.75), '#f3d9a0', i * 1.5, 0.13, 1.9, { cast: false, line: false });
  const [px, pz] = at(-1.6, -10.6);
  flat(blob(2.35, 0.07, 1), L.white, 0.02, px, pz, 0.8); flat(blob(2.15, 0.07, 1), L.pond, 0.06, px, pz, 0.8); flat(blob(1.35, 0.09, 2), L.pond2, 0.1, px - 0.2, pz - 0.1, 0.8);
  for (const [a, b] of [[-0.6, 0.3], [0.7, -0.5]]) { const d = new T.Group(); d.position.set(px + a, 0.2, pz + b); d.rotation.y = a * 2; root.add(d); k.ball(d, 0.2, L.white, 0, 0.02, 0, { s: [1.4, 0.8, 1] }); k.ball(d, 0.12, L.white, 0.24, 0.24, 0); k.add(d, new T.ConeGeometry(0.05, 0.14, 8), '#f59f3a', 0.4, 0.23, 0, { rz: -PI / 2 }); }

  const tree = (u: number, v: number, size: number, tall: boolean) => {
    const g = new T.Group(), [x, z] = at(u, v), c = L.leaf[Math.floor(r() * 4)], c2 = L.leaf[Math.floor(r() * 4)]; g.position.set(x, 0, z); g.scale.setScalar(size); root.add(g);
    if (tall) { k.cyl(g, 0.08, 0.1, 0.6, L.trunk, 0, 0.3, 0, {}, 8); k.ball(g, 0.5, c, 0, 1.9, 0, { s: [1, 3.1, 1] }); }
    else { k.cyl(g, 0.09, 0.14, 1.9, L.trunk, 0, 0.95, 0, {}, 8); k.ball(g, 1.1, c, 0, 2.05, 0, { s: [1, 0.5, 1] }); k.ball(g, 0.7, c2, 0.35, 2.5, 0.1, { s: [1, 0.5, 1] }); }
  };
  const near: [number, number, number, number][] = [[3.6, 7.2, 1.15, 0], [1.6, 8.6, 1, 1], [-0.4, 9.6, 1.1, 0], [4.7, 9.8, 1.2, 1], [2.7, 11.8, 1.1, 0], [-4.6, 11.6, 1.15, 0], [-3.4, 14.2, 1.2, 1], [0.6, 13.4, 1.1, 1], [4.4, 14.4, 1.2, 0], [-1.4, 16.6, 1.2, 0], [2, 17, 1.2, 1], [-5, 17.6, 1.2, 0], [4.8, 18.8, 1.2, 1], [0.3, 20.2, 1.2, 0], [-3, 20.6, 1.2, 1],
    [4.9, 4.6, 0.95, 1], [-4.6, -5.2, 1, 0], [-5.2, -8.6, 1, 1], [3.6, -9.4, 1.05, 0], [4.8, -12.2, 1.1, 1], [2.2, -13.6, 1.1, 0], [-4.4, -14.2, 1.1, 0], [4.2, -16.4, 1.1, 0], [-1.2, -16.4, 1.1, 1], [-3.4, -18.6, 1.1, 0], [1.6, -19.4, 1, 1]];
  near.forEach(([u, v, s, t]) => tree(u, v, s, !!t));
  // wider woodland for tablets and landscape
  for (let i = 0; i < 150; i++) { const side = i % 2 ? 1 : -1, u = side * (6.2 + r() * 13), v = -20 + r() * 44, [x, z] = at(u, v); if ((z > -2.6 && z < 5.2) || (x > -10.8 && x < -6 && z < 0)) continue; tree(u, v, 0.95 + r() * 0.3, r() < 0.4); }
  for (let i = 0; i < 110; i++) { const [x, z] = at(-10 + r() * 20, -17 + r() * 35); if ((z > -1.9 && z < 4.4) || (x > -10 && x < -6.8 && z < 0)) continue; k.add(root, new T.ConeGeometry(0.07, 0.3, 5), '#e08a2e', x, 0.14, z, { line: false, cast: false }); }

  const bench = new T.Group(); bench.position.set(5.4, 0.05, -0.9); root.add(bench);
  k.box(bench, 1.7, 0.1, 0.5, L.wood, 0, 0.45, 0); k.box(bench, 1.7, 0.4, 0.08, L.wood, 0, 0.82, -0.24); k.box(bench, 0.1, 0.45, 0.4, L.wood2, -0.65, 0.22, 0); k.box(bench, 0.1, 0.45, 0.4, L.wood2, 0.65, 0.22, 0);
  for (const [x, z] of [[-0.95, -0.6], [8.2, -0.35], [-2.6, 4.2], [-13, -0.5], [15, 4.2]]) { const g = new T.Group(); g.position.set(x, 0.05, z); root.add(g); k.cyl(g, 0.045, 0.07, 2.5, L.dark, 0, 1.25, 0, {}, 10); k.ball(g, 0.2, '#fff3bf', 0, 2.62, 0); k.add(g, new T.ConeGeometry(0.24, 0.18, 14), L.dark, 0, 2.85, 0); }
  return k.bake(root);
}
export function cloud(k: Kit, w: number): T.Group {
  const g = new T.Group();
  for (const [a, b, q] of [[-0.4, 0, 0.36], [0, 0.12, 0.5], [0.45, 0, 0.38]]) k.ball(g, q * w * 0.55, '#ffffff', a * w, b * w * 0.6, 0, { s: [1, 0.6, 0.7] });
  return k.bake(g);
}
