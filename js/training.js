// Training courses: a World with stations, coaching and stars in place of traffic, points and penalties.
import { clamp } from './math.js';
import { World } from './world.js';

export const FAULTS = { speed: 'Too fast', slow: 'Not fast enough', range: 'Not in low range', cone: 'Hit a cone', miss: 'Missed a gate', hit: 'Hit the underside or body', stop: 'Did not stop in the box', roll: 'Needed a retry' };
const LEAD = 14, GATE = 2.1; // metres of run-up, half width of a slalom gate

export class Training extends World {
  constructor(stage, spec, opt = {}) {
    super(stage, spec, { ...opt, tows: 99 });
    this.from = opt.from || 0; this.si = this.from; this.training = true; this.log = [];
    this.car.low = !!stage.startLow; this.enter(this.si); this.putBack();
  }
  // Cones and flags. Called while the world is being filled.
  dress(add) {
    const T = this.track, put = (k, s, d) => { const q = add(k, s, d, 1); q.yaw = T.at(T.th, s); q.tint = 1; q.sd = s; return q; };
    this.cones = []; this.gates = [];
    for (const t of this.stage.stations) {
      for (const g of [-1, 1]) for (const s of [t.s - 4, t.end + 3]) put(s < t.s ? 'flagA' : 'flagB', s, g * (T.at(T.hw, s) - .3));
      if (t.type === 'slalom') for (let s = t.s + 4, k = 0; s <= t.end - 4; s += 16, k++) { const d = k % 2 ? -2.3 : 2.3; this.gates.push({ s, d }); for (const g of [-1, 1]) this.cones.push(put('cone', s, d + g * GATE)); }
      if (t.type === 'stop') for (const s of [t.end - 14, t.end - 9.5, t.end - 5, t.end]) for (const g of [-1, 1]) this.cones.push(put('cone', s, g * 2.7));
    }
  }

  get station() { return this.stage.stations[this.si]; }
  get stars() { return Math.max(1, 3 - this.faults.size); }
  enter(i) { this.si = i; this.faults = new Set(); this.tries = 0; this.fresh(); this.emit('station', { i }); }
  fresh() { this.over = this.wrong = this.peak = 0; this.stopped = false; this.belly = 0; for (const c of this.cones) c.gone = false; for (const g of this.gates) g.seen = false; this.emit('props'); }
  fault(k) { if (this.state !== 'run' || this.faults.has(k) || this.si >= this.stage.stations.length) return; this.faults.add(k); this.emit('fault', { why: FAULTS[k] }); }
  putBack() { this.car.place(Math.max(4, this.station.s - LEAD)); this.car.low = !!this.stage.startLow; }

  award() { }
  damage(a, why) { if (a < 1.5) return; this.hits++; this.emit('hit', { a: Math.min(a, 6), why }); this.fault('hit'); }
  recover() { // always free, always back to the start of this station
    this.cracks = 0; this.cond = 100; this.faults = new Set(['roll']); this.tries++; this.fresh();
    if (this.si >= this.stage.stations.length) this.si--; this.putBack(); this.state = 'run'; this.emit('retry');
  }

  others(dt) {
    this.radar = 0; const c = this.car, t = this.station; if (this.state !== 'run' || !t) return;
    const inside = c.s > t.s && c.s < t.end, v = Math.abs(c.v); this.cue = '';
    if (c.s > t.s - LEAD && c.s < t.end) {
      if (t.low && !c.low) { this.cue = 'low'; if (inside && (this.wrong += dt) > .5) this.fault('range'); }
      else if (t.max && v > t.max / 3.6) { this.cue = 'slow'; if (inside && v > t.max / 3.6 + .5 && (this.over += dt) > .7) this.fault('speed'); } else this.over = 0;
    }
    if (inside) {
      const w = c.spec.track / 2 + .1, f = [Math.sin(c.yaw), Math.cos(c.yaw)], L = c.spec.base * .42;
      for (const k of this.cones) if (!k.gone && Math.abs(k.s - c.s) < 5) for (const q of [-L, 0, L]) if (Math.hypot(k.x - c.x - f[0] * q, k.z - c.z - f[1] * q) < w) { k.gone = true; this.emit('cone', { x: k.x, y: k.y, z: k.z }); this.emit('props'); this.fault('cone'); break; }
      if (t.type === 'slalom') for (const g of this.gates) if (!g.seen && c.s > g.s) { g.seen = true; if (Math.abs(c.d - g.d) > GATE) this.fault('miss'); }
      if (t.type === 'stop') {
        this.peak = Math.max(this.peak, v); if (!this.stopped && this.peak * 3.6 < t.min) this.cue = c.s < t.end - 16 ? 'fast' : 'stop'; else if (!this.stopped && c.s > t.end - 40) this.cue = 'stop';
        if (c.s - L > t.end - 15.5 && v < .3 && !this.stopped) { this.stopped = true; if (this.peak * 3.6 < t.min) this.fault('slow'); this.emit('clean'); }
        if (this.stopped) this.cue = 'go';
      }
    }
    if (c.scrape > .025) { this.belly += dt; if (this.belly > .12 && !this.faults.has('hit')) { this.emit('bump', { v: 8 }); this.fault('hit'); } } else this.belly = 0;
    if (c.s > t.end + c.spec.base / 2) {
      if (t.type === 'stop' && !this.stopped) this.fault('stop');
      this.log.push({ name: t.name, stars: this.stars, why: [...this.faults].map(k => FAULTS[k]) }); this.emit('passed', { name: t.name, stars: this.stars, why: this.log.at(-1).why });
      if (this.si + 1 < this.stage.stations.length) this.enter(this.si + 1); else this.si++;
    }
  }
  get sum() { return this.log.reduce((a, b) => a + b.stars, 0); }
  get best() { return this.stage.stations.length * 3; }
}
