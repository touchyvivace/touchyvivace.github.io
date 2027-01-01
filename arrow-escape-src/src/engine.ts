// Arrow Escape: pure puzzle engine. No DOM, no Math.random, no Math.pow/sin/exp:
// only IEEE-exact operations, so level N is byte-for-byte the same in every browser.
//
// Rules. An arrow is a path of cells, tail to head. Tapping it sends it along its
// "track" (the straight line ahead of the head, bent 90 degrees by turn plates).
// It escapes if every cell of the track is free of arrows.
// Leaving only ever frees cells, so a legal move can never make a board unsolvable.
// Hence: a board is solvable  <=>  its "must leave first" graph has no cycle.

export interface Recipe { w: number; h: number; shape: string; minLen: number; maxLen: number; turn: number; tangle: number; locks: number; plates: number; twins: number }
/** cells run tail to head; dir is 0 up, 1 right, 2 down, 3 left. */
export interface Arrow { cells: number[]; dir: number }
export interface Level { w: number; h: number; shape: string; seed: number; grid: Int16Array; plates: Uint8Array; arrows: Arrow[]; locks: { lock: number; key: number }[]; twins: [number, number][]; n?: number; rc?: Recipe }
export interface Track { cells: number[]; exit: number }
export type Blocker = { type: 'lock'; arrow: number; by: number } | { type: 'hit'; arrow: number; by: number; dist: number };
export interface Solution { ok: boolean; order: number[]; waves: number; effort: number }

export const LEVELS = 1500, PER_ROUTE = 50, ROUTES = LEVELS / PER_ROUTE;
export const VOID = -2, EMPTY = -1;
export const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0]; // up, right, down, left
// Plates: 1 is "/", 2 is "\". Index by direction of travel.
const TURN: number[][] = [[], [1, 0, 3, 2], [3, 2, 1, 0]];

export interface Rng { (): number; int(n: number): number; shuffle<T>(a: T[]): T[] }
export function rng(seed: number): Rng {
  let a = seed >>> 0;
  const next = (() => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }) as Rng;
  next.int = (n: number) => Math.floor(next() * n);
  next.shuffle = <T>(a: T[]) => {
    for (let i = a.length - 1; i > 0; i--) { const j = next.int(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };
  return next;
}
export function mix(a: number, b: number): number {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  return (h ^ (h >>> 15)) >>> 0;
}

const abs = Math.abs;
// Board outlines, in coordinates from -1 to 1. Many are road-sign shapes.
export const SHAPES: Record<string, (x: number, y: number) => boolean> = {
  panel: () => true,
  octagon: (x, y) => abs(x) + abs(y) <= 1.42,
  ellipse: (x, y) => x * x + y * y <= 1.1,
  diamond: (x, y) => abs(x) + abs(y) <= 1.16,
  shield: (x, y) => y < 0.1 || abs(x) <= 1.1 - (y - 0.1) * 0.95,
  yield: (x, y) => abs(x) <= 1.05 - (y + 1) * 0.42,
  cross: (x, y) => abs(x) < 0.52 || abs(y) < 0.5,
  ring: (x, y) => abs(x) > 0.3 || abs(y) > 0.28,
  hourglass: (x, y) => abs(x) <= 0.42 + 0.62 * abs(y),
  arrow: (x, y) => (y < 0.05 ? abs(x) <= (y + 1.12) * 1.0 : abs(x) < 0.56),
  heart: (x, y) => (y < -0.35 ? abs(abs(x) - 0.5) <= 0.5 - (-0.35 - y) * 0.42 : abs(x) <= 1.08 - (y + 0.35) * 0.72),
  notch: (x, y) => !(abs(x) < 0.34 && (y < -0.62 || y > 0.62)),
};
const SHAPE_NAMES = Object.keys(SHAPES).slice(1);

// ---------- Level recipe: how big, which shape, which mechanics ----------
const KNOTS = [[1, 4, 5], [6, 5, 6], [20, 6, 8], [50, 7, 10], [120, 8, 11], [250, 10, 13], [450, 11, 15], [700, 12, 17], [1000, 14, 19], [1300, 15, 21], [1500, 16, 23]];
export const UNLOCK = { shapes: 16, locks: 101, plates: 251, twins: 501 };

export function recipe(n: number): Recipe {
  const r = rng(mix(n, 777));
  let i = 0;
  while (i < KNOTS.length - 2 && n > KNOTS[i + 1][0]) i++;
  const [n0, w0, h0] = KNOTS[i], [n1, w1, h1] = KNOTS[i + 1], f = Math.min(1, (n - n0) / (n1 - n0));
  const beat = n % 10; // rhythm: 1 and 6 are breathers, 0 is the summit
  const d = n < 20 ? 0 : beat === 0 ? 0.6 : beat === 1 || beat === 6 ? -1.2 : 0;
  const fw = w0 + (w1 - w0) * f + d, fh = h0 + (h1 - h0) * f + d;
  const shape = n >= UNLOCK.shapes && fw >= 6 && r() < 0.55 ? SHAPE_NAMES[r.int(SHAPE_NAMES.length)] : 'panel';
  const extra = shape === 'panel' ? 0 : 1.6; // cut-out boards lose cells, so give some back
  const w = Math.max(4, Math.min(16, Math.floor(fw + extra + r() * 0.99)));
  const h = Math.max(5, Math.min(23, Math.floor(fh + extra + r() * 0.99)));
  // A mechanic is guaranteed on the level that teaches it, then mixes in.
  const use = (at: number, p: number) => n >= at && (n < at + 5 || r() < p);
  const big = n > 800 ? 2 : 1;
  return {
    w, h, shape,
    minLen: 2, maxLen: n < 6 ? 4 : Math.min(shape === 'panel' ? 11 : 8, 5 + Math.floor(n / 130)),
    turn: 0.18 + Math.min(0.3, n / 2500),
    tangle: Math.min(0.95, 0.15 + n / 400),
    locks: use(UNLOCK.locks, 0.4) ? 1 + (n > UNLOCK.locks + 20 ? r.int(big + 1) : 0) : 0,
    plates: use(UNLOCK.plates, 0.45) ? 2 + r.int(1 + big) : 0,
    twins: use(UNLOCK.twins, 0.4) ? 1 + (n > UNLOCK.twins + 20 ? r.int(big) : 0) : 0,
  };
}

// ---------- Tracks ----------
export function trace(L: Pick<Level, 'w' | 'h' | 'plates'>, cell: number, dir: number): Track {
  const { w, h, plates } = L, out: number[] = [];
  let x = cell % w, y = (cell / w) | 0, d = dir;
  for (let guard = 0; guard < 4 * w * h; guard++) {
    x += DX[d]; y += DY[d];
    if (x < 0 || y < 0 || x >= w || y >= h) return { cells: out, exit: d };
    const c = y * w + x;
    out.push(c);
    if (plates[c]) d = TURN[plates[c]][d];
  }
  return { cells: out, exit: -1 };
}

// ---------- Generator ----------
// Grows arrows into empty space. Each one is accepted only if the dependency
// graph stays acyclic, so the board is solvable at every step of its making.
interface Candidate { path: number[]; dir: number; ray: number[]; block: Set<number>; wait: Set<number> }
export function generate(rc: Recipe, seed: number): Level {
  const r = rng(seed), { w, h } = rc, size = w * h;
  const grid = new Int16Array(size).fill(EMPTY), plates = new Uint8Array(size);
  const L: Level = { w, h, shape: rc.shape, seed, grid, plates, arrows: [], locks: [], twins: [] };
  const inside = SHAPES[rc.shape];
  for (let c = 0; c < size; c++) {
    if (!inside((2 * (c % w) + 1 - w) / w, (2 * ((c / w) | 0) + 1 - h) / h)) grid[c] = VOID;
  }
  const open: number[] = [];
  for (let c = 0; c < size; c++) if (grid[c] === EMPTY) open.push(c);

  const nbr = (c: number, d: number) => {
    const x = (c % w) + DX[d], y = ((c / w) | 0) + DY[d];
    return x < 0 || y < 0 || x >= w || y >= h ? -1 : y * w + x;
  };
  const free = (c: number) => c >= 0 && grid[c] === EMPTY && !plates[c];

  for (let k = 0, t = 0; k < rc.plates && t < 200; t++) {
    const c = open[r.int(open.length)];
    const x = c % w, y = (c / w) | 0;
    if (plates[c] || x < 1 || y < 1 || x > w - 2 || y > h - 2) continue;
    if ([0, 1, 2, 3].some(d => plates[nbr(c, d)])) continue;
    plates[c] = 1 + r.int(2); k++;
  }

  const rayAt: number[][] = Array.from({ length: size }, () => []); // cell -> arrows whose track crosses it
  const needs: Set<number>[] = [];                                     // arrow -> Set of arrows that must leave first
  const reaches = (starts: Iterable<number>, goals: Set<number>) => {                  // is any goal reachable along "needs"?
    const seen = new Set(starts), st = [...starts];
    while (st.length) {
      const a = st.pop()!;
      if (goals.has(a)) return true;
      for (const b of needs[a]) if (!seen.has(b)) { seen.add(b); st.push(b); }
    }
    return false;
  };
  const evaluate = (path: number[]): Candidate | null => {
    const head = path[path.length - 1], prev = path[path.length - 2];
    const dir = [0, 1, 2, 3].find(d => nbr(prev, d) === head)!;
    const tr = trace(L, head, dir);
    if (tr.exit < 0) return null;
    const own = new Set(path), block = new Set<number>();
    for (const c of tr.cells) { if (own.has(c)) return null; if (grid[c] >= 0) block.add(grid[c]); }
    const wait = new Set<number>();
    for (const c of path) for (const a of rayAt[c]) wait.add(a);
    if (block.size && wait.size && reaches(block, wait)) return null;
    return { path, dir, ray: tr.cells, block, wait };
  };
  const commit = (e: Candidate) => {
    const id = L.arrows.length;
    L.arrows.push({ cells: e.path, dir: e.dir });
    needs.push(e.block);
    for (const a of e.wait) needs[a].add(id);
    for (const c of e.path) grid[c] = id;
    for (const c of e.ray) rayAt[c].push(id);
  };
  const walk = (start: number) => {
    const len = rc.minLen + r.int(rc.maxLen - rc.minLen + 1), path = [start], used = new Set(path);
    let c = start, d = r.int(4);
    while (path.length < len) {
      const opts = [0, 1, 2, 3].filter(k => { const q = nbr(c, k); return free(q) && !used.has(q); });
      if (!opts.length) break;
      if (!opts.includes(d) || r() < rc.turn) d = opts[r.int(opts.length)];
      c = nbr(c, d); path.push(c); used.add(c);
    }
    return path;
  };
  for (let pass = 0; pass < 4; pass++) {
    for (const s of r.shuffle(open.slice())) {
      if (!free(s)) continue;
      const found: Candidate[] = [];
      for (let t = 0; t < 7; t++) {
        const p = walk(s);
        if (p.length < 2) continue;
        for (const q of [p, p.slice().reverse()]) { const e = evaluate(q); if (e) found.push(e); }
      }
      if (!found.length) continue;
      let best = found[r.int(found.length)];
      if (r() < rc.tangle) for (const e of found) if (e.block.size * 3 + e.path.length > best.block.size * 3 + best.path.length) best = e;
      commit(best);
    }
  }
  // Let tails grow into leftover gaps so the sign looks full.
  for (let moved = true, guard = 0; moved && guard < 6; guard++) {
    moved = false;
    for (let id = 0; id < L.arrows.length; id++) {
      const a = L.arrows[id];
      if (a.cells.length >= rc.maxLen + 3) continue;
      for (const d of r.shuffle([0, 1, 2, 3])) {
        const c = nbr(a.cells[0], d);
        if (!free(c) || rayAt[c].includes(id)) continue;
        const wait = new Set(rayAt[c]);
        if (wait.size && reaches([id], wait)) continue;
        a.cells.unshift(c); grid[c] = id; moved = true;
        for (const b of wait) needs[b].add(id);
        break;
      }
    }
  }
  // Padlocks: the locked arrow also waits for its key arrow.
  const count = L.arrows.length, busy = new Set<number>();
  const pick = (ok: (a: number, b: number) => boolean): [number, number] | null => {
    for (let t = 0; t < 60; t++) {
      const a = r.int(count), b = r.int(count);
      if (a !== b && !busy.has(a) && !busy.has(b) && ok(a, b)) { busy.add(a); busy.add(b); return [a, b]; }
    }
    return null;
  };
  for (let k = 0; k < rc.locks && count > 7; k++) {
    const p = pick((lock, key) => !reaches([key], new Set([lock])) && !reaches([lock], new Set([key])) && needs[key].size > 0);
    if (p) { L.locks.push({ lock: p[0], key: p[1] }); needs[p[0]].add(p[1]); }
  }
  // Twins leave together: two nodes of the graph merged into one.
  for (let k = 0; k < rc.twins && count > 9; k++) {
    const p = pick((a, b) => !reaches([a], new Set([b])) && !reaches([b], new Set([a])));
    if (p) {
      const [a, b] = p, both = new Set([...needs[a], ...needs[b]]);
      needs[a] = both; needs[b] = both;
      for (const s of needs) if (s.has(a) || s.has(b)) { s.add(a); s.add(b); }
      L.twins.push([a, b]);
    }
  }
  return L;
}

// ---------- Play state: the single source of truth for legal moves ----------
export class Board {
  L: Level; grid: Int16Array; gone: Uint8Array; left: number; tracks: Track[];
  twin = new Map<number, number>(); keyOf = new Map<number, number>();
  constructor(L: Level) {
    this.L = L;
    this.grid = Int16Array.from(L.grid);
    this.gone = new Uint8Array(L.arrows.length);
    this.left = L.arrows.length;
    this.tracks = L.arrows.map(a => trace(L, a.cells[a.cells.length - 1], a.dir));
    for (const [a, b] of L.twins) { this.twin.set(a, b); this.twin.set(b, a); }
    for (const k of L.locks) this.keyOf.set(k.lock, k.key);
  }
  group(id: number): number[] { const t = this.twin.get(id); return t === undefined ? [id] : [id, t]; }
  /** null if the arrow can leave, otherwise why not. */
  blocker(id: number): Blocker | null {
    for (const a of this.group(id)) {
      const key = this.keyOf.get(a);
      if (key !== undefined && !this.gone[key]) return { type: 'lock', arrow: a, by: key };
      const t = this.tracks[a].cells;
      for (let i = 0; i < t.length; i++) if (this.grid[t[i]] >= 0) return { type: 'hit', arrow: a, by: this.grid[t[i]], dist: i };
    }
    return null;
  }
  remove(id: number): number[] {
    const g = this.group(id);
    for (const a of g) { this.gone[a] = 1; this.left--; for (const c of this.L.arrows[a].cells) this.grid[c] = EMPTY; }
    return g;
  }
  freeMoves(): number[] {
    const out: number[] = [];
    for (let a = 0; a < this.gone.length; a++) {
      if (this.gone[a]) continue;
      const t = this.twin.get(a);
      if (t !== undefined && t < a) continue;
      if (!this.blocker(a)) out.push(a);
    }
    return out;
  }
}

// ---------- Solver and difficulty ----------
/** Clears free arrows wave by wave. Complete, because legal moves never hurt. */
export function solve(L: Level): Solution {
  const b = new Board(L), order: number[] = [];
  let waves = 0, effort = 0;
  while (b.left) {
    const f = b.freeMoves();
    if (!f.length) return { ok: false, order, waves, effort };
    waves++;
    // "effort": how many arrows a player inspects, on average, to find each safe one
    for (const id of f) { effort += b.left / f.length; for (const g of b.remove(id)) order.push(g); }
  }
  return { ok: true, order, waves, effort };
}

export const levelSeed = (n: number, k: number) => mix(n * 64 + k, 20270101);
export function makeLevel(n: number, k: number): Level {
  const rc = recipe(n), L = generate(rc, levelSeed(n, k));
  L.n = n; L.rc = rc;
  return L;
}
/** Free-play boards: same generator, any seed. Tries a few and keeps the hardest. */
export function freeLevel(seed: number, asLevel: number): Level {
  let best: Level | null = null, top = -1;
  const rc = recipe(asLevel);
  for (let k = 0; k < 5; k++) {
    const L = generate(rc, mix(seed, k + 1)), s = solve(L);
    if (s.ok && s.effort > top) { top = s.effort; best = L; }
  }
  best!.rc = rc;
  return best!;
}
