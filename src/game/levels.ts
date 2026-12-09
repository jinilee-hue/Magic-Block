// Game levels (phonics-kit README "공통 규칙: 레벨", user 2026-11-22): nobody picks one. START goes on at the level saved on
// this device (both players share it) and the end of a game sets the next one: up one after a game played well, the
// same after a middling one, down one after two poor games in a row. Each level is a little harder, the game's own way:
// a taller tower, the first letter's clue on the block ends fading out (launcher F9: the big letter on the ends let a
// child match the shape without reading), rhyme traps beside the m-blocks, fewer ✕.
// Two axes (phonics-kit README 「공통 규칙: 레벨」; user 2026-12-08: "lesson10까지는 이어서 할수 있게"): the lesson (1-10, the
// FPR K lesson whose sound the tower is about — words.json `lessons`) and, inside it, these six steps. After the last
// step of a lesson a game played well goes on to the next lesson at step 1; after Lesson 10's last step it stays there.
// Two poor games in a row go one step down, never below step 1 and never back to an earlier lesson.
import '../vendor/phonics-progress.js';
import { M_PER_GAME } from './tower';

/** the block ends: 'big' = the first letter alone, filling the end (as before levels); 'small' = the whole word, the first
 *  letter no bigger than the rest but still in the dark ink (the rest paler); 'word' = the whole word, no letter marked */
export type Ends = 'big' | 'small' | 'word';
export interface Level {
  /** layers × 3 blocks */
  layers: number;
  ends: Ends;
  /** the other words: every rhyme partner of the tower's m-words (pan/man, cap/map …), each next to its m-block */
  traps: boolean;
  /** wrong blocks a player may pick: the last one brings the tower down */
  strikes: number;
  /** m-words in the tower; the rest of the layers × 3 blocks are the other words (Unit 1's other lessons — a, s, t, p … —
   *  and the lesson pack's non-m words: a preview of the lessons to come) */
  m: number;
}
export const LEVELS: Level[] = [
  // never under the original 10 layers (user 2026-11-23: "블럭 갯수가 적어져서 그런지 좀 허전해 … 원래 갯수는 유지"):
  // level 1 has fewer m-words in the same 30 blocks, the other words fill the rest
  { layers: 10, m: 11, ends: 'big', traps: false, strikes: 3 },
  { layers: 10, m: 14, ends: 'big', traps: false, strikes: 3 },
  { layers: 10, m: 14, ends: 'small', traps: false, strikes: 3 },
  { layers: 11, m: 15, ends: 'small', traps: true, strikes: 3 },
  { layers: 12, m: 17, ends: 'word', traps: true, strikes: 3 },
  { layers: 12, m: 17, ends: 'word', traps: true, strikes: 2 },
];
/** m-words in a tower of this many layers (only for ?layers= tests; a level says its own `m`): the same share of the
 *  blocks as the 10-layer tower's 14 of 30 (10 → 14, 11 → 15, 12 → 17) */
export const mFor = (layers: number) => Math.round(layers * M_PER_GAME / 10);

/** a game played well (the tower didn't fall, ≥ 70 % of the pulled m-blocks read right), poorly (it fell, or < 40 %) */
export type Verdict = 'good' | 'ok' | 'poor';
export function verdict(toppled: boolean, read: number, pulled: number): Verdict {
  const rate = pulled ? read / pulled : 0;
  return toppled || rate < 0.4 ? 'poor' : rate >= 0.7 ? 'good' : 'ok';
}

/** the FPR K lessons the game goes through (words.json `lessons`: 1 = /m/ … 10 = /d/) */
export const LESSONS = 10;
const KEY = 'pj.level.v1';                  // { lesson, level, poor } — level = the step in the lesson, poor = poor games in a row
/** lesson = the FPR K lesson (1-10); level = the step inside it (1-6, LEVELS) */
export interface LevelState { lesson: number; level: number; poor: number }
const clamp = (n: number) => Math.min(LEVELS.length, Math.max(1, Math.round(n) || 1));
export const clampLesson = (n: number) => Math.min(LESSONS, Math.max(1, Math.round(n) || 1));

export function loadLevel(): LevelState {
  try {
    // a save from before the lessons ({ level, poor }) is Lesson 1 at that step
    const o = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<LevelState> | null;
    if (o && typeof o.level === 'number') return { lesson: clampLesson(o.lesson ?? 1), level: clamp(o.level), poor: o.poor === 1 ? 1 : 0 };
  } catch { /* private mode */ }
  // nothing of its own yet: the shared progress record's level (the step), if the launcher set one, and the lesson of its
  // newest game
  const rec = window.PhonicsProgress?.get('magic-block'), lv = rec?.level, ls = rec?.history?.[0]?.lesson;
  return { lesson: typeof ls === 'number' ? clampLesson(ls) : 1, level: typeof lv === 'number' ? clamp(lv) : 1, poor: 0 };
}

/** the lesson and step after a game: saved, and in the shared progress record when the step changed */
export function nextLevel(s: LevelState, v: Verdict): LevelState {
  const up = (): LevelState => s.level < LEVELS.length ? { lesson: s.lesson, level: s.level + 1, poor: 0 }
    : s.lesson < LESSONS ? { lesson: s.lesson + 1, level: 1, poor: 0 }
    : { lesson: s.lesson, level: s.level, poor: 0 };        // Lesson 10's last step: no lesson 11
  const n: LevelState = v === 'good' ? up()
    : v === 'ok' ? { lesson: s.lesson, level: s.level, poor: 0 }
    : s.poor >= 1 ? { lesson: s.lesson, level: clamp(s.level - 1), poor: 0 } : { lesson: s.lesson, level: s.level, poor: 1 };
  try { localStorage.setItem(KEY, JSON.stringify(n)); } catch { /* private mode */ }
  if (n.level !== s.level) { try { window.PhonicsProgress?.setLevel('magic-block', n.level); } catch (e) { console.warn('progress', e); } }
  return n;
}
