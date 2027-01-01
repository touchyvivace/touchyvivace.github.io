// Draws a board on a canvas and animates it. Redraws only while something moves.
import { DX, DY, type Board, type Level } from './engine.ts';
import { palette, BOARD, blend, contrast, edgeOf, colourArrows, type BoardSkin, type Mode } from './palette.ts';

export interface Sign { name: string; panel: string; ink: string; rim: string; frame: string }
export interface Rect { x: number; y: number; w: number; h: number }
type Pt = [number, number];
interface Line { path: Pt[]; n: number; clear: number }
interface Paint { fill: string; edge: string; shine: string; stripe: string }
interface Anim { kind: 'go' | 'bump' | 'shake'; id: number; by: number; dist: number; t0: number; d: number; dust: number }
interface Bit { x: number; y: number; vx: number; vy: number; a: number; va: number; s: number; c: string; k: number }
interface Spark { x: number; y: number; vx: number; vy: number; r: number; t0: number; life: number; c: string }
interface Look { glow?: number; ring?: boolean; grow?: number; swell?: number }

/** Path2D/canvas roundRect, for browsers older than 2022. */
function box(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
// Rendering quality steps: sharpest first. The stage drops a step when frames run long.
const QUALITY = [{ dpr: 2.5, sparks: 260, bits: 90, glow: 7 }, { dpr: 1.75, sparks: 120, bits: 50, glow: 4 }, { dpr: 1.25, sparks: 40, bits: 24, glow: 2 }];

// Road-sign families. Each route uses one: its frame on the board, its plate on the level list.
export const SIGNS: Sign[] = [
  { name: 'Warning', panel: '#ffc61a', ink: '#17161a', rim: '#17161a', frame: '#ffc61a' },
  { name: 'Motorway', panel: '#0b5fd0', ink: '#ffffff', rim: '#ffffff', frame: '#0b5fd0' },
  { name: 'Roadworks', panel: '#ff7f1f', ink: '#1b120c', rim: '#1b120c', frame: '#ff7f1f' },
  { name: 'Mandatory', panel: '#ffffff', ink: '#1a1a1d', rim: '#d9202b', frame: '#d9202b' },
  { name: 'Heritage', panel: '#7a4222', ink: '#fff3df', rim: '#fff3df', frame: '#7a4222' },
  { name: 'Incident', panel: '#ff94b8', ink: '#1f1017', rim: '#1f1017', frame: '#ff94b8' },
];
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const ease = (t: number) => 1 - (1 - t) * (1 - t) * (1 - t);
const TAU = Math.PI * 2;

export class Stage {
  cv: HTMLCanvasElement; g: CanvasRenderingContext2D; panelCv: HTMLCanvasElement; panelKey: string;
  B!: Board; L!: Level; sign!: Sign; skin!: BoardSkin; lines: Line[] = []; paints: Paint[] = []; colours: number[] = [];
  zoom: number; px: number; py: number; base = 10; dpr = 1; W = 0; H = 0; rect: Rect | null = null;
  anims: Anim[]; bits: Bit[]; sparks: Spark[]; safe: boolean; mode: Mode;
  press: number | null = null; hint: number | null = null; peek: number | null = null; cursor: number | null = null;
  born = 0; hintAt = 0; last = 0; raf = 0; paused = false; quality = 0;
  private prev = 0; private slow = 0; private counted = 0;
  constructor(canvas: HTMLCanvasElement) {
    this.cv = canvas; this.g = canvas.getContext('2d')!;
    const nav = navigator as { deviceMemory?: number };
    if ((nav.deviceMemory ?? 8) <= 2 || (navigator.hardwareConcurrency ?? 8) <= 2) this.quality = 1;
    this.zoom = 1; this.px = 0; this.py = 0; this.anims = []; this.bits = []; this.sparks = []; this.safe = false; this.mode = 'light';
    this.frame = this.frame.bind(this);
    this.panelCv = document.createElement('canvas'); this.panelKey = '';
  }
  /** Light or dark board, vivid or colour-blind-safe arrows. Each arrow keeps its colour for the whole level. */
  setLook(mode = this.mode, safe = this.safe) {
    this.mode = mode; this.safe = safe; this.skin = BOARD[mode]; this.panelKey = '';
    this.paints = palette(safe, mode).map(c => ({ fill: c, stripe: contrast(c, '#17161a') > 3.5 ? '#17161a' : '#ffffff', edge: edgeOf(c, mode), shine: blend(c, '#ffffff', 0.5) }));
    if (this.L) { this.colours = colourArrows(this.L, safe, mode); this.wake(); }
  }
  paint(id: number) { return this.paints[this.colours[id]]; }
  load(board: Board, sign: Sign, intro = true) {
    this.B = board; this.L = board.L; this.sign = sign; this.sparks = []; this.setLook();
    const { w } = this.L, P = (c: number): Pt => [(c % w) + 0.5, ((c / w) | 0) + 0.5];
    this.lines = this.L.arrows.map((a, i) => {
      const body = a.cells.map(c => P(c)), t = board.tracks[i], path = body.concat(t.cells.map(c => P(c)));
      const e = path[path.length - 1];
      for (let k = 1; k <= 34; k++) path.push([e[0] + DX[t.exit] * k, e[1] + DY[t.exit] * k]);
      return { path, n: body.length - 1, clear: t.cells.length };
    });
    this.anims = []; this.bits = []; this.press = this.hint = this.peek = this.cursor = null;
    this.zoom = 1; this.px = this.py = 0; this.panelKey = '';
    this.born = intro && !calm.matches ? performance.now() : -1e9;
    this.fit(); this.wake();
  }
  /** rect: where the sign may sit, in canvas CSS pixels. */
  fit(rect = this.rect) {
    if (!rect) return;
    this.rect = rect;
    const dpr = Math.min(window.devicePixelRatio || 1, QUALITY[this.quality].dpr), W = this.cv.clientWidth, H = this.cv.clientHeight;
    if (this.cv.width !== Math.round(W * dpr) || this.cv.height !== Math.round(H * dpr)) { this.cv.width = Math.round(W * dpr); this.cv.height = Math.round(H * dpr); }
    this.dpr = dpr; this.W = W; this.H = H;
    if (!this.L) return;
    this.base = Math.max(4, Math.min(58, rect.w / (this.L.w + 1), rect.h / (this.L.h + 1)));
    this.clampPan(); this.wake();
  }
  clampPan() {
    if (!this.rect) return;
    const s = this.base * this.zoom, mx = Math.max(0, ((this.L.w + 1) * s - this.rect.w) / 2), my = Math.max(0, ((this.L.h + 1) * s - this.rect.h) / 2);
    this.px = Math.max(-mx, Math.min(mx, this.px)); this.py = Math.max(-my, Math.min(my, this.py));
  }
  get view() {
    const s = this.base * this.zoom, r = this.rect ?? { x: 0, y: 0, w: 0, h: 0 };
    return { s, x: r.x + r.w / 2 + this.px - (this.L.w * s) / 2, y: r.y + r.h / 2 + this.py - (this.L.h * s) / 2 };
  }
  zoomAt(z: number, x: number, y: number) {
    const a = this.view; z = Math.max(1, Math.min(3.2, z));
    const bx = (x - a.x) / a.s, by = (y - a.y) / a.s;
    this.zoom = z; const b = this.view;
    this.px += x - (b.x + bx * b.s); this.py += y - (b.y + by * b.s);
    this.clampPan(); this.wake();
  }
  pan(dx: number, dy: number) { this.px += dx; this.py += dy; this.clampPan(); this.wake(); }
  /** Arrow under a point, forgiving near misses. */
  pick(x: number, y: number): number | null {
    const q = this.rect;
    if (!q || !this.L) return null;
    if (this.zoom > 1 && (x < q.x - 8 || y < q.y || x > q.x + q.w + 8 || y > q.y + q.h)) return null;
    const { s, x: ox, y: oy } = this.view, { w, h } = this.L, bx = (x - ox) / s, by = (y - oy) / s;
    let best: number | null = null, bd = Math.max(0.75, Math.min(1.3, 16 / s));
    for (let r = Math.floor(by) - 1; r <= by + 1; r++) for (let c = Math.floor(bx) - 1; c <= bx + 1; c++) {
      if (r < 0 || c < 0 || r >= h || c >= w) continue;
      const id = this.B.grid[r * w + c];
      if (id < 0) continue;
      const d = Math.max(Math.abs(bx - c - 0.5), Math.abs(by - r - 0.5));
      if (d < bd) { bd = d; best = id; }
    }
    return best;
  }
  where(id: number) { const c = this.L.arrows[id].cells, m = c[c.length - 1], v = this.view, w = this.L.w; return { x: v.x + ((m % w) + 0.5) * v.s, y: v.y + (((m / w) | 0) + 0.5) * v.s }; }
  private add(kind: Anim['kind'], id: number, by = -1, dist = 0) { this.anims.push({ kind, id, by, dist, t0: performance.now(), d: 0, dust: 0 }); }
  launch(ids: number[]) { for (const id of ids) this.add('go', id); this.wake(); }
  bump(id: number, by: number, dist: number) {
    this.anims = this.anims.filter(a => !(a.kind === 'bump' && a.id === id));
    this.add('bump', id, by, dist); this.wake();
  }
  suggest(id: number) { this.hint = id; this.hintAt = performance.now(); this.wake(); }
  shake(id: number, other: number) { this.add('shake', id, other); this.wake(); }
  confetti() {
    if (calm.matches) return;
    for (let i = 0; i < QUALITY[this.quality].bits; i++) this.bits.push({ x: this.W * (0.15 + Math.random() * 0.7), y: this.H * 0.5, vx: (Math.random() - 0.5) * 560, vy: -260 - Math.random() * 560, a: Math.random() * TAU, va: (Math.random() - 0.5) * 9, s: 6 + Math.random() * 9, c: this.paints[i % this.paints.length].fill, k: i % 3 });
    this.last = performance.now(); this.wake();
  }
  /** Coloured dust behind an escaping arrow. */
  trailDust(a: Anim, now: number) {
    const l = this.lines[a.id], p = this.paint(a.id), from = a.dust;
    for (let d = Math.ceil(from * 2) / 2; d < a.d; d += 0.5) {
      const i = Math.min(l.path.length - 1, Math.round(d)), q = l.path[i];
      if (this.sparks.length < QUALITY[this.quality].sparks) this.sparks.push({ x: q[0] + (Math.random() - 0.5) * 0.3, y: q[1] + (Math.random() - 0.5) * 0.3, vx: (Math.random() - 0.5) * 1.6, vy: (Math.random() - 0.5) * 1.6, r: 0.07 + Math.random() * 0.11, t0: now, life: 380 + Math.random() * 360, c: Math.random() < 0.3 ? p.shine : p.fill });
    }
    a.dust = a.d;
  }
  get moving() { return this.anims.some(a => a.kind === 'go'); }
  /** Stop drawing altogether, for example while the app is in the background. */
  pause() { this.paused = true; this.sleep(); }
  unpause() { const late = performance.now() - this.last; for (const a of this.anims) a.t0 += late; this.paused = false; this.prev = 0; this.wake(); }
  wake() { if (!this.raf && !this.paused) this.raf = requestAnimationFrame(this.frame); }
  sleep() { cancelAnimationFrame(this.raf); this.raf = 0; }

  // ----- drawing -----
  /** The part of an arrow's path between arc lengths a and b, with rounded corners. */
  trail(path: Pt[], a: number, b: number) {
    const g = new Path2D(), at = (s: number): Pt => { const i = Math.max(0, Math.min(path.length - 2, Math.floor(s))), f = s - i; return [path[i][0] + (path[i + 1][0] - path[i][0]) * f, path[i][1] + (path[i + 1][1] - path[i][1]) * f]; };
    const p = at(a), e = at(b); let i = Math.floor(a) + 1;
    g.moveTo(p[0], p[1]);
    for (; i < b && i < path.length - 1; i++) {
      const c = path[i], n = i + 1 < b ? path[i + 1] : e, q = i - 1 > a ? path[i - 1] : p;
      if ((c[0] - q[0]) * (n[1] - c[1]) !== (c[1] - q[1]) * (n[0] - c[0])) g.arcTo(c[0], c[1], n[0], n[1], Math.min(0.42, Math.hypot(n[0] - c[0], n[1] - c[1]), Math.hypot(c[0] - q[0], c[1] - q[1])));
      else g.lineTo(c[0], c[1]);
    }
    g.lineTo(e[0], e[1]);
    const u = at(Math.max(0, b - 0.3)), v = at(b + 0.3);
    return { line: g, x: e[0], y: e[1], r: Math.atan2(v[1] - u[1], v[0] - u[0]) };
  }
  /** glow: 0 to 1, a soft halo in the arrow's own colour. ring: a neutral outline for keyboard focus. */
  arrow(id: number, s: number, { glow = 0, ring = false, grow = 1, swell = 0 }: Look = {}) {
    const g = this.g, l = this.lines[id], c = this.paint(id), b = s + l.n * grow, { line, x, y, r } = this.trail(l.path, s, Math.max(s + 0.02, b - 0.12));
    const head = new Path2D(), k = Math.cos(r), m = Math.sin(r), P = (u: number, v: number): Pt => [x + u * k - v * m, y + u * m + v * k];
    head.moveTo(...P(0.47, 0)); head.lineTo(...P(-0.1, -0.33)); head.lineTo(...P(-0.1, 0.33)); head.closePath();
    const coat = (col: string, w: number, h: number) => { g.strokeStyle = g.fillStyle = col; g.lineWidth = w; g.stroke(line); g.lineWidth = h; g.stroke(head); g.fill(head); };
    g.lineCap = g.lineJoin = 'round';
    if (ring) coat(this.skin.ink, 0.86, 0.5);
    if (glow) { const q = QUALITY[this.quality].glow; for (let w = 0; w < q; w++) { g.globalAlpha = (0.6 / q) * glow; coat(c.fill, 1.3 - (w * 0.84) / q, 1.02 - (w * 0.84) / q); } g.globalAlpha = 1; }
    coat(c.edge, 0.46 + swell, 0.22 + swell); coat(c.fill, 0.34 + swell, 0.1 + swell);
    if (this.B.twin.has(id)) {
      const t = this.L.twins.findIndex(t => t.includes(id));
      g.strokeStyle = c.stripe; g.lineWidth = 0.12; g.setLineDash(t ? [0.01, 0.24] : []); g.stroke(line); g.setLineDash([]);
    }
  }
  /** A cross on an arrow that is in the way: a shape, so it never depends on colour. */
  cross(id: number, off: number) {
    const g = this.g, l = this.lines[id], q = l.path[Math.min(l.n, Math.max(0, Math.round(l.n / 2)))];
    g.save(); g.translate(q[0] + off, q[1]); g.beginPath(); g.arc(0, 0, 0.44, 0, TAU); g.fillStyle = '#c2121f'; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 0.08; g.stroke();
    g.lineWidth = 0.14; g.lineCap = 'round'; g.beginPath(); g.moveTo(-0.16, -0.16); g.lineTo(0.16, 0.16); g.moveTo(0.16, -0.16); g.lineTo(-0.16, 0.16); g.stroke(); g.restore();
  }
  badge(id: number, s: number, kind: 'lock' | 'key', k: number) {
    const g = this.g, l = this.lines[id], i = s + Math.max(0, Math.floor((l.n - 1) / 2)), j = Math.floor(i), p = l.path[j], q = l.path[j + 1], f = i - j;
    g.save(); g.translate(p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f);
    g.beginPath(); g.arc(0, 0, 0.46, 0, TAU); g.fillStyle = k ? '#17161a' : '#ffffff'; g.fill(); g.lineWidth = 0.07; g.strokeStyle = k ? '#ffffff' : '#17161a'; g.stroke();
    g.fillStyle = g.strokeStyle = k ? '#ffffff' : '#17161a';
    if (kind === 'lock') {
      g.fillRect(-0.21, -0.04, 0.42, 0.29); g.lineWidth = 0.085; g.beginPath(); g.arc(0, -0.06, 0.13, Math.PI, 0); g.stroke();
    } else {
      g.lineWidth = 0.1; g.beginPath(); g.arc(-0.14, 0, 0.11, 0, TAU); g.stroke();
      g.beginPath(); g.moveTo(-0.03, 0); g.lineTo(0.3, 0); g.moveTo(0.26, 0); g.lineTo(0.26, 0.13); g.moveTo(0.13, 0); g.lineTo(0.13, 0.11); g.lineCap = 'butt'; g.stroke();
    }
    g.restore();
  }
  panel() {
    // The sign's outline is the board's cells, fattened three times: rim, panel edge, inner line.
    const { s, x, y } = this.view, { L, sign, skin, dpr } = this, key = [s, x, y, this.cv.width, this.cv.height, sign.name, this.mode].join();
    if (key !== this.panelKey) {
      this.panelKey = key;
      const c = this.panelCv; c.width = this.cv.width; c.height = this.cv.height;
      const g = c.getContext('2d')!; g.setTransform(dpr * s, 0, 0, dpr * s, dpr * x, dpr * y);
      const p = new Path2D();
      for (let r = 0; r < L.h; r++) for (let a = 0; a < L.w;) {
        if (L.grid[r * L.w + a] === -2) { a++; continue; }
        let b = a; while (b < L.w && L.grid[r * L.w + b] !== -2) b++;
        p.rect(a, r, b - a, 1); if (r + 1 < L.h) for (let q = a; q < b; q++) if (L.grid[(r + 1) * L.w + q] !== -2) p.rect(q, r + 0.5, 1, 1);
        a = b;
      }
      g.lineJoin = 'round';
      const coat = (col: string, w: number) => { g.fillStyle = g.strokeStyle = col; g.lineWidth = w; g.stroke(p); g.fill(p); };
      g.save(); g.translate(0, 0.16); coat('rgba(10,8,20,.28)', 1.0); g.restore();
      coat(sign.frame, 1.0); coat(skin.panel, 0.5);
      g.fillStyle = skin.dot;
      for (let i = 0; i < L.grid.length; i++) if (L.grid[i] !== -2 && !L.plates[i]) { g.beginPath(); g.arc((i % L.w) + 0.5, ((i / L.w) | 0) + 0.5, 0.06, 0, TAU); g.fill(); }
      for (let i = 0; i < L.grid.length; i++) if (L.plates[i]) {
        const cx = (i % L.w) + 0.5, cy = ((i / L.w) | 0) + 0.5, d = L.plates[i] === 1 ? 1 : -1;
        g.fillStyle = skin.ink; g.beginPath(); box(g, cx - 0.45, cy - 0.45, 0.9, 0.9, 0.16); g.fill();
        g.strokeStyle = skin.panel; g.lineWidth = 0.2; g.lineCap = 'round'; g.beginPath(); g.moveTo(cx - 0.24, cy + 0.24 * d); g.lineTo(cx + 0.24, cy - 0.24 * d); g.stroke();
      }
    }
    this.g.setTransform(1, 0, 0, 1, 0, 0); this.g.drawImage(this.panelCv, 0, 0);
  }
  dashes(id: number, now: number) {
    const g = this.g, l = this.lines[id], b = this.B.tracks[id].cells, stop = b.findIndex(c => this.B.grid[c] >= 0);
    const end = stop < 0 ? l.clear + 1.2 : stop + 0.45;
    const { line } = this.trail(l.path, l.n + 0.55, l.n + Math.max(0.6, end));
    g.lineCap = 'round'; g.strokeStyle = stop < 0 ? this.skin.ink : this.skin.bad; g.globalAlpha = 0.85; g.lineWidth = 0.14; g.setLineDash([0.02, 0.32]); g.lineDashOffset = -(now / 350) % 0.34; g.stroke(line); g.setLineDash([]); g.globalAlpha = 1;
    return stop < 0 ? null : this.B.grid[b[stop]];
  }
  /** Watches real frame times while things move; two bad stretches in a row lower the quality a step. */
  private gauge(now: number) {
    const dt = now - this.prev; this.prev = now;
    if (dt <= 0 || dt > 120 || !(this.anims.length || this.bits.length)) return; // idle gap, not a slow frame
    this.counted++; if (dt > 24) this.slow++;
    if (this.counted < 45) return;
    if (this.slow > 18 && this.quality < QUALITY.length - 1) { this.quality++; this.fit(); }
    this.counted = this.slow = 0;
  }
  frame(now: number) {
    this.raf = 0; this.gauge(now);
    if (!this.L || !this.rect || !this.W) return;
    const g = this.g, { dpr, L, B } = this;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.cv.width, this.cv.height);
    g.save();
    if (this.zoom > 1) { const r = this.rect; g.beginPath(); box(g, (r.x - 8) * dpr, r.y * dpr, (r.w + 16) * dpr, r.h * dpr, 14 * dpr); g.clip(); } // keep a zoomed board clear of the controls
    this.panel();
    const { s, x, y } = this.view;
    g.setTransform(dpr * s, 0, 0, dpr * s, dpr * x, dpr * y);
    const on = new Map<number, number>(), sway = new Map<number, number>(), crosses: [number, number][] = [], slow = calm.matches ? 0.5 : 1;
    this.anims = this.anims.filter(a => {
      const t = now - a.t0;
      if (a.kind === 'go') { const u = t / 1000, d = 5 * u + 44 * u * u, l = this.lines[a.id]; if (calm.matches ? t > 160 : d > Math.min(l.n + l.clear + 14, l.path.length - l.n - 2)) return false; a.d = d; if (!calm.matches) this.trailDust(a, now); return true; }
      const span = a.kind === 'bump' ? 760 : 480;
      if (t > span * slow) return false;
      const k = t / span, wob = calm.matches ? 0 : Math.sin(k * 26) * 0.085 * (1 - k); // gentle, dying away
      if (a.kind === 'bump') {
        const far = Math.min(a.dist, 6) + 0.16; on.set(a.id, calm.matches ? 0 : k < 0.25 ? far * (k / 0.25) * (k / 0.25) : far * (1 - ease((k - 0.25) / 0.75)));
        if (k > 0.25 || calm.matches) { sway.set(a.by, wob); sway.set(a.id, wob); crosses.push([a.by, wob]); }
      } else { sway.set(a.id, wob); sway.set(a.by, wob); }
      return true;
    });
    const group = (id: number | null) => (id === null ? [] : B.group(id)), pulsing = this.hint !== null && !calm.matches && now - this.hintAt < 12000, beat = !pulsing ? 0.7 : 0.5 + 0.5 * Math.sin(now / 210);
    let busy = this.anims.length > 0, age = now - this.born;
    const near = new Set(group(this.press)), hinted = new Set(group(this.hint)), late: (() => void)[] = [];
    for (let id = 0; id < L.arrows.length; id++) {
      if (B.gone[id]) continue;
      const wait = id * 9, grow = age > wait + 260 ? 1 : ease(Math.max(0, (age - wait) / 260));
      if (grow < 1) busy = true;
      if (grow <= 0) continue;
      const opt: Look = { grow, ring: id === this.cursor };
      if (hinted.has(id)) { opt.glow = 0.5 + beat; opt.swell = 0.09 * beat; if (pulsing) busy = true; }
      else if (near.has(id) || sway.has(id) || opt.ring) opt.glow = 1;
      const draw = () => { const o = sway.get(id) || 0; if (o) { g.save(); g.translate(o, o * 0.4); } this.arrow(id, on.get(id) || 0, opt); if (o) g.restore(); };
      if (opt.glow) late.push(draw); else draw(); // glowing arrows sit on top of their neighbours
    }
    for (const draw of late) draw();
    for (const id of this.peek !== null ? group(this.peek) : group(this.hint)) if (!B.gone[id]) { const h = this.dashes(id, now); if (h !== null) crosses.push([h, 0]); if (pulsing || this.peek !== null) busy = true; }
    L.locks.forEach((k, i) => {
      if (B.gone[k.key] || age < 300) return;
      if (!B.gone[k.lock]) this.badge(k.lock, on.get(k.lock) || 0, 'lock', i);
      this.badge(k.key, on.get(k.key) || 0, 'key', i);
    });
    for (const [id, o] of crosses) if (!B.gone[id]) this.cross(id, o);
    if (this.sparks.length) {
      busy = true;
      this.sparks = this.sparks.filter(p => {
        const k = (now - p.t0) / p.life; if (k >= 1) return false;
        const t = k * p.life / 1000; g.globalAlpha = (1 - k) * 0.9; g.fillStyle = p.c; g.beginPath(); g.arc(p.x + p.vx * t, p.y + p.vy * t, p.r * (1 - k * 0.6), 0, TAU); g.fill(); return true;
      });
      g.globalAlpha = 1;
    }
    for (const a of this.anims) if (a.kind === 'go') {
      if (calm.matches) { g.globalAlpha = Math.max(0, 1 - (now - a.t0) / 160); this.arrow(a.id, 0); g.globalAlpha = 1; } else this.arrow(a.id, a.d, { glow: 0.7 });
    }
    g.restore();
    if (this.bits.length) {
      const dt = Math.min(0.04, (now - this.last) / 1000); busy = true;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.bits = this.bits.filter(b => {
        b.vy += 900 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.va * dt;
        g.save(); g.translate(b.x, b.y); g.rotate(b.a); g.fillStyle = b.c; g.beginPath();
        if (b.k === 1) g.arc(0, 0, b.s * 0.45, 0, TAU); else if (b.k === 2) g.rect(-b.s * 0.7, -b.s * 0.3, b.s * 1.4, b.s * 0.6);
        else for (const [u, v] of [[1, 0], [0.1, -0.8], [0.1, -0.3], [-1, -0.3], [-1, 0.3], [0.1, 0.3], [0.1, 0.8]]) g.lineTo(u * b.s, v * b.s);
        g.fill(); g.restore(); return b.y < this.H + 30;
      });
    }
    this.last = now;
    if (busy) this.wake();
  }
}
