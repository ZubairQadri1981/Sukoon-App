/**
 * streakPause — days the PERSONAL Salah streak waits instead of breaking. ON THIS DEVICE ONLY.
 *
 * For days a woman is not required to pray (menstruation, post-natal bleeding), a gap in the
 * Salah Tracker should not read as a broken streak. Two sources pause a day:
 *   • a pause the user switches on in the fasting screen (a range, open-ended while it is on);
 *   • a Ramadan day marked "missed: menstruation" in the fasting log.
 *
 * Only the personal streak (lib/salah/personalStreak.ts, the Tracker's "Prayer Streak") reads this.
 * Salah Buddy friend streaks are shared through Firestore and are deliberately NOT paused: pausing
 * them would tell the friend why.
 *
 * Stored under `sukoon_private_pause_v1` (outside every backup / sync sweep; see lib/fastingLog.ts).
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { FastingStore, menstruationKeys } from './fastingLog';
import { FRESH_MS } from './prefetch';

export interface PauseRange {
  /** First paused day, `YYYY-MM-DD` (device-local). */
  from: string;
  /** Last paused day; null while the pause is still on. */
  to: string | null;
}

export const STREAK_PAUSE_KEY = 'sukoon_private_pause_v1';

/** A pause left on switches itself off after this many days (the longest excused stretch). */
export const PAUSE_MAX_DAYS = 40;

const KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

/** `key` moved by `n` calendar days (via local noon, so DST never skips a day). */
export function addDaysKey(key: string, n: number): string {
  const [y, m, d] = key.split('-').map(Number);
  const t = new Date(y, m - 1, d + n, 12);
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
}

/** The last day a range pauses: its `to`, or for an open one the cap. */
export function lastPausedDay(r: PauseRange): string {
  return r.to ?? addDaysKey(r.from, PAUSE_MAX_DAYS - 1);
}

export function parsePauses(raw: string | null | undefined): PauseRange[] {
  if (!raw) return [];
  try {
    const a = JSON.parse(raw);
    if (!Array.isArray(a)) return [];
    return a
      .filter((r) => r && KEY_RE.test(r.from) && (r.to === null || KEY_RE.test(r.to)) && (r.to === null || r.to >= r.from))
      .map((r) => ({ from: r.from, to: r.to }));
  } catch {
    return [];
  }
}

/** Is `key` paused by a range, or listed in `extra` (e.g. menstruation days from the fasting log)? */
export function isPaused(ranges: ReadonlyArray<PauseRange>, key: string, extra?: ReadonlySet<string>): boolean {
  if (extra?.has(key)) return true;
  return ranges.some((r) => key >= r.from && key <= lastPausedDay(r));
}

/** Add a closed range (from ≤ to) or an open one (to = null). Pure. */
export function setPause(ranges: ReadonlyArray<PauseRange>, from: string, to: string | null): PauseRange[] {
  if (!KEY_RE.test(from) || (to !== null && (!KEY_RE.test(to) || to < from))) return [...ranges];
  return [...ranges, { from, to }];
}

/** The pause that is on `today`: open, and not yet past its cap. */
export function activePause(ranges: ReadonlyArray<PauseRange>, today: string): PauseRange | null {
  return ranges.find((r) => r.to === null && today <= lastPausedDay(r)) ?? null;
}

/** Switch it off: every open range ends on `today` (today stays paused), or at its cap if that came first. Pure. */
export function endPause(ranges: ReadonlyArray<PauseRange>, today: string): PauseRange[] {
  return ranges.map((r) => {
    if (r.to !== null) return r;
    const cap = lastPausedDay(r);
    return { from: r.from, to: today < r.from ? r.from : today > cap ? cap : today };
  });
}

/** Switch the pause on from `today` (no-op if already on; a lapsed open one is closed first). Pure. */
export function startPause(ranges: ReadonlyArray<PauseRange>, today: string): PauseRange[] {
  if (activePause(ranges, today)) return [...ranges];
  return setPause(endPause(ranges, today), today, null);
}

/** The last read or write, in memory only (see `fresh`). */
let lastSeen: { at: number; ranges: PauseRange[] } | null = null;

export const StreakPauseStore = {
  async load(): Promise<PauseRange[]> {
    try {
      const ranges = parsePauses(await AsyncStorage.getItem(STREAK_PAUSE_KEY));
      lastSeen = { at: Date.now(), ranges };
      return ranges;
    } catch {
      return [];
    }
  },

  /** As FastingStore.fresh: what was read or written in the last `FRESH_MS`, else null. */
  fresh(now = Date.now()): PauseRange[] | null {
    return lastSeen && now - lastSeen.at < FRESH_MS ? lastSeen.ranges : null;
  },

  async save(ranges: PauseRange[]): Promise<void> {
    lastSeen = { at: Date.now(), ranges };
    await AsyncStorage.setItem(STREAK_PAUSE_KEY, JSON.stringify(ranges));
  },
};

/** Everything that pauses a day, as one predicate for the streak. Never throws (nothing paused). */
export async function loadPauseChecker(): Promise<(key: string) => boolean> {
  try {
    const [ranges, log] = await Promise.all([StreakPauseStore.load(), FastingStore.load()]);
    const excused = menstruationKeys(log);
    if (!ranges.length && !excused.size) return () => false;
    return (key: string) => isPaused(ranges, key, excused);
  } catch {
    return () => false;
  }
}
