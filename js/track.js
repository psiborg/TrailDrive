// The trail: a centre line plus a height function for all the ground around it.
// Coordinates: s = metres along the trail, d = metres right of centre.
import { clamp, lerp, smooth, rng, noise2 } from './math.js';

const STEP = 2, PRE = 160, POST = 420;
const FEATURES = { whoops: [32, 56], rocks: [26, 44], crest: [26, 30], mud: [30, 55], ford: [16, 24], sand: [45, 80], ice: [40, 75] };

export class Track {
  constructor(st) {
    this.st = st;
    const R = rng(st.seed), n = this.n = Math.ceil((st.length + PRE + POST) / STEP);
    this.noise = noise2(st.seed + 500);
    const A = () => new Float32Array(n);
    Object.assign(this, { px: A(), pz: A(), py: A(), th: A(), side: A(), hw: A(), whoops: A(), rocks: A(), mud: A(), ford: A(), sand: A(), ice: A(), crest: A() });
    this.length = st.length;
    this.placeFeatures(R);

    // Side profile: + means rock wall on the right and a drop on the left.
    let s = -PRE, sign = R() < .5 ? -1 : 1;
    while (s < st.length + POST) {
      const len = 160 + R() * 220, open = R() < .22 ? .25 : 1;
      for (let i = this.ix(s); i < Math.min(n, this.ix(s + len)); i++) this.side[i] = sign * open;
      s += len; sign = -sign;
    }
    this.blur(this.side, 12);
    // Camps at both ends sit on open ground.
    for (let i = 0; i < n; i++) {
      const q = i * STEP - PRE;
      this.side[i] *= lerp(.25, 1, smooth(20, 90, q)) * lerp(1, .25, smooth(st.length - 70, st.length, q));
    }

    const ph = [0, 1, 2, 3, 4, 5].map(() => R() * 6.28);
    let x = 0, z = 0, y = 60, w = 0; // w advances slowly near jumps, so take-offs and landings are straight
    for (let i = 0; i < n; i++) {
      const q = i * STEP - PRE, go = smooth(10, 90, q) * (1 - smooth(st.length - 60, st.length + 10, q) * .8);
      w += STEP * (1 - .88 * Math.min(1, this.near(this.crest, i - 8, 22)));
      const th = go * st.twist * (.62 * Math.sin(w / 95 + ph[0]) + .42 * Math.sin(w / 47 + ph[1]) + .2 * Math.sin(w / 24 + ph[2]));
      const flat = 1 - Math.max(this.ford[i], this.near(this.ford, i, 8));
      const slick = (1 - .8 * this.near(this.ice, i, 4)) * (1 - .6 * this.near(this.mud, i, 4)); // never strand anyone on a slippery climb
      const g = go * flat * slick * (st.climb + st.grade * (1.1 * Math.sin(q / 80 + ph[3]) + .7 * Math.sin(q / 37 + ph[4])));
      this.th[i] = th; this.px[i] = x; this.pz[i] = z; this.py[i] = y;
      this.hw[i] = st.width + .5 * Math.sin(q / 60 + ph[5]);
      x += Math.sin(th) * STEP; z += Math.cos(th) * STEP; y += g * STEP;
    }
    for (let i = 0; i < n; i++) this.py[i] += this.crest[i];
    this.zi = new Int32Array(Math.ceil((z + 8) / 4) + 2);
    for (let k = 0, i = 0; k < this.zi.length; k++) { while (i < n - 1 && this.pz[i] < k * 4) i++; this.zi[k] = i; }
    for (const f of this.features) if (f.type === 'ford') f.level = this.at(this.py, f.s) - .12;
  }

  ix(s) { return clamp(Math.round((s + PRE) / STEP), 0, this.n); }
  near(a, i, k) { let m = 0; for (let j = Math.max(0, i - k); j < Math.min(this.n, i + k); j++) m = Math.max(m, a[j]); return m; }
  blur(a, k) { const c = a.slice(); for (let i = 0; i < this.n; i++) { let t = 0; for (let j = -k; j <= k; j++) t += c[clamp(i + j, 0, this.n - 1)]; a[i] = t / (2 * k + 1); } }
  at(a, s) { const f = clamp((s + PRE) / STEP, 0, this.n - 1.001), i = f | 0; return a[i] + (a[i + 1] - a[i]) * (f - i); }

  placeFeatures(R) {
    const bag = []; this.features = [];
    for (const [t, c] of Object.entries(this.st.feat)) for (let i = 0; i < c; i++) bag.push(t);
    for (let i = bag.length; --i > 0;) { const j = R() * (i + 1) | 0;[bag[i], bag[j]] = [bag[j], bag[i]]; }
    const gap = (this.length - 260) / bag.length;
    bag.forEach((type, k) => {
      const [a, b] = FEATURES[type], len = a + R() * (b - a), s = 150 + gap * k + R() * Math.max(0, gap - len - 20) + len / 2;
      this.features.push({ type, s, len });
      for (let i = this.ix(s - len); i < this.ix(s + len); i++) {
        const q = Math.abs(i * STEP - PRE - s) / (len / 2);
        const m = type === 'crest' ? (q < 1 ? 1.5 * (.5 + .5 * Math.cos(q * Math.PI)) : 0) : 1 - smooth(.72, 1, q);
        this[type][i] = Math.max(this[type][i], m);
      }
    });
  }

  // Nearest trail point. A hint (previous s) makes it cheap for vehicles.
  nearest(x, z, out, hint) {
    const { px, pz, n } = this; let b = 0, bd = 1e12;
    const scan = (a, c, st) => { for (let i = Math.max(0, a); i < Math.min(n, c); i += st) { const u = px[i] - x, v = pz[i] - z, q = u * u + v * v; if (q < bd) { bd = q; b = i; } } };
    if (hint !== undefined) { const h = Math.round((hint + PRE) / STEP); scan(h - 7, h + 8, 1); }
    else { const c = this.zi[clamp(z / 4 | 0, 0, this.zi.length - 1)]; scan(c - 88, c + 89, 4); const m = b; scan(m - 4, m + 5, 1); }
    const th = this.th[b], sx = Math.sin(th), cx = Math.cos(th), u = x - px[b], v = z - pz[b];
    out.s = b * STEP - PRE + clamp(u * sx + v * cx, b === 0 ? -1e3 : -STEP, STEP);
    const t2 = this.at(this.th, out.s), i = clamp((out.s + PRE) / STEP, 0, n - 1.001), k = i | 0, f = i - k;
    const cx0 = lerp(px[k], px[k + 1], f), cz0 = lerp(pz[k], pz[k + 1], f);
    out.d = -(x - cx0) * Math.cos(t2) + (z - cz0) * Math.sin(t2);
    const far = Math.hypot(x - cx0, z - cz0); if (far > 12) out.d = Math.sign(out.d || 1) * far;
    return out;
  }

  point(s, d = 0) {
    const th = this.at(this.th, s);
    return { x: this.at(this.px, s) - Math.cos(th) * d, z: this.at(this.pz, s) + Math.sin(th) * d, th };
  }

  height(x, z, o, hint) {
    this.nearest(x, z, o, hint);
    const { st, noise } = this, { s, d } = o, a = Math.abs(d), hw = this.at(this.hw, s), e = Math.max(0, a - hw - 1.5);
    const ford = this.at(this.ford, s) * (1 - smooth(13, 28, a)), k = this.at(this.side, s) * Math.sign(d) * (1 - ford);
    let h = this.at(this.py, s);
    const on = 1 - smooth(hw, hw + 4, a);
    if (e > 0) {
      const w = 1 + .45 * noise(s * .045, d > 0 ? 3 : 9), crag = 1 + .3 * noise(x * .13, z * .13);
      if (k > 0) h += k * st.wall * w * crag * (1 - Math.exp(-e / 10));
      else h += k * st.drop * w * (1 - Math.exp(-e / 17));
      const hills = noise(x * .012, z * .012) + .5 * noise(x * .03, z * .03) + .22 * noise(x * .08, z * .08);
      h += hills * st.hills * smooth(2, 46, e) + noise(x * .35, z * .35) * .45 * smooth(.5, 4, e);
    }
    h += noise(x * .42, z * .42) * .045 + noise(x * .16, z * .16) * .1;
    if (on > 0) {
      h += on * (this.at(this.whoops, s) * .26 * Math.sin(s * .86) + this.at(this.rocks, s) * .17 * (noise(x * .7, z * .7) + noise(x * 1.1 + 40, z * 1.1)) - this.at(this.mud, s) * .22);
    }
    if (ford > 0) h = lerp(h, this.at(this.py, s) - .78 + .12 * noise(x * .3, z * .3), ford);
    o.h = h; o.hw = hw; o.k = k;
    return h;
  }

  // Grip and drag under a wheel.
  surface(s, d, o) {
    const on = 1 - smooth(this.at(this.hw, s), this.at(this.hw, s) + 2.5, Math.abs(d));
    const mud = this.at(this.mud, s) * on, sand = this.at(this.sand, s) * on, ice = this.at(this.ice, s) * on;
    let mu = lerp(this.st.mu * .86, this.st.mu, on), roll = lerp(.075, .022, on);
    mu = lerp(mu, .40, mud); mu = lerp(mu, .50, sand); mu = lerp(mu, .20, ice);
    roll += mud * .24 + sand * .13;
    o.mu = mu; o.roll = roll; o.kind = mud > .4 ? 'mud' : ice > .4 ? 'ice' : sand > .4 ? 'sand' : on < .4 ? 'rough' : 'trail';
    return o;
  }
  water(s) { for (const f of this.features) if (f.type === 'ford' && Math.abs(s - f.s) < f.len * .5) return f.level; return -1e9; }
}
