// Everything the player would hate to lose, in IndexedDB. Each completed level, daily and
// award is its own row, so one bad write can never damage the rest.
import Dexie, { type Table } from 'dexie';
import { LEVELS } from './engine.ts';

export type Theme = 'auto' | 'light' | 'dark';
export type PlayMode = 'level' | 'daily' | 'free';
export interface Profile {
  id: 'me'; t: number; epoch: number; hints: number; dailyLast: string; streak: number; bestStreak: number;
  freed: number; flawless: number; boards: number; free: number; taps: number; seconds: number; hintsUsed: number;
  seen: Record<string, boolean>; sound: boolean; buzz: boolean; track: boolean; openAll: boolean; safe: boolean; theme: Theme;
}
export interface LevelRow { n: number; stars: number; time: number; taps: number }
export interface DailyRow { day: string; stars: number; time: number }
export interface AwardRow { id: string; at: number }
/** An unfinished board. Only the moves are kept; the board is rebuilt from its seed. */
export interface Run { mode: PlayMode; n?: number; day?: string; seed?: number; as?: number; label?: string; moves: number[]; mistakes: number; rescued: boolean; hints: number; taps: number; time: number }
export interface Snapshot { profile: Profile; levels: LevelRow[]; dailies: DailyRow[]; awards: AwardRow[]; runs: Run[] }

export const SAVE_VERSION = 2;
const LEGACY_SAVE = 'arrow-escape.save.v1', LEGACY_RUN = 'arrow-escape.run.v1', FALLBACK = 'arrow-escape.save.v2';
const MODES: PlayMode[] = ['level', 'daily', 'free'];

export const freshProfile = (): Profile => ({
  id: 'me', t: 0, epoch: 0, hints: 5, dailyLast: '', streak: 0, bestStreak: 0, freed: 0, flawless: 0, boards: 0, free: 0, taps: 0, seconds: 0, hintsUsed: 0,
  seen: {}, sound: true, buzz: true, track: true, openAll: false, safe: false, theme: 'auto',
});
export const emptySnapshot = (): Snapshot => ({ profile: freshProfile(), levels: [], dailies: [], awards: [], runs: [] });

// ---------- Reading untrusted or older data ----------
type Loose = Record<string, unknown>;
const isObj = (o: unknown): o is Loose => typeof o === 'object' && o !== null && !Array.isArray(o);
const num = (v: unknown, d = 0, max = 1e9) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.min(max, Math.floor(v)) : d);
const list = (v: unknown): Loose[] => (Array.isArray(v) ? v.filter(isObj) : []);
const isDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v);
const uniq = <T, K>(rows: T[], key: (r: T) => K) => [...new Map(rows.map(r => [key(r), r])).values()];

function cleanRun(o: Loose): Run | null {
  const mode = MODES.find(m => m === o.mode);
  if (!mode || !Array.isArray(o.moves)) return null;
  const run: Run = { mode, moves: o.moves.filter((m): m is number => Number.isInteger(m) && (m as number) >= 0), mistakes: num(o.mistakes, 0, 2), rescued: !!o.rescued, hints: num(o.hints), taps: num(o.taps), time: num(o.time) };
  if (mode === 'level') { run.n = num(o.n); if (run.n < 1 || run.n > LEVELS) return null; }
  else { run.seed = num(o.seed, 0, 2 ** 32); run.as = num(o.as); if (run.as < 1 || run.as > LEVELS) return null; }
  if (mode === 'daily') { if (!isDay(o.day)) return null; run.day = o.day; }
  if (typeof o.label === 'string') run.label = o.label.slice(0, 20);
  return run;
}
/** Each step lifts a save one version. Old backups and old browsers both come through here. */
const MIGRATIONS: Record<number, (o: Loose) => Loose> = {
  // v1 kept one flat object with the stars as a 1,500-character string.
  1: o => ({
    v: 2,
    profile: { ...o, boards: [...String(o.stars ?? '')].filter(c => c > '0').length + num(o.dailies) + num(o.free) },
    levels: [...String(o.stars ?? '')].map((c, i) => ({ n: i + 1, stars: +c })).filter(l => l.stars > 0),
    dailies: isDay(o.dailyLast) ? [{ day: o.dailyLast, stars: 1 }] : [],
    awards: [], runs: isObj(o.run) ? [o.run] : [],
  }),
};
export function parseSnapshot(raw: unknown): Snapshot | null {
  if (!isObj(raw)) return null;
  let o = raw;
  for (let v = num(o.v); v < SAVE_VERSION; v = num(o.v)) { const up = MIGRATIONS[v]; if (!up) return null; o = up(o); }
  if (num(o.v) !== SAVE_VERSION || !isObj(o.profile)) return null; // made by a newer version, or not ours
  const p = freshProfile(), q = o.profile;
  for (const k of ['t', 'epoch', 'hints', 'streak', 'bestStreak', 'freed', 'flawless', 'boards', 'free', 'taps', 'seconds', 'hintsUsed'] as const) p[k] = num(q[k], p[k], k === 't' ? 1e15 : k === 'hints' ? 99 : 1e9);
  for (const k of ['sound', 'buzz', 'track', 'openAll', 'safe'] as const) if (typeof q[k] === 'boolean') p[k] = q[k];
  if (q.theme === 'light' || q.theme === 'dark') p.theme = q.theme;
  if (isDay(q.dailyLast)) p.dailyLast = q.dailyLast;
  if (isObj(q.seen)) for (const k of Object.keys(q.seen).slice(0, 50)) p.seen[k] = true;
  return {
    profile: p,
    levels: uniq(list(o.levels).map(l => ({ n: num(l.n), stars: num(l.stars, 0, 3), time: num(l.time), taps: num(l.taps) })).filter(l => l.n >= 1 && l.n <= LEVELS && l.stars > 0), l => l.n),
    dailies: uniq(list(o.dailies).filter(d => isDay(d.day)).map(d => ({ day: d.day as string, stars: num(d.stars, 1, 3), time: num(d.time) })), d => d.day),
    awards: uniq(list(o.awards).filter(a => typeof a.id === 'string').map(a => ({ id: (a.id as string).slice(0, 40), at: num(a.at, 0, 1e15) })), a => a.id),
    runs: uniq(list(o.runs).map(cleanRun).filter((r): r is Run => r !== null), r => r.mode),
  };
}
const least = (a: number, b: number) => (a && b ? Math.min(a, b) : a || b);
/** Combines two saves. The newer one decides settings; nothing earned in either is lost. */
export function mergeSnapshots(a: Snapshot, b: Snapshot): Snapshot {
  if (a.profile.epoch !== b.profile.epoch) return a.profile.epoch > b.profile.epoch ? a : b; // "erase" beats older saves
  const [n, o] = a.profile.t >= b.profile.t ? [a, b] : [b, a], p = { ...n.profile, seen: { ...o.profile.seen, ...n.profile.seen } };
  for (const k of ['bestStreak', 'freed', 'flawless', 'boards', 'free', 'taps', 'seconds', 'hintsUsed'] as const) p[k] = Math.max(a.profile[k], b.profile[k]);
  if (o.profile.dailyLast > p.dailyLast) { p.dailyLast = o.profile.dailyLast; p.streak = o.profile.streak; }
  const levels = new Map(o.levels.map(l => [l.n, l]));
  for (const l of n.levels) { const q = levels.get(l.n); levels.set(l.n, q ? { n: l.n, stars: Math.max(l.stars, q.stars), time: least(l.time, q.time), taps: least(l.taps, q.taps) } : l); }
  return { profile: p, levels: [...levels.values()], dailies: uniq([...o.dailies, ...n.dailies], d => d.day), awards: uniq([...n.awards, ...o.awards], x => x.id), runs: uniq([...o.runs, ...n.runs], r => r.mode) };
}

// ---------- Database ----------
export class GameDB extends Dexie {
  profile!: Table<Profile, string>; levels!: Table<LevelRow, number>; dailies!: Table<DailyRow, string>; awards!: Table<AwardRow, string>; runs!: Table<Run, string>;
  constructor(name = 'arrow-escape') {
    super(name);
    // To change the tables: add this.version(2).stores({...}).upgrade(tx => ...) below, and keep this line.
    this.version(1).stores({ profile: 'id', levels: 'n', dailies: 'day', awards: 'id', runs: 'mode' });
  }
}
const readJSON = (k: string): unknown => { try { return JSON.parse(localStorage.getItem(k) ?? 'null'); } catch { return null; } };
const writeJSON = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* full or blocked */ } };

export class Store {
  data: Profile = freshProfile();
  levels = new Map<number, LevelRow>(); dailies = new Map<string, DailyRow>(); awards = new Map<string, AwardRow>(); runs = new Map<PlayMode, Run>();
  db: GameDB | null = null;
  /** Resolves when every write so far has landed. */
  settled: Promise<unknown> = Promise.resolve();
  private opened = false;

  async open(db = new GameDB()): Promise<void> {
    let snap: Snapshot | null = null;
    try {
      await Promise.race([db.open(), new Promise((_, no) => setTimeout(() => no(new Error('timeout')), 4000))]);
      this.db = db;
      db.on('versionchange', () => { db.close(); this.db = null; }); // a newer version in another tab needs the database
      snap = await this.read();
    } catch { this.db = null; } // private browsing or blocked storage: fall back to localStorage
    const old = parseSnapshot(this.legacy()), spare = parseSnapshot(readJSON(FALLBACK));
    for (const s of [spare, old]) if (s) snap = snap ? mergeSnapshots(snap, s) : s;
    this.adopt(snap ?? emptySnapshot());
    this.opened = true;
    if (old || spare) { // copy in first, remove the old copy only once that has worked
      await this.writeAll();
      if (this.db) try { for (const k of [LEGACY_SAVE, LEGACY_RUN, FALLBACK]) localStorage.removeItem(k); } catch { /* harmless */ }
    }
  }
  private legacy(): unknown { const s = readJSON(LEGACY_SAVE), run = readJSON(LEGACY_RUN); return isObj(s) ? { ...s, v: 1, run } : null; }
  private async read(): Promise<Snapshot | null> {
    const d = this.db!, [profile, levels, dailies, awards, runs] = await Promise.all([d.profile.get('me'), d.levels.toArray(), d.dailies.toArray(), d.awards.toArray(), d.runs.toArray()]);
    return profile ? parseSnapshot({ v: SAVE_VERSION, profile, levels, dailies, awards, runs }) : null;
  }
  private adopt(s: Snapshot) {
    this.data = s.profile; this.levels = new Map(s.levels.map(l => [l.n, l])); this.dailies = new Map(s.dailies.map(d => [d.day, d]));
    this.awards = new Map(s.awards.map(a => [a.id, a])); this.runs = new Map(s.runs.map(r => [r.mode, r]));
  }
  snapshot(): Snapshot { return { profile: { ...this.data }, levels: [...this.levels.values()], dailies: [...this.dailies.values()], awards: [...this.awards.values()], runs: [...this.runs.values()] }; }

  private queue(job: (d: GameDB) => Promise<unknown>) {
    if (!this.opened) return;
    if (!this.db) { writeJSON(FALLBACK, { v: SAVE_VERSION, ...this.snapshot() }); return; }
    this.settled = this.settled.then(() => (this.db ? job(this.db) : undefined)).catch(() => writeJSON(FALLBACK, { v: SAVE_VERSION, ...this.snapshot() }));
  }
  private async writeAll() {
    const s = this.snapshot();
    this.queue(d => d.transaction('rw', [d.profile, d.levels, d.dailies, d.awards, d.runs], async () => {
      await Promise.all([d.levels.clear(), d.dailies.clear(), d.awards.clear(), d.runs.clear()]);
      await Promise.all([d.profile.put(s.profile), d.levels.bulkPut(s.levels), d.dailies.bulkPut(s.dailies), d.awards.bulkPut(s.awards), d.runs.bulkPut(s.runs)]);
    }));
    await this.settled;
  }

  // ----- what the game calls -----
  save() { this.data.t = Date.now(); const p = { ...this.data, seen: { ...this.data.seen } }; this.queue(d => d.profile.put(p)); }
  saveRun(r: Run) { const c = { ...r, moves: r.moves.slice() }; this.runs.set(r.mode, c); this.queue(d => d.runs.put(c)); }
  dropRun(mode: PlayMode) { this.runs.delete(mode); this.queue(d => d.runs.delete(mode)); }
  /** Keeps the best of each figure. */
  record(n: number, stars: number, time: number, taps: number) {
    const q = this.levels.get(n), r = { n, stars: Math.max(stars, q?.stars ?? 0), time: least(Math.round(time), q?.time ?? 0), taps: least(taps, q?.taps ?? 0) };
    this.levels.set(n, r); this.queue(d => d.levels.put(r));
  }
  recordDaily(row: DailyRow) { this.dailies.set(row.day, row); this.queue(d => d.dailies.put(row)); }
  award(id: string) { const r = { id, at: Date.now() }; this.awards.set(id, r); this.queue(d => d.awards.put(r)); }
  star(n: number) { return this.levels.get(n)?.stars ?? 0; }
  get total() { let t = 0; for (const l of this.levels.values()) t += l.stars; return t; }
  get cleared() { return this.levels.size; }
  /** First level not cleared yet. */
  get next() { let n = 1; while (n < LEVELS && this.levels.has(n)) n++; return n; }
  isOpen(n: number) { return this.data.openAll || this.levels.has(n) || n <= this.next; }

  /** Picks up what another tab saved while this one was in the background. */
  async refresh() { if (!this.db) return; await this.settled; const s = await this.read().catch(() => null); if (s) this.adopt({ ...mergeSnapshots(s, this.snapshot()), runs: s.runs }); }
  exportText(): string { return JSON.stringify({ app: 'arrow-escape', v: SAVE_VERSION, exported: new Date().toISOString(), ...this.snapshot() }); }
  /** Adds a backup to what is here. Returns false, changing nothing, if the file is not a usable backup. */
  async importText(text: string): Promise<boolean> {
    let raw: unknown; try { raw = JSON.parse(text); } catch { return false; }
    if (!isObj(raw) || (raw.app !== 'arrow-escape' && !('stars' in raw))) return false;
    const s = parseSnapshot(raw); if (!s) return false;
    s.profile.epoch = this.data.epoch;
    this.adopt(mergeSnapshots(this.snapshot(), s)); this.data.t = Date.now();
    await this.writeAll(); return true;
  }
  async reset() {
    const { sound, buzz, track, safe, theme, epoch } = this.data;
    this.adopt({ ...emptySnapshot(), profile: { ...freshProfile(), sound, buzz, track, safe, theme, epoch: epoch + 1, t: Date.now() } });
    await this.writeAll();
  }
}
export const store = new Store();
export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const yesterday = () => { const d = new Date(); d.setDate(d.getDate() - 1); return today(d); };
