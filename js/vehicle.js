// Vehicle physics: planar tyre model plus a sprung body (heave, pitch, roll) on four wheels.
import { clamp, lerp } from './math.js';

const G = 9.81, CORNERS = [[-1, 1], [1, 1], [-1, -1], [1, -1]];

export class Vehicle {
  constructor(spec, track) { this.spec = spec; this.track = track; this.low = false; this.auto = true; this.place(0); }

  place(s, d = 0) {
    const p = this.track.point(s, d), o = {};
    Object.assign(this, { x: p.x, z: p.z, yaw: p.th, vx: 0, vz: 0, vy: 0, pitch: 0, roll: 0, vp: 0, vr: 0, steer: 0, gear: 1, shift: 0, rpm: 900, v: 0, slip: 0, s, d, air: 0, spin: 0, hard: 0, wet: 0, kind: 'trail' });
    this.y = this.track.height(p.x, p.z, o) ; this.g = null; this.hint = s;
    const L = this.spec.base / 2, f = this.track.point(s + L, d), r = this.track.point(s - L, d);
    this.pitch = Math.atan((this.track.height(f.x, f.z, o) - this.track.height(r.x, r.z, o)) / this.spec.base);
  }

  torque(rpm) { const q = rpm / this.spec.redline; return this.spec.torque * clamp(.62 + 1.5 * q - 1.32 * q * q, .1, 1.05) * (q > 1 ? 0 : 1); }

  step(dt, inp) {
    const c = this.spec, T = this.track, o = this._o ||= {}, sf = this._s ||= {};
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);

    // Wheels on the ground
    const w2 = k => c.stiff * c.stiff / 4, wn = w2(), cd = 2 * c.damp * c.stiff / 4, g = [], first = !this.g;
    let load = 0, fp = 0, fr = 0, sum = 0;
    for (let i = 0; i < 4; i++) {
      const lx = CORNERS[i][0] * c.track / 2, lz = CORNERS[i][1] * c.base / 2;
      g[i] = T.height(this.x + sy * lz - cy * lx, this.z + cy * lz + sy * lx, o, this.hint);
      const gv = first ? 0 : clamp((g[i] - this.g[i]) / dt, -9, 9);
      const by = this.y + this.pitch * lz - this.roll * lx, bv = this.vy + this.vp * lz - this.vr * lx;
      const comp = g[i] + G / (c.stiff * c.stiff) - by;
      let a = 0;
      if (comp > 0) { a = wn * comp + cd * (gv - bv); if (comp > c.travel) a += (comp - c.travel) * 160; a = clamp(a, 0, 34); }
      if (a > 0) load++;
      sum += a; fp += a * lz; fr -= a * lx;
    }
    this.g = g; this.contact = load;
    if (load === 0) { this.air += dt; this.fall = this.vy; }
    else { this.hard = this.air > .25 ? Math.max(0, -this.fall) : 0; this.landed = this.air > .25 ? this.air : 0; this.air = 0; }
    this.vy += (sum - G) * dt; this.y += this.vy * dt;
    const ip = c.base * c.base * .3, ir = c.track * c.track * .36;
    this.vp += fp / ip * dt; this.vr += fr / ir * dt;
    if (!load) { this.vp *= 1 - .6 * dt; this.vr *= 1 - .6 * dt; }
    this.pitch += this.vp * dt; this.roll += this.vr * dt;

    T.nearest(this.x, this.z, o, this.hint); this.s = this.hint = o.s; this.d = o.d;
    T.surface(o.s, o.d, sf); this.kind = sf.kind;
    const water = T.water(o.s), depth = Math.max(0, water - (g[0] + g[1] + g[2] + g[3]) / 4); this.wet = depth;

    // Underbody on rock: lifts the rig a little and drags it.
    this.scrape = 0;
    if (T.st.stations) for (const k of [-.3, 0, .3]) {
      const lz = c.base * k, ex = T.height(this.x + sy * lz, this.z + cy * lz, o, this.hint) - (this.y + this.pitch * lz + c.clear);
      if (ex > this.scrape) this.scrape = ex;
    }
    if (this.scrape > 0) this.vy += Math.min(6, this.scrape * 60) * dt;

    const n = load / 4, slope = (g[0] + g[1] - g[2] - g[3]) / 2 / c.base, bank = (g[1] + g[3] - g[0] - g[2]) / 2 / c.track;
    let mu = sf.mu * c.grip * n, roll = sf.roll;
    if (this.low) { mu *= 1.16; if (sf.kind === 'mud' || sf.kind === 'sand') { mu *= 1.12; roll *= .6; } }

    // Steering
    const v = this.vx * sy + this.vz * cy; let vl = -this.vx * cy + this.vz * sy;
    const av = Math.abs(v), maxS = c.steer / (1 + av * av / 190);
    this.steer += clamp(inp.steer * maxS - this.steer, -2.6 * dt, 2.6 * dt);
    let yr = v * Math.tan(this.steer) / c.base; const lim = 1.15 * mu * G / Math.max(av, 2);
    yr = clamp(yr, -lim, lim); this.yaw -= yr * dt * (n > 0 ? 1 : 0);

    // Drivetrain
    let brake = inp.brake, gas = inp.gas, rev = false;
    if (brake > .1 && v < .6 && gas < .1) { rev = true; gas = brake * .75; brake = 0; }
    this.rev = rev;
    if (this.low && this.gear > 2) this.gear = 2; // low range only has two useful ratios
    const rng = this.low ? c.low : 1, ratio = c.gears[this.gear - 1] * c.final * rng;
    const wheelRpm = av / c.wheelR * 9.549 * (rev ? c.gears[0] * c.final * rng : ratio);
    this.shift = Math.max(0, this.shift - dt);
    const tgt = Math.max(900 + gas * 1300, wheelRpm + this.spin * 900);
    this.rpm += (Math.min(tgt, c.redline * 1.03) - this.rpm) * Math.min(1, dt * 11);
    if (this.auto && !rev && !this.shift) {
      if (wheelRpm > c.redline * (gas > .6 ? .88 : .62) && this.gear < (this.low ? 2 : c.gears.length)) this.setGear(this.gear + 1);
      else if (this.gear > 1 && wheelRpm * c.gears[this.gear - 2] / c.gears[this.gear - 1] < c.redline * (gas > .6 ? .7 : .42)) this.setGear(this.gear - 1);
    }
    let F = this.shift ? 0 : gas * this.torque(Math.max(1500, rev ? wheelRpm : Math.max(wheelRpm, 1500))) * (rev ? -c.gears[0] * c.final * rng : ratio) * .86 / c.wheelR / c.mass;
    if (wheelRpm > c.redline || rev && v < -5.5) F = 0;
    if (!gas && av > 1) F -= Math.sign(v) * .10 * ratio / 4;
    const grip = mu * G; this.spin = clamp(Math.abs(F) / (grip + .1) - 1, 0, 1.6); F = clamp(F, -grip, grip);
    const down = G * slope / Math.sqrt(1 + slope * slope) * Math.min(1, n * 1.5);
    let hold = (brake * grip * .95) + roll * G * n * (1 + av * .035) + c.cda * .62 * v * v / c.mass + depth * (2.2 + av * .9);
    hold += Math.min(3, this.scrape * 25);
    // Low range is gentle: it pulls as hard as the ground needs but gathers speed slowly, and holds you back off the gas.
    if (this.low) { if (gas) { const d = rev ? -1 : 1, need = down * d + hold + 2.4; F = d * Math.min(F * d, Math.max(need, 0)); } else if (av > 1) hold += 3.4 * n; }
    const acc = F - down;
    let nv = v + acc * dt; const drop = hold * dt;
    nv = Math.abs(nv) < drop ? 0 : nv - Math.sign(nv) * drop;

    // Sideways grip
    vl -= G * bank / Math.sqrt(1 + bank * bank) * dt * n;
    const ls = mu * G * dt * .95; this.slip = Math.abs(vl); vl = Math.abs(vl) < ls ? 0 : vl - Math.sign(vl) * ls;
    const s2 = Math.sin(this.yaw), c2 = Math.cos(this.yaw);
    // keep world direction while the nose turns: yaw change shows up as side slip next step
    this.vx = nv * sy - vl * cy; this.vz = nv * cy + vl * sy;
    this.x += this.vx * dt; this.z += this.vz * dt; this.v = this.vx * s2 + this.vz * c2;
  }

  setGear(n) { n = clamp(n, 1, this.low ? 2 : this.spec.gears.length); if (n !== this.gear) { this.gear = n; this.shift = .22; return true; } }
  kick(nx, nz, vn, rest) { this.vx -= nx * vn * (1 + rest); this.vz -= nz * vn * (1 + rest); }
}
