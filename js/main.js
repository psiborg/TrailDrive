// Game loop and state: ties world, renderer, cockpit, sound and menus together.
import { basis, clamp, lerp, smooth } from './math.js';
import { World, bot } from './world.js';
import { Training } from './training.js';
import { Renderer } from './render.js';
import { Cockpit } from './cockpit.js';
import { Input } from './input.js';
import { Sound } from './audio.js';
import { UI } from './ui.js';
import { POINTS, RUN, submit } from './scores.js';

const SAVE = 'trail-drive.v1', VIEWS = ['cockpit', 'bonnet', 'chase'];
const view = document.getElementById('view'), holder = document.getElementById('stage');

class Game {
  constructor(rigs, stages, courses) {
    Object.assign(this, { rigs, stages, courses, sound: new Sound(), cam: 0, run: null, fade: 0, count: 0 });
    this.set = Object.assign({ rig: 0, paint: {}, best: {}, bestRun: 0, gfx: 1, manual: false, shifter: true, mph: false, sound: true, music: true, scores: {}, who: '', train: {} }, this.read());
    if (!this.set.scores || typeof this.set.scores !== 'object') this.set.scores = {};
    if (!this.set.train || typeof this.set.train !== 'object') this.set.train = {};
    this.set.rig = clamp(this.set.rig | 0, 0, rigs.length - 1);
    this.r = new Renderer(view); this.dash = new Cockpit(); this.input = new Input(k => this.tap(k)); this.ui = new UI(this);
    this.apply(); this.attract();
  }
  read() { try { return JSON.parse(localStorage.getItem(SAVE)) || {}; } catch { return {}; } }
  save() { try { localStorage.setItem(SAVE, JSON.stringify(this.set)); } catch { /* private mode: play on without saving */ } }
  apply() { const s = this.set; this.sound.music = s.music; this.sound.mute(s.sound); this.r.mode = s.gfx; document.body.classList.toggle('clean', !s.gfx); document.body.classList.toggle('manual', s.manual); document.body.classList.toggle('shifter', s.manual && s.shifter); if (this.w) this.w.car.auto = !s.manual || this.w.demo; this.save(); }
  get spec() { return this.rigs[this.set.rig]; } get color() { return this.spec.colors[this.set.paint[this.spec.id] || 0]; }

  // i is a trail number, or a training course.
  load(i, opt) { const st = this.stages[i] || i, Kind = st.stations ? Training : World; this.si = i; document.body.classList.toggle('training', !!st.stations); document.querySelector('[data-k=tow]').textContent = st.stations ? 'Retry' : 'Tow'; this.w = new Kind(st, this.spec, { auto: !this.set.manual || opt?.demo, ...opt }); this.r.load(this.w, this.color); this.dash.reset(); this.eye = null; this.fade = 0; this.input.clear(); this.r.warm(1e4); }
  attract() { this.playing = false; this.run = null; this.load(0, { demo: true }); this.w.car.place(60); this.w.start(); this.w.events = []; }
  begin(i, full) { this.run = full ? { i, time: 0, score: 0 } : null; this.load(i); this.go(); }
  train(course, from = 0) { this.run = null; this.load(course, { from }); this.go(); if (from) this.ui.msg(this.w.station.name, course.name, 2.6); }
  nextStage() { const p = this.w; this.run.i++; this.load(this.run.i, { tows: Math.min(5, p.tows + 1), cond: Math.min(100, p.cond + 40) }); this.go(); }
  go() { this.playing = true; this.paused = false; this.count = 3.2; this.beeped = 4; this.ui.show('play'); const s = this.w.stage; this.ui.msg(s.name, s.note, 2.6); if (this.set.cam !== undefined) this.cam = this.set.cam; }
  leave(s) { this.attract(); this.ui.show(s); }
  act(a) { if (a === 'resume') { this.paused = false; this.ui.show('play'); } if (a === 'restart') { if (this.w.training) this.train(this.si, this.w.from); else if (this.run) { const { i, time, score } = this.run; this.load(i, { tows: this.w.opt.tows, cond: this.w.opt.cond }); this.run = { i, time, score: score - POINTS.restart }; this.go(); } else this.begin(this.si, false); } if (a === 'quit') this.leave('title'); if (a === 'train') this.leave('training'); }
  onScreen(s) { if (['garage', 'training'].includes(s) && this.w && !this.playing) { this.w.car.place(30); this.w.state = 'ready'; this.r.ps = null; } if (s === 'title' && this.w?.state === 'ready' && !this.playing) this.w.start(), this.w.events = []; }
  pickRig(d) { this.set.rig = (this.set.rig + d + this.rigs.length) % this.rigs.length; this.repaint(); }
  pickPaint(i) { this.set.paint[this.spec.id] = i; this.repaint(); }
  repaint() { const s = this.w.car.s; this.w.spec = this.w.car.spec = this.spec; this.w.car.place(s); this.r.paint(this.spec, this.color); this.save(); this.ui.garage(); }

  tap(k) {
    const w = this.w; if (k === 'mute') { this.set.sound = !this.set.sound; this.apply(); return; }
    if (!this.playing) return; this.sound.start();
    if (k === 'pause') { if (this.ui.screen === 'play') { this.paused = true; this.input.clear(); this.ui.show('pause'); } else if (['pause', 'abort'].includes(this.ui.screen)) this.act('resume'); return; }
    // First press asks, second press (or Enter) aborts, so a stray Esc cannot end a full run.
    if (k === 'abort') { if (this.ui.screen === 'play') { this.paused = true; this.input.clear(); this.ui.show('abort'); } else if (['pause', 'abort'].includes(this.ui.screen)) this.act('quit'); return; }
    if (this.paused) return; const c = w.car;
    if (k === 'low') { if (Math.abs(c.v) > 11 && !c.low) { this.ui.msg('Too fast for low range', '', 1.1); return; } c.low = !c.low; c.gear = c.low ? 1 : 2; this.sound.event({ type: 'low' }); }
    if (k === 'cam') { this.set.cam = this.cam = (this.cam + 1) % 3; this.eye = null; this.save(); } if (k === 'wipe') this.dash.wiper();
    if (k === 'shifter') { if (!this.set.manual) { this.ui.msg('Automatic gearbox', 'The shifter needs the manual gearbox', 1.6); return; } this.set.shifter = !this.set.shifter; this.apply(); }
    if (k === 'tow' && w.state === 'run') { w.state = 'crash'; w.crash = .4; w.why = w.training ? 'Retry' : 'Called a tow'; w.chase = null; }
    if ((k === 'up' || k === 'down') && this.set.manual && c.setGear(c.gear + (k === 'up' ? 1 : -1))) this.sound.event({ type: 'shift' });
  }

  events() {
    const w = this.w, u = this.ui, lim = this.set.mph ? '31 mph' : '50 km/h';
    for (const e of w.events.splice(0)) {
      this.sound.event(e); if (!this.playing) continue;
      if (w.training) { this.lesson(e); continue; }
      if (e.type === 'crash') u.msg(e.why, 'Tow on its way: 10 seconds', 2.4); if (e.type === 'hit' && e.a > 6) u.msg(e.why, `Condition ${Math.round(w.cond)}%`, 1.1);
      if (e.type === 'siren') u.msg('Ranger on your tail', `The limit was ${lim}`, 2.2); if (e.type === 'ticket') u.msg('Busted', 'Ticket: 20 seconds', 2.4); if (e.type === 'stuck') u.msg('Stuck?', document.body.classList.contains('touch') ? 'Try 4LO or reverse, or tap Tow' : 'Try low range (L) or reverse, or press T for a tow', 3); if (e.type === 'evaded') u.msg('Lost him', '', 1.6); if (e.type === 'land' && e.air > .7) u.msg(`${e.air.toFixed(1)} s of air`, '', 1.2);
      if (e.type === 'points') u.pop(e.n, e.why);
      if (e.type === 'done') this.finish(); if (e.type === 'over') { const place = this.rank(w, true); setTimeout(() => this.playing && this.w === w && u.results(w, this.run, false, place), 600); }
    }
  }
  lesson(e) {
    const u = this.ui, touch = document.body.classList.contains('touch');
    if (e.type === 'crash') u.msg(e.why, 'Back to the start of this station', 2.4); if (e.type === 'fault') u.msg(e.why, 'One star lost', 1.5); if (e.type === 'props') this.r.ps = null;
    if (e.type === 'cone') for (let i = 0; i < 8; i++) this.r.puff(e.x, e.y + .4, e.z, Math.random() * 5 - 2.5, 2 + Math.random() * 2, Math.random() * 5 - 2.5, .16, [1, .4, .1], .8, .2);
    if (e.type === 'passed') u.msg(`${e.name}: ${e.stars} of 3 stars`, e.why.length ? e.why.join('. ') : 'Clean run', 2.4);
    if (e.type === 'stuck') u.msg('Stuck?', touch ? 'Back up, or tap Retry. Retries are free' : 'Back up, or press T to retry. Retries are free', 3);
    if (e.type === 'done') { const w = this.w, id = w.stage.id, pb = !w.from && w.sum > (this.set.train[id] || 0); if (pb) { this.set.train[id] = w.sum; this.save(); } u.msg('Course complete', '', 1.8); setTimeout(() => this.playing && this.w === w && u.report(w, pb), 1900); }
  }
  // A single trail goes on that trail's table. A full run goes on its own table when it ends.
  rank(w, over) {
    if (this.run) { this.run.score += w.score; if (!over && this.run.i < this.stages.length - 1) return null; }
    const id = this.run ? RUN : w.stage.id, score = Math.max(0, this.run ? this.run.score : w.score);
    const entry = { who: this.set.who || 'YOU', score, rig: w.spec.id, time: Math.round((this.run ? this.run.time + (over ? w.total : 0) : w.total) * 10) / 10, done: !over, on: Date.now() };
    const place = submit(this.set.scores, id, entry); this.save(); return { id, place, entry };
  }
  finish() {
    const w = this.w, id = w.stage.id, b = this.set.best[id], pb = !b || w.total < b; if (pb) this.set.best[id] = Math.round(w.total * 10) / 10;
    if (this.run) { this.run.time += w.total; if (this.run.i === this.stages.length - 1 && (!this.set.bestRun || this.run.time < this.set.bestRun)) this.set.bestRun = this.run.time; }
    const place = this.rank(w, false); this.save(); this.ui.msg('Camp', '', 1.8); setTimeout(() => this.playing && this.w === w && this.ui.results(w, this.run, pb, place), 1900);
  }

  camera(dt, aspect) {
    const w = this.w, c = w.car, S = c.spec, t = performance.now() / 1000, land = aspect > 1, T = w.track, o = {};
    const menu = !this.playing, gar = menu && ['garage', 'trails', 'training'].includes(this.ui.screen), side = menu && this.ui.screen !== 'title', small = innerWidth < 1100;
    if (gar) { const a = t * .28, d = land ? 7.4 : 8.6, e = [c.x + Math.sin(a) * d, 0, c.z + Math.cos(a) * d]; e[1] = Math.max(c.y + 1.9, T.height(e[0], e[2], o) + .7); return { e, b: this.look(e, [c.x, c.y + .8, c.z]), fov: .72, ox: land ? (small ? .42 : .34) : 0, oy: land ? 0 : .42 }; }
    if (this.playing && this.cam < 2) {
      const b = basis(c.yaw - c.steer * .12, c.pitch * .92 - .015, c.roll * .85), [ex, ey, ez] = this.cam ? [0, S.eye[1] + .12, S.base * .42] : [0, S.eye[1] + .22, S.eye[2]], e = [0, 1, 2].map(i => [c.x, c.y, c.z][i] + b.r[i] * ex + b.u[i] * ey + b.f[i] * ez);
      const ground = T.height(e[0], e[2], o, c.hint); e[1] = Math.max(e[1], ground + .7); return { e, b, fov: land ? .95 : 1.25, oy: this.cam ? .06 : land ? .32 : .22, cockpit: true };
    }
    const d = land ? 6.4 : 7.4, want = [c.x - Math.sin(c.yaw) * d, 0, c.z - Math.cos(c.yaw) * d]; want[1] = Math.max(c.y + 2.5, T.height(want[0], want[2], o, c.hint) + 1.1);
    if (!this.eye) this.eye = want; const k = 1 - Math.exp(-dt * 7); this.eye = this.eye.map((v, i) => lerp(v, want[i], i === 1 ? k * .6 : k)); this.eye[1] = Math.max(this.eye[1], T.height(this.eye[0], this.eye[2], o, c.hint) + .8);
    return { e: this.eye, b: this.look(this.eye, [c.x + Math.sin(c.yaw) * 3, c.y + 1.1, c.z + Math.cos(c.yaw) * 3]), fov: land ? .95 : 1.1, ox: side && land ? .3 : 0, oy: menu ? (land ? -.1 : .1) : -.12 };
  }
  look(e, t) { const d = t.map((v, i) => v - e[i]), h = Math.hypot(d[0], d[2]); return basis(Math.atan2(d[0], d[2]), Math.atan2(d[1], h), 0); }

  size() {
    const w = holder.clientWidth, h = holder.clientHeight, s = Math.min(w, h), dpr = Math.min(devicePixelRatio || 1, 2), px = this.set.gfx === 2 ? 300 : this.set.gfx ? 400 : Math.min(900, s * dpr) * (this.q || 1), k = px / s;
    this.r.size(Math.round(w * k), Math.round(h * k)); this.dash.size(this.r.gl.w, this.r.gl.h); return w / h;
  }

  frame(dt) {
    const w = this.w, u = this.ui, live = this.playing && !this.paused && u.screen === 'play'; document.body.classList.toggle('ext', live && this.cam > 0);
    const aspect = this.size(); this.fade = Math.min(1, this.fade + dt * 2);
    if (live) {
      const inp = this.input.read(dt); this.sound.gasIn = inp.gas;
      if (w.state === 'ready') { this.count -= dt; const n = Math.ceil(this.count); if (n < this.beeped && n > 0 && n < 4) { this.beeped = n; this.sound.event({ type: 'count' }); if (n < 3) u.msg(String(n), '', 1); } if (this.count <= 0) { w.start(); u.msg('Go', '', .8); } }
      const wet = w.car.wet; w.update(dt, inp); if (w.car.wet > .15 && wet <= .15) this.sound.event({ type: 'splash' }); if (w.car.gear !== this.lg) { this.lg = w.car.gear; this.sound.event({ type: 'shift' }); }
      if (w.state === 'crash') this.fade = w.crash < .35 ? w.crash / .35 : 1; this.events(); u.hud(w, dt, this);
    } else if (!this.playing && !['garage', 'trails', 'training'].includes(u.screen)) { w.update(dt, bot(w, .8)); this.events(); if (w.state !== 'run' && w.state !== 'crash') { w.car.place(40); w.state = 'run'; } }
    const cabin = this.playing && this.cam === 0, pal = this.playing; if (pal) this.dash.draw(w, { color: this.color, mph: this.set.mph }, live ? dt : 0, cabin);
    this.cleared ||= document.createElement('canvas'); this.r.draw(live || !this.playing ? dt : 0, this.camera(dt, aspect), { fade: smooth(0, 1, this.fade), overlay: pal ? this.dash.cv : this.cleared, mirror: cabin ? this.dash.mirror() : null });
    this.sound.frame(w, live, dt, !this.playing);
  }
}

async function boot() {
  const j = f => fetch(f).then(r => { if (!r.ok) throw new Error(`Could not load ${f}`); return r.json(); });
  const [rigs, stages, courses] = await Promise.all(['rigs', 'stages', 'training'].map(f => j(`data/${f}.json`))); await document.fonts?.ready;
  const g = new Game(rigs, stages, courses); window.trailDrive = g; g.bot = bot; g.ui.show('title');
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (g.ui.screen === 'play') g.tap('pause'); g.sound.ac?.suspend(); } else g.sound.ac?.resume(); });
  // Drop the resolution of the Clean picture if the device cannot keep up.
  let last = performance.now(), slow = 0; const loop = t => { const dt = clamp((t - last) / 1000, 0, .1); last = t; if (!g.hold) { if (!g.set.gfx) { slow = dt > .026 ? slow + 1 : Math.max(0, slow - .5); if (slow > 70 && (g.q || 1) > .45) { g.q = (g.q || 1) * .8; slow = 0; } } g.frame(dt); } requestAnimationFrame(loop); }; requestAnimationFrame(loop);
}
boot().catch(e => { document.body.dataset.screen = 'load'; document.getElementById('load-msg').textContent = location.protocol === 'file:' ? 'Open this folder through a local web server. See README.md.' : e.message; console.error(e); });
if ('serviceWorker' in navigator && location.protocol !== 'file:') try { navigator.serviceWorker.register('sw.js').catch(() => { }); } catch { /* sandboxed frame */ }
