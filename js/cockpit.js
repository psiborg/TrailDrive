// The 2D layer: dashboard, wheel, gauges, cracked glass, mud on the windscreen, rain and snow.
import { clamp, rng, hex, lerp } from './math.js';
const css = (c, k = 1) => `rgb(${c.map(v => clamp(v * k, 0, 1) * 255 | 0).join()})`, TAU = Math.PI * 2, FONT = '"Barlow Condensed","Arial Narrow",sans-serif';

export class Cockpit {
  constructor() { this.cv = document.createElement('canvas'); this.x = this.cv.getContext('2d'); this.base = document.createElement('canvas'); this.splats = []; this.wipe = -1; this.drops = Array.from({ length: 70 }, () => [Math.random(), Math.random(), .4 + Math.random()]); }
  size(w, h) { if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = this.base.width = w; this.cv.height = this.base.height = h; this.key = ''; } this.W = w; this.H = h; this.u = Math.min(h, w); this.top = h - this.u * .37; }
  mirror() { const { W, u } = this, w = u * .34, h = u * .088; return [W / 2 - w / 2, u * .035, w, h]; }
  reset() { this.splats = []; this.wipe = -1; }
  wiper() { if (this.wipe < 0) this.wipe = 0; }
  splat(col, n) { for (let i = 0; i < n && this.splats.length < 90; i++) this.splats.push({ x: .06 + Math.random() * .88, y: Math.random() * .95, r: .004 + Math.random() ** 2 * .02, c: col, k: Math.random() * 6 }); }

  face(g, x, y, r, max, step, red, label, lit) {
    g.fillStyle = '#0c0d0c'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.lineWidth = r * .07; g.strokeStyle = '#6d6d66'; g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `600 ${r * .25}px ${FONT}`;
    for (let v = 0; v <= max + .01; v += step / 2) { const a = 2.36 + v / max * 4.71, big = Math.abs(v / step - Math.round(v / step)) < .01, c = Math.cos(a), s = Math.sin(a); g.strokeStyle = red && v >= red ? '#ff4326' : lit; g.lineWidth = r * (big ? .05 : .03); g.beginPath(); g.moveTo(x + c * r * .9, y + s * r * .9); g.lineTo(x + c * r * (big ? .75 : .82), y + s * r * (big ? .75 : .82)); g.stroke(); if (big) { g.fillStyle = lit; g.fillText(Math.round(v), x + c * r * .56, y + s * r * .56); } }
    g.fillStyle = lit; g.font = `500 ${r * .19}px ${FONT}`; g.fillText(label, x, y + r * .72);
  }

  paint(spec, color, mph, night) { // static artwork, redrawn only when the size, rig or paint changes
    const key = [spec.id, color, this.W, this.H, mph, night].join(); if (key === this.key) return; this.key = key;
    const g = this.base.getContext('2d'), { W, H, u, top } = this, D = spec.dash, b = hex(D.base), p = hex(color).map(v => v * (1 - night * .62)), cx = W / 2; g.clearRect(0, 0, W, H);
    const poly = (pts, f) => { g.fillStyle = f; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill(); };
    // Bonnet
    const hw = { badlander: .40, colossus: .66, regent: .52 }[spec.id] * u, hh = { badlander: .085, colossus: .06, regent: .07 }[spec.id] * u;
    poly([[cx - hw * 1.1, top + 4], [cx - hw * .82, top - hh], [cx + hw * .82, top - hh], [cx + hw * 1.1, top + 4]], css(p)); poly([[cx - hw * .82, top - hh], [cx - hw * .78, top - hh * 1.16], [cx + hw * .78, top - hh * 1.16], [cx + hw * .82, top - hh]], css(p, 1.28));
    if (spec.id === 'colossus') { poly([[cx - hw * .42, top + 2], [cx - hw * .34, top - hh * .8], [cx + hw * .34, top - hh * .8], [cx + hw * .42, top + 2]], css(p, .72)); for (const s of [-1, 1]) poly([[cx + s * hw * .86, top], [cx + s * hw * .8, top - hh * 1.7], [cx + s * hw * .76, top - hh * 1.7], [cx + s * hw * .8, top]], '#151614'); }
    if (spec.id === 'badlander') poly([[cx - hw * .4, top], [cx - hw * .34, top - hh * .9], [cx + hw * .34, top - hh * .9], [cx + hw * .4, top]], css(p, .82));
    if (spec.id === 'regent') for (const s of [-1, 1]) poly([[cx + s * hw * .62, top], [cx + s * hw * .5, top - hh], [cx + s * hw * .47, top - hh], [cx + s * hw * .57, top]], css(p, .75));
    // Frame
    const pw = Math.max(W * .035, u * .03), open = spec.id === 'badlander', fr = open ? css(p, .62) : css(b, .55);
    for (const s of [0, 1]) { const X = v => s ? W - v : v; poly([[X(-4), -2], [X(pw * 1.7), -2], [X(pw * .55), top + 6], [X(-4), top + 6]], fr); poly([[X(pw * 1.7), -2], [X(pw * 2), -2], [X(pw * .85), top + 6], [X(pw * .55), top + 6]], open ? css(p, .9) : css(b, .85)); }
    poly([[0, 0], [W, 0], [W, u * .02], [0, u * .02]], fr); const [mx, my, mw, mh] = this.mirror(); g.fillStyle = '#131413'; g.fillRect(cx - u * .008, 0, u * .016, my); g.fillStyle = '#1a1b1a'; const m = u * .011; g.beginPath(); g.roundRect(mx - m, my - m, mw + 2 * m, mh + 2 * m, m * 1.4); g.fill(); g.clearRect(mx, my, mw, mh);
    // Dash body
    const gr = g.createLinearGradient(0, top, 0, H); gr.addColorStop(0, css(b, 1.35)); gr.addColorStop(.12, css(b)); gr.addColorStop(1, css(b, .5)); g.fillStyle = gr;
    g.beginPath(); g.moveTo(0, H); g.lineTo(0, top + u * .035); g.quadraticCurveTo(cx - u * .42, top - u * .004, cx - u * .30, top - u * .012); g.lineTo(cx + u * .30, top - u * .012); g.quadraticCurveTo(cx + u * .42, top - u * .004, W, top + u * .035); g.lineTo(W, H); g.fill();
    if (spec.id === 'regent') { g.strokeStyle = css(b, .74); g.lineWidth = 1; for (let i = 0; i < 12; i++) { g.beginPath(); for (let x = 0; x <= W; x += 12) g.lineTo(x, top + u * (.07 + i * .026) + Math.sin(x * .018 + i * 1.7) * u * .008); g.stroke(); } }
    g.fillStyle = D.trim; g.fillRect(0, top + u * .046, W, Math.max(2, u * .007));
    if (spec.id === 'colossus') { g.fillStyle = css(b, .5); for (let i = 0; i < 2; i++) for (const s of [-1, 1]) for (let k = 0; k < 2; k++) { const bx = cx + s * u * (.47 + k * .04), by = top + u * (.08 + i * .24); g.beginPath(); g.arc(bx, by, u * .006, 0, TAU); g.fill(); } }
    const G = this.G = { y: top + u * .145, r: u * .098, sx: cx + u * .135, tx: cx - u * .135, px: cx + u * .345, qx: cx - u * .345, pr: u * .07 };
    g.fillStyle = css(b, .42); g.beginPath(); g.roundRect(cx - u * .25, G.y - u * .115, u * .5, u * .24, u * .1); g.fill();
    this.face(g, G.tx, G.y, G.r, Math.ceil(spec.redline / 1000) + 1, 1, spec.redline / 1000, 'rpm x1000', D.lit); this.face(g, G.sx, G.y, G.r, mph ? 100 : 160, mph ? 20 : 40, 0, mph ? 'mph' : 'km/h', D.lit);
    for (const x of [G.px, G.qx]) { g.fillStyle = '#0c0d0c'; g.beginPath(); g.arc(x, G.y, G.pr, 0, TAU); g.fill(); g.strokeStyle = D.trim; g.lineWidth = u * .006; g.stroke(); }
    // Radar detector
    const R = this.R = [cx + u * .235, top - u * .048, u * .16, u * .042]; g.fillStyle = '#111'; g.beginPath(); g.roundRect(...R, u * .006); g.fill(); g.fillStyle = '#2c2c2a'; g.fillRect(R[0], R[1], R[2], u * .006);
  }

  weather(w, v, dt, cabin) {
    const { x: g, W, H, u, top } = this, k = w.stage.weather; if (k === 'none' || k === 'dust') return;
    const cy = cabin ? top * .45 : H * .42, sp = (k === 'rain' ? 1.6 : .35) + v * .05; g.strokeStyle = g.fillStyle = { rain: 'rgba(205,220,225,.5)', snow: 'rgba(255,255,255,.85)', ash: 'rgba(255,150,80,.75)' }[k]; g.lineWidth = Math.max(1, u * .003);
    for (const d of this.drops) { // each drop flies outward from the vanishing point
      d[1] += dt * sp * d[2]; if (d[1] > 1) { d[0] = Math.random(); d[1] = .06; } const a = d[0] * TAU, r = d[1] ** 2 * W * .75, x = W / 2 + Math.cos(a) * r, y = cy + Math.sin(a) * r * .8 + d[1] * u * .12;
      if (k === 'rain') { const q = r * (.1 + v * .004); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q * .8 + u * .03); g.stroke(); } else { const s = Math.max(1.5, d[1] * u * .009 * d[2]); g.fillRect(x, y, s, s); } }
  }

  draw(w, opt, dt, cabin) {
    const { x: g, W, H, u, top } = this, c = w.car, spec = w.spec, D = spec.dash; g.clearRect(0, 0, W, H); this.weather(w, Math.abs(c.v), dt, cabin); if (!cabin) return;
    // Dirt and wipers
    const v = Math.abs(c.v); if (w.state === 'run') { if (c.kind === 'mud' && Math.random() < v * .03) this.splat(css(hex(w.stage.pal.rut), .5), 2); if (c.wet > .1 && v > 3 && Math.random() < .5) this.splat('rgba(200,220,225,.55)', 3); if (w.stage.weather === 'rain' && Math.random() < .4) this.splat('rgba(200,215,220,.45)', 1); if (w.stage.weather === 'snow' && Math.random() < .14) this.splat('rgba(255,255,255,.8)', 1); if (w.stage.weather === 'ash' && Math.random() < .05) this.splat('rgba(90,84,84,.8)', 1); if (w.stage.id === 'pine-ridge' && Math.random() < v * .0006) this.splat('#b9c25a', 1); }
    if (this.wipe < 0 && this.splats.length > 26) this.wipe = 0;
    for (const s of this.splats) { const x = s.x * W, y = s.y * top, r = s.r * u; g.fillStyle = s.c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.fillRect(x + Math.cos(s.k) * r, y + Math.sin(s.k) * r, r * .6, r * .6); }
    if (this.wipe >= 0) { this.wipe += dt * 1.5; const t = this.wipe < 1 ? this.wipe : 2 - this.wipe, a = Math.PI + .06 + t * 1.75, L = top * .92; for (const px of W > H ? [.2, .56] : [.12, .55]) { const x0 = W * px + L * .3, y0 = top + 2, ux = Math.cos(a), uy = Math.sin(a); g.strokeStyle = '#0b0c0b'; g.lineWidth = u * .009; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + ux * L, y0 + uy * L); g.stroke(); this.splats = this.splats.filter(s => { const dx = s.x * W - x0, dy = s.y * top - y0, al = dx * ux + dy * uy; return al < L * .1 || al > L || Math.abs(dx * uy - dy * ux) > u * .045; }); } if (this.wipe >= 2) this.wipe = -1; }
    if (w.cracks || w.cond < 45) { const R = rng(w.hits + 3), n = w.state === 'crash' ? 3 : 1; for (let k = 0; k < n; k++) { const x0 = W * (.25 + R() * .5), y0 = top * (.25 + R() * .45); for (let i = 0; i < 11; i++) { let a = i / 11 * TAU + R() * .4, x = x0, y = y0; g.strokeStyle = i % 2 ? 'rgba(255,255,255,.85)' : 'rgba(215,230,235,.6)'; g.lineWidth = Math.max(1, u * .003); g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 5; j++) { a += (R() - .5) * .7; const l = u * (.03 + R() * .05) * (n > 1 ? 1.4 : .7); x += Math.cos(a) * l; y += Math.sin(a) * l; g.lineTo(x, Math.min(y, top)); } g.stroke(); } } }
    this.paint(spec, opt.color, opt.mph, w.stage.night); g.clearRect(...this.mirror()); g.drawImage(this.base, 0, 0);
    const G = this.G, needle = (x, y, r, q, col) => { const a = 2.36 + clamp(q, 0, 1.02) * 4.71; g.strokeStyle = col; g.lineWidth = r * .075; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - Math.cos(a) * r * .15, y - Math.sin(a) * r * .15); g.lineTo(x + Math.cos(a) * r * .8, y + Math.sin(a) * r * .8); g.stroke(); g.lineCap = 'butt'; g.fillStyle = '#2a2a28'; g.beginPath(); g.arc(x, y, r * .13, 0, TAU); g.fill(); };
    needle(G.tx, G.y, G.r, c.rpm / 1000 / (Math.ceil(spec.redline / 1000) + 1), '#ff5a2e'); needle(G.sx, G.y, G.r, v * (opt.mph ? 2.237 / 100 : 3.6 / 160), '#ff5a2e');
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = D.lit; g.font = `600 ${u * .05}px ${FONT}`; g.fillText(c.rev ? 'R' : c.gear, W / 2, G.y - u * .058); g.font = `600 ${u * .026}px ${FONT}`; g.fillStyle = c.low ? '#f2c230' : D.lit; g.fillText(c.low ? '4LO' : '4HI', W / 2, G.y - u * .022);
    // Inclinometer: horizon tilts behind a fixed rig outline
    g.save(); g.beginPath(); g.arc(G.px, G.y, G.pr * .94, 0, TAU); g.clip(); g.translate(G.px, G.y); g.save(); g.rotate(-c.roll); const py = clamp(c.pitch, -.8, .8) * G.pr * 1.5; g.fillStyle = '#4b7fa3'; g.fillRect(-G.pr * 2, -G.pr * 3, G.pr * 4, G.pr * 3 + py); g.fillStyle = Math.abs(c.roll) > .55 || Math.abs(c.pitch) > .6 ? '#c63a1e' : '#7a5a38'; g.fillRect(-G.pr * 2, py, G.pr * 4, G.pr * 3); g.restore(); g.fillStyle = '#f4efe0'; g.fillRect(-G.pr * .34, -G.pr * .3, G.pr * .68, G.pr * .2); g.fillRect(-G.pr * .5, -G.pr * .12, G.pr, G.pr * .24); for (const s of [-1, 1]) g.fillRect(s * G.pr * .42 - G.pr * .1, G.pr * .06, G.pr * .2, G.pr * .24); g.restore();
    // Compass with altitude
    g.save(); g.translate(G.qx, G.y); g.save(); g.rotate(c.yaw); g.font = `600 ${G.pr * .42}px ${FONT}`; ['N', 'E', 'S', 'W'].forEach((l, i) => { g.save(); g.rotate(i * Math.PI / 2); g.fillStyle = i ? D.lit : '#ff5a2e'; g.fillText(l, 0, -G.pr * .68); g.restore(); }); g.restore(); g.fillStyle = D.lit; g.font = `600 ${G.pr * .46}px ${FONT}`; const alt = 900 + c.y; g.fillText(Math.round(opt.mph ? alt * 3.281 : alt), 0, -G.pr * .02); g.font = `500 ${G.pr * .28}px ${FONT}`; g.fillText(opt.mph ? 'ft' : 'm', 0, G.pr * .3); g.restore();
    // Radar lamps
    const R = this.R; for (let i = 0; i < 6; i++) { const on = w.chase ? (performance.now() / 120 | 0) % 2 === i % 2 : w.radar * 6.5 > i + .2; g.fillStyle = on ? i < 2 ? '#7ee04a' : i < 4 ? '#f2c230' : '#ff3b1f' : '#2d302b'; g.fillRect(R[0] + u * (.012 + i * .0235), R[1] + u * .015, u * .016, u * .016); }
    // Steering wheel and gloves
    const wy = top + u * .46, r = u * .255, a = c.steer * 3.4, rot = (q, k) => [W / 2 + Math.cos(q + a) * r * k, wy + Math.sin(q + a) * r * k]; g.strokeStyle = '#0d0d0c'; g.lineWidth = u * .046; g.beginPath(); g.arc(W / 2, wy, r, 0, TAU); g.stroke(); g.strokeStyle = { badlander: '#3a3937', colossus: '#474b3d', regent: '#7c4f2c' }[spec.id]; g.lineWidth = u * .028; g.beginPath(); g.arc(W / 2, wy, r, 0, TAU); g.stroke();
    g.strokeStyle = '#262624'; g.lineWidth = u * .05; for (const q of [-.12, Math.PI + .12, Math.PI / 2]) { g.beginPath(); g.moveTo(W / 2, wy); g.lineTo(...rot(q, .94)); g.stroke(); } g.fillStyle = '#1b1b1a'; g.beginPath(); g.arc(W / 2, wy, u * .085, 0, TAU); g.fill();
    for (const s of [-1, 1]) { const q = -Math.PI / 2 + s * .82, [hx, hy] = rot(q, 1); g.save(); g.translate(hx, hy); g.rotate(q + a + Math.PI / 2); g.fillStyle = '#6b4526'; g.beginPath(); g.roundRect(-u * .042, -u * .034, u * .084, u * .075, u * .022); g.fill(); g.fillStyle = '#8a5c34'; for (let i = 0; i < 4; i++) { g.beginPath(); g.roundRect(-u * .04 + i * u * .0205, -u * .038, u * .0175, u * .046, u * .008); g.fill(); } g.restore(); }
  }
}
