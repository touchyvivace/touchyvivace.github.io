// Achievements. Each is a count to reach, so progress can be shown, and pays out hints.
import type { Store } from './save.ts';
export interface Award { id: string; name: string; how: string; goal: number; hints: number; at: (s: Store) => number }
const cleared = (s: Store) => s.cleared, has = (n: number) => (s: Store) => (s.levels.has(n) ? 1 : 0);
export const AWARDS: Award[] = [
  { id: 'first', name: 'First exit', how: 'Clear your first level', goal: 1, hints: 1, at: cleared },
  { id: 'route', name: 'Route driver', how: 'Clear 50 levels', goal: 50, hints: 3, at: cleared },
  { id: 'c250', name: 'Long haul', how: 'Clear 250 levels', goal: 250, hints: 5, at: cleared },
  { id: 'c750', name: 'Halfway house', how: 'Clear 750 levels', goal: 750, hints: 10, at: cleared },
  { id: 'c1500', name: 'End of the road', how: 'Clear all 1,500 levels', goal: 1500, hints: 20, at: cleared },
  { id: 'clean10', name: 'Clean licence', how: 'Finish 10 boards without a mistake', goal: 10, hints: 2, at: s => s.data.flawless },
  { id: 'clean100', name: 'Advanced driver', how: 'Finish 100 boards without a mistake', goal: 100, hints: 8, at: s => s.data.flawless },
  { id: 'freed1k', name: 'Traffic controller', how: 'Free 1,000 arrows', goal: 1000, hints: 4, at: s => s.data.freed },
  { id: 'freed10k', name: 'Rush hour', how: 'Free 10,000 arrows', goal: 10000, hints: 10, at: s => s.data.freed },
  { id: 'streak3', name: 'Commuter', how: 'Finish the daily puzzle 3 days in a row', goal: 3, hints: 2, at: s => s.data.bestStreak },
  { id: 'streak7', name: 'Season ticket', how: 'Finish the daily puzzle 7 days in a row', goal: 7, hints: 4, at: s => s.data.bestStreak },
  { id: 'streak30', name: 'Regular', how: 'Finish the daily puzzle 30 days in a row', goal: 30, hints: 15, at: s => s.data.bestStreak },
  { id: 'lock', name: 'Key holder', how: 'Clear level 101, the first padlock', goal: 1, hints: 2, at: has(101) },
  { id: 'plate', name: 'Right turn', how: 'Clear level 251, the first turn plates', goal: 1, hints: 2, at: has(251) },
  { id: 'twin', name: 'Convoy', how: 'Clear level 501, the first twins', goal: 1, hints: 2, at: has(501) },
  { id: 'free10', name: 'Scenic route', how: 'Finish 10 free play boards', goal: 10, hints: 2, at: s => s.data.free },
];
/** Hands out anything newly reached and returns it. */
export function grantAwards(s: Store): Award[] {
  const won = AWARDS.filter(a => !s.awards.has(a.id) && a.at(s) >= a.goal);
  for (const a of won) { s.award(a.id); s.data.hints = Math.min(99, s.data.hints + a.hints); }
  return won;
}
