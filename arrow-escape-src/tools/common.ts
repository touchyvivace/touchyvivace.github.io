import type { Level } from '../src/engine.ts';
/** Difficulty rhythm inside each ten levels, indexed by n % 10. */
export const BEAT = [1.3, 0.78, 0.86, 0.94, 1, 1.08, 0.8, 0.95, 1.05, 1.12];
const KNOTS = [[1, 6], [10, 22], [50, 66], [100, 98], [250, 170], [500, 250], [750, 310], [1000, 370], [1250, 440], [1500, 530]];
export function target(n: number): number {
  let i = 0;
  while (i < KNOTS.length - 2 && n > KNOTS[i + 1][0]) i++;
  const [a, x] = KNOTS[i], [b, y] = KNOTS[i + 1];
  return (x + ((y - x) * (n - a)) / (b - a)) * (n < 12 ? 1 : BEAT[n % 10]);
}
/** The same picture turned or mirrored gives the same key. */
export function canon(L: Level): string {
  const { w, h, arrows } = L, tag = new Map<number, string>();
  let best = '';
  for (const k of L.locks) { tag.set(k.lock, 'L'); tag.set(k.key, 'K'); }
  for (const t of L.twins) for (const a of t) tag.set(a, 'T');
  for (let s = 0; s < 8; s++) {
    const W = s & 4 ? h : w, H = s & 4 ? w : h;
    const f = (c: number) => { let x = c % w, y = (c / w) | 0; if (s & 1) x = w - 1 - x; if (s & 2) y = h - 1 - y; if (s & 4) [x, y] = [y, x]; return y * W + x; };
    const k = `${W}x${H}:` + arrows.map((a, i) => a.cells.map(f).join('.') + (tag.get(i) || '')).sort().join('|');
    if (!best || k < best) best = k;
  }
  return best;
}
