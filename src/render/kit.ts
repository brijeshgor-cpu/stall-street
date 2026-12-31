import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Look } from './looks';

/** Small building set. Parts are placed in a normal scene tree, then baked into one or two meshes to keep draw calls low. */
export interface PartOpts { cast?: boolean; line?: boolean; edge?: boolean; rx?: number; ry?: number; rz?: number; s?: [number, number, number] }
type Part = T.Mesh & { userData: { c: string; cast: boolean; line: boolean; edge: boolean } };

export function noise() { let s = 77; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

export class Kit {
  readonly paper: boolean; readonly toy: boolean; readonly ink: boolean;
  readonly mat: T.Material; private hull: T.Material | null = null; private lines: T.LineBasicMaterial | null = null;
  private blank = new T.MeshBasicMaterial(); private textures: T.Texture[] = [];

  constructor(readonly look: Look) {
    this.paper = look.id === 'paper'; this.toy = look.id === 'toy'; this.ink = look.id === 'ink';
    if (this.paper) {
      const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d')!, d = g.createImageData(256, 256), r = noise();
      for (let i = 0; i < d.data.length; i += 4) { d.data[i] = d.data[i + 1] = d.data[i + 2] = 238 + r() * 17; d.data[i + 3] = 255; }
      g.putImageData(d, 0, 0); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(0.6, 0.6); t.colorSpace = T.SRGBColorSpace; this.textures.push(t);
      this.mat = new T.MeshLambertMaterial({ vertexColors: true, map: t, flatShading: true });
      this.lines = new T.LineBasicMaterial({ color: '#ffffff' });
    } else if (this.toy) this.mat = new T.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.45, clearcoat: 0.4, clearcoatRoughness: 0.35 });
    else {
      const ramp = new T.DataTexture(new Uint8Array([90, 90, 90, 255, 255, 255, 255, 255]), 2, 1); ramp.minFilter = ramp.magFilter = T.NearestFilter; ramp.needsUpdate = true; this.textures.push(ramp);
      this.mat = new T.MeshToonMaterial({ vertexColors: true, gradientMap: ramp });
      this.hull = new T.ShaderMaterial({ side: T.BackSide, uniforms: { c: { value: new T.Color(look.dark) } },
        vertexShader: 'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position+normalize(normal)*.026,1.);}',
        fragmentShader: 'uniform vec3 c;void main(){gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}' });
    }
  }
  add(par: T.Object3D, geo: T.BufferGeometry, c: string, x = 0, y = 0, z = 0, o: PartOpts = {}): Part {
    const m = new T.Mesh(geo, this.blank) as unknown as Part; m.position.set(x, y, z); m.rotation.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0); if (o.s) m.scale.set(...o.s);
    m.userData = { c, cast: o.cast !== false, line: o.line !== false, edge: !!o.edge }; par.add(m); return m;
  }
  /** A box: rounded in Toy town, white-edged in Paper market. */
  box(par: T.Object3D, w: number, h: number, d: number, c: string, x: number, y: number, z: number, o: PartOpts = {}) {
    let g: T.BufferGeometry;
    if (this.toy) { const b = Math.min(0.06, w * 0.25, h * 0.25, d * 0.25); g = this.ext(this.rr(w - 2 * b, h - 2 * b, 0.05), d - 2 * b, b); g.translate(0, 0, -(d - 2 * b) / 2); } else g = new T.BoxGeometry(w, h, d);
    return this.add(par, g, c, x, y, z, { edge: this.paper, ...o });
  }
  cyl(par: T.Object3D, r1: number, r2: number, h: number, c: string, x: number, y: number, z: number, o: PartOpts = {}, n = 14) { return this.add(par, new T.CylinderGeometry(r1, r2, h, n), c, x, y, z, o); }
  ball(par: T.Object3D, r: number, c: string, x: number, y: number, z: number, o: PartOpts = {}) { const p = this.paper; return this.add(par, new T.SphereGeometry(r, p ? 10 : 20, p ? 8 : 14), c, x, y, z, o); }
  ext(s: T.Shape, d: number, b = 0) { return new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelSegments: 2, curveSegments: 10 }); }
  rr(w: number, h: number, r: number) {
    const s = new T.Shape(), x = -w / 2, y = -h / 2, P = Math.PI; r = Math.min(r, w / 2, h / 2);
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -P / 2, 0, false); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, P / 2, false);
    s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, P / 2, P, false); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, P, P * 1.5, false); return s;
  }
  /** Paper cut-out: white card behind, colour in front. */
  card(par: T.Object3D, front: T.Shape, back: T.Shape, c: string, x: number, y: number, z: number) { this.add(par, this.ext(back, 0.03), this.look.white, x, y, z); this.add(par, this.ext(front, 0.03), c, x, y, z + 0.035); }

  bake(root: T.Object3D): T.Group {
    root.updateMatrixWorld(true);
    const inv = root.matrixWorld.clone().invert(), solid: T.BufferGeometry[] = [], flat: T.BufferGeometry[] = [], hull: T.BufferGeometry[] = [], edges: T.BufferGeometry[] = [], done = new Set<T.BufferGeometry>();
    root.traverse(o => {
      if (!(o as T.Mesh).isMesh) return;
      const m = o as Part, world = inv.clone().multiply(m.matrixWorld), g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      g.applyMatrix4(world);
      const n = g.attributes.position.count, col = new T.Color(m.userData.c), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) col.toArray(a, i * 3);
      g.setAttribute('color', new T.BufferAttribute(a, 3)); g.clearGroups();
      (m.userData.cast ? solid : flat).push(g);
      if (this.hull && m.userData.line) hull.push(g);
      if (this.lines && m.userData.edge) { const e = new T.EdgesGeometry(m.geometry, 30); e.applyMatrix4(world); edges.push(e); }
      done.add(m.geometry);
    });
    const out = new T.Group(), put = (list: T.BufferGeometry[], cast: boolean) => { if (!list.length) return; const m = new T.Mesh(mergeGeometries(list), this.mat); m.castShadow = cast; m.receiveShadow = true; out.add(m); };
    put(solid, true); put(flat, false);
    if (hull.length) out.add(new T.Mesh(mergeGeometries(hull), this.hull!));
    if (edges.length) out.add(new T.LineSegments(mergeGeometries(edges), this.lines!));
    [...solid, ...flat, ...edges, ...done].forEach(g => g.dispose());
    out.position.copy(root.position); out.rotation.copy(root.rotation); out.scale.copy(root.scale);
    return out;
  }
  dispose() { this.mat.dispose(); this.hull?.dispose(); this.lines?.dispose(); this.blank.dispose(); this.textures.forEach(t => t.dispose()); }
}
export const free = (o: T.Object3D) => o.traverse(m => { const g = (m as T.Mesh).geometry; if (g) g.dispose(); });
/** Screen right and screen depth to ground position. */
export const at = (u: number, v: number): [number, number] => [(u - v) / Math.SQRT2, (-u - v) / Math.SQRT2];
