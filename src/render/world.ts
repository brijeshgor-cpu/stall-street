import * as T from 'three';
import { Kit, at, noise } from './kit';
import { L } from './looks';
import type { PlaceId } from '../sim/types';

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

/** Maple Road and the high street share one builder: pavement, a road in front, and buildings behind. */
function town(k: Kit, busy: boolean): T.Group {
  const root = new T.Group(), r = noise(), slab = (c: string, y: number, z: number, d: number) => k.add(root, new T.BoxGeometry(110, 0.05, d), c, 0, y, z, { cast: false, line: false });
  k.add(root, new T.BoxGeometry(110, 0.2, 110), busy ? L.grass2 : L.grass, 0, -0.1, 0, { cast: false, line: false });
  slab(busy ? '#ffe3a6' : L.grass2, 0.03, -1.9, 4.6); slab(L.path, 0.08, 1.9, 4.3); slab(L.white, 0.1, 4.15, 0.28); slab('#5b5f8a', 0.02, 7.2, 5.8); slab(L.white, 0.1, 10.2, 0.28); slab(L.path, 0.08, 11.6, 2.6);
  for (let i = -24; i < 25; i++) { k.add(root, new T.BoxGeometry(0.05, 0.02, 4.3), '#f3d9a0', i * 1.5, 0.12, 1.9, { cast: false, line: false }); if (i % 2) k.add(root, new T.BoxGeometry(1.4, 0.02, 0.14), L.you, i * 1.5, 0.06, 7.2, { cast: false, line: false }); }
  const pane = (g: T.Object3D, x: number, y: number, z: number, w: number, h: number) => { k.box(g, w + 0.16, h + 0.16, 0.06, L.white, x, y, z); k.box(g, w, h, 0.06, '#5fc0e0', x, y, z + 0.03, { line: false }); };
  const house = (x: number, z: number, i: number) => {
    const g = new T.Group(), c = ['#fff1cf', '#f59bb0', '#9fd8c4', '#ffd98a', '#f08a5d'][(i + 50) % 5], roof = [L.wood2, '#1f6fb2', L.leaf[0]][(i + 51) % 3], w = 4.3; g.position.set(x, 0, z); root.add(g);
    k.box(g, w, 3.1, 3, c, 0, 1.55, 0); const s = new T.Shape(); s.moveTo(-1.8, 0); s.lineTo(1.8, 0); s.lineTo(0, 1.6); const e = k.ext(s, w + 0.3); e.rotateY(Math.PI / 2); k.add(g, e, roof, -(w + 0.3) / 2, 3.08, 0); k.box(g, 0.5, 1.5, 0.5, L.wood, 1.3, 4.3, -0.5);
    k.box(g, 0.8, 1.6, 0.1, roof, -1.2, 0.8, 1.52); k.ball(g, 0.05, L.you, -0.95, 0.8, 1.6, { line: false }); pane(g, 0.7, 1.15, 1.5, 1.4, 1); pane(g, -1.2, 2.35, 1.5, 0.8, 0.7); pane(g, 0.7, 2.35, 1.5, 0.9, 0.7);
    k.box(g, 1.8, 0.55, 0.4, L.leaf[i & 1 ? 2 : 0], 1.05, 0.27, 2.25); k.box(g, 0.8, 0.06, 1.1, L.white, -1.2, 0.05, 2.1, { line: false });
  };
  const block = (x: number, z: number, i: number) => {
    const g = new T.Group(), n = (i + 60) % 5, c = ['#f08a5d', '#fff1cf', '#8a4fa3', '#ffd98a', '#1f8fc4'][n], a = ['#1f6fb2', L.wood2, L.you, L.leaf[2], '#f59bb0'][n], h = 4.6 + ((i + 60) % 3) * 0.9, w = 4.9; g.position.set(x, 0, z); root.add(g);
    k.box(g, w, h, 3.4, c, 0, h / 2, 0); k.box(g, w + 0.25, 0.25, 3.65, L.white, 0, h, 0); k.box(g, 3.1, 1.5, 0.1, L.white, 0.6, 1.05, 1.7); k.box(g, 2.9, 1.3, 0.1, '#5fc0e0', 0.6, 1.05, 1.73, { line: false }); k.box(g, 0.85, 1.7, 0.1, L.dark, -1.65, 0.85, 1.72);
    for (let j = 0; j < 8; j++) k.box(g, (w - 0.2) / 8, 0.07, 1, j % 2 ? L.white : a, -(w - 0.2) / 2 + ((w - 0.2) / 8) * (j + 0.5), 2.15, 2.1, { rx: 0.4 });
    for (let y = 3.1; y < h - 0.5; y += 1.15) for (const q of [-1.5, 0, 1.5]) pane(g, q, y, 1.7, 0.7, 0.65);
  };
  for (let i = -8; i < 9; i++) for (const z of [-7, -16]) (busy ? block : house)(i * (busy ? 5 : 5.2) + (z < -10 ? 2.4 : 0), z, i + (z < -10 ? 3 : 0));
  const tree = (x: number, z: number, q: number) => { const g = new T.Group(); g.position.set(x, 0, z); g.scale.setScalar(q); root.add(g); k.cyl(g, 0.09, 0.14, 1.9, L.trunk, 0, 0.95, 0, {}, 8); k.ball(g, 1.05, L.leaf[Math.floor(r() * 4)], 0, 2.1, 0, { s: [1, 0.55, 1] }); k.ball(g, 0.65, L.leaf[Math.floor(r() * 4)], 0.3, 2.6, 0.1, { s: [1, 0.55, 1] }); };
  for (let i = -9; i < 10; i++) { tree(i * 4.4 + 1, 14.4 + (i & 1) * 1.6, 1.1); tree(i * 4.9 - 1, 19 + (i & 1), 1.2); tree(i * 5.1, 24, 1.2); if (!busy && i % 2) tree(i * 5.2 + 2.6, -4.3, 0.8); }
  const lamp = (x: number, z: number) => { const g = new T.Group(); g.position.set(x, 0.05, z); root.add(g); k.cyl(g, 0.045, 0.07, 2.5, L.dark, 0, 1.25, 0, {}, 10); k.ball(g, 0.2, '#fff3bf', 0, 2.62, 0); k.add(g, new T.ConeGeometry(0.24, 0.18, 14), L.dark, 0, 2.85, 0); };
  for (let i = -3; i < 4; i++) lamp(i * 9 + (busy ? 1.4 : -4.4), busy ? -3.4 : -3);
  const car = (x: number, z: number, c: string, long = 0) => { const g = new T.Group(); g.position.set(x, 0.05, z); root.add(g); const w = 2.5 + long; k.box(g, w, long ? 1.7 : 0.55, 1.2, c, 0, long ? 1.15 : 0.55, 0); if (!long) { k.box(g, 1.35, 0.5, 1.05, '#5fc0e0', -0.1, 1.05, 0); k.box(g, 1.4, 0.08, 1.1, c, -0.1, 1.33, 0); } else for (let i = -1; i < 2; i++) k.box(g, 1, 0.6, 0.05, '#5fc0e0', i * 1.3, 1.45, 0.61, { line: false }); for (const a of [-1, 1]) for (const b of [-1, 1]) k.cyl(g, 0.26, 0.26, 0.16, L.dark, a * (w / 2 - 0.5), 0.27, b * 0.58, { rx: PI / 2 }, 12); };
  if (busy) { car(-5.5, 8.6, '#e2412f', 2.2); car(5.6, 5.9, L.you); car(13, 8.6, '#12917f'); } else { car(4.2, 5.6, '#1f8fc4'); car(-9, 8.7, '#f59bb0'); k.cyl(root, 0.26, 0.28, 1.15, '#e2412f', -3.6, 0.62, -0.7); k.cyl(root, 0.32, 0.32, 0.12, '#e2412f', -3.6, 1.24, -0.7); k.box(root, 0.26, 0.05, 0.04, L.dark, -3.6, 0.95, -0.43, { line: false }); }
  return k.bake(root);
}
export const scenery = (k: Kit, p: PlaceId) => (p === 'park' ? park(k) : town(k, p !== 'street'));
