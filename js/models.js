// Every model is built here from tapered boxes, cones and cylinders. x = right, y = up, z = forward.
import { hex, rng } from './math.js';

class Build {
  constructor() { this.v = []; }
  tri(a, b, c, col, glow = 0) { for (const p of [a, b, c]) this.v.push(p[0], p[1], p[2], col[0], col[1], col[2], glow); }
  quad(a, b, c, d, col, glow) { this.tri(a, b, c, col, glow); this.tri(a, c, d, col, glow); return this; }
  // Box with centre x,z and base y. t = inset of the top: [side, front, back].
  box(x, y, z, w, h, l, col, t = [0, 0, 0], glow = 0) {
    const a = w / 2, b = l / 2, [i, f, k] = t, B = [[-a, 0, -b], [a, 0, -b], [a, 0, b], [-a, 0, b]], T = [[-a + i, h, -b + k], [a - i, h, -b + k], [a - i, h, b - f], [-a + i, h, b - f]];
    const m = p => [p[0] + x, p[1] + y, p[2] + z], q = [...B, ...T].map(m);
    for (const f4 of [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]) this.quad(...f4.map(n => q[n]), col, glow); return this;
  }
  cone(x, y, z, r0, r1, h, n, col, ph = 0) {
    for (let i = 0; i < n; i++) { const a = ph + i / n * 6.2832, b = ph + (i + 1) / n * 6.2832, P = (r, q, yy) => [x + Math.cos(q) * r, y + yy, z + Math.sin(q) * r];
      if (r1 > 0) this.quad(P(r0, a, 0), P(r0, b, 0), P(r1, b, h), P(r1, a, h), col); else this.tri(P(r0, a, 0), P(r0, b, 0), [x, y + h, z], col);
      if (r1 > 0) this.tri(P(r1, a, h), P(r1, b, h), [x, y + h, z], col); } return this;
  }
  // Cylinder along x, used for wheels.
  wheel(x, y, z, r, w, tyre, rim) {
    const n = 14, P = (a, rr, xx) => [x + xx, y + Math.cos(a) * rr, z + Math.sin(a) * rr];
    for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832, k = i % 2 ? 1 : .955, c = i % 2 ? tyre : tyre.map(v => v * .7);
      this.quad(P(a, r * k, -w / 2), P(b, r * k, -w / 2), P(b, r * k, w / 2), P(a, r * k, w / 2), c);
      for (const s of [-1, 1]) { this.quad(P(a, r * k, s * w / 2), P(b, r * k, s * w / 2), P(b, r * .58, s * w * .46), P(a, r * .58, s * w * .46), tyre); this.tri(P(a, r * .58, s * w * .44), P(b, r * .58, s * w * .44), [x + s * w * .3, y, z], i % 3 ? rim : rim.map(v => v * .5)); } } return this;
  }
  bar(a, b, t, col) { const d = b.map((v, i) => v - a[i]), L = Math.hypot(...d), s = Math.abs(d[1]) > L * .8 ? [t, 0, 0] : [0, t, 0], o = Math.abs(d[0]) > L * .6 ? [0, 0, t] : Math.abs(d[1]) > L * .8 ? [0, 0, t] : [t, 0, 0];
    const c = (p, i, j) => p.map((v, k) => v + s[k] * i / 2 + o[k] * j / 2), Q = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let i = 0; i < 4; i++) { const [p, q] = [Q[i], Q[(i + 1) % 4]]; this.quad(c(a, ...p), c(a, ...q), c(b, ...q), c(b, ...p), col); } return this; }
  get data() { return new Float32Array(this.v); }
}

const dk = (c, k) => c.map(v => v * k), BLK = [.09, .09, .1], GRY = [.32, .33, .34], GLS = [.16, .23, .28], LAMP = [1, .96, .82], RED = [.85, .07, .05], AMB = [1, .55, .08], TYRE = [.13, .13, .135], STEEL = [.62, .63, .62];

const RIGS = {
  badlander(b, p) {
    const d = dk(p, .72);
    b.box(0, .42, 0, 1.1, .16, 3.3, BLK).box(0, .55, -.35, 1.5, .5, 2.1, p, [.04, 0, .05]);
    b.box(0, .6, 1.15, 1.16, .5, 1.25, p, [.1, .12, 0]).box(0, 1.1, 1.1, .5, .05, .95, d, [.06, .1, 0]);
    for (const s of [-1, 1]) { b.box(s * .72, .86, 1.22, .34, .12, 1.15, BLK, [.04, .22, .16]).box(s * .78, .84, -1.12, .24, .12, 1.0, BLK, [.03, .15, .2]); b.box(s * .42, .88, 1.76, .24, .09, .06, LAMP, [0, 0, 0], 1).box(s * .7, .72, -1.42, .1, .18, .05, RED, [0, 0, 0], 1).box(s * .9, 1.12, .42, .16, .14, .07, BLK); }
    b.box(0, .68, 1.77, .7, .14, .04, BLK).box(0, .45, 1.92, 1.5, .16, .16, GRY, [.12, 0, 0]).box(0, .46, -1.52, 1.4, .14, .14, GRY).box(0, .44, 2.0, .34, .14, .16, STEEL);
    for (const s of [-.68, .68]) { b.bar([s, 1.02, .6], [s * .96, 1.66, .3], .07, d); b.bar([s * .96, 1.66, .3], [s * .96, 1.7, -.62], .07, BLK); b.bar([s * .96, 1.7, -.62], [s, .98, -.72], .07, BLK); b.bar([s * .96, 1.7, -.62], [s, 1.0, -1.35], .07, BLK); }
    b.bar([-.66, 1.66, .3], [.66, 1.66, .3], .08, d).bar([-.66, 1.7, -.62], [.66, 1.7, -.62], .07, BLK).bar([-.68, 1.04, .6], [.68, 1.04, .6], .07, d);
    for (const s of [-.36, .36]) b.box(s, 1.0, -.35, .46, .48, .16, [.36, .27, .18], [.05, 0, 0]);
    b.box(0, 1.0, .5, 1.34, .16, .18, BLK); for (let i = -2; i < 3; i++) b.box(i * .22, 1.74, .3, .17, .13, .07, AMB, [0, 0, 0], 1);
    b.v.push(...turned(.0, .98, -1.62, .41, .24));
  },
  colossus(b, p) {
    const d = dk(p, .74);
    b.box(0, .5, 0, 1.3, .2, 4.2, BLK).box(0, .66, -.1, 2.06, .56, 4.2, p, [.07, .1, .06]).box(0, 1.2, 1.35, 1.8, .16, 1.35, p, [.16, .3, 0]);
    b.box(0, 1.22, -.55, 1.92, .58, 2.6, GLS, [.2, .42, .12]).box(0, 1.79, -.7, 1.56, .07, 2.1, d, [.04, .06, .06]).box(0, 1.22, -1.7, 1.94, .3, .5, p, [.06, 0, .1]);
    for (const s of [-1, 1]) { b.box(s * 1.0, .98, 1.5, .3, .14, 1.3, BLK, [.04, .25, .25]).box(s * 1.0, .98, -1.5, .3, .14, 1.3, BLK, [.04, .25, .25]); b.box(s * .84, .94, 1.99, .22, .2, .05, LAMP, [0, 0, 0], 1).box(s * .92, .86, -2.19, .12, .26, .05, RED, [0, 0, 0], 1).box(s * 1.12, 1.3, .5, .24, .24, .09, BLK); b.bar([s * .97, 1.22, .42], [s * .79, 1.8, .1], .08, p); b.bar([s * .99, 1.24, -.55], [s * .78, 1.82, -.55], .09, p); b.bar([s * .7, 1.95, .2], [s * .7, 1.95, -1.7], .05, BLK); }
    b.box(0, .78, 2.0, 1.3, .36, .06, BLK); for (const y of [.84, .96, 1.07]) b.box(0, y, 2.03, 1.24, .04, .04, GRY);
    b.box(0, .5, 2.18, 2.0, .24, .22, GRY, [.2, 0, 0]).box(0, .52, -2.24, 1.9, .2, .16, GRY); for (const z of [.2, -.75, -1.7]) b.bar([-.72, 1.95, z], [.72, 1.95, z], .05, BLK);
    b.box(-.3, 1.97, -1.1, .62, .2, .8, [.3, .33, .24], [.05, .05, .05]).box(.4, 1.97, -1.2, .34, .3, .5, [.62, .2, .12], [.02, .02, .02]); b.box(0, 1.9, .32, 1.3, .13, .09, BLK); for (let i = -3; i < 4; i++) b.box(i * .17, 1.925, .37, .12, .08, .03, LAMP, [0, 0, 0], 1);
  },
  regent(b, p) {
    const d = dk(p, .7), top = p[0] + p[1] + p[2] > 1.8 ? [.12, .12, .13] : [.86, .84, .78];
    b.box(0, .42, 0, 1.2, .16, 4.1, BLK).box(0, .52, 0, 1.9, .28, 4.5, p, [-.02, .02, .02]).box(0, .8, 0, 1.94, .24, 4.46, p, [.06, .14, .1]).box(0, 1.03, 1.45, 1.74, .1, 1.4, p, [.14, .34, 0]);
    b.box(0, 1.03, -.62, 1.8, .56, 2.9, GLS, [.17, .72, .34]).box(0, 1.585, -.83, 1.46, .07, 1.85, top, [.06, .1, .1]);
    for (const s of [-1, 1]) { b.box(s * .62, .86, 2.2, .46, .07, .06, LAMP, [0, 0, 0], 1).box(s * .7, .84, -2.21, .4, .06, .05, RED, [0, 0, 0], 1).box(s * 1.02, 1.1, .5, .2, .14, .12, p); b.box(s * .96, .46, 0, .16, .07, 2.2, STEEL); b.bar([s * .88, 1.04, -.2], [s * .73, 1.6, -.5], .06, BLK); b.bar([s * .88, 1.04, -1.15], [s * .73, 1.6, -1.15], .07, p); b.box(s * .9, .74, 1.45, .14, .1, 1.02, d, [.02, .22, .22]).box(s * .9, .74, -1.45, .14, .1, 1.02, d, [.02, .22, .22]); b.bar([s * .7, 1.68, 0], [s * .7, 1.68, -1.65], .04, STEEL); }
    b.box(0, .6, 2.23, 1.1, .2, .05, BLK, [.06, 0, 0]).box(0, .42, 2.22, 1.5, .1, .12, STEEL).box(0, .42, -2.22, 1.5, .1, .1, STEEL).box(0, 1.6, -1.74, 1.4, .05, .22, d);
  }
};
function turned(x, y, z, r, w) { const b = new Build().wheel(0, 0, 0, r, w, TYRE, STEEL), o = []; for (let i = 0; i < b.v.length; i += 7) { const v = b.v; o.push(x + v[i + 2], y + v[i + 1], z + v[i], v[i + 3], v[i + 4], v[i + 5], v[i + 6]); } return o; }

export function rigMesh(id, color) { const b = new Build(); RIGS[id](b, hex(color)); return b.data; }
export function wheelMesh(r, w) { return new Build().wheel(0, 0, 0, r, w, TYRE, STEEL).data; }

const G = (r, g, b) => [r, g, b];
export function propMeshes() {
  const M = {}, mk = (k, f) => { const b = new Build(); f(b); M[k] = b.data; };
  const pine = (a, b2, snow) => b => { b.cone(0, -.4, 0, .2, .14, 1.8, 5, G(.30, .21, .14)); [[1.7, 1.1, 2.6], [1.35, 2.5, 2.4], [.95, 3.9, 2.4]].forEach(([r, y, h], i) => { b.cone(0, y, 0, r, 0, h, 7, i % 2 ? a : b2, i * .4); if (snow) b.cone(0, y + h * .34, 0, r * .72, 0, h * .7, 7, G(.95, .97, 1), i * .4); }); };
  mk('pine', pine(G(.16, .33, .17), G(.13, .28, .15))); mk('snowpine', pine(G(.17, .30, .24), G(.14, .26, .21), 1));
  mk('bush', b => { const r = rng(4); for (let i = 0; i < 6; i++) b.cone(r() * 1 - .5, -.1, r() * 1 - .5, .34, 0, .5 + r() * .5, 5, G(.28 + r() * .12, .38 + r() * .1, .16), r() * 6); });
  mk('rock', b => { const r = rng(9), n = 7, P = [0, 1, 2].map(l => Array.from({ length: n }, (_, i) => { const a = i / n * 6.2832 + l * .3, q = [1.0, .92, .5][l] * (.82 + r() * .3); return [Math.cos(a) * q, [-.5, .42, .95][l] * (.9 + r() * .2), Math.sin(a) * q]; })), c = G(1, 1, 1);
    for (let l = 0; l < 2; l++) for (let i = 0; i < n; i++) b.quad(P[l][i], P[l][(i + 1) % n], P[l + 1][(i + 1) % n], P[l + 1][i], c.map(v => v * (.86 + r() * .2))); for (let i = 0; i < n; i++) b.tri(P[2][i], P[2][(i + 1) % n], [0, 1.05, 0], c); });
  mk('cactus', b => { const g = G(.32, .46, .24); b.cone(0, -.3, 0, .26, .2, 3.4, 7, g).box(.5, 1.2, 0, .8, .26, .28, g).cone(.85, 1.2, 0, .18, .13, 1.3, 6, g).box(-.42, 1.7, 0, .6, .24, .26, g).cone(-.68, 1.7, 0, .16, .12, .9, 6, g); });
  mk('jungle', b => { b.cone(0, -.5, 0, .28, .14, 5.2, 6, G(.34, .28, .2), .2); for (let i = 0; i < 9; i++) { const a = i * .698, x = Math.cos(a), z = Math.sin(a), y = 4.5 + (i % 3) * .25, c = i % 2 ? G(.17, .38, .16) : G(.22, .44, .18), w = .5; b.quad([0, y, 0], [x * 1.4 - z * w, y + .5, z * 1.4 + x * w], [x * 2.9, y - .9, z * 2.9], [x * 1.4 + z * w, y + .5, z * 1.4 - x * w], c); } });
  mk('stump', b => { b.cone(0, -.4, 0, .3, .12, 3.6, 5, G(.10, .085, .09)).bar([0, 1.7, 0], [.9, 2.7, .2], .12, G(.1, .085, .09)).bar([0, 2.3, 0], [-.7, 3.1, -.3], .1, G(.1, .085, .09)); });
  mk('cone', b => b.box(0, 0, 0, .42, .05, .42, G(.12, .12, .12)).cone(0, .05, 0, .16, .10, .28, 8, G(1, .36, .08)).cone(0, .33, 0, .10, .075, .14, 8, G(.96, .95, .9)).cone(0, .47, 0, .075, .03, .24, 8, G(1, .36, .08)));
  for (const [k, c] of [['flagA', G(.25, .62, .3)], ['flagB', G(.93, .92, .88)]]) mk(k, b => b.box(0, -.3, 0, .07, 2.7, .07, G(.85, .85, .82)).box(0, 1.7, 0, .9, .6, .03, c));
  mk('post', b => { b.box(0, -.3, 0, .11, 1.25, .11, G(.8, .77, .68)).box(0, .74, 0, .13, .14, .13, G(1, .45, .08), [0, 0, 0], 1); });
  mk('sign', b => { b.box(0, -.3, 0, .1, 2.1, .1, G(.4, .4, .4)); const c = G(.97, .75, .1), k = G(.08, .08, .08); b.quad([0, 1.1, -.07], [.62, 1.72, -.07], [0, 2.34, -.07], [-.62, 1.72, -.07], c).box(0, 1.62, -.11, .12, .42, .03, k).box(0, 1.42, -.11, .12, .12, .03, k); });
  mk('gate', b => { const w = 5.9, c = G(.36, .25, .16); for (const s of [-1, 1]) b.box(s * w, -.6, 0, .42, 5.6, .42, c); b.box(0, 4.5, 0, w * 2 + 1, .4, .4, c).box(0, 3.35, 0, w * 2 - .6, .95, .12, G(.93, .9, .82)); for (let i = 0; i < 22; i++) for (let j = 0; j < 2; j++) if ((i + j) % 2) b.box(-w + .57 + i * .505, 3.4 + j * .42, 0, .5, .42, .16, G(.08, .08, .08)); });
  mk('puff', b => b.box(0, -.5, 0, 1, 1, 1, G(1, 1, 1), [.25, .25, .25], .25));
  mk('shadow', b => { const P = [[-.8, -1], [.8, -1], [1, -.8], [1, .8], [.8, 1], [-.8, 1], [-1, .8], [-1, -.8]]; P.forEach((p, i) => { const q = P[(i + 1) % 8]; b.tri([0, 0, 0], [p[0], 0, p[1]], [q[0], 0, q[1]], G(.05, .045, .04), .25); }); }); // glow .25 = stippled
  const four = (b, t, L, r) => { for (const s of [-1, 1]) for (const z of [L, -L]) b.wheel(s * t, r, z, r, .28, TYRE, GRY); };
  mk('pickup', b => { const p = G(1, 1, 1); b.box(0, .5, 0, 1.84, .5, 4.6, p, [.05, .06, .04]).box(0, 1.0, .25, 1.7, .62, 1.7, GLS, [.16, .5, .12]).box(0, 1.6, .14, 1.4, .06, 1.1, p).box(0, 1.0, -1.45, 1.6, .14, 1.5, BLK); for (const s of [-1, 1]) b.box(s * .66, .72, 2.29, .34, .16, .05, LAMP, [0, 0, 0], 1).box(s * .74, .72, -2.3, .18, .2, .04, RED, [0, 0, 0], 1); b.box(0, .4, 2.3, 1.8, .18, .14, GRY); four(b, .8, 1.45, .42); });
  mk('truck', b => { const p = G(1, 1, 1); b.box(0, .6, 0, 1.2, .25, 7, BLK).box(0, .8, 2.4, 2.1, 1.5, 1.7, p, [.1, .3, .05]).box(0, 1.55, 2.62, 1.92, .6, 1.5, GLS, [.04, .16, .1]).box(0, 2.28, 2.25, 1.9, .08, 1.2, p); for (const [x, y] of [[-.66, 1], [0, 1], [.66, 1], [-.33, 1.58], [.33, 1.58]]) b.v.push(...log(x, y + .12, -1.2)); for (const s of [-1, 1]) b.box(s * .78, .85, 3.27, .3, .2, .05, LAMP, [0, 0, 0], 1).bar([s * 1.04, .8, -2.4], [s * 1.04, 2.2, -2.4], .1, GRY).bar([s * 1.04, .8, .4], [s * 1.04, 2.2, .4], .1, GRY).box(s * .9, .7, -3.5, .2, .16, .05, RED, [0, 0, 0], 1); b.box(0, .5, 3.3, 2.1, .25, .16, GRY); four(b, .92, 2.3, .5); for (const s of [-1, 1]) b.wheel(s * .92, .5, -1.2, .5, .32, TYRE, GRY); });
  mk('ranger', b => { const p = G(.93, .93, .9), g = G(.12, .36, .2); b.box(0, .5, 0, 1.86, .52, 4.5, p, [.05, .06, .05]).box(0, .62, 0, 1.9, .16, 4.1, g).box(0, 1.02, -.4, 1.74, .64, 2.7, GLS, [.16, .5, .2]).box(0, 1.65, -.52, 1.42, .06, 2.0, p); for (const s of [-1, 1]) b.box(s * .66, .74, 2.24, .34, .16, .05, LAMP, [0, 0, 0], 1).box(s * .74, .74, -2.25, .18, .2, .04, RED, [0, 0, 0], 1); b.box(0, .4, 2.25, 1.8, .2, .16, BLK); four(b, .8, 1.4, .43); });
  mk('beaconA', b => b.box(-.36, 1.71, -.3, .6, .17, .22, G(1, .12, .08), [.03, .03, .03], 1)); mk('beaconB', b => b.box(.36, 1.71, -.3, .6, .17, .22, G(.15, .35, 1), [.03, .03, .03], 1));
  return M;
}
function log(x, y, z) { const b = new Build(), n = 7, r = .31; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, c = (i + 1) / n * 6.2832, P = (q, zz) => [x + Math.cos(q) * r, y + Math.sin(q) * r, z + zz]; b.quad(P(a, -2.2), P(c, -2.2), P(c, 2.2), P(a, 2.2), [.36, .25, .17]); for (const s of [-2.2, 2.2]) b.tri(P(a, s), P(c, s), [x, y, z + s], [.74, .58, .38]); } return b.v; }
