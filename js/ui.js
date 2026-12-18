// Menus, HUD and results. Talks to the game through the `game` object handed in.
import { LABELS, POINTS, RUN, SIZE, initials, table } from './scores.js';
const $ = id => document.getElementById(id);
const el = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k); return e; };
export const clock = t => { const d = Math.round(t * 10), m = d / 600 | 0, s = (d % 600) / 10; return `${m}:${s.toFixed(1).padStart(4, '0')}`; };
export const medal = (t, par) => t <= par * .92 ? 'Gold' : t <= par * 1.05 ? 'Silver' : t <= par * 1.3 ? 'Bronze' : 'Finished';
const num = n => Math.round(n).toLocaleString('en-CA'), nth = n => n + (['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th');
const QUIPS = { Gold: ['The mountain never saw you coming.', 'Somebody check that odometer for scorch marks.'], Silver: ['Quick, clean and only slightly on fire.', 'A little more nerve and that is gold.'], Bronze: ['Solid run. The scenery must have been lovely.', 'You beat the mule train, at least.'], Finished: ['The search party had already packed lunch.', 'Glaciers have passed this way faster.'] };

export class UI {
  constructor(game) {
    this.g = game; this.back = 'title'; $('a-version').textContent = self.APP_VERSION;
    document.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return; game.sound.start(); if (!b.closest('#touch')) game.sound.event({ type: 'ui' });
      if (b.dataset.go) this.show(b.dataset.go === 'back' ? this.back : b.dataset.go); if (b.dataset.act) game.act(b.dataset.act);
    });
    addEventListener('keydown', e => { if (e.code === 'Escape' && ['help', 'opts', 'scores', 'about'].includes(this.screen)) this.show(this.back); else if (this.screen === 'garage' && e.code === 'ArrowRight') game.pickRig(1); else if (this.screen === 'garage' && e.code === 'ArrowLeft') game.pickRig(-1); });
    $('g-prev').onclick = () => game.pickRig(-1); $('g-next').onclick = () => game.pickRig(1); $('full-run').onclick = () => game.begin(0, true);
    addEventListener('beforeinstallprompt', e => { e.preventDefault(); this.prompt = e; $('install').hidden = false; }); $('install').onclick = async () => { $('install').hidden = true; await this.prompt?.prompt(); };
  }
  show(s) {
    if (['help', 'opts', 'scores', 'about'].includes(s) && ['title', 'pause', 'camp'].includes(this.screen)) this.back = this.screen;
    this.screen = s; document.body.dataset.screen = s; document.body.classList.toggle('play', s === 'play');
    if (s === 'garage') this.garage(); if (s === 'trails') this.trails(); if (s === 'opts') this.opts(); if (s === 'scores') this.scores(); if (s === 'pause') document.querySelector('[data-act=restart]').textContent = this.g.run ? `Restart trail (costs ${num(POINTS.restart)} points)` : 'Restart trail'; this.g.onScreen(s);
    (document.querySelector(`#s-${s} .go`) || document.querySelector(`#s-${s} button`))?.focus({ preventScroll: true }); const p = $('s-' + s); if (p) p.scrollTop = 0;
  }
  garage() {
    const { rigs, set } = this.g, r = rigs[set.rig]; $('g-name').textContent = r.name; $('g-class').textContent = r.klass; $('g-blurb').textContent = r.blurb; $('g-count').textContent = `${set.rig + 1} of ${rigs.length}`;
    const spec = [['Price', r.price], ['Engine', r.engine], ['Power', r.hp + ' hp'], ['Torque', r.torque + ' Nm'], ['Weight', r.mass.toLocaleString('en-CA') + ' kg'], ['Clearance', r.clear * 100 + ' cm'], ['Wades', Math.round(r.ford * 100) + ' cm'], ['Wheelbase', r.base.toFixed(2) + ' m']];
    $('g-spec').replaceChildren(...spec.map(([a, b]) => el('div', {}, el('dt', { textContent: a }), el('dd', { textContent: b }))));
    const bars = { Pace: r.hp / r.mass / .2, Handling: (r.steer * r.grip / r.base) / .26, Clearance: r.clear / .42, Toughness: .5 / r.tough };
    $('g-bars').replaceChildren(...Object.entries(bars).map(([k, v]) => { const i = el('i'); i.style.width = Math.min(100, v * 100) + '%'; return el('label', {}, k, el('u', {}, i)); }));
    $('g-paint').replaceChildren(...r.colors.map((c, i) => { const b = el('button', { ariaLabel: 'Paint ' + (i + 1), ariaPressed: String((set.paint[r.id] || 0) === i), onclick: () => this.g.pickPaint(i) }); b.style.setProperty('--c', c); return b; }));
  }
  trails() {
    const { stages, set } = this.g; $('trail-list').replaceChildren(...stages.map((s, i) => {
      const p = s.pal, best = set.best[s.id], b = el('button', { onclick: () => this.g.begin(i, false) });
      b.innerHTML = `<svg viewBox="0 0 64 48" aria-hidden="true"><path fill="${p.hor}" d="M0 0h64v48H0z"/><path fill="${p.top}" d="M0 0h64v16H0z"/><path fill="${p.mtn}" d="M0 30 14 12l10 11L40 8l24 22v18H0z"/><path fill="${p.ga}" d="M0 31q30-7 64 3v14H0z"/><path fill="${p.trail}" d="M14 48 33 30h4l-3 18z"/></svg>`;
      b.append(el('b', { textContent: s.name }), el('span', { textContent: best ? `${clock(best)} ${medal(best, s.par)}` : `Gold ${clock(s.par * .92)}` }), el('small', { textContent: `${(s.length / 1000).toFixed(1)} km. ${s.note}` })); return b;
    }));
  }
  scores(id = this.board || RUN) {
    this.board = id; const { stages, rigs, set } = this.g, t = table(set.scores, id), tab = (k, n) => el('button', { textContent: n, ariaPressed: String(k === id), onclick: () => this.scores(k) });
    $('s-tabs').replaceChildren(tab(RUN, 'Full run'), ...stages.map(s => tab(s.id, s.name)));
    const row = (e, i) => el('tr', { className: e && e === this.mine ? 'mine' : '' }, el('th', { textContent: i + 1 }), el('td', { textContent: e ? e.who : '---' }), el('td', { textContent: e ? num(e.score) : '' }), el('td', { textContent: e ? rigs.find(r => r.id === e.rig)?.name || '' : '' }), el('td', { textContent: e ? e.done ? clock(e.time) : 'Wrecked' : '' }));
    $('s-table').replaceChildren(...Array.from({ length: SIZE }, (_, i) => row(t[i], i)));
    const c = $('s-clear'); c.hidden = !t.length; c.textContent = 'Clear this table'; c.onclick = () => { if (c.textContent !== 'Tap again to clear') { c.textContent = 'Tap again to clear'; return; } delete set.scores[id]; this.g.save(); this.scores(id); };
  }
  pop(n, why) { const p = $('h-pop'); p.textContent = `+${num(n)} ${why}`; p.classList.add('on'); this.pt = 1.6; }
  opts() {
    const s = this.g.set, rows = [['Picture', 'gfx', [['Clean', 0], ['VGA', 1], ['EGA', 2]]], ['Gearbox', 'manual', [['Automatic', false], ['Manual', true]]], ['Shifter display (manual gearbox only)', 'shifter', [['On', true], ['Off', false]]], ['Units', 'mph', [['km/h', false], ['mph', true]]], ['Sound', 'sound', [['On', true], ['Off', false]]], ['Menu music', 'music', [['On', true], ['Off', false]]]];
    $('opts').replaceChildren(...rows.map(([n, k, v]) => el('div', { role: 'group', ariaLabel: n }, el('p', { textContent: n }), el('div', {}, ...v.map(([l, x]) => el('button', { textContent: l, ariaPressed: String(s[k] === x), onclick: () => { s[k] = x; this.g.apply(); this.opts(); } }))))));
  }
  msg(t, sub = '', hold = 1.8) { const m = $('h-msg'); m.replaceChildren(t, ...(sub ? [el('small', { textContent: sub })] : [])); m.classList.add('on'); this.mt = hold; }
  // The lever moves through neutral, so a shift traces the gate like a real one.
  lever(c, dt) {
    const g = c.rev ? 6 : c.gear, tx = 30 + (g - 1 >> 1) * 42, ty = g % 2 ? 22 : 70, p = this.lv ||= { x: tx, y: ty }, go = (a, b, q) => a + Math.max(-q, Math.min(q, b - a));
    let q = dt * 700; const slide = (k, to) => { const was = p[k]; p[k] = go(was, to, q); q -= Math.abs(p[k] - was); };
    if (p.x !== tx) { slide('y', 46); if (p.y === 46) slide('x', tx); } if (p.x === tx) slide('y', ty);
    $('sh-knob').setAttribute('transform', `translate(${p.x} ${p.y})`); const label = c.rev ? 'R' : String(c.gear);
    if (this.sg !== label + c.low) { this.sg = label + c.low; for (const t of document.querySelectorAll('#h-shift text')) { t.classList.toggle('on', t.textContent === label); t.classList.toggle('off', c.low && '345'.includes(t.textContent)); } }
  }
  hud(w, dt, g) {
    if (g.set.manual && g.set.shifter) this.lever(w.car, dt);
    if (this.mt > 0 && (this.mt -= dt) <= 0) $('h-msg').classList.remove('on');
    if (this.pt > 0 && (this.pt -= dt) <= 0) $('h-pop').classList.remove('on');
    const put = (id, v) => { const e = $(id); if (e.textContent !== v) e.textContent = v; }, c = w.car, L = w.stage.length;
    put('h-time', clock(w.time)); put('h-pen', w.penalty ? `+${w.penalty} s penalty` : ''); put('h-score', num(Math.max(0, w.score + (g.run?.score || 0)))); put('h-left', `${Math.max(0, (L - c.s) / 1000).toFixed(2)} km`); put('h-tows', `${w.tows} ${w.tows === 1 ? 'tow' : 'tows'} left`);
    $('h-bar').style.width = Math.max(0, Math.min(1, c.s / L)) * 100 + '%'; const ch = $('h-chase'); ch.style.display = w.chase ? 'block' : 'none'; if (w.chase) ch.style.left = w.chase.s / L * 100 + '%';
    const cb = $('h-cond'); cb.style.width = w.cond + '%'; cb.style.background = w.cond < 35 ? '#f0562b' : '';
    const sp = $('h-speed'); sp.firstChild.textContent = Math.abs(c.v * (g.set.mph ? 2.237 : 3.6)) | 0; sp.lastChild.textContent = `${g.set.mph ? 'mph' : 'km/h'}  ${c.rev ? 'R' : c.gear}  ${c.low ? '4LO' : '4HI'}`;
    const lo = $('t-low'); lo.classList.toggle('on', c.low); put('t-low', c.low ? '4LO' : '4HI');
  }
  results(w, run, pb, hs) {
    const over = w.state === 'over', st = w.stage, m = medal(w.total, st.par), q = QUIPS[m], sp = v => `${Math.round(v * (this.g.set.mph ? 2.237 : 3.6))} ${this.g.set.mph ? 'mph' : 'km/h'}`, last = run && run.i === this.g.stages.length - 1;
    $('c-title').textContent = over ? 'Out of tows' : `${st.name}: ${m}`; $('c-quip').textContent = over ? `${w.why}, ${(Math.max(0, st.length - w.car.s) / 1000).toFixed(2)} km short of camp.` : q[w.hits % q.length];
    const rows = over ? [['Time', clock(w.time)], ['Top speed', sp(w.top)]] : [['Driving time', clock(w.time)], ['Penalties', `+${w.penalty} s`], ['Total', clock(w.total) + (pb ? ', new best' : '')], ['Gold time', clock(st.par * .92)], ['Average', sp(st.length / w.time)], ['Top speed', sp(w.top)], ['Condition', Math.round(w.cond) + '%'], ['Tickets', String(w.tickets)]];
    if (run && !over) rows.push(['Full run time', clock(run.time)], ['Trails done', `${run.i + 1} of ${this.g.stages.length}`]); if (last && !over) rows.push(['Best full run', clock(this.g.set.bestRun)]);
    $('c-stats').replaceChildren(...rows.map(([a, b]) => el('div', {}, el('dt', { textContent: a }), el('dd', { textContent: b }))));
    const bits = Object.entries(w.pts).filter(([, v]) => v); const ended = run && (over || last); if (run) bits.push(ended ? ['This trail', w.score] : ['Full run so far', run.score]);
    $('c-score').textContent = num(Math.max(0, ended ? run.score : w.score)); $('c-unit').textContent = ended ? ' points, full run' : ' points'; $('c-points').replaceChildren(...bits.map(([k, v]) => el('div', {}, el('dt', { textContent: LABELS[k] || k }), el('dd', { textContent: num(Math.max(0, v)) }))));
    // The score is already saved; typing only changes the initials on it.
    const f = $('c-entry'), inp = $('c-who'); f.hidden = !hs?.place; this.mine = hs?.place ? hs.entry : null;
    if (hs) this.board = hs.id;
    if (hs?.place) { $('c-place').textContent = `${hs.place === 1 ? 'New high score' : `${nth(hs.place)} place`}: ${hs.id === RUN ? 'full run' : st.name}`; inp.value = this.g.set.who; inp.oninput = () => { const v = inp.value = initials(inp.value); hs.entry.who = v || 'YOU'; this.g.set.who = v; this.g.save(); }; inp.onkeydown = e => { if (e.repeat) e.preventDefault(); if (e.key === 'Enter') { e.preventDefault(); this.show('scores'); } }; }
    const B = (t, f, go) => el('button', { textContent: t, className: go ? 'go' : '', onclick: f }), n = [];
    if (over) n.push(B(run ? 'Start the run again' : 'Try again', () => run ? this.g.begin(0, true) : this.g.act('restart'), 1)); else if (run && !last) n.push(B(`On to ${this.g.stages[run.i + 1].name}`, () => this.g.nextStage(), 1)); else n.push(B('Drive it again', () => last ? this.g.begin(0, true) : this.g.act('restart'), 1));
    n.push(B('High scores', () => this.show('scores')), B('Trails', () => this.g.leave('trails')), B('Garage', () => this.g.leave('garage'))); $('c-nav').replaceChildren(...n); this.show('camp'); if (hs?.place && !document.body.classList.contains('touch')) inp.select();
  }
}
