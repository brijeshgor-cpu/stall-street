import * as T from 'three';
import type { CrowdId, DayResult, Forecast, Person, PlaceId } from '../sim/types';
import { Kit, at, free, noise } from './kit';
import { L } from './looks';
import { RATE } from './rate';
import { People, variant, type Figure } from './people';
import { Stall, TABLES, priceText, textTexture, type StallView } from './stall';
import { cloud, scenery } from './world';

export type View = 'home' | 'prep' | 'trade';
const WALK = 6 / RATE; // ground units per trading minute
/** Where the stalls stand in each place, yours first. */
const SPOTS: Record<PlaceId, [number, number][]> = { street: [[0.6, -1.35]], park: [[1.9, -1.35], [-3.9, -1.35]], high: [[3.5, -1.35], [-1, -1.35], [-5.5, -1.35]], shop: [[2.7, -1.35], [-6.4, -1.35]] };
/** Tables stand beside your shop; seats are numbered in pairs. */
const seatAt = (seat: number): [number, number, number] => { const [x, z] = TABLES[Math.floor(seat / 2) % TABLES.length], s = seat % 2 ? 1 : -1; return [SPOTS.shop[0][0] + x + s * 0.46, SPOTS.shop[0][1] + z, s > 0 ? -Math.PI / 2 : Math.PI / 2]; };
/** How wide the view is, and where down the screen the stalls sit. */
const VIEWS: Record<View, { w: number; f: number }> = { home: { w: 9.2, f: 0.45 }, prep: { w: 10.4, f: 0.235 }, trade: { w: 9.6, f: 0.45 } };
const ease = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

interface Actor { p: Person; f: Figure | null; from: number; to: number; lane: number; focus: number | null; pause: number; done: boolean }
interface Pop { s: T.Sprite; t: number; x: number; y: number; z: number }

/** The living market. It plays the simulation's record of a day and adds nothing of its own. */
export class Market {
  private ren: T.WebGLRenderer; private scene = new T.Scene(); private cam = new T.OrthographicCamera(-5, 5, 5, -5, -80, 160);
  private sun = new T.DirectionalLight(); private hemi = new T.HemisphereLight();
  private kit = new Kit(); private place: PlaceId = 'park'; private spots = SPOTS.park; private ground: T.Object3D | null = null; private people!: People; private stalls: Stall[] = []; private clouds: { g: T.Group; x: number; z: number }[] = [];
  private rain: T.InstancedMesh | null = null; private drops: [number, number, number][] = []; private dummy = new T.Object3D();
  private actors: Actor[] = []; private day: DayResult | null = null; private views: StallView[] = []; private pops: Pop[] = []; private marks: { s: T.Sprite; a: Actor }[] = [];
  private crowd: CrowdId = 'mixed'; private strollers: { f: Figure; z: number; s: number; o: number }[] = [];
  private weather: Forecast | null = null; private view: View = 'home'; private now = { w: 9.2, f: 0.45 }; private size = { w: 1, h: 1 }; private edge = 11;
  private texts = new Map<string, T.Texture>(); private real = 0; private slow = 0; private level = 0; calm = false;

  constructor(canvas: HTMLCanvasElement) {
    this.ren = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.ren.shadowMap.enabled = true; this.cam.position.set(20, 17.5, 20); this.cam.lookAt(0, 0, 0);
    Object.assign(this.sun.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, near: -40, far: 70 }); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.03;
    this.scene.add(this.sun, this.hemi); this.build();
  }
  private build() {
    const k = this.kit; this.scene.background = new T.Color(L.bg); this.sun.position.set(...L.sunAt); this.sun.shadow.radius = L.blur;
    this.ground = scenery(k, 'park'); this.scene.add(this.ground); this.people = new People(k, this.scene);
    this.stalls = [0, 1, 2].map(() => { const s = new Stall(k, this.people); this.scene.add(s.g); return s; });
    const n = noise();
    this.clouds = ([[-3.2, 5.4, 5.2, 1.9], [3.1, 5.8, 6.6, 2.2], [-6.5, 9, 6, 2.4], [7, 8, 6, 2.2], [0.4, 9.5, 6.4, 2.1]] as const).map(([u, v, y, w]) => { const g = cloud(k, w), [x, z] = at(u, v); g.position.set(x, y, z); g.rotation.y = Math.PI / 4; this.scene.add(g); return { g, x, z }; });
    this.rain = new T.InstancedMesh(new T.BoxGeometry(0.03, 0.9, 0.02), new T.MeshBasicMaterial({ color: L.dark, transparent: true, opacity: 0.75 }), 320); this.rain.frustumCulled = false; this.rain.visible = false; this.scene.add(this.rain);
    this.drops = Array.from({ length: 320 }, () => [-9 + n() * 18, -14 + n() * 30, n() * 12]);
    this.strollers = Array.from({ length: 7 }, (_, i) => ({ f: this.people.get(variant(i * 5, 'mixed')), z: 1 + ((i * 7) % 5) * 0.55, s: (i % 2 ? 1 : -1) * (0.9 + (i % 4) * 0.16), o: i * 5.3 }));
  }
  setPlace(p: PlaceId) {
    if (p === this.place) return; this.place = p; this.spots = SPOTS[p]; if (this.ground) { this.scene.remove(this.ground); free(this.ground); } this.ground = scenery(this.kit, p); this.scene.add(this.ground);
  }
  setStalls(v: StallView[]) { this.views = v; this.stalls.forEach((s, i) => { const on = !!v[i] && !!this.spots[i]; s.g.visible = on; if (on) { s.g.position.set(this.spots[i][0], 0.06, this.spots[i][1]); s.update(v[i]); } }); }
  rivalColor(persona: string) { return L.rivals[persona]; }
  youColor() { return L.you; }

  setWeather(f: Forecast) {
    if (f.crowd !== this.crowd) { this.crowd = f.crowd; const on = !this.day; this.strollers.forEach((s, i) => { this.people.release(s.f); s.f = this.people.get(variant(i * 5 + (i >> 1), i % 4 === 3 ? 'mixed' : f.crowd)); s.f.g.visible = on; }); }
    this.weather = f; const wet = f.sky === 'rainy', dull = f.sky === 'cloudy';
    this.sun.intensity = L.sunI * (wet ? 0.28 : dull ? 0.55 : f.temp === 'hot' ? 1.08 : 1); this.hemi.intensity = L.hemi * (wet ? 1 : dull ? 1.12 : 1);
    this.sun.color.set(f.temp === 'hot' ? '#ffe3ae' : f.temp === 'cold' ? '#dfeaff' : L.sun); this.hemi.color.set(wet ? '#b9cbe6' : f.temp === 'cold' ? '#cfe0ff' : L.sky); this.hemi.groundColor.set(f.temp === 'cold' ? '#a9b6c4' : L.ground);
    (this.scene.background as T.Color).set(wet ? '#b98f4c' : L.bg); this.rain!.visible = wet; this.clouds.forEach((c, i) => (c.g.visible = wet || dull || i < (f.temp === 'hot' ? 1 : 2)));
  }
  setView(v: View) { this.view = v; }
  resize(w: number, h: number) { this.size = { w, h }; this.ren.setPixelRatio(Math.min(window.devicePixelRatio || 1, [2, 1.5, 1, 1][this.level])); this.ren.setSize(w, h, false); }

  /** Get ready to play a day, or change what's still to come. Call frame() with the trading minute after this. */
  begin(day: DayResult) {
    const shown = new Set(this.actors.filter(a => a.f).map(a => a.p.id)); this.clear(); this.day = day; this.strollers.forEach(s => (s.f.g.visible = false)); const lead = (this.edge + 4) / WALK;
    // Everyone who buys, queues or turns away is shown. Of those who just walk past, every third one is, to keep the path readable.
    this.actors = day.people.filter(p => p.stall !== null || (p.lost && p.lost.stall === 0) || p.id % 3 === 0 || shown.has(p.id)).map(p => {
      const focus = p.stall ?? (p.lost ? p.lost.stall : null), look = p.stall === null && p.lost && p.lost.why !== 'price', end = p.stall !== null ? p.leaves ?? p.served! : p.at + (look ? 7 : 0);
      return { p, f: null, from: (p.joined ?? p.at) - lead, to: end + lead, lane: 0.55 + ((p.id * 7) % 11) * 0.29, focus, pause: look ? 7 : 0, done: false };
    });
  }
  clear() { this.stopPops(); this.actors.forEach(a => a.f && this.people.release(a.f)); this.actors = []; this.day = null; this.strollers.forEach(s => (s.f.g.visible = true)); if (this.views.length) this.setStalls(this.views); }
  private stopPops() { this.pops.forEach(p => { this.scene.remove(p.s); p.s.material.dispose(); }); this.marks.forEach(m => { this.scene.remove(m.s); m.s.material.dispose(); }); this.pops = []; this.marks = []; }
  private sprite(text: string, bg: string, fg: string, w: number) { const k = `${text}|${bg}`; let t = this.texts.get(k); if (!t) this.texts.set(k, (t = textTexture(text, bg, fg, 256, 96, 56, 44))); const s = new T.Sprite(new T.SpriteMaterial({ map: t, transparent: true, depthTest: false, toneMapped: false })); s.renderOrder = 9; s.scale.set(w, w * 0.375, 1); this.scene.add(s); return s; }
  /** A sale at your stall, called once for each cup as it's served. */
  sale(price: number) { if (this.pops.length > 5) return; const [x, z] = this.spots[0]; this.pops.push({ s: this.sprite(`+${priceText(price)}`, L.board, '#ffffff', 1.15), t: 0, x: x - 0.2 + (this.pops.length % 2) * 0.35, y: 2, z: z + 1.5 }); }

  private slot(stall: number, j: number): [number, number] { const x = this.spots[stall][0] - 0.3; return j < 3 ? [x + j * 0.1, 0.25 + j * 0.72] : [x + 0.2 - (j - 2) * 0.68, 1.75 + ((j - 3) % 2) * 0.12]; }
  private act(a: Actor, t: number, dt: number) {
    const { p } = a; if (t < a.from || t > a.to || a.done) { if (a.f) { this.people.release(a.f); a.f = null; } return; }
    const f = (a.f ??= this.people.get(variant(p.id, p.kind))), sx = a.focus === null ? -1 : this.spots[a.focus]?.[0] ?? -1; f.umbrella.visible = this.weather?.sky === 'rainy';
    let x: number, z: number, dir = p.dir > 0 ? Math.PI / 2 : -Math.PI / 2, snap = true, sit = false;
    if (p.stall !== null) {
      const j = this.actors.reduce((n, o) => n + (o.p.stall === p.stall && o.p.joined! <= p.joined! && o.p.id < p.id && o.p.served! > t ? 1 : 0), 0);
      const [qx, qz] = this.slot(p.stall, Math.min(j, 8));
      if (t < p.joined!) { const left = p.joined! - t; x = qx - p.dir * WALK * left; z = a.lane + (qz - a.lane) * ease(1 - left / 9); }
      else if (t < p.served!) { x = qx; z = qz; dir = Math.PI; snap = false; }
      else if (p.seat !== undefined && p.stall === 0) {
        const [tx, tz, face] = seatAt(p.seat), go = t - p.served!, off = t - p.leaves!; this.people.serve(f, p.drink === 'lemonade' ? this.views[0]?.special : p.drink); snap = false;
        if (off < 0) { x = qx + (tx - qx) * ease(go / 6); z = qz + (tz - qz) * ease((go - 3) / 3); dir = go < 6 ? -Math.PI / 2 : face; sit = go > 7.5; f.umbrella.visible &&= !sit; }
        else { x = tx + p.dir * WALK * Math.max(0, off - 3); z = tz + (a.lane - tz) * ease(off / 5); dir = off < 3 ? 0 : dir; }
      }
      else { const go = t - p.served!; x = qx + p.dir * WALK * go; z = qz + (a.lane - qz) * ease(go / 9) + 0.5 * ease(go / 3) * (1 - ease(go / 14)); snap = false; this.people.serve(f, p.drink === 'lemonade' ? this.views[p.stall]?.special : p.drink); }
    } else {
      const go = t - p.at; x = sx + p.dir * WALK * (go < 0 ? go : go < a.pause ? 0 : go - a.pause); z = a.lane; if (a.pause) { const near = 1 - ease((Math.abs(go - a.pause / 2) - a.pause / 2) / 10); z = a.lane + (Math.max(1, a.lane * 0.7) - a.lane) * near; if (go > 0 && go < a.pause) dir = Math.PI; }
    }
    const ox = f.x, oz = f.z; if (!f.fresh && !snap) { const q = 1 - Math.exp(-dt * 1.1); x = ox + (x - ox) * q; z = oz + (z - oz) * q; }
    const moving = !f.fresh && Math.hypot(x - ox, z - oz) > 0.004; f.fresh = false; this.people.pose(f, x, z, dir, this.real, moving && !sit, sit);
    const why = p.lost?.stall === 0 && p.lost.why; if (why && t >= p.at && t < p.at + 2 && this.marks.length < 3 && !this.marks.some(m => m.a === a || Math.abs(m.a.p.at - p.at) < 4)) this.marks.push({ a, s: this.sprite({ queue: 'Too slow', soldout: 'Sold out?', price: 'Too dear' }[why], '#ffffff', '#a83226', 1.05) });
  }

  /** Draw one frame. `minute` is the trading time while a day plays, or null between days. */
  frame(seconds: number, minute: number | null, minutesPassed = 0) {
    this.real += seconds; const { w, h } = this.size, v = h < w ? { w: 9.6, f: 0.5 } : VIEWS[this.view], q = this.calm ? 1 : 1 - Math.exp(-seconds * 5); this.now.w += (v.w - this.now.w) * q; this.now.f += (v.f - this.now.f) * q;
    const a = h / w, H = Math.max(this.now.w * a, a < 1.4 ? 13.5 : 0), W = H / a, y = 0.75; this.cam.left = -W / 2; this.cam.right = W / 2; this.cam.top = y + this.now.f * H; if (a < 1) { const shift = W * 0.16; this.cam.left += shift; this.cam.right += shift; } this.cam.bottom = this.cam.top - H; this.cam.updateProjectionMatrix(); this.edge = W * (a < 1 ? 0.9 : 0.72) + 1.5;
    if (minute !== null && this.day) {
      for (const x of this.actors) this.act(x, minute, minutesPassed);
      this.day.stalls.forEach((s, i) => { if (s.made === 0 || (s.soldOutAt !== null && minute >= s.soldOutAt)) this.stalls[i].sign('Sold out', i === 0); });
    } else { const span = this.edge * 2 + 4; for (const s of this.strollers) { const x = ((((s.o + this.real * s.s * 1.5 + span / 2) % span) + span) % span) - span / 2; s.f.umbrella.visible = this.weather?.sky === 'rainy'; this.people.pose(s.f, x, s.z, s.s > 0 ? Math.PI / 2 : -Math.PI / 2, this.real * 0.7, !this.calm); } }
    this.pops = this.pops.filter(p => { p.t += seconds; const f = p.t / 0.9; p.s.position.set(p.x, p.y + f * 1.1, p.z); p.s.material.opacity = f < 0.6 ? 1 : 1 - (f - 0.6) / 0.4; if (f < 1) return true; this.scene.remove(p.s); p.s.material.dispose(); return false; });
    this.marks = this.marks.filter(m => { const go = (minute ?? 1e9) - m.a.p.at; if (m.a.f) m.s.position.set(m.a.f.x, 2.05, m.a.f.z); m.s.material.opacity = go > 9 ? 1 - (go - 9) / 4 : 1; if (go < 13 && m.a.f) return true; this.scene.remove(m.s); m.s.material.dispose(); return false; });
    this.clouds.forEach((c, i) => { c.g.position.x = c.x + (this.calm ? 0 : Math.sin(this.real * 0.12 + i * 2) * 0.5); });
    if (this.rain!.visible) { this.drops.forEach(([u, d, y0], i) => { const [x, z] = at(u, d); this.dummy.position.set(x, (((y0 - this.real * 11) % 12) + 12) % 12, z); this.dummy.rotation.y = Math.PI / 4; this.dummy.updateMatrix(); this.rain!.setMatrixAt(i, this.dummy.matrix); }); this.rain!.instanceMatrix.needsUpdate = true; }
    this.ren.render(this.scene, this.cam); this.pace(seconds);
  }
  /** Step the detail down if the phone can't keep up. */
  private pace(s: number) { if (s <= 0 || s > 0.2) return; this.slow = s > 0.03 ? this.slow + 1 : Math.max(0, this.slow - 2); if (this.slow > 45 && this.level < 3) { this.level++; this.slow = 0; if (this.level === 3) { this.ren.shadowMap.enabled = false; this.sun.castShadow = false; } this.resize(this.size.w, this.size.h); } }
  get stats() { return { calls: this.ren.info.render.calls, triangles: this.ren.info.render.triangles, level: this.level, figures: this.actors.filter(a => a.f).length }; }
}
