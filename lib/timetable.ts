/**
 * timetable — the pure half of the monthly prayer timetable (no storage, no React).
 *
 *  • monthWindow: which civil month to show IN THE LOCATION'S ZONE, and an instant on its first day
 *    to hand to `PrayerTimesService.getUpcomingDays` (which reads the civil day of that instant in
 *    the location's zone). The instant sits near noon, so a DST hour can never push it off the day.
 *  • timetableRows: the engine's days → display rows (clock text in the location's zone, the Hijri
 *    day with the user's sighting adjustment, today and Fridays marked).
 *
 * The times are the engine's (`UpcomingDay.instants`); nothing is recomputed here.
 */

import type { PrayerKey } from './prayerEngine';
import { dayKeyIn, formatInstantIn, msUntilNextMidnightIn } from './prayerZone';
import { gregorianToHijriAdjusted, hijriMonthName } from './hijri';

const DAY_MS = 86_400_000;
const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS_SHORT_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKDAYS_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const TIMETABLE_KEYS: PrayerKey[] = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];

/** How far ahead the month stepper may go (this month + 11). */
export const MAX_MONTHS_AHEAD = 11;

export interface MonthWindow {
  year: number;
  /** 1–12 */
  month: number;
  days: number;
  /** An instant on day 1 of the month (near noon there): pass it as `start` to getUpcomingDays. */
  start: Date;
  /** "December 2026" */
  label: string;
}

function parseKey(key: string): { y: number; m: number; d: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  return m ? { y: +m[1], m: +m[2], d: +m[3] } : null;
}

/**
 * The civil month `monthOffset` months from the one `now` falls in, in `tz` (device zone when
 * omitted). `monthOffset` is clamped to 0 … MAX_MONTHS_AHEAD.
 */
export function monthWindow(tz: string | null | undefined, now: number, monthOffset = 0): MonthWindow {
  const off = Math.max(0, Math.min(MAX_MONTHS_AHEAD, Math.trunc(monthOffset) || 0));
  const today = parseKey(dayKeyIn(tz, now)) ?? (() => {
    const d = new Date(now);
    return { y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate() };
  })();
  const idx = today.y * 12 + (today.m - 1) + off;
  const year = Math.floor(idx / 12);
  const month = (idx % 12) + 1;
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();

  // Noon today there (next midnight − 12 h), then whole days to the 1st of the target month.
  const noonToday = now + msUntilNextMidnightIn(tz, now) - 2000 - DAY_MS / 2;
  const deltaDays = Math.round((Date.UTC(year, month - 1, 1) - Date.UTC(today.y, today.m - 1, today.d)) / DAY_MS);
  return { year, month, days, start: new Date(noonToday + deltaDays * DAY_MS), label: `${MONTHS_EN[month - 1]} ${year}` };
}

/** Clock text without AM/PM ("5:53"); the screen says once that it is a 12-hour clock. */
export function shortClock(ms: number, tz?: string | null): string {
  return formatInstantIn(ms, tz).replace(/\s?[AP]M$/, '');
}

/**
 * The half of the day each column is normally in. A time outside it keeps its AM/PM, so a
 * high-latitude Maghrib or Isha after midnight reads "12:20 AM", never a bare "12:20" that looks
 * like noon. Dhuhr is clear either side of noon and never carries one.
 */
const USUAL_HALF: Partial<Record<PrayerKey, 'AM' | 'PM'>> = { fajr: 'AM', sunrise: 'AM', asr: 'PM', maghrib: 'PM', isha: 'PM' };

export function columnClock(key: PrayerKey, ms: number, tz?: string | null): string {
  const full = formatInstantIn(ms, tz);
  const half = /([AP]M)$/.exec(full)?.[1];
  const usual = USUAL_HALF[key];
  return usual && half && half !== usual ? full : full.replace(/\s?[AP]M$/, '');
}

/** "12:20 AM" → ["12:20", "AM"]; "5:53" → ["5:53", null]. The screen sets the half small, under the time. */
export function splitAmPm(text: string): [string, 'AM' | 'PM' | null] {
  const m = /^(.*?)\s?([AP]M)$/.exec(text);
  return m ? [m[1], m[2] as 'AM' | 'PM'] : [text, null];
}

export interface TimetableRow {
  dateKey: string;
  /** Day of the month, 1–31. */
  day: number;
  weekday: string;
  weekdayLong: string;
  /** "27 December" — for the screen reader. */
  dateLong: string;
  hijriDay: number;
  /** Hijri month name when this row starts a new Hijri month (or is the first row), else null. */
  hijriMonthStart: string | null;
  isToday: boolean;
  isFriday: boolean;
  /** Clock text per time, in the location's zone ("5:53"). */
  times: Record<PrayerKey, string>;
  /** Full clock text ("5:53 AM") for the screen reader. */
  timesFull: Record<PrayerKey, string>;
}

interface DayInput {
  dateKey: string;
  /** Local midnight of the civil day (what computeRange returns). */
  date: Date;
  instants: Record<PrayerKey, Date>;
}

export function timetableRows(
  days: ReadonlyArray<DayInput>,
  tz: string | null | undefined,
  todayKey: string,
  hijriOffset = 0,
): TimetableRow[] {
  let prevHijriMonth = -1;
  return days.map((d, i) => {
    const h = gregorianToHijriAdjusted(d.date, hijriOffset);
    const startsMonth = i === 0 || h.month !== prevHijriMonth;
    prevHijriMonth = h.month;
    const times = {} as Record<PrayerKey, string>;
    const timesFull = {} as Record<PrayerKey, string>;
    for (const k of TIMETABLE_KEYS) {
      const ms = d.instants[k]?.getTime();
      const ok = Number.isFinite(ms);
      times[k] = ok ? columnClock(k, ms, tz) : '—';
      timesFull[k] = ok ? formatInstantIn(ms, tz) : '—';
    }
    const wd = d.date.getDay();
    return {
      dateKey: d.dateKey,
      day: d.date.getDate(),
      weekday: WEEKDAYS_SHORT_EN[wd],
      weekdayLong: WEEKDAYS_EN[wd],
      dateLong: `${d.date.getDate()} ${MONTHS_EN[d.date.getMonth()]}`,
      hijriDay: h.day,
      hijriMonthStart: startsMonth ? hijriMonthName(h.month) : null,
      isToday: d.dateKey === todayKey,
      isFriday: wd === 5,
      times,
      timesFull,
    };
  });
}

/** "Jumada al-Thani – Rajab 1448 AH" for the rows shown (one name when the month does not change). */
export function hijriSpan(days: ReadonlyArray<{ date: Date }>, hijriOffset = 0): string {
  if (!days.length) return '';
  const a = gregorianToHijriAdjusted(days[0].date, hijriOffset);
  const b = gregorianToHijriAdjusted(days[days.length - 1].date, hijriOffset);
  if (a.month === b.month && a.year === b.year) return `${hijriMonthName(a.month)} ${a.year} AH`;
  if (a.year === b.year) return `${hijriMonthName(a.month)} – ${hijriMonthName(b.month)} ${b.year} AH`;
  return `${hijriMonthName(a.month)} ${a.year} – ${hijriMonthName(b.month)} ${b.year} AH`;
}
