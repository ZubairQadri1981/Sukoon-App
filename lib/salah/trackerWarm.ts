/**
 * What the Salah Tracker draws on its first frame, read by the tap that opens it (lib/prefetch):
 * this month's records, today's prayer times (which prayers can be marked yet) and the streak
 * pause. With it the Tracker opens on the finished page instead of a spinner.
 */

import { PrayerTimesService, PrayerTimesData } from '../prayerTimes';
import { FRESH_MS } from '../prefetch';
import { loadPauseChecker } from '../streakPause';
import { DayData, readSalahMonth } from './trackerDays';

export interface SalahWarm {
  at: number;
  year: number;
  /** 0-based. */
  month: number;
  days: Record<string, DayData>;
  prayerTimes: PrayerTimesData | null;
  paused: (key: string) => boolean;
}

let last: SalahWarm | null = null;

/** Reads the Tracker's first-frame data for the month of `now`. Never throws. */
export async function warmSalahTracker(now = new Date()): Promise<void> {
  const year = now.getFullYear();
  const month = now.getMonth();
  try {
    const [days, times, paused] = await Promise.all([
      readSalahMonth(year, month),
      PrayerTimesService.getCachedPrayerTimes().catch(() => null),
      loadPauseChecker(),
    ]);
    last = { at: Date.now(), year, month, days, prayerTimes: times?.data ?? null, paused };
  } catch {
    // The Tracker loads as before.
  }
}

/** What `warmSalahTracker` read for this month in the last `FRESH_MS`, or null. */
export function salahWarm(year: number, month: number, now = Date.now()): SalahWarm | null {
  return last && last.year === year && last.month === month && now - last.at < FRESH_MS ? last : null;
}
