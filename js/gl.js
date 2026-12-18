// Thin WebGL2 layer: programs, meshes, the off-screen target and the retro output pass.
const COMMON = `#version 300 es
precision highp float;
uniform mat4 uVP; uniform vec3 uEye, uSun, uSunC, uSky, uFog, uLampP, uLampD; uniform float uFogD, uNight, uLamp, uTime;
vec3 light(vec3 c, vec3 p, vec3 n){
  float nd = max(dot(n, uSun), 0.);
  vec3 l = mix(uSky * .62 + .16, uSky * .30 + .12, uNight) * (.62 + .38 * n.y) + uSunC * nd * mix(.82, .16, uNight);
  vec3 q = p - uLampP; float ld = length(q); q /= ld;
  float cone = smoothstep(.80, .97, dot(q, uLampD)) * uLamp;
  l += vec3(1., .93, .76) * cone * 34. / (ld * 1.6 + 9.) * (.45 + .55 * max(dot(n, -q), 0.));
  return c * l;
}
vec3 fogged(vec3 c, vec3 p){ float d = distance(p, uEye) * uFogD; return mix(c, uFog, 1. - exp(-d * d)); }
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
vec3 facet(vec3 p){ vec3 n = normalize(cross(dFdx(p), dFdy(p))); return dot(n, p - uEye) > 0. ? -n : n; }
`;

const SRC = {
  terrain: [`layout(location=0) in vec3 aP; layout(location=1) in vec4 aT; layout(location=2) in vec4 aM;
out vec3 vP; out vec4 vT, vM; void main(){ vP = aP; vT = aT; vM = aM; gl_Position = uVP * vec4(aP, 1.); }`,
  `in vec3 vP; in vec4 vT, vM; out vec4 o; uniform vec3 uGA, uGB, uRock, uTrail, uRut;
void main(){
  vec3 n = facet(vP); float s = vT.x, d = vT.y, hw = vT.z, dist = distance(vP, uEye), near = 1. - smoothstep(25., 95., dist);
  float big = vn(vP.xz * .09), mid = vn(vP.xz * .7), fine = h21(floor(vP.xz * 5.)) - .5;
  vec3 c = mix(uGA, uGB, big) * (.86 + .28 * mid) * (1. + fine * .22 * near);
  float strata = vn(vec2(vP.y * .55, big * 3.));
  vec3 rock = uRock * (.74 + .42 * strata) * (1. + fine * .18 * near);
  c = mix(c, rock, smoothstep(.80, .62, n.y));
  float edge = hw + .35 + (vn(vP.xz * 1.4) - .5) * 1.5, on = 1. - smoothstep(edge - .35, edge + .35, abs(d));
  float ruts = exp(-pow((abs(d) - .95 - .25 * sin(s * .07)) / .34, 2.));
  vec3 t = mix(uTrail, uRut, ruts * .75) * (.86 + .26 * vn(vP.xz * 1.9)) * (1. + fine * .26 * near);
  t = mix(t, uTrail * 1.12, exp(-pow(d / .35, 2.)) * .25);
  vec3 mud = uRut * (.34 + .24 * vn(vP.xz * 2.4)); float pud = smoothstep(.55, .62, vn(vec2(s * .35, d * .8)));
  mud = mix(mud, uFog * .62, pud * .55); t = mix(t, mud, vM.x);
  t = mix(t, uTrail * vec3(1.14, 1.12, 1.05) * (.92 + .12 * sin(s * 2.6 + sin(d) * 2.)), vM.y * .85);
  t = mix(t, vec3(.60, .78, .90) * (.86 + .3 * vn(vec2(s * .5, d * 1.5))), vM.z * .85);
  t = mix(t, uRock * (.50 + .52 * vn(vP.xz * 2.6)) * (1. + fine * .24 * near), vT.w);
  c = mix(c, t, on);
  c = mix(c, uRut * .6, vM.w * .8);
  o = vec4(fogged(light(c, vP, n), vP), 1.);
}`],
  mesh: [`layout(location=0) in vec3 aP; layout(location=1) in vec4 aC; layout(location=2) in vec4 iA; layout(location=3) in vec4 iB;
uniform mat4 uM; out vec3 vP; out vec4 vC;
void main(){ float c = cos(iA.w), s = sin(iA.w); vec3 q = (uM * vec4(aP, 1.)).xyz * vec3(abs(iB.x));
  vP = iB.x < 0. ? q : vec3(-c * q.x + s * q.z, q.y, s * q.x + c * q.z) + iA.xyz; vC = vec4(aC.rgb * iB.yzw, aC.a); gl_Position = uVP * vec4(vP, 1.); }`,
  `in vec3 vP; in vec4 vC; out vec4 o; void main(){ if (abs(vC.a - .25) < .05 && (int(gl_FragCoord.x) + int(gl_FragCoord.y)) % 2 == 0) discard;  vec3 c = vC.a > .5 ? vC.rgb : light(vC.rgb, vP, facet(vP)); o = vec4(fogged(c, vP), 1.); }`],
  water: [`layout(location=0) in vec3 aP; out vec3 vP; void main(){ vP = aP; gl_Position = uVP * vec4(aP, 1.); }`,
  `in vec3 vP; out vec4 o; void main(){ vec2 q = vP.xz; float w = vn(q * 1.6 + vec2(uTime * 1.3, uTime * .4)) + vn(q * 3.3 - vec2(uTime, 0.)) * .5;
  float fr = pow(1. - abs(normalize(uEye - vP).y), 3.); vec3 c = mix(uFog * vec3(.22, .34, .36), uFog, fr * .8) + step(1.14, w) * .28 * (1. - uNight * .7);
  o = vec4(fogged(c, vP), .84); }`],
  sky: [`out vec2 vQ; void main(){ vQ = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2. - 1.; gl_Position = vec4(vQ, .9999, 1.); }`,
  `in vec2 vQ; out vec4 o; uniform vec3 uF, uR, uU, uTop, uMtn, uCloud; uniform vec4 uProj; uniform float uGlow;
void main(){ vec3 d = normalize(uF + uR * (vQ.x - uProj.z) * uProj.x + uU * (vQ.y - uProj.w) * uProj.y);
  float e = d.y, az = atan(d.x, d.z); vec3 c = mix(uFog, uTop, pow(clamp(e * 1.7 + .02, 0., 1.), .62));
  float sd = max(dot(d, uSun), 0.); c += uSunC * (pow(sd, 700.) * 1.5 + pow(sd, 9.) * .22) * (1. - uNight * .6);
  if (e > .02) { vec2 p = d.xz / (e + .12); float k = vn(p * 1.1 + uTime * .006) * .6 + vn(p * 2.7) * .4; c = mix(c, uCloud, smoothstep(.56, .78, k) * .6 * smoothstep(.02, .2, e)); }
  if (uNight > .5 && e > .05) { vec2 g = vec2(az * 60., e * 70.); float st = h21(floor(g)); c += step(.985, st) * .7 * step(length(fract(g) - .5), .22); }
  for (int i = 0; i < 3; i++) { float f = float(i), h = .155 - f * .05 + (vn(vec2(az * (4. + f * 3.) + f * 17. + 40., 3.)) - .5) * .17 + (vn(vec2(az * 22. + f * 9. + 90., 7.)) - .5) * .035;
    if (e < h) { float snow = smoothstep(h - .035, h - .01, e) * (.5 - f * .2); c = mix(mix(uFog, uMtn, .35 + f * .2), vec3(1.) * max(uFog.r, .2), snow * .4 * (1. - uNight)); } }
  if (uGlow > 0.) { float a = az - 0.1, cone = .30 - abs(a) * .62; if (e < cone) c = mix(c, uMtn * .5, .95); float v = exp(-pow(a / .035, 2.)) ; if (e > .25 && e < .56) c += vec3(1., .34, .08) * v * (1. - (e - .25) / .31) * (.7 + .3 * vn(vec2(az * 60., e * 30. - uTime * 2.))); if (e < .29 && e < cone) c += vec3(1., .25, .04) * smoothstep(.06, .0, abs(a - .05 * sin(e * 40.))) * .55; }
  o = vec4(c, 1.); }`],
  post: [`out vec2 vQ; void main(){ vec2 q = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); vQ = q; gl_Position = vec4(q * 2. - 1., 0., 1.); }`,
  `in vec2 vQ; out vec4 o; uniform sampler2D uTex, uDash; uniform int uMode; uniform vec2 uRes; uniform float uFade;
float bayer(ivec2 p){ int x = p.x & 3, y = p.y & 3; int m[16] = int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5); return (float(m[y * 4 + x]) + .5) / 16. - .5; }
void main(){ vec3 c = texture(uTex, vQ).rgb; c = c / (1. + max(max(c.r, max(c.g, c.b)) - 1., 0.) ); vec4 d = texture(uDash, vec2(vQ.x, 1. - vQ.y)); c = mix(c, d.rgb, d.a); c *= uFade;
  ivec2 p = ivec2(vQ * uRes); float b = bayer(p);
  if (uMode == 1) { c = floor(clamp(c + b / 13., 0., 1.) * 13. + .5) / 13.; }
  if (uMode == 2) { c = mix(vec3(dot(c, vec3(.3, .59, .11))), c, 2.1); c = clamp((c - .5) * 1.12 + .5 + b * .34, 0., 1.); float best = 9.; vec3 r = c;
    for (int i = 0; i < 16; i++) { float hi = i > 7 ? 1./3. : 0.; vec3 e = vec3(float(i >> 2 & 1), float(i >> 1 & 1), float(i & 1)) * 2./3. + hi; if (i == 6) e.g = 1./3.; vec3 q = (e - c) * vec3(.9, 1.2, .75); float k = dot(q, q); if (k < best) { best = k; r = e; } } c = r; }
  o = vec4(c, 1.); }`]
};

export class GL {
  constructor(canvas) {
    const g = this.g = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!g) throw new Error('This game needs WebGL 2, which this browser or device does not offer.');
    this.canvas = canvas; this.prog = {};
    for (const k in SRC) this.prog[k] = this.program(SRC[k][0], SRC[k][1]);
    this.fbo = g.createFramebuffer(); this.tex = g.createTexture(); this.depth = g.createRenderbuffer(); this.dash = g.createTexture(); this.empty = g.createVertexArray();
    g.bindTexture(g.TEXTURE_2D, this.dash); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, 1, 1, 0, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array(4)); this.params();
  }
  params(f) { const g = this.g; f ||= g.NEAREST; for (const p of [g.TEXTURE_MIN_FILTER, g.TEXTURE_MAG_FILTER]) g.texParameteri(g.TEXTURE_2D, p, f); for (const p of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T]) g.texParameteri(g.TEXTURE_2D, p, g.CLAMP_TO_EDGE); }
  program(vs, fs) {
    const g = this.g, p = g.createProgram();
    for (const [t, s] of [[g.VERTEX_SHADER, vs], [g.FRAGMENT_SHADER, fs]]) {
      let src = COMMON + s; if (t === g.VERTEX_SHADER) src = src.replace(/vec3 facet[^\n]*\n/, '');
      const o = g.createShader(t); g.shaderSource(o, src); g.compileShader(o);
      if (!g.getShaderParameter(o, g.COMPILE_STATUS)) throw new Error('Shader: ' + g.getShaderInfoLog(o)); g.attachShader(p, o);
    }
    g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(p));
    const u = {}; for (let i = g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i--;) { const n = g.getActiveUniform(p, i).name; u[n] = g.getUniformLocation(p, n); }
    return { p, u };
  }
  size(w, h) {
    if (w === this.w && h === this.h) return; const g = this.g; this.w = this.canvas.width = w; this.h = this.canvas.height = h;
    g.bindTexture(g.TEXTURE_2D, this.tex); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, w, h, 0, g.RGBA, g.UNSIGNED_BYTE, null); this.params();
    g.bindRenderbuffer(g.RENDERBUFFER, this.depth); g.renderbufferStorage(g.RENDERBUFFER, g.DEPTH_COMPONENT24, w, h);
    g.bindFramebuffer(g.FRAMEBUFFER, this.fbo); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, this.tex, 0); g.framebufferRenderbuffer(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.RENDERBUFFER, this.depth);
  }
  use(name, frame) {
    const g = this.g, { p, u } = this.prog[name]; g.useProgram(p);
    for (const k in frame) { const l = u[k], v = frame[k]; if (!l) continue; if (typeof v === 'number') g.uniform1f(l, v); else if (v.length === 16) g.uniformMatrix4fv(l, false, v); else if (v.length === 4) g.uniform4fv(l, v); else g.uniform3fv(l, v); }
    return u;
  }
  // attrs: [size, ...] packed floats
  mesh(data, attrs, index) {
    const g = this.g, vao = g.createVertexArray(), vb = g.createBuffer(); g.bindVertexArray(vao); g.bindBuffer(g.ARRAY_BUFFER, vb); g.bufferData(g.ARRAY_BUFFER, data, g.STATIC_DRAW);
    const st = attrs.reduce((a, b) => a + b, 0) * 4; let o = 0; attrs.forEach((n, i) => { g.enableVertexAttribArray(i); g.vertexAttribPointer(i, n, g.FLOAT, false, st, o); o += n * 4; });
    let n = data.byteLength / st; if (index) { g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, index.buf); n = index.n; }
    g.bindVertexArray(null); return { vao, vb, n, index: !!index };
  }
  index(arr) { const g = this.g, buf = g.createBuffer(); g.bindVertexArray(null); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, buf); g.bufferData(g.ELEMENT_ARRAY_BUFFER, arr, g.STATIC_DRAW); return { buf, n: arr.length }; }
  instanced(mesh) { const g = this.g; mesh.ib = g.createBuffer(); mesh.count = 0; g.bindVertexArray(mesh.vao); g.bindBuffer(g.ARRAY_BUFFER, mesh.ib); for (const [i, o] of [[2, 0], [3, 16]]) { g.enableVertexAttribArray(i); g.vertexAttribPointer(i, 4, g.FLOAT, false, 32, o); g.vertexAttribDivisor(i, 1); } g.bindVertexArray(null); return mesh; }
  fill(mesh, arr, n) { const g = this.g; g.bindBuffer(g.ARRAY_BUFFER, mesh.ib); g.bufferData(g.ARRAY_BUFFER, arr, g.DYNAMIC_DRAW); mesh.count = n; }
  draw(m) { const g = this.g; g.bindVertexArray(m.vao); if (m.ib) { if (m.count) g.drawArraysInstanced(g.TRIANGLES, 0, m.n, m.count); } else if (m.index) g.drawElements(g.TRIANGLES, m.n, g.UNSIGNED_SHORT, 0); else g.drawArrays(g.TRIANGLES, 0, m.n); }
  free(m) { this.g.deleteVertexArray(m.vao); this.g.deleteBuffer(m.vb); if (m.ib) this.g.deleteBuffer(m.ib); }
  output(mode, fade, overlay) {
    const g = this.g; g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, this.w, this.h); g.disable(g.DEPTH_TEST); g.disable(g.BLEND);
    const u = this.use('post', { uFade: fade }); g.uniform2f(u.uRes, this.w, this.h); g.uniform1i(u.uMode, mode); g.uniform1i(u.uTex, 0); g.uniform1i(u.uDash, 1);
    g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, this.dash); if (overlay) { g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, overlay); }
    g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, this.tex); g.bindVertexArray(this.empty); g.drawArrays(g.TRIANGLES, 0, 3);
  }
}
