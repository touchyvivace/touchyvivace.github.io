import { expect, test } from 'vitest';
import { LEVELS, makeLevel } from '../src/engine.ts';
import { seedIndex } from '../src/levels.ts';
import { BOARD, colourArrows, contrast, distances, edgeOf, neighbours, palette, type Mode } from '../src/palette.ts';

for (const [safe, mode, floor] of [[false, 'light', 12], [true, 'light', 15], [true, 'dark', 15]] as [boolean, Mode, number][]) {
  test(`touching arrows look different: ${safe ? 'colour-blind' : 'vivid'} palette, ${mode} board`, () => {
    const D = distances(safe, mode); let least = 99;
    for (let n = 1; n <= LEVELS; n++) {
      const L = makeLevel(n, seedIndex(n)), c = colourArrows(L, safe, mode);
      neighbours(L).forEach((m, i) => m.forEach((k, j) => { if (k === 1 && j > i) least = Math.min(least, D[c[i]][c[j]]); }));
    }
    expect(least).toBeGreaterThan(floor);
  });
}
test('every arrow outline reaches 4.5:1 against its board', () => {
  for (const mode of ['light', 'dark'] as Mode[]) for (const safe of [false, true]) for (const c of palette(safe, mode)) expect(contrast(edgeOf(c, mode), BOARD[mode].panel)).toBeGreaterThanOrEqual(4.5);
});
