// Streams square chunks of ground around the camera, finer up close.
import { smooth } from './math.js';
const SIZE = 32, VIEW = 400, LODS = [[.5, 0], [1, 46], [2, 110], [4, 210], [8, 1e9]];
const indexCache = new WeakMap();

export class Terrain {
  constructor(gl, track) { this.gl = gl; this.track = track; this.map = new Map(); this.want = []; this.key = ''; if (!indexCache.has(gl)) indexCache.set(gl, {}); this.ix = indexCache.get(gl); }

  index(n) {
    return this.ix[n] ||= (() => { const a = []; for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const p = j * n + i; a.push(p, p + 1, p + n, p + 1, p + n + 1, p + n); } return this.gl.index(new Uint16Array(a)); })();
  }

  build(cx, cz, lod) {
    const cell = LODS[lod][0], n = SIZE / cell + 3, v = new Float32Array(n * n * 11), T = this.track, o = {}; let k = 0, lo = 1e9, hi = -1e9;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const ci = Math.min(Math.max(i - 1, 0), n - 3), cj = Math.min(Math.max(j - 1, 0), n - 3), skirt = ci !== i - 1 || cj !== j - 1;
      const x = cx * SIZE + ci * cell, z = cz * SIZE + cj * cell, h = T.height(x, z, o), s = o.s;
      lo = Math.min(lo, h); hi = Math.max(hi, h);
      const fd = T.at(T.ford, s);
      v[k] = x; v[k + 1] = h - (skirt ? .4 + cell * .7 : 0); v[k + 2] = z; v[k + 3] = s; v[k + 4] = o.d; v[k + 5] = o.hw; v[k + 6] = T.rock(s, o.d, o.hw);
      v[k + 7] = T.at(T.mud, s); v[k + 8] = T.at(T.sand, s); v[k + 9] = T.at(T.ice, s); v[k + 10] = fd; k += 11;
    }
    const m = this.gl.mesh(v, [3, 4, 4], this.index(n)); m.c = [(cx + .5) * SIZE, (lo + hi) / 2, (cz + .5) * SIZE]; m.r = Math.hypot(SIZE * .71, (hi - lo) / 2 + 3); return m;
  }

  // Build what is missing, nearest first, within a time budget in ms.
  update(x, z, budget) {
    const kx = Math.floor(x / 16), kz = Math.floor(z / 16), key = kx + ',' + kz;
    if (key !== this.key) {
      this.key = key; this.want = []; const c0 = Math.floor(x / SIZE), c1 = Math.floor(z / SIZE), R = Math.ceil(VIEW / SIZE), o = {};
      for (let j = -5; j <= R; j++) for (let i = -R; i <= R; i++) {
        const cx = c0 + i, cz = c1 + j, mx = (cx + .5) * SIZE, mz = (cz + .5) * SIZE, d = Math.hypot(mx - x, mz - z); if (d > VIEW) continue;
        const id = cx + ',' + cz; let e = this.map.get(id);
        if (!e) { if (d > 60 && Math.abs(this.track.nearest(mx, mz, o).d) > 215) continue; this.map.set(id, e = { cx, cz, lod: -1, m: null }); }
        // Training rocks need half-metre detail right around the rig.
        e.d = d; let l = this.track.st.stations && d < 34 ? 0 : 1; while (l && Math.max(0, d - SIZE * .7) > LODS[l][1]) l++; e.need = l; if (e.lod !== l) this.want.push(e);
      }
      this.want.sort((a, b) => a.d - b.d);
      for (const [id, e] of this.map) if (Math.hypot((e.cx + .5) * SIZE - x, (e.cz + .5) * SIZE - z) > VIEW + 70) { if (e.m) this.gl.free(e.m); this.map.delete(id); e.dead = true; }
    }
    const t = performance.now();
    while (this.want.length && performance.now() - t < budget) { const e = this.want.shift(); if (e.dead || e.lod === e.need) continue; const m = this.build(e.cx, e.cz, e.need); if (e.m) this.gl.free(e.m); e.m = m; e.lod = e.need; }
    return this.want.length;
  }

  draw(vp, far) {
    for (const { m } of this.map.values()) if (m) {
      const [x, y, z] = m.c, w = vp[3] * x + vp[7] * y + vp[11] * z + vp[15]; if (w < -m.r || w > far + m.r) continue;
      let out = false; for (const r of [0, 1]) { const q = vp[r] * x + vp[r + 4] * y + vp[r + 8] * z + vp[r + 12], a = Math.hypot(vp[r], vp[r + 4], vp[r + 8]) + 1; if (Math.abs(q) > w + m.r * a) out = true; }
      if (!out) this.gl.draw(m);
    }
  }
  clear() { for (const e of this.map.values()) if (e.m) this.gl.free(e.m); this.map.clear(); }
}
