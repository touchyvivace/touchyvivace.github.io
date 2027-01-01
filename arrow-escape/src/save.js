// Player progress. Kept in this browser, and, when the page runs on claude.ai for a
// signed-in player, also in a private per-player document so it follows them across devices.
import { LEVELS } from './engine.js';
const KEY = 'arrow-escape.save.v1', RUN = 'arrow-escape.run.v1';

const fresh = () => ({
  v: 1, t: 0, epoch: 0, stars: '0'.repeat(LEVELS), hints: 5, dailyLast: '', streak: 0, bestStreak: 0, dailies: 0,
  freed: 0, flawless: 0, free: 0, seen: {}, sound: true, buzz: true, track: true, openAll: false, safe: false,
});
const num = (v, d) => (Number.isFinite(v) && v >= 0 ? Math.floor(v) : d);
export function clean(o) {
  const f = fresh();
  if (!o || typeof o !== 'object') return f;
  for (const k of ['t', 'epoch', 'hints', 'streak', 'bestStreak', 'dailies', 'freed', 'flawless', 'free']) f[k] = num(o[k], f[k]);
  for (const k of ['sound', 'buzz', 'track', 'openAll', 'safe']) if (typeof o[k] === 'boolean') f[k] = o[k];
  if (typeof o.stars === 'string' && /^[0-3]*$/.test(o.stars)) f.stars = o.stars.slice(0, LEVELS).padEnd(LEVELS, '0');
  if (typeof o.dailyLast === 'string' && /^\d{4}-\d\d-\d\d$/.test(o.dailyLast)) f.dailyLast = o.dailyLast;
  if (o.seen && typeof o.seen === 'object') for (const k of Object.keys(o.seen)) f.seen[k] = true;
  return f;
}
/** Two devices: the newer save wins, but a star once earned is never lost. */
export function merge(a, b) {
  if (a.epoch !== b.epoch) return clean(a.epoch > b.epoch ? a : b); // a reset beats older saves
  const [n, o] = a.t >= b.t ? [a, b] : [b, a], m = clean(n);
  m.stars = [...n.stars].map((c, i) => (c > o.stars[i] ? c : o.stars[i])).join('');
  for (const k of ['bestStreak', 'dailies', 'freed', 'flawless', 'free']) m[k] = Math.max(a[k], b[k]);
  if (o.dailyLast > m.dailyLast) { m.dailyLast = o.dailyLast; m.streak = o.streak; }
  m.seen = { ...o.seen, ...n.seen };
  return m;
}
const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const write = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };

export const store = {
  data: clean(read(KEY)), cloud: null, where: 'this browser', onchange: () => {},
  star(n) { return +this.data.stars[n - 1]; },
  setStar(n, s) { const a = this.data.stars; if (s > +a[n - 1]) this.data.stars = a.slice(0, n - 1) + s + a.slice(n); },
  get total() { let t = 0; for (const c of this.data.stars) t += +c; return t; },
  get cleared() { let t = 0; for (const c of this.data.stars) if (c > '0') t++; return t; },
  /** First level not yet cleared. */
  get next() { const i = this.data.stars.indexOf('0'); return i < 0 ? LEVELS : i + 1; },
  isOpen(n) { return this.data.openAll || n <= this.next || this.star(n) > 0; },
  save() {
    this.data.t = Date.now();
    write(KEY, this.data);
    if (this.cloud) { clearTimeout(this.timer); this.timer = setTimeout(() => this.push(), 2500); }
  },
  async push() {
    if (this.busy) { this.again = true; return; }
    this.busy = true;
    try { await this.cloud.set({ json: JSON.stringify(this.data) }); } catch { /* the local copy still holds */ }
    this.busy = false;
    if (this.again) { this.again = false; this.push(); }
  },
  async connect() {
    try {
      if (!window.claude?.use) return;
      const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
      if (!db || !user) return;
      const id = await user.id();
      if (!id) return;
      const doc = db.doc('data/users/' + id + '/save'), snap = await doc.get();
      if (!snap.exists && snap.metadata?.fromCache) return; // can't tell, so don't overwrite
      if (snap.exists) {
        let o = null;
        try { o = JSON.parse(snap.data().json); } catch { /* unreadable: keep local */ }
        if (o) { this.data = merge(this.data, clean(o)); write(KEY, this.data); }
      }
      this.cloud = doc; this.where = 'your Claude account';
      if (this.data.t) this.push();
      this.onchange();
    } catch { /* offline or not signed in: local only */ }
  },
  run: () => read(RUN),
  saveRun: r => write(RUN, r),
  reset() { const { sound, buzz, track, safe, epoch } = this.data; this.data = { ...fresh(), sound, buzz, track, safe, epoch: epoch + 1 }; this.data.t = Date.now(); write(KEY, this.data); write(RUN, null); if (this.cloud) this.push(); },
};
export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const yesterday = () => { const d = new Date(); d.setDate(d.getDate() - 1); return today(d); };
