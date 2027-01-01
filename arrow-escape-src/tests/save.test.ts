import { beforeEach, expect, test } from 'vitest';
import { AWARDS, grantAwards } from '../src/awards.ts';
import { GameDB, Store, emptySnapshot, mergeSnapshots, parseSnapshot, type Run } from '../src/save.ts';

let name = '', k = 0;
beforeEach(() => { name = 'test-' + ++k; localStorage.clear(); });
const opened = async () => { const s = new Store(); await s.open(new GameDB(name)); return s; };
const run: Run = { mode: 'level', n: 7, moves: [3, 1, 4], mistakes: 1, rescued: false, hints: 0, taps: 4, time: 12 };

test('progress is there after a restart', async () => {
  const a = await opened();
  a.record(1, 3, 20, 8); a.record(2, 1, 30, 12); a.saveRun(run); a.recordDaily({ day: '2027-01-02', stars: 2, time: 50 }); a.award('first'); a.data.theme = 'dark'; a.data.hints = 9; a.save();
  await a.settled; a.db!.close();
  const b = await opened();
  expect([b.total, b.cleared, b.next, b.data.hints, b.data.theme]).toEqual([4, 2, 3, 9, 'dark']);
  expect(b.runs.get('level')).toEqual(run); expect(b.dailies.size).toBe(1); expect(b.awards.has('first')).toBe(true);
});
test('a worse replay never lowers a level', async () => {
  const a = await opened(); a.record(5, 3, 20, 8); a.record(5, 1, 90, 30); a.record(5, 2, 10, 9);
  expect(a.levels.get(5)).toEqual({ n: 5, stars: 3, time: 10, taps: 8 });
});
test('the first version’s save moves into the database, once', async () => {
  const stars = '3321' + '0'.repeat(1496);
  localStorage.setItem('arrow-escape.save.v1', JSON.stringify({ v: 1, t: 5, epoch: 0, stars, hints: 11, dailyLast: '2027-01-01', streak: 2, bestStreak: 2, dailies: 2, freed: 40, flawless: 2, free: 1, seen: { locks: true }, sound: false, buzz: true, track: true, openAll: false, safe: true }));
  localStorage.setItem('arrow-escape.run.v1', JSON.stringify({ mode: 'level', n: 5, moves: [0, 2], mistakes: 1, rescued: false, hints: 0, time: 3.4 }));
  const a = await opened();
  expect([a.total, a.next, a.data.hints, a.data.streak, a.data.sound, a.data.safe]).toEqual([9, 5, 11, 2, false, true]);
  expect(a.runs.get('level')?.moves).toEqual([0, 2]);
  expect(localStorage.getItem('arrow-escape.save.v1')).toBeNull();
  a.db!.close(); expect((await opened()).total).toBe(9);
});
test('a backup restores on another device and never loses anything', async () => {
  const a = await opened(); a.record(1, 3, 10, 5); a.record(2, 2, 10, 5); a.save(); const file = a.exportText();
  name += 'b'; const b = await opened(); b.record(2, 3, 50, 9); b.record(3, 1, 5, 5); b.save();
  expect(await b.importText(file)).toBe(true);
  expect([1, 2, 3].map(n => b.star(n))).toEqual([3, 3, 1]); expect(b.levels.get(2)!.time).toBe(10);
  b.db!.close(); expect((await opened()).total).toBe(7);
});
test('bad files change nothing', async () => {
  const a = await opened(); a.record(1, 3, 10, 5);
  for (const t of ['', 'hello', '[]', '{}', '{"app":"other"}', '{"app":"arrow-escape","v":99,"profile":{}}', '{"app":"arrow-escape","v":2}']) expect(await a.importText(t)).toBe(false);
  expect(a.total).toBe(3);
});
test('damaged values are cleaned, not trusted', () => {
  const s = parseSnapshot({ v: 2, profile: { hints: 1e9, streak: -4, theme: 'x', sound: 'yes' }, levels: [{ n: 0, stars: 3 }, { n: 9, stars: 77 }, { n: 1501, stars: 1 }, null], runs: [{ mode: 'level', n: 4, moves: 'x' }, { mode: 'hack', moves: [] }], awards: 'no' })!;
  expect([s.profile.hints, s.profile.streak, s.profile.theme, s.profile.sound]).toEqual([99, 0, 'auto', true]);
  expect(s.levels).toEqual([{ n: 9, stars: 3, time: 0, taps: 0 }]); expect(s.runs).toEqual([]);
});
test('erasing wins over an older copy', async () => {
  const a = await opened(); a.record(1, 3, 10, 5); a.save(); const old = a.snapshot(); await a.reset();
  expect(mergeSnapshots(old, a.snapshot()).levels).toEqual([]); a.db!.close(); expect((await opened()).total).toBe(0);
});
test('without IndexedDB it falls back to localStorage, then moves back', async () => {
  const broken = new GameDB(name); broken.open = () => Promise.reject(new Error('blocked')) as never;
  const a = new Store(); await a.open(broken); a.record(1, 2, 10, 5); a.save();
  const b = await opened(); expect(b.total).toBe(2); expect(localStorage.getItem('arrow-escape.save.v2')).toBeNull();
});
test('awards pay out once', async () => {
  const a = await opened(); a.record(1, 3, 10, 5);
  expect(grantAwards(a).map(x => x.id)).toEqual(['first']); expect(a.data.hints).toBe(6); expect(grantAwards(a)).toEqual([]);
  expect(new Set(AWARDS.map(x => x.id)).size).toBe(AWARDS.length); expect(emptySnapshot().levels).toEqual([]);
});
