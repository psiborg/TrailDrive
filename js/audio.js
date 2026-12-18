// All sound is synthesised: engine, tyres, weather, one-shots and the menu tune.
import { clamp } from './math.js';
const N = n => 440 * 2 ** ((n - 69) / 12);

export class Sound {
  constructor() { this.on = true; this.music = true; }
  start() {
    if (this.ac) { if (this.ac.state !== 'running') this.ac.resume().catch(() => { }); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    try {
      const a = this.ac = new C(), out = this.out = a.createGain(), comp = a.createDynamicsCompressor(); out.gain.value = this.on ? .8 : 0; out.connect(comp).connect(a.destination);
      const nb = this.noise = a.createBuffer(1, a.sampleRate * 2, a.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const g = v => { const q = a.createGain(); q.gain.value = v; return q; };
      this.eg = g(0); const lp = this.lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 2; lp.connect(this.eg).connect(out);
      this.osc = [['sawtooth', 1, .5], ['square', .5, .32], ['sawtooth', 1.503, .2]].map(([t, m, v]) => { const o = a.createOscillator(); o.type = t; o.connect(g(v)).connect(lp); o.start(); return { o, m }; });
      const loop = (type, f, q) => { const s = a.createBufferSource(); s.buffer = nb; s.loop = true; const b = a.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const v = g(0); s.connect(b).connect(v).connect(out); s.start(0, Math.random()); return { b, v }; };
      this.tyre = loop('bandpass', 300, .7); this.wind = loop('lowpass', 500, .3); this.rain = loop('highpass', 2600, .3);
      this.mg = g(0); this.mg.connect(out); this.step = 0; this.next = 0;
    } catch { this.ac = null; }
  }
  mute(on) { this.on = on; if (this.ac) this.out.gain.setTargetAtTime(on ? .8 : 0, this.ac.currentTime, .03); }
  set(p, v, t = .05) { p.setTargetAtTime(v, this.ac.currentTime, t); }
  beep(f, len = .1, type = 'square', v = .12, f2 = f, when = 0, to = this.out) { const a = this.ac; if (!a) return; const t = a.currentTime + when, o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + len); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(g).connect(to); o.start(t); o.stop(t + len + .02); }
  burst(f, len, v, type = 'lowpass') { const a = this.ac; if (!a) return; const s = a.createBufferSource(), b = a.createBiquadFilter(), g = a.createGain(), t = a.currentTime; s.buffer = this.noise; b.type = type; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(Math.max(40, f * .2), t + len); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + len); s.connect(b).connect(g).connect(this.out); s.start(t, Math.random()); s.stop(t + len); }
  event(e) {
    const S = { go: () => this.beep(880, .5), count: () => this.beep(440, .18), hit: () => { this.burst(900, .25, clamp(.2 + e.a * .03, .2, .8)); this.beep(110, .15, 'sawtooth', .16, 50); }, bump: () => this.burst(380, .16, clamp(e.v * .04, .1, .4)), land: () => this.burst(260, .3, clamp(e.v * .09, .05, .7)), crash: () => { this.burst(2400, 1.1, .9); this.burst(6000, .6, .5, 'highpass'); this.beep(160, .7, 'sawtooth', .3, 30); }, splash: () => this.burst(3000, .7, .45, 'bandpass'), shift: () => this.burst(1200, .06, .14), low: () => { this.burst(700, .1, .3); this.beep(90, .12, 'square', .12, 60); }, cone: () => { this.burst(1400, .12, .4); this.beep(150, .1, 'square', .08, 80); }, fault: () => this.beep(196, .28, 'square', .1, 147), passed: e => [523, 659, 784].slice(0, e.stars).forEach((f, i) => this.beep(f, .14, 'square', .1, f, i * .11)), retry: () => this.beep(220, .3, 'sawtooth', .1, 440), points: () => [784, 1175].forEach((f, i) => this.beep(f, .07, 'square', .06, f, i * .06)), radar: () => this.beep(1900, .05, 'square', .06), ticket: () => [392, 330, 262].forEach((f, i) => this.beep(f, .25, 'square', .12, f, i * .2)), clean: () => [660, 880].forEach((f, i) => this.beep(f, .12, 'square', .08, f, i * .1)), evaded: () => [523, 659, 784].forEach((f, i) => this.beep(f, .14, 'square', .1, f, i * .1)), done: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => this.beep(f, .2, 'square', .12, f, i * .13)), over: () => [330, 311, 294, 220].forEach((f, i) => this.beep(f, .4, 'square', .12, f, i * .32)), tow: () => this.beep(220, .4, 'sawtooth', .1, 440), ui: () => this.beep(620, .05, 'square', .06) };
    if (this.ac) S[e.type]?.(e);
  }
  frame(w, playing, dt, menu) {
    const a = this.ac; if (!a) return; const c = w?.car, run = playing && w.state !== 'over' && w.state !== 'done';
    if (run) {
      const f = c.rpm / 60 * (c.spec.gears.length > 4 && c.spec.id === 'badlander' ? 1.5 : 2) * .5 * 2; for (const { o, m } of this.osc) this.set(o.frequency, f * m, .03);
      this.gas = w.state === 'run' ? this.gasIn || 0 : 0; this.set(this.lp.frequency, 260 + c.rpm * .16 + this.gas * 900); this.set(this.eg.gain, w.state === 'crash' ? .02 : .10 + this.gas * .09);
      const v = Math.abs(c.v), k = c.contact ? 1 : 0; this.set(this.tyre.b.frequency, { mud: 190, sand: 700, ice: 1500, rough: 360 }[c.kind] || 420); this.set(this.tyre.v.gain, k * clamp(v * .013 + c.spin * .12 + c.slip * .05, 0, .42));
      this.set(this.wind.v.gain, clamp(v * v * .0003, 0, .22)); this.set(this.rain.v.gain, w.stage.weather === 'rain' ? .07 : 0);
      if (w.chase) { const q = performance.now() / 1000 % 1.1; if (q < .55 !== this.sq) { this.sq = q < .55; const v = clamp(.11 - (w.gap || 0) * .0006, .02, .11); this.beep(this.sq ? 700 : 960, .5, 'square', v, this.sq ? 960 : 700); } }
      if (w.radar > 0) { this.rt = (this.rt || 0) - dt; if (this.rt <= 0) { this.rt = .55 - w.radar * .47; this.event({ type: 'radar' }); } }
    } else for (const g of [this.eg, this.tyre.v, this.wind.v, this.rain.v]) this.set(g.gain, 0);
    const play = menu && this.music; this.set(this.mg.gain, play ? .5 : 0, .2); if (play) this.tune();
  }
  tune() { // four-bar loop: driving bass, arpeggio, simple lead
    const a = this.ac, sp = 60 / 126 / 4, R = [45, 45, 41, 43], LEAD = [76, 0, 0, 74, 72, 0, 69, 0, 0, 0, 72, 0, 74, 0, 0, 0, 72, 0, 0, 69, 67, 0, 65, 0, 0, 0, 67, 0, 71, 0, 74, 0];
    if (this.next < a.currentTime) this.next = a.currentTime + .05;
    while (this.next < a.currentTime + .15) { const i = this.step++, bar = (i >> 4) % 4, w = this.next - a.currentTime, r = R[bar], minor = bar < 2 ? (bar ? 3 : 3) : 4;
      if (i % 2 === 0) this.beep(N(r - (i % 8 === 6 ? 0 : 12) + 0), sp * 1.7, 'sawtooth', .13, undefined, w, this.mg); this.beep(N(r + 24 + [0, minor, 7, 12][i % 4]), sp * .9, 'square', .028, undefined, w, this.mg);
      const l = LEAD[i % 32]; if (l && (i >> 5) % 4 > 0) this.beep(N(l), sp * 2.6, 'square', .05, undefined, w, this.mg); if (i % 8 === 4) this.beep(190, .1, 'triangle', .22, 60, w, this.mg); this.next += sp; }
  }
}
