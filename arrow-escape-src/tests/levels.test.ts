// Every shipped level, checked against rules written again from scratch: this file walks
// arrows square by square and takes only the level data from the engine.
import { createHash } from 'node:crypto';
import { describe, expect, test } from 'vitest';
import { Board, LEVELS, freeLevel, makeLevel, solve, type Level } from '../src/engine.ts';
import { seedIndex } from '../src/levels.ts';
import { canon } from '../tools/common.ts';

const V = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const ALL = Array.from({ length: LEVELS }, (_, i) => makeLevel(i + 1, seedIndex(i + 1)));
const shape = (L: Level) => JSON.stringify([L.w, L.h, L.arrows, L.locks, L.twins, [...L.plates]]);

function rules(L: Level) {
  const { w, h } = L, occ = new Map<number, number>();
  L.arrows.forEach((a, i) => a.cells.forEach(c => occ.set(c, i)));
  const partners = (i: number) => L.twins.find(t => t.includes(i)) ?? [i];
  const clear = (live: Set<number>, i: number) => {
    const k = L.locks.find(k => k.lock === i); if (k && live.has(k.key)) return false;
    const c = L.arrows[i].cells.at(-1)!; let x = c % w, y = Math.floor(c / w), [dx, dy] = V[L.arrows[i].dir];
    for (let s = 0; s < 5000; s++) {
      x += dx; y += dy; if (x < 0 || y < 0 || x >= w || y >= h) return true;
      const q = y * w + x; if (occ.has(q) && live.has(occ.get(q)!)) return false;
      if (L.plates[q] === 1) [dx, dy] = [-dy, -dx]; else if (L.plates[q] === 2) [dx, dy] = [dy, dx];
    }
    return false;
  };
  return { partners, can: (live: Set<number>, i: number) => partners(i).every(j => clear(live, j)) };
}
function playOut(L: Level, compare: boolean): boolean {
  const r = rules(L), live = new Set(L.arrows.keys()), B = new Board(L);
  while (live.size) {
    const ok = [...live].filter(i => r.can(live, i)); if (!ok.length) return false;
    if (compare) expect(new Set(B.freeMoves().flatMap(i => B.group(i)))).toEqual(new Set(ok));
    const i = ok[Math.floor(Math.random() * ok.length)]; r.partners(i).forEach(j => live.delete(j)); B.remove(i);
  }
  return B.left === 0;
}
describe('the 1,500 levels', () => {
  test('are the ones players already have', () => {
    const H = createHash('sha256'); ALL.forEach(L => H.update(shape(L)));
    expect(H.digest('hex').slice(0, 16)).toBe('497f11283c76c61f'); // a change here changes everyone's levels
  });
  test('are well formed', () => {
    for (const L of ALL) {
      const seen = new Set<number>();
      for (const a of L.arrows) {
        expect(a.cells.length).toBeGreaterThan(1);
        a.cells.forEach((c, j) => {
          expect(seen.has(c) || L.grid[c] === -2 || L.plates[c] > 0).toBe(false); seen.add(c);
          if (j) { const p = a.cells[j - 1]; expect(Math.abs((p % L.w) - (c % L.w)) + Math.abs(Math.floor(p / L.w) - Math.floor(c / L.w))).toBe(1); }
        });
      }
    }
  });
  test('can be finished in any order of legal moves', () => { ALL.forEach((L, i) => { for (let k = 0; k < 4; k++) expect(playOut(L, k === 0), `level ${i + 1}`).toBe(true); }); });
  test('are all different, even turned or mirrored', () => { expect(new Set(ALL.map(canon)).size).toBe(LEVELS); });
  test('get harder from each route to the next', () => {
    const e = Array.from({ length: 30 }, (_, r) => ALL.slice(r * 50, r * 50 + 50).reduce((s, L) => s + solve(L).effort, 0));
    for (let r = 1; r < 30; r++) expect(e[r]).toBeGreaterThan(e[r - 1]);
  });
  test('teach each new rule where promised', () => {
    for (let k = 0; k < 5; k++) { expect(ALL[100 + k].locks.length).toBeGreaterThan(0); expect(ALL[250 + k].plates.some(p => p > 0)).toBe(true); expect(ALL[500 + k].twins.length).toBeGreaterThan(0); }
  });
});
test('free play and daily boards can be finished', () => { for (let s = 1; s <= 300; s++) expect(playOut(freeLevel(s * 7919, [60, 300, 800, 1400][s % 4]), false)).toBe(true); });
