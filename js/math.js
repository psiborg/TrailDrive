// Small shared maths: seeded random, value noise, matrices.
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);

export function rng(seed) {
  let a = seed * 2654435761 >>> 0;
  return () => {
    a = a + 0x6D2B79F5 >>> 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

export function noise2(seed) {
  const r = rng(seed), p = new Float32Array(65536);
  for (let i = 0; i < 65536; i++) p[i] = r() * 2 - 1;
  const at = (x, y) => p[(x & 255) << 8 | y & 255];
  return (x, y) => {
    const ix = Math.floor(x), iy = Math.floor(y);
    let u = x - ix, v = y - iy;
    u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
    const a = at(ix, iy), b = at(ix + 1, iy), c = at(ix, iy + 1), d = at(ix + 1, iy + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
}

// Headings: 0 looks along +z; right is -x. Body basis from yaw, pitch (nose up), roll (right side down).
export function basis(yaw, pitch, roll) {
  const sy = Math.sin(yaw), cy = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch);
  const f = [sy * cp, sp, cy * cp], r0 = [-cy, 0, sy], u0 = [-sy * sp, cp, -cy * sp];
  const sr = Math.sin(roll), cr = Math.cos(roll);
  return { f, r: r0.map((v, i) => v * cr - u0[i] * sr), u: u0.map((v, i) => v * cr + r0[i] * sr) };
}

// View-projection straight from a camera basis. ox/oy shift the picture centre in clip units.
export function viewProj(e, b, fov, aspect, near, far, ox = 0, oy = 0, flip = 1) {
  const fy = 1 / Math.tan(fov / 2), fx = fy / aspect * flip, A = (far + near) / (far - near), B = -2 * far * near / (far - near);
  const { r, u, f } = b, d = v => -(v[0] * e[0] + v[1] * e[1] + v[2] * e[2]);
  const m = new Float32Array(16);
  for (let i = 0; i < 3; i++) {
    m[i * 4] = r[i] * fx + f[i] * ox; m[i * 4 + 1] = u[i] * fy + f[i] * oy; m[i * 4 + 2] = f[i] * A; m[i * 4 + 3] = f[i];
  }
  m[12] = d(r) * fx + d(f) * ox; m[13] = d(u) * fy + d(f) * oy; m[14] = d(f) * A + B; m[15] = d(f);
  return m;
}

export function bodyMatrix(p, b, s = 1) {
  const { r, u, f } = b;
  return new Float32Array([r[0] * s, r[1] * s, r[2] * s, 0, u[0] * s, u[1] * s, u[2] * s, 0, f[0] * s, f[1] * s, f[2] * s, 0, p[0], p[1], p[2], 1]);
}
export function mul(a, b) {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
    o[c * 4 + r] = s;
  }
  return o;
}
