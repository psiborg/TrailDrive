// Keyboard, touch and gamepad merged into one control state.
import { clamp } from './math.js';
// Layout follows the IBM PC version of Test Drive. One key can do two jobs (keypad diagonals).
const KEYS = {
  ArrowUp: ['gas'], ArrowDown: ['brake'], ArrowLeft: ['left'], ArrowRight: ['right'],
  Numpad8: ['gas'], Numpad2: ['brake'], Numpad4: ['left'], Numpad6: ['right'],
  Numpad9: ['gas', 'right'], Numpad7: ['gas', 'left'], Numpad3: ['brake', 'right'], Numpad1: ['brake', 'left']
};
const TAPS = { KeyA: 'up', KeyZ: 'down', KeyD: 'shifter', KeyP: 'pause', KeyM: 'mute', KeyV: 'cam', KeyW: 'wipe', KeyT: 'tow', Escape: 'abort', KeyL: 'low', Space: 'low' };
const ANYTIME = ['pause', 'mute', 'abort']; // these also work while paused
const PAD = { 0: 'low', 1: 'tow', 3: 'cam', 4: 'down', 5: 'up', 9: 'pause' };

export class Input {
  constructor(onTap) {
    this.held = new Set(); this.t = { steer: 0 }; this.steer = 0; this.pad = {}; this.onTap = onTap;
    addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.target.matches?.('input')) return; const play = document.body.classList.contains('play');
      if (KEYS[e.code] && play) { this.held.add(e.code); e.preventDefault(); }
      else if (TAPS[e.code] && (play || ANYTIME.includes(TAPS[e.code]))) { if (!e.repeat) onTap(TAPS[e.code]); if (play) e.preventDefault(); }
    });
    addEventListener('keyup', e => { this.held.delete(e.code); });
    addEventListener('blur', () => this.clear());
    addEventListener('pointerdown', e => { if (e.pointerType === 'touch') document.body.classList.add('touch'); }, true);
    if (matchMedia('(hover: none) and (pointer: coarse)').matches) document.body.classList.add('touch');
    const s = document.getElementById('t-steer'), knob = s.firstElementChild; let id = null, x0 = 0;
    const set = x => { const w = s.clientWidth / 2 - 30; const v = clamp((x - x0) / w, -1, 1); this.t.steer = Math.sign(v) * Math.abs(v) ** 1.25; knob.style.transform = `translateX(${v * w}px)`; };
    s.addEventListener('pointerdown', e => { id = e.pointerId; s.setPointerCapture(id); const r = s.getBoundingClientRect(); x0 = r.left + r.width / 2; set(e.clientX); });
    s.addEventListener('pointermove', e => { if (e.pointerId === id) set(e.clientX); });
    for (const t of ['pointerup', 'pointercancel']) s.addEventListener(t, e => { if (e.pointerId === id) { id = null; this.t.steer = 0; knob.style.transform = ''; } });
    for (const b of document.querySelectorAll('#touch button')) {
      const k = b.dataset.k, hold = k === 'gas' || k === 'brake';
      b.addEventListener('pointerdown', e => { e.preventDefault(); if (hold) { b.setPointerCapture(e.pointerId); this.t[k] = 1; b.classList.add('held'); } else onTap(k); });
      for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, () => { if (hold) { this.t[k] = 0; b.classList.remove('held'); } });
      b.addEventListener('contextmenu', e => e.preventDefault());
    }
  }
  clear() { this.held.clear(); this.t = { steer: 0 }; this.steer = 0; }
  read(dt) {
    const on = a => [...this.held].some(c => KEYS[c].includes(a)) ? 1 : 0;
    let s = on('right') - on('left'), gas = on('gas') || this.t.gas || 0, brake = on('brake') || this.t.brake || 0, an = null;
    if (this.t.steer) an = this.t.steer;
    const p = navigator.getGamepads ? [...navigator.getGamepads()].find(Boolean) : null;
    if (p) {
      if (Math.abs(p.axes[0]) > .12) an = Math.sign(p.axes[0]) * ((Math.abs(p.axes[0]) - .12) / .88) ** 1.3;
      gas = Math.max(gas, p.buttons[7]?.value || 0); brake = Math.max(brake, p.buttons[6]?.value || 0); if (p.buttons[14]?.pressed) s = -1; if (p.buttons[15]?.pressed) s = 1;
      for (const b in PAD) { const d = p.buttons[b]?.pressed; if (d && !this.pad[b]) this.onTap(PAD[b]); this.pad[b] = d; }
    }
    if (an !== null) this.steer = an; else this.steer += clamp(s - this.steer, -(s ? 3.2 : 5) * dt, (s ? 3.2 : 5) * dt);
    return { steer: this.steer, gas, brake };
  }
}
