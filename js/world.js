// One stage in play: obstacles, traffic, rangers, damage and the clock. No drawing here.
import { clamp, lerp, rng, smooth } from './math.js';
import { Track } from './track.js';
import { Vehicle } from './vehicle.js';
import { POINTS, total, finishBonus } from './scores.js';

export const LIMIT = 50 / 3.6;
const SOFT = new Set(['bush']);

export class World {
  constructor(stage, spec, opt = {}) {
    this.stage = stage; this.opt = opt; this.spec = spec; this.track = new Track(stage);
    this.car = new Vehicle(spec, this.track); this.car.auto = opt.auto !== false;
    Object.assign(this, { time: 0, penalty: 0, cond: opt.cond ?? 100, tows: opt.tows ?? 4, state: 'ready', crash: 0, cracks: 0, top: 0, hits: 0, tickets: 0, events: [], chase: null, demo: !!opt.demo, towed: 0, airAt: -99, pts: { dist: 0, time: 0, air: 0, near: 0, ranger: 0, cond: 0, tow: 0 } });
    this.populate(rng(stage.seed + 77));
    this.car.place(4);
  }
  emit(type, data) { this.events.push({ type, ...data }); }

  populate(R) {
    const T = this.track, o = {}, st = this.stage; this.props = []; this.solid = []; this.traffic = []; this.traps = [];
    const add = (kind, s, d, sc) => { const p = T.point(s, d); const h = T.height(p.x, p.z, o); const q = { kind, x: p.x, z: p.z, y: h, s: o.s, d: o.d, sc, yaw: R() * 6.28, tint: .82 + R() * .3 }; this.props.push(q); return q; };
    const course = !!st.stations;
    for (const [kind, dens] of Object.entries(st.props)) {
      for (let i = 0; i < dens * st.length * 1.15; i++) {
        const s = -80 + R() * (st.length + 400), sg = R() < .5 ? -1 : 1, d = sg * (T.at(T.hw, s) + 3.2 + R() ** 1.7 * 95);
        if (T.at(T.ford, s) > 0) continue;
        const p = T.point(s, d); T.height(p.x, p.z, o);
        if (Math.abs(o.d) < o.hw + 2 || T.at(T.ford, o.s) > 0) continue;
        const big = kind === 'rock', q = add(kind, s, d, big ? .5 + R() ** 2 * 2.6 : .7 + R() * .75);
        if (big) q.y -= q.sc * .15;
        if (Math.abs(q.d) < 30 && !SOFT.has(kind)) { q.r = big ? q.sc * .8 : .35 * q.sc; this.solid.push(q); }
      }
    }
    // Loose rocks on the trail: always leave a lane open.
    const boulder = (s, d, sc) => { const q = add('rock', s, d, sc); q.y -= sc * .25; q.r = sc * .8; q.trail = true; this.solid.push(q); };
    for (const f of T.features) if (f.type === 'rocks') for (let s = f.s - f.len / 2; s < f.s + f.len / 2; s += 9) {
      const gap = (R() * 2 - 1) * 2; for (let k = 0; k < 3; k++) { const d = (R() * 2 - 1) * 4; if (Math.abs(d - gap) > 2) boulder(s + R() * 5, d, .28 + R() * .4); }
    }
    if (!course) for (let s = 170; s < st.length - 60; s += 70 + R() * 90) if (T.at(T.ford, s) === 0) boulder(s, (R() < .5 ? -1 : 1) * (1.9 + R() * 1.6), .55 + R() * .5);
    for (let s = 0; s <= st.length; s += 40) for (const g of [-1, 1]) if (T.at(T.ford, s) === 0) add('post', s, g * (T.at(T.hw, s) + .7), 1).yaw = T.at(T.th, s);
    for (const s of [0, st.length]) { const q = add('gate', s, 0, 1); q.yaw = T.at(T.th, s); q.tint = 1; }
    for (const f of T.features) if (f.type !== 'crest' && !course) { const q = add('sign', f.s - f.len / 2 - 26, T.at(T.hw, f.s) + .9, 1); q.yaw = T.at(T.th, q.s); q.tint = 1; q.label = f.type; }
    this.dress?.(add);
    this.props.sort((a, b) => a.s - b.s); this.solid.sort((a, b) => a.s - b.s);
    for (let i = 0; i < st.traffic; i++) {
      const s = 260 + (i + R() * .6) * (st.length - 200) / st.traffic, same = R() < .3;
      this.traffic.push({ s, dir: same ? 1 : -1, v: same ? 6 + R() * 2 : 8 + R() * 4, d: same ? 1.9 : -1.9, kind: R() < .4 ? 'truck' : 'pickup', hue: R(), live: false });
    }
    for (let i = 0; i < st.trap; i++) { const s = st.length * (i + .55) / (st.trap + .25); this.traps.push({ s, done: false, side: T.at(T.side, s) > 0 ? -1 : 1 }); }
    for (const t of [...this.traffic, ...this.traps]) this.pose(t);
  }

  pose(t) {
    const T = this.track, d = t.side ? t.side * (T.at(T.hw, t.s) - .4) : t.d, p = T.point(t.s, d), o = {};
    t.x = p.x; t.z = p.z; t.yaw = p.th + (t.dir === -1 ? Math.PI : 0);
    const f = T.point(t.s + 1.4, d), r = T.point(t.s - 1.4, d), hf = T.height(f.x, f.z, o, t.s), hr = T.height(r.x, r.z, o, t.s);
    t.y = (hf + hr) / 2; t.pitch = Math.atan((hf - hr) / 2.8) * (t.dir === -1 ? -1 : 1);
  }

  award(kind, n, why) { if (this.demo) return; this.pts[kind] += n; this.emit('points', { n, why }); }
  get score() { return total(this.pts); }

  start() { this.state = 'run'; this.emit('go'); }

  damage(a, why) {
    if (a < .5 || this.demo) return;
    this.cond = Math.max(0, this.cond - a * this.spec.tough); this.hits++;
    this.emit('hit', { a, why });
    if (this.cond <= 0) this.wreck('Too much damage');
  }
  wreck(why) {
    if (this.state !== 'run') return;
    this.state = 'crash'; this.crash = 2.6; this.cracks++; this.emit('crash', { why }); this.why = why;
    this.chase = null;
  }

  update(dt, inp) {
    dt = Math.min(dt, .05);
    const c = this.car;
    if (this.state === 'run') { this.time += dt; }
    const idle = this.state !== 'run', ctl = idle ? { steer: 0, gas: 0, brake: this.state === 'crash' ? .5 : 1 } : inp;
    const n = Math.ceil(dt / (1 / 120));
    if (this.state !== 'ready') for (let i = 0; i < n; i++) {
      c.step(dt / n, ctl);
      if (c.landed) {
        this.emit('land', { v: c.hard, air: c.landed });
        // Each jump pays once, and only if you come down on the trail.
        if (this.state === 'run' && c.landed > .5 && c.s > this.airAt + 15 && Math.abs(c.d) < this.track.at(this.track.hw, c.s) + 2) { this.airAt = c.s; this.award('air', Math.round(c.landed * POINTS.air / 10) * 10, 'Air time'); }
        if (c.hard > 5.2) this.damage((c.hard - 5.2) * 7, 'Hard landing'); c.landed = 0; }
      if (this.state === 'run') this.collide();
    }
    if (this.state === 'crash' && (this.crash -= dt) <= 0) this.recover();
    const still = this.state === 'run' && Math.abs(c.v) < .4 && (inp.gas > .3 || inp.brake > .3 || this.demo); this.still = still ? (this.still || 0) + dt : 0;
    if (this.still > 4) { this.still = 0; if (this.demo) { this.state = 'crash'; this.crash = .4; } else this.emit('stuck'); }
    this.top = Math.max(this.top, c.v); if (this.state === 'run') this.pts.dist = Math.max(this.pts.dist, Math.floor(clamp(c.s, 0, this.stage.length) * POINTS.metre));
    this.others(dt);
    if (this.state === 'run' && c.s >= this.stage.length) { this.state = 'done'; finishBonus(this); this.emit('done'); }
  }

  recover() {
    if (!this.demo) { this.tows--; this.towed++; } if (this.tows < 0) { this.tows = 0; this.state = 'over'; this.emit('over'); return; }
    this.penalty += 10; if (this.cond <= 0) this.cond = 60;
    let s = clamp(this.car.s - 6, 4, this.stage.length - 10);
    for (let k = 0; k < 40 && (this.track.at(this.track.ford, s) > 0 || this.solid.some(q => q.trail && Math.abs(q.s - s) < 7 && Math.abs(q.d) < 2.2)); k++) s = Math.max(4, s - 3);
    this.car.place(s); for (const t of this.traffic) if (Math.abs(t.s - s) < 45) t.s += 60 * t.dir * -1;
    this.state = 'run'; this.cracks = 0; this.emit('tow');
  }

  collide() {
    const c = this.car, T = this.track, w = c.spec.track / 2 + .12, o = this._c ||= {};
    T.height(c.x, c.z, o, c.hint);
    const lim = o.hw + 1.45 - w, a = Math.abs(o.d), th = T.at(T.th, o.s), sg = Math.sign(o.d);
    if (o.k > .4 && a > lim) {
      const nx = -Math.cos(th) * sg, nz = Math.sin(th) * sg, vn = c.vx * nx + c.vz * nz;
      c.x -= nx * (a - lim); c.z -= nz * (a - lim);
      if (vn > 0) { c.kick(nx, nz, vn, .25); c.vx *= .985; c.vz *= .985; if (vn > 1.5) { c.vr += sg * vn * .12; this.damage((vn - 1) * 3.2, 'Rock wall'); } }
    }
    if (c.y < T.at(T.py, o.s) - 7 && o.k < -.2) return this.wreck('Over the edge');
    if (Math.abs(c.roll) > 1.0 || Math.abs(c.pitch) > 1.15) return this.wreck('Rolled it');
    if (a > 60) return this.wreck('Lost off the trail');
    if (c.wet > c.spec.ford + .25) return this.wreck('Drowned the engine');
    const f = [Math.sin(c.yaw), Math.cos(c.yaw)], L = c.spec.base * .42;
    const ring = (x, z, r, fn) => { for (const k of [L, -L]) { const ux = x - c.x - f[0] * k, uz = z - c.z - f[1] * k, q = Math.hypot(ux, uz); if (q < r + w && q > .01) { fn(ux / q, uz / q, r + w - q); return true; } } };
    for (const q of this.solid) {
      if (q.s < c.s - 9) continue; if (q.s > c.s + 9) break;
      const low = q.kind === 'rock' && q.sc * .95 < c.spec.clear + .22;
      ring(q.x, q.z, low ? q.r * .5 : q.r, (nx, nz, over) => {
        const vn = c.vx * nx + c.vz * nz;
        if (low) { if (!q.hit && vn > 1) { q.hit = 1; c.vy += Math.min(1.6, vn * .12); c.vr += (q.d > c.d ? -1 : 1) * Math.min(.8, vn * .06); c.vx *= .94; c.vz *= .94; if (!this.demo) this.emit('bump', { v: vn }); if (vn > 13) this.damage((vn - 12) * 1.2, 'Rock strike'); } return; }
        c.x -= nx * over; c.z -= nz * over;
        if (vn > 0) { c.kick(nx, nz, vn, .2); if (vn > 13.5 && !this.demo) this.wreck(q.kind === 'rock' ? 'Hit a boulder' : 'Hit a tree'); else if (vn > 1.2) { c.vp -= vn * .06; this.damage(vn * vn * .22, 'Impact'); } }
      });
    }
    const hitCar = t => { const p = [Math.sin(t.yaw), Math.cos(t.yaw)], len = t.kind === 'truck' ? 2.3 : 1.3; for (const k of [len, 0, -len]) if (ring(t.x + p[0] * k, t.z + p[1] * k, .95, (nx, nz, over) => {
      const tv = (t.v || 0) * (t.dir || 1), T2 = T.point(t.s).th, vn = (c.vx - Math.sin(T2) * tv) * nx + (c.vz - Math.cos(T2) * tv) * nz;
      c.x -= nx * over; c.z -= nz * over; t.touched = true;
      if (vn > 0) { c.kick(nx, nz, vn, .1); if (vn > 12 && !this.demo) this.wreck('Head-on'); else if (vn > 1) this.damage(vn * vn * .25, 'Collision'); if (t.v) t.v *= .5; }
    })) return; };
    for (const t of this.traffic) if (Math.abs(t.s - c.s) < 12) hitCar(t);
    for (const t of this.traps) if (!t.gone && Math.abs(t.s - c.s) < 10) hitCar(t);
  }

  others(dt) {
    const c = this.car, T = this.track; if (this.state === 'ready') return;
    for (const t of this.traffic) {
      if (!t.live && t.s - c.s < 330) t.live = true;
      if (!t.live || t.s < c.s - 160 || t.s > this.stage.length + 200) continue;
      // Oncoming drivers brake when you are close; slow ones ahead pull over to let you by.
      const gap = (c.s - t.s) * t.dir, near = gap > 0 && gap < 34 || t.dir > 0 && gap < 0 && gap > -18; t.cruise ||= t.v;
      t.v += clamp((near ? t.cruise * .45 : t.cruise) - t.v, -9 * dt, 3 * dt);
      const want = Math.sign(t.d) * (T.at(T.hw, t.s) - (t.kind === 'truck' ? 1.5 : 1.3)); t.d += clamp(want - t.d, -dt, dt);
      const ahead = t.s > c.s; t.s += t.v * t.dir * dt; this.pose(t);
      const was = t.ahead ?? ahead; t.ahead = t.s > c.s;
      if (was && !t.ahead && !t.touched && !t.paid && this.state === 'run' && c.v > 8 && Math.abs(t.d - c.d) - c.spec.track / 2 - 1.1 < 1) { t.paid = true; this.award('near', POINTS.near, 'Near miss'); }
    }
    this.radar = 0;
    if (this.state !== 'run') return;
    for (const t of this.traps) if (!t.done) {
      const gap = t.s - c.s; if (gap < 190 && gap > -4) this.radar = Math.max(this.radar, 1 - Math.max(0, gap) / 190);
      if (gap < 32 && gap > -4 && c.v > LIMIT + 1 && !this.demo) { t.done = t.armed = true; t.gone = true; this.chase = { s: t.s - 30, d: 0, v: 12, kind: 'ranger', dir: 1, t: 0 }; this.emit('siren', { v: c.v }); }
      if (gap <= -4) { t.done = true; if (!t.armed && !this.demo) { this.emit('clean'); this.award('ranger', POINTS.clean, 'Under the limit'); } }
    }
    const r = this.chase;
    if (r) {
      r.t += dt; const gap = c.s - r.s;
      const pace = clamp(15.2 + (gap - 30) * .05, 13, 18); r.v += clamp(pace - r.v, -8 * dt, 4 * dt); if (gap < 7) r.v = Math.min(r.v, c.v);
      r.s += r.v * dt; r.d += clamp(c.d * .7 - r.d, -2 * dt, 2 * dt); this.pose(r); this.gap = gap;
      if (gap < 8.5 && (r.hold = (r.hold || 0) + dt) > 1.2) { this.penalty += 20; this.tickets++; c.vx *= .1; c.vz *= .1; this.chase = null; this.emit('ticket'); }
      else if (gap > 8.5) r.hold = 0;
      if (gap > 150 || r.t > 45) { this.chase = null; this.emit('evaded'); this.award('ranger', POINTS.evaded, 'Ranger lost'); }
    }
  }
  get total() { return this.time + this.penalty; }
}

// Driver for the attract screen and for automated tests.
export function bot(w, pace = 1) {
  const c = w.car, T = w.track, v = Math.max(0, c.v), look = 7 + v * .62;
  let want = 0, vmax = 27;
  const lanes = [0, 1.4, -1.4, 2.6, -2.6], cost = lanes.map(l => Math.abs(l) * .25 + Math.abs(l - (w._lane || 0)) * .35);
  for (const q of w.solid) if (q.trail && q.s > c.s - 1 && q.s < c.s + 34 && !(q.sc * .95 < c.spec.clear + .22 && q.sc < .4)) lanes.forEach((l, i) => { const g = Math.abs(q.d - l) - q.r - c.spec.track / 2 - .25; if (g < .25) cost[i] += 6 - (q.s - c.s) * .1 - g; });
  for (const t of w.traffic) { const g = t.s - c.s; if (g > -5 && g < 75) { lanes.forEach((l, i) => { if (Math.abs(t.d - l) < 3.1) cost[i] += 9; }); if (g < 45) vmax = Math.min(vmax, t.dir > 0 ? (Math.abs(c.d - t.d) < 2.6 && g > 0 ? t.v + Math.max(0, g - 8) * .5 : 14) : 11); } }
  for (const t of w.traps) if (!t.gone) { const g = t.s - c.s; if (g > -5 && g < 20) lanes.forEach((l, i) => { if (Math.sign(l) === t.side) cost[i] += 6; }); if (!t.done && g > -5 && g < 60) vmax = Math.min(vmax, LIMIT - .5); }
  want = w._lane = lanes[cost.indexOf(Math.min(...cost))];
  if (Math.min(...cost) > 4) vmax = Math.min(vmax, 6);
  vmax *= pace;
  const p = T.point(c.s + look, want), ang = Math.atan2(p.x - c.x, p.z - c.z);
  let e = c.yaw - ang; e = Math.atan2(Math.sin(e), Math.cos(e));
  const sf = T.surface(c.s + v, 0, {});
  for (let q = 4; q < 60; q += 6) { const k = Math.abs(T.at(T.th, c.s + q + 8) - T.at(T.th, c.s + q)) / 8; const m = T.surface(c.s + q, 0, {}).mu * c.spec.grip; vmax = Math.min(vmax, Math.sqrt(m * 9.8 * .62 / (k + .002) + 2 * m * 5 * q)); if (T.at(T.crest, c.s + q) > 1) vmax = Math.min(vmax, 17 + q * .2); if (T.at(T.whoops, c.s + q) > .5) vmax = Math.min(vmax, 14 + q * .2); if (T.at(T.ford, c.s + q) > .5) vmax = Math.min(vmax, 11 + q * .2); }
  c.low = sf.kind === 'mud' || (sf.kind === 'sand' && v < 8);
  w._st = v < .4 && w.state === 'run' ? (w._st || 0) + 1 : w._rv ? w._st : 0;
  if (w._st > 60) { w._rv = 90; w._st = 0; }
  if (w._rv > 0) { w._rv--; return { steer: -Math.sign(e || 1) * .7, gas: 0, brake: 1 }; }
  return { steer: clamp(e * 2.6, -1, 1), gas: v < vmax ? clamp((vmax - v) * .5, .15, 1) : 0, brake: v > vmax + 1 ? clamp((v - vmax) * .25, 0, 1) : 0 };
}
