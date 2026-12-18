// Points and the saved top-ten tables. No DOM, so tests can use it.
export const POINTS = { metre: 1, air: 500, near: 250, clean: 300, evaded: 1000, second: 100, condition: 20, noTow: 1000, restart: 2000 };
export const LABELS = { dist: 'Distance', time: 'Time bonus', air: 'Air time', near: 'Near misses', ranger: 'Rangers', cond: 'Condition', tow: 'No tows used' };
export const RUN = 'full-run', SIZE = 10;

export const total = p => Object.values(p).reduce((a, b) => a + b, 0);
export const initials = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3);

// Time bonus counts down from the slowest bronze time.
export function finishBonus(w) {
  w.pts.dist = w.stage.length * POINTS.metre;
  w.pts.time = Math.round(Math.max(0, w.stage.par * 1.3 - w.total) * POINTS.second);
  w.pts.cond = Math.round(w.cond) * POINTS.condition;
  w.pts.tow = w.towed ? 0 : POINTS.noTow;
}

export function table(all, id) {
  const t = all?.[id];
  return Array.isArray(t) ? t.filter(e => e && Number.isFinite(e.score)).slice(0, SIZE) : [];
}

// Adds an entry if it makes the top ten. Returns its place from 1, or 0. Ties rank below earlier scores.
export function submit(all, id, entry) {
  const t = table(all, id); let i = t.findIndex(e => entry.score > e.score); if (i < 0) i = t.length;
  if (entry.score <= 0 || i >= SIZE) return 0;
  t.splice(i, 0, entry); all[id] = t.slice(0, SIZE); return i + 1;
}
