// Arrow colours: the two palettes, readable outlines, and who gets which colour.
import type { Level } from './engine.ts';
export type Mode = 'light' | 'dark';
export interface BoardSkin { panel: string; ink: string; dot: string; bad: string }
export const VIVID = ['#FF6B6B', '#FF922B', '#FFD43B', '#51CF66', '#20C997', '#4DABF7', '#4263EB', '#9775FA', '#F783AC', '#E64980'];
// Found by search: the seven colours whose closest pair stays furthest apart as seen with
// normal vision, protanopia, deuteranopia and tritanopia. They differ in lightness as well as hue.
// The dark board has its own set, so that no arrow sinks into it.
export const SAFE = {
  light: ['#ECC113', '#33FFFF', '#FF0066', '#6600FF', '#9999FF', '#000080', '#760A0A'],
  dark: ['#FFFF00', '#66FFFF', '#EC1313', '#C113EC', '#B2A1F7', '#008080', '#FF9900'],
};
export const palette = (safe: boolean, mode: Mode) => (safe ? SAFE[mode] : VIVID);
export const BOARD: Record<Mode, BoardSkin> = {
  light: { panel: '#ffffff', ink: '#1b2233', dot: 'rgba(27,34,51,.16)', bad: '#c2121f' },
  dark: { panel: '#171c30', ink: '#f4f6ff', dot: 'rgba(244,246,255,.18)', bad: '#ff8f8f' },
};
const rgb = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const hex = (c: number[]) => '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
const lin = (h: string) => rgb(h).map(v => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const lum = (h: string) => { const [r, g, b] = lin(h); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contrast = (a: string, b: string) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
export const blend = (a: string, b: string, t: number) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * t)); };
/** Outline of the same hue, pushed away from the board until it reaches 4.5:1. */
export function edgeOf(c: string, mode: Mode): string {
  const bg = BOARD[mode].panel, to = mode === 'light' ? '#12081c' : '#ffffff';
  for (let t = mode === 'light' ? 0.25 : 0; t < 1; t += 0.05) { const e = blend(c, to, t); if (contrast(e, bg) >= 4.5) return e; }
  return to;
}
// Perceptual distance (OKLab x 100), optionally as seen with each type of colour blindness.
const CVD = [
  [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
  [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]],
];
function lab([r, g, b]: number[]) {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
const gap = (a: number[], b: number[]) => 100 * Math.hypot(...lab(a).map((v, i) => v - lab(b)[i]));
const see = (c: number[], M: number[][]) => M.map(r => Math.max(0, Math.min(1, r[0] * c[0] + r[1] * c[1] + r[2] * c[2])));
const table = (pal: string[], blind: boolean) => pal.map(a => pal.map(b => { const x = lin(a), y = lin(b); return Math.min(gap(x, y), ...(blind ? CVD.map(M => gap(see(x, M), see(y, M))) : [])); }));
const DIST = { vivid: table(VIVID, false), light: table(SAFE.light, true), dark: table(SAFE.dark, true) };
export const distances = (safe: boolean, mode: Mode) => (safe ? DIST[mode] : DIST.vivid);

/** Side-by-side arrows: Map of neighbour -> 1 (shares an edge) or 0.5 (corner only). */
export function neighbours(L: Level): Map<number, number>[] {
  const { w, h, grid } = L, out = L.arrows.map(() => new Map<number, number>());
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const a = grid[y * w + x]; if (a < 0) continue;
    for (const [dx, dy, k] of [[1, 0, 1], [0, 1, 1], [1, 1, 0.5], [-1, 1, 0.5]]) {
      const u = x + dx, v = y + dy; if (u < 0 || u >= w || v >= h) continue;
      const b = grid[v * w + u]; if (b < 0 || b === a) continue;
      out[a].set(b, Math.max(k, out[a].get(b) || 0)); out[b].set(a, Math.max(k, out[b].get(a) || 0));
    }
  }
  return out;
}
/**
 * One palette index per arrow. Most-constrained arrow first; each takes the colour that
 * stands apart from its neighbours, with a nudge towards colours used least so far.
 * Depends only on the board, so a level always looks the same.
 */
export function colourArrows(L: Level, safe = false, mode: Mode = 'light'): number[] {
  const D = distances(safe, mode), N = D.length, nb = neighbours(L), n = L.arrows.length, col: number[] = new Array(n).fill(-1), used: number[] = new Array(N).fill(0);
  const clash = (i: number, c: number) => { let m = 99; for (const [j, k] of nb[i]) if (col[j] >= 0) m = Math.min(m, D[c][col[j]] / k); return m; };
  const paint = (i: number) => {
    if (col[i] >= 0) used[col[i]]--;
    let best = 0, bs = -1e9;
    for (let q = 0; q < N; q++) {
      const c = (q + L.seed + i * 3) % N, m = clash(i, c), s = Math.min(m, 24) * 3 - used[c] * (60 / (n / N + 1)) * 0.5;
      if (s > bs) { bs = s; best = c; }
    }
    col[i] = best; used[best]++;
  };
  for (let k = 0; k < n; k++) {
    let pick = -1, ps = -1;
    for (let i = 0; i < n; i++) if (col[i] < 0) { let s = 0; for (const [j, w] of nb[i]) s += col[j] >= 0 ? w * 10 : w; if (s > ps) { ps = s; pick = i; } }
    paint(pick);
  }
  for (let pass = 0; pass < 4; pass++) for (let i = 0; i < n; i++) if (clash(i, col[i]) < 20) paint(i);
  return col;
}
