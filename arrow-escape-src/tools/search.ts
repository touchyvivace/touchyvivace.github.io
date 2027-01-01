// Picks the generator seed for each level whose difficulty is closest to the target curve.
// Changes the levels players see: run only after changing the generator, then run the tests.
import fs from 'node:fs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { Board, LEVELS, makeLevel, solve } from '../src/engine.ts';
import { target } from './common.ts';

const TRIES = Number(process.argv[2]) || 150, THREADS = 2;
interface Pick { n: number; k: number; pen: number }

function best(n: number): Pick {
  const T = target(n);
  let b: Pick = { n, k: 0, pen: Infinity };
  for (let k = 0; k < TRIES; k++) {
    const L = makeLevel(n, k), s = solve(L), rc = L.rc!, B = new Board(L);
    if (!s.ok) throw new Error(`unsolvable ${n} ${k}`);
    let cells = 0, full = 0, pen = Math.abs(Math.log(s.effort / T));
    L.grid.forEach((g, c) => { if (g !== -2 && !L.plates[c]) { cells++; if (g >= 0) full++; } });
    if (L.locks.length < rc.locks || L.twins.length < rc.twins) pen += 1;
    if (rc.plates && L.plates.reduce((u, p, c) => u + (p && B.tracks.some(t => t.cells.includes(c)) ? 1 : 0), 0) < rc.plates) pen += 1;
    pen += Math.max(0, 0.95 - full / cells) * 6;
    if (n < 4 && L.arrows.length > 6) pen += 0.5;
    if (pen < b.pen) b = { n, k, pen };
    if (k > 20 && b.pen < 0.015) break;
  }
  return b;
}
if (isMainThread) {
  const out: Pick[] = [];
  let done = 0;
  for (let w = 0; w < THREADS; w++) {
    const W = new Worker(new URL(import.meta.url), { workerData: w, argv: process.argv.slice(2) });
    W.on('message', (m: Pick) => { out[m.n - 1] = m; });
    W.on('exit', () => {
      if (++done < THREADS) return;
      const t = out.map(x => x.k.toString(36).padStart(2, '0')).join('');
      fs.writeFileSync(new URL('../src/levels.ts', import.meta.url), "// Two base-36 digits per level: which generator seed was chosen for it by tools/search.ts.\n// The board itself is rebuilt from that seed by engine.ts.\nconst TABLE =\n" + t.match(/.{1,100}/g)!.map(l => `  '${l}'`).join(' +\n') + ';\nexport const seedIndex = (n: number): number => parseInt(TABLE.substr((n - 1) * 2, 2), 36);\n');
    });
  }
} else for (let n = 1 + workerData; n <= LEVELS; n += THREADS) parentPort!.postMessage(best(n));
