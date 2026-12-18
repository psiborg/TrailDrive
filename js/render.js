// Draws a World through a camera: sky, ground, props, traffic, particles, mirror.
import { hex, clamp, basis, viewProj, bodyMatrix, mul, rng, lerp } from './math.js';
import { GL } from './gl.js';
import { Terrain } from './terrain.js';
import { propMeshes, rigMesh, wheelMesh } from './models.js';

const ID = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]), FAR = 900;
const MAXP = 160;

export class Renderer {
  constructor(canvas) {
    this.gl = new GL(canvas); this.mode = 1; this.time = 0; this.parts = []; this.pi = 0;
    this.mesh = {}; const pm = propMeshes(); for (const k in pm) this.mesh[k] = this.gl.instanced(this.gl.mesh(pm[k], [3, 4]));
    this.one = {}; for (const k of ['pickup', 'truck', 'ranger', 'beaconA', 'beaconB', 'shadow']) this.one[k] = this.gl.mesh(pm[k], [3, 4]);
    this.pbuf = new Float32Array(MAXP * 8);
  }
  load(world, color) {
    this.world = world; this.terrain?.clear(); this.terrain = new Terrain(this.gl, world.track); this.parts = []; this.ps = null;
    const p = world.stage.pal, l = Math.hypot(...world.stage.sunDir); this.pal = {}; for (const k in p) this.pal[k] = hex(p[k]);
    this.sun = world.stage.sunDir.map(v => v / l); this.tint = { rock: this.pal.rock, bush: world.stage.weather === 'dust' ? [1.5, 1.1, .9] : [1, 1, 1] };
    for (const w of this.waters || []) this.gl.free(w);
    this.waters = world.track.features.filter(f => f.type === 'ford').map(f => { // level at the crossing, then a cascade that hugs the slopes on either side
      const T = world.track, t = T.at(T.th, f.s), o = {}, c = [], y = d => { const p = T.point(f.s, d), h = T.height(p.x, p.z, o) + .45; return Math.abs(d) < 13 ? f.level : h; }, v = (a, d) => { const p = T.point(f.s, d), k = f.len * (Math.abs(d) < 13 ? .5 : .26) * a; return [p.x + Math.sin(t) * k, y(d), p.z + Math.cos(t) * k]; };
      for (let d = -72; d < 72; d += 3) c.push(...v(-1, d), ...v(1, d), ...v(1, d + 3), ...v(-1, d), ...v(1, d + 3), ...v(-1, d + 3)); return this.gl.mesh(new Float32Array(c), [3]); });
    this.paint(world.spec, color);
  }
  paint(spec, color) { if (this.rig) { this.gl.free(this.rig); this.gl.free(this.tyre); } this.rig = this.gl.mesh(rigMesh(spec.id, color), [3, 4]); this.tyre = this.gl.mesh(wheelMesh(spec.wheelR, spec.id === 'colossus' ? .36 : .28), [3, 4]); this.spinA = 0; }

  puff(x, y, z, vx, vy, vz, size, col, life = 1, grow = 1.5) { const p = { x, y, z, vx, vy, vz, size, col, t: 0, life, grow }; if (this.parts.length < MAXP) this.parts.push(p); else this.parts[this.pi = (this.pi + 1) % MAXP] = p; }

  wheelSpray(dt) {
    const w = this.world, c = w.car, v = Math.abs(c.v), sp = v + c.spin * 8; if (w.state === 'ready' || !c.contact || sp < 2) return;
    this.acc = (this.acc || 0) + dt * Math.min(40, sp * 2.4); const f = [Math.sin(c.yaw), Math.cos(c.yaw)], S = c.spec;
    while (this.acc > 1) {
      this.acc--; const s = Math.random() < .5 ? -1 : 1, x = c.x - f[0] * S.base / 2 - f[1] * s * S.track / 2, z = c.z - f[1] * S.base / 2 + f[0] * s * S.track / 2, r = () => Math.random() - .5, y = c.y + .1;
      if (c.wet > .05) this.puff(x + f[0] * S.base * Math.random(), c.y + c.wet, z + f[1] * S.base * Math.random(), r() * 4 - f[1] * s * 3, 2 + Math.random() * 3.5, r() * 4 + f[0] * s * 3, .16, [.82, .9, .94], .7, 1);
      else if (c.kind === 'mud') this.puff(x, y, z, -f[0] * sp * .3 + r() * 2, 1.5 + Math.random() * 3, -f[1] * sp * .3 + r() * 2, .13, this.pal.rut.map(v => v * .5), .8, .2);
      else this.puff(x, y, z, r(), .5 + Math.random() * .7, r(), .16, this.pal.trail.map(v => Math.min(1, v * (w.stage.weather === 'snow' ? 1.25 : 1.12))), 1.1, 2.6);
    }
  }

  stepParts(dt) { for (const p of this.parts) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vy -= (p.grow < 1.2 ? 9 : .5) * dt; } this.parts = this.parts.filter(p => p.t < p.life); }

  // Static props near the camera go into instance buffers; refreshed every few metres.
  fillProps(s) {
    const k = Math.round(s / 10); if (k === this.ps) return; this.ps = k; const by = {};
    for (const q of this.world.props) { if (q.s < s - 70) continue; if (q.s > s + 360) break; if (q.gone) continue; if ((q.kind === 'bush' || q.kind === 'post') && q.s > s + 190) continue; (by[q.kind] ||= []).push(q); }
    for (const kind in this.mesh) { if (kind === 'puff' || kind === 'shadow') continue; const L = by[kind] || [], a = new Float32Array(L.length * 8), t = this.tint[kind] || [1, 1, 1]; L.forEach((q, i) => a.set([q.x, q.y, q.z, q.yaw, q.sc, t[0] * q.tint, t[1] * q.tint, t[2] * q.tint], i * 8)); this.gl.fill(this.mesh[kind], a, L.length); }
  }

  size(w, h) { this.gl.size(w, h); }
  warm(budget) { const c = this.world.car; return this.terrain.update(c.x, c.z, budget); }

  // cam: {e, b, fov, ox, oy, cockpit}; mirror: rect in pixels [x, y, w, h] from top-left, or null
  draw(dt, cam, opt) {
    const { gl } = this, g = gl.g, w = this.world, st = w.stage, P = this.pal; this.time += dt;
    this.spinA += w.car.v / w.spec.wheelR * dt; this.wheelSpray(dt); this.stepParts(dt);
    this.terrain.update(cam.e[0], cam.e[2], opt.budget ?? 4); this.fillProps(w.car.s);
    let n = 0; for (const p of this.parts) { const q = p.t / p.life; this.pbuf.set([p.x, p.y, p.z, p.t * 2, p.size * (1 + q * p.grow) * (1 - q * q * .7), ...p.col], n++ * 8); } gl.fill(this.mesh.puff, this.pbuf.subarray(0, n * 8), n);
    g.bindFramebuffer(g.FRAMEBUFFER, gl.fbo); g.viewport(0, 0, gl.w, gl.h); g.enable(g.DEPTH_TEST); g.depthFunc(g.LEQUAL); g.clear(g.DEPTH_BUFFER_BIT | g.COLOR_BUFFER_BIT);
    this.pass(cam, gl.w / gl.h, 1, opt);
    if (opt.mirror) {
      const [x, y, mw, mh] = opt.mirror.map(Math.round), yy = gl.h - y - mh; g.viewport(x, yy, mw, mh); g.enable(g.SCISSOR_TEST); g.scissor(x, yy, mw, mh); g.clear(g.DEPTH_BUFFER_BIT);
      const c = w.car, bb = basis(c.yaw + Math.PI, -c.pitch - .04, -c.roll), e = [cam.e[0], cam.e[1] + .25, cam.e[2]];
      this.pass({ e: [e[0] + bb.f[0] * 1.9, e[1], e[2] + bb.f[2] * 1.9], b: bb, fov: .36, ox: 0, oy: 0, cockpit: true }, mw / mh, -1, opt); g.disable(g.SCISSOR_TEST);
    }
    gl.output(this.mode, opt.fade ?? 1, opt.overlay);
  }

  pass(cam, aspect, flip, opt) {
    const { gl } = this, g = gl.g, w = this.world, st = w.stage, P = this.pal, { e, b } = cam, c = w.car;
    const vp = viewProj(e, b, cam.fov, aspect, .12, FAR, cam.ox || 0, cam.oy || 0, flip), fy = Math.tan(cam.fov / 2), body = basis(c.yaw, c.pitch, c.roll), lamp = st.night > .6 ? 1 : 0;
    const fr = { uVP: vp, uEye: e, uSun: this.sun, uSunC: P.sun, uSky: P.hor.map((v, i) => lerp(v, P.top[i], .4)), uFog: P.hor, uFogD: { none: .0030, dust: .0036, rain: .0058, snow: .0052, ash: .0046 }[st.weather], uNight: st.night, uLamp: lamp, uTime: this.time % 1000, uLampP: [c.x + body.f[0] * 1.6, c.y + 1.0, c.z + body.f[2] * 1.6], uLampD: body.f.map((v, i) => v - (i === 1 ? .05 : 0)) };
    g.disable(g.BLEND); g.depthMask(true);
    gl.use('terrain', { ...fr, uGA: P.ga, uGB: P.gb, uRock: P.rock, uTrail: P.trail, uRut: P.rut }); this.terrain.draw(vp, 420);
    const u = gl.use('mesh', { ...fr, uM: ID }); g.vertexAttrib4f(2, 0, 0, 0, 0);
    for (const k in this.mesh) if (k !== 'shadow' && k !== 'puff' && !k.startsWith('beacon')) gl.draw(this.mesh[k]);
    const one = (m, M, t = [1, 1, 1]) => { g.uniformMatrix4fv(u.uM, false, M); g.vertexAttrib4f(3, -1, t[0], t[1], t[2]); gl.draw(m); };
    const shadow = (x, y, z, B, sx, sz) => { const M = bodyMatrix([x, y + .06, z], B); for (let i = 0; i < 3; i++) { M[i] *= sx; M[i + 8] *= sz; } one(this.one.shadow, M); };
    const HUE = [[.75, .2, .15], [.2, .35, .55], [.85, .82, .75], [.3, .42, .28], [.8, .6, .2]];
    for (const t of [...w.traffic, ...w.traps, ...(w.chase ? [w.chase] : [])]) {
      if (t.gone || Math.abs(t.s - c.s) > 330) continue; const B = basis(t.yaw, t.pitch, 0), kind = t.side ? 'ranger' : t.kind, M = bodyMatrix([t.x, t.y, t.z], B);
      one(this.one[kind], M, kind === 'ranger' ? [1, 1, 1] : HUE[t.hue * 5 | 0]); if (st.night < .6) shadow(t.x, t.y, t.z, B, kind === 'truck' ? 1.3 : 1.1, kind === 'truck' ? 3.7 : 2.5);
      if (kind === 'ranger') { const on = t === w.chase && this.time * 7 % 2 < 1; one(this.one.beaconA, M, on || t !== w.chase ? [1, 1, 1] : [.3, .3, .3]); one(this.one.beaconB, M, !on ? [1, 1, 1] : [.3, .3, .3]); }
    }
    if (!cam.cockpit) {
      const S = w.spec, M = bodyMatrix([c.x, c.y, c.z], body); one(this.rig, M);
      const gr = c.g ? (c.g[0] + c.g[1] + c.g[2] + c.g[3]) / 4 : c.y; shadow(c.x, Math.min(gr, c.y), c.z, body, S.track * .62, S.base * .78);
      [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([sx, sz], i) => {
        const lx = sx * S.track / 2, lz = sz * S.base / 2, by = c.y + c.pitch * lz - c.roll * lx, off = c.g ? clamp(c.g[i] - by, -.22, .2) : 0;
        const a = sz > 0 ? -c.steer : 0, cr = Math.cos(a), sr = Math.sin(a), q = this.spinA, cq = Math.cos(q), sq = Math.sin(q);
        const Y = new Float32Array([cr, 0, sr, 0, 0, 1, 0, 0, -sr, 0, cr, 0, lx, S.wheelR + off, lz, 1]), X = new Float32Array([1, 0, 0, 0, 0, cq, sq, 0, 0, -sq, cq, 0, 0, 0, 0, 1]);
        one(this.tyre, mul(M, mul(Y, X)));
      });
    }
    g.uniformMatrix4fv(u.uM, false, ID); gl.draw(this.mesh.puff);
    // Sky fills whatever is left
    const s = gl.use('sky', { uF: b.f, uR: b.r, uU: b.u, uTop: P.top, uMtn: P.mtn, uCloud: P.cloud, uFog: P.hor, uSun: this.sun, uSunC: P.sun, uNight: st.night, uTime: this.time % 1000, uProj: [fy * aspect * flip, fy, cam.ox || 0, cam.oy || 0], uGlow: st.id === 'cinder-cone' ? 1 : 0 });
    g.depthMask(false); g.bindVertexArray(gl.empty); g.drawArrays(g.TRIANGLES, 0, 3);
    if (this.waters.length) { g.enable(g.BLEND); g.blendFunc(g.SRC_ALPHA, g.ONE_MINUS_SRC_ALPHA); gl.use('water', fr); for (const m of this.waters) gl.draw(m); g.disable(g.BLEND); }
    g.depthMask(true);
  }
}
