/** Every sound is made here from tones and noise, so there is nothing to download. Nothing in the game depends on hearing them. */
export type Cue = 'tap' | 'up' | 'down' | 'coin' | 'open' | 'soldout' | 'good' | 'bad' | 'buy' | 'star' | 'win' | 'lose' | 'ask' | 'hello';
export interface Air { rain: boolean; hot: boolean; birds: boolean }

const NOTE = (n: number) => 440 * 2 ** ((n - 69) / 12);
/** One struck note: quick start, natural fade. `soft` adds an octave shimmer for bells. */
function note(c: BaseAudioContext, out: AudioNode, at: number, midi: number, long: number, vol: number, type: OscillatorType = 'triangle', soft = 0) {
  for (const [k, v] of soft ? [[1, 1], [2.76, soft], [5.4, soft / 2]] : [[1, 1]]) {
    const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = NOTE(midi) * k; g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol * v, at + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, at + long / Math.sqrt(k)); o.connect(g).connect(out); o.start(at); o.stop(at + long + 0.02);
  }
}
/** A short tone that slides, for taps and steps. */
function blip(c: BaseAudioContext, out: AudioNode, at: number, from: number, to: number, long: number, vol: number) {
  const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(from, at); o.frequency.exponentialRampToValueAtTime(to, at + long); g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, at + long); o.connect(g).connect(out); o.start(at); o.stop(at + long + 0.02);
}
const run = (c: BaseAudioContext, out: AudioNode, at: number, notes: number[], gap: number, long: number, vol: number, soft = 0) => notes.forEach((n, i) => note(c, out, at + i * gap, n, i === notes.length - 1 ? long * 1.7 : long, vol, 'triangle', soft));
const COINS = [84, 86, 88, 91, 93];

/** `k` picks between variations, so repeats don't grate. */
export function cue(c: BaseAudioContext, out: AudioNode, name: Cue, at: number, k = 0) {
  switch (name) {
    case 'tap': blip(c, out, at, 520, 760, 0.07, 0.16); break;
    case 'up': blip(c, out, at, 620, 780, 0.045, 0.12); break;
    case 'down': blip(c, out, at, 560, 430, 0.045, 0.12); break;
    case 'coin': { const n = COINS[k % COINS.length]; note(c, out, at, n, 0.09, 0.17, 'triangle', 0.25); note(c, out, at + 0.055, n + 5, 0.26, 0.19, 'triangle', 0.25); break; }
    case 'open': note(c, out, at, 83, 0.7, 0.16, 'sine', 0.3); note(c, out, at + 0.17, 79, 1, 0.16, 'sine', 0.3); break;
    case 'soldout': note(c, out, at, 67, 0.2, 0.16); note(c, out, at + 0.15, 62, 0.42, 0.16); break;
    case 'good': run(c, out, at, [67, 72, 76, 79], 0.085, 0.32, 0.15, 0.1); break;
    case 'bad': run(c, out, at, [64, 60, 57], 0.15, 0.36, 0.14); break;
    case 'buy': run(c, out, at, [79, 84, 91], 0.06, 0.3, 0.13, 0.3); break;
    case 'star': run(c, out, at, [79, 83, 86, 91, 95], 0.07, 0.4, 0.12, 0.25); break;
    case 'win': run(c, out, at, [67, 67, 72, 76, 72, 79], 0.13, 0.36, 0.15, 0.1); for (const n of [60, 64, 67]) note(c, out, at + 0.65, n, 1.1, 0.07); break;
    case 'ask': run(c, out, at, [76, 81], 0.12, 0.35, 0.16, 0.2); break;
    case 'hello': run(c, out, at, [67, 72, 76, 74, 79], 0.14, 0.45, 0.12, 0.2); break;
    case 'lose': run(c, out, at, [67, 65, 62, 60], 0.19, 0.42, 0.13); break;
  }
}

/** The background while trading. Returns controls for the size of the crowd and for stopping. */
export function ambience(c: BaseAudioContext, out: AudioNode, air: Air) {
  const n = c.sampleRate * 4, buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0); let low = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; low += (w - low) * 0.12; d[i] = low * 1.6 + w * 0.12; }
  for (let i = 0, f = c.sampleRate / 10; i < f; i++) { const a = i / f; d[i] = d[i] * a + d[n - Math.floor(f) + i] * (1 - a); } // no click where it loops
  const all = c.createGain(), crowd = c.createGain(), on: AudioScheduledSourceNode[] = [], t = c.currentTime; all.gain.setValueAtTime(0, t); all.gain.linearRampToValueAtTime(1, t + 0.8); all.connect(out); crowd.gain.value = 0; crowd.connect(all);
  const noise = (type: BiquadFilterType, hz: number, q: number, vol: number, to: AudioNode, rate = 1) => { const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = buf; s.loop = true; s.playbackRate.value = rate; f.type = type; f.frequency.value = hz; f.Q.value = q; g.gain.value = vol; s.connect(f).connect(g).connect(to); s.start(t, Math.random() * 3); on.push(s); return g; };
  const sway = (p: AudioParam, hz: number, by: number) => { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = hz; g.gain.value = by; o.connect(g).connect(p); o.start(t); on.push(o); };
  // Voices in a crowd: a few throaty bands, each rising and falling at the pace of speech.
  for (const [hz, a, b] of [[270, 2.3, 0.31], [430, 3.1, 0.47], [640, 3.9, 0.23], [1050, 4.7, 0.37]]) { const g = noise('bandpass', hz, 3.2, 0.32, crowd, 0.9 + hz / 6000); sway(g.gain, a, 0.13); sway(g.gain, b, 0.1); }
  if (air.rain) noise('highpass', 1800, 0.4, 0.085, all);
  if (air.hot) { const g = noise('bandpass', 5200, 9, 0.1, all); sway(g.gain, 14, 0.06); sway(g.gain, 0.2, 0.04); }
  return {
    crowd: (people: number) => crowd.gain.setTargetAtTime(Math.min(0.32, 0.11 + people * 0.008), c.currentTime, 0.4),
    chirp: () => { if (!air.birds) return; let at = c.currentTime + 0.02; const f = 2600 + Math.random() * 1100; for (let i = 0, k = 2 + Math.floor(Math.random() * 3); i < k; i++, at += 0.11) blip(c, all, at, f, f * (i % 2 ? 0.8 : 1.25), 0.08, 0.028); },
    stop: () => { const e = c.currentTime; all.gain.cancelScheduledValues(e); all.gain.setTargetAtTime(0, e, 0.12); on.forEach(s => s.stop(e + 0.8)); setTimeout(() => all.disconnect(), 1200); },
  };
}

export class Sound {
  private c: AudioContext | null = null; private out!: GainNode; private air: ReturnType<typeof ambience> | null = null; private count = 0; private lastCoin = 0; private bird = 0; private want: Air | null = null; private key = '';
  /** What has played, for automated tests. */ log: Cue[] = [];
  constructor(private on: boolean) { for (const e of ['click', 'touchend']) document.addEventListener(e, () => this.wake()); document.addEventListener('visibilitychange', () => { if (document.hidden) void this.c?.suspend().catch(() => {}); else if (this.on) this.wake(); }); }
  /** Browsers only allow sound after a tap, so this is called from one. Phones can also pause it, for a call say. */
  wake() {
    if (!this.on) return;
    try {
      if (!this.c) { this.c = new AudioContext(); const lim = this.c.createDynamicsCompressor(); lim.threshold.value = -14; lim.ratio.value = 6; this.out = this.c.createGain(); this.out.connect(lim).connect(this.c.destination); this.play('hello'); if (this.want) this.start(); }
      if (this.c.state !== 'running') void this.c.resume().catch(() => {});
    } catch { this.on = false; /* no audio here: play on in silence */ }
  }
  set(on: boolean) { this.on = on; if (on) this.wake(); if (this.c) this.out.gain.setTargetAtTime(on ? 1 : 0, this.c.currentTime, 0.03); }
  play(name: Cue) { if (!this.on || !this.c) return; cue(this.c, this.out, name, this.c.currentTime + 0.01, this.count++); this.log.push(name); if (this.log.length > 200) this.log.shift(); }
  /** Busy days sell several cups a second, so coins never pile up. */
  coin() { const c = this.c; if (!c || c.state !== 'running' || c.currentTime - this.lastCoin < 0.09) return; this.lastCoin = c.currentTime; this.play('coin'); }
  /** The background for this screen. It waits for the first tap, and carries on if nothing has changed. */
  scene(air: Air) { const k = JSON.stringify(air); if (k === this.key) return; this.key = k; this.want = air; this.start(); }
  private start() { if (!this.c || !this.want) return; this.air?.stop(); this.air = ambience(this.c, this.out, this.want); this.bird = this.c.currentTime + 1; }
  crowd(people: number) { if (!this.air || !this.c) return; this.air.crowd(people); if (this.c.currentTime > this.bird) { this.air.chirp(); this.bird = this.c.currentTime + 2 + Math.random() * 4; } }
  get playing() { return !!this.air; }
}
