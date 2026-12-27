/**
 * personalStreak — the Salah Tracker's "Prayer Streak" (pure).
 *
 * Moved out of app/tools/salah-tracker.tsx unchanged, plus the pause:
 *   Walk back day by day from today, adding up the prayers marked prayed / jamaah / qasr, until a
 *   day with none. Today may be empty (it is not over yet). The number is the total prayers in that
 *   unbroken run.
 *   A PAUSED day (lib/streakPause: menstruation, post-natal bleeding) never breaks the run; any
 *   prayers marked on it still count.
 *
 * This is the user's own streak only. Salah Buddy friend streaks (lib/salah/streakMath.ts) are
 * separate and never paused.
 */

export type SalahMark = 'none' | 'prayed' | 'jamaah' | 'qasr' | 'missed';
/** One stored day: { fajr, zuhr, asr, maghrib, isha } marks (any extra fields are ignored). */
export type SalahDay = object;

export function countPrayed(day: SalahDay | null | undefined): number {
  if (!day) return 0;
  return Object.values(day).filter((v) => v === 'prayed' || v === 'jamaah' || v === 'qasr').length;
}

/** `YYYY-MM-DD` of a device-local date (the Tracker's storage keys). */
export function localKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function personalStreak(
  days: Readonly<Record<string, SalahDay | undefined>>,
  today: Date = new Date(),
  isPaused: (key: string) => boolean = () => false,
  maxDays = 365,
): number {
  let total = 0;
  const d = new Date(today);
  for (let i = 0; i < maxDays; i++) {
    const key = localKey(d);
    const prayed = countPrayed(days[key]);
    if (prayed > 0) total += prayed;
    else if (i !== 0 && !isPaused(key)) break; // today may still be empty; a paused day waits
    d.setDate(d.getDate() - 1);
  }
  return total;
}
