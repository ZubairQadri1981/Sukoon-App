/**
 * Offline Gregorian → Hijri conversion.
 *
 * Prefers the platform's Umm al-Qura calendar (`Intl`) when it is available and
 * sane — that is the civil calendar used in Saudi Arabia and by most Islamic
 * apps. Where `Intl` has no Islamic calendar (some Hermes/ICU builds), it falls
 * back to the tabular arithmetic calendar, which is within ±1 day.
 *
 * Pure, synchronous, no network.
 */

export interface HijriParts {
  year: number;
  month: number; // 1..12
  day: number; // 1..30
}

export const HIJRI_MONTHS_EN = [
  'Muharram', 'Safar', "Rabi' al-Awwal", "Rabi' al-Thani", 'Jumada al-Awwal', 'Jumada al-Thani',
  'Rajab', "Sha'ban", 'Ramadan', 'Shawwal', "Dhu al-Qi'dah", 'Dhu al-Hijjah',
];

export const HIJRI_MONTHS_AR = [
  'محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة',
  'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة',
];

export const HIJRI_MONTHS_UR = [
  'محرم', 'صفر', 'ربیع الاول', 'ربیع الثانی', 'جمادی الاول', 'جمادی الثانی',
  'رجب', 'شعبان', 'رمضان', 'شوال', 'ذوالقعدہ', 'ذوالحجہ',
];

export type HijriLang = 'en' | 'ar' | 'ur';

/** Gregorian y/m/d → Julian Day Number (proleptic Gregorian). */
function toJDN(y: number, m: number, d: number): number {
  const a = Math.floor((14 - m) / 12);
  const y2 = y + 4800 - a;
  const m2 = m + 12 * a - 3;
  return (
    d +
    Math.floor((153 * m2 + 2) / 5) +
    365 * y2 +
    Math.floor(y2 / 4) -
    Math.floor(y2 / 100) +
    Math.floor(y2 / 400) -
    32045
  );
}

/** Tabular (arithmetic) Islamic calendar. Deterministic, ±1 day of observation. */
export function gregorianToHijriTabular(date: Date): HijriParts {
  const jdn = toJDN(date.getFullYear(), date.getMonth() + 1, date.getDate());
  let l = jdn - 1948440 + 10632;
  const n = Math.floor((l - 1) / 10631);
  l = l - 10631 * n + 354;
  const j =
    Math.floor((10985 - l) / 5316) * Math.floor((50 * l) / 17719) +
    Math.floor(l / 5670) * Math.floor((43 * l) / 15238);
  l =
    l -
    Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) -
    Math.floor(j / 16) * Math.floor((15238 * j) / 43) +
    29;
  const month = Math.floor((24 * l) / 709);
  const day = l - Math.floor((709 * month) / 24);
  const year = 30 * n + j - 30;
  return { year, month, day };
}

/**
 * The Umm al-Qura formatter, built once: constructing an `Intl.DateTimeFormat` is the expensive
 * part (on Android, Hermes builds it through ICU in Java). Making one per conversion took
 * seconds on a low-end phone when a screen converted a few hundred days (the fasting tracker).
 * It works in UTC, on noon of the local calendar day (viaIntl), so a change of the phone's zone
 * while the app runs can never leave it on another day. `null` remembers that this runtime has
 * no Islamic calendar.
 */
let umalqura: Intl.DateTimeFormat | null | undefined;

function umalquraFormat(): Intl.DateTimeFormat | null {
  if (umalqura !== undefined) return umalqura;
  umalqura = null;
  try {
    if (typeof Intl !== 'undefined' && typeof Intl.DateTimeFormat === 'function') {
      const fmt = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', {
        timeZone: 'UTC',
        day: 'numeric',
        month: 'numeric',
        year: 'numeric',
      });
      if (String(fmt.resolvedOptions().calendar).startsWith('islamic')) umalqura = fmt;
    }
  } catch {
    umalqura = null;
  }
  return umalqura;
}

/** Umm al-Qura via Intl, or null if the runtime can't do it. */
function viaIntl(date: Date): HijriParts | null {
  try {
    const fmt = umalquraFormat();
    if (!fmt) return null;
    // The local calendar day, as noon UTC: the formatter's day is the one the caller means.
    const parts = fmt.formatToParts(new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), 12)));
    const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
    const year = get('year');
    const month = get('month');
    const day = get('day');
    // Sanity: a real Hijri date in the current era.
    if (!(year >= 1300 && year <= 1700) || !(month >= 1 && month <= 12) || !(day >= 1 && day <= 30)) {
      return null;
    }
    return { year, month, day };
  } catch {
    return null;
  }
}

/**
 * Conversions already made, by local calendar day (a day's Hijri date never changes). Screens walk
 * the same days on every render; this keeps the repeats free. Bounded: cleared when full.
 */
const byDay = new Map<number, HijriParts>();
const MAX_CACHED_DAYS = 4000;

/** Best available Hijri date for a Gregorian `Date` (local calendar day). */
export function gregorianToHijri(date: Date = new Date()): HijriParts {
  const key = date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
  if (!Number.isFinite(key)) return viaIntl(date) ?? gregorianToHijriTabular(date); // an invalid Date
  let h = byDay.get(key);
  if (!h) {
    h = viaIntl(date) ?? gregorianToHijriTabular(date);
    if (byDay.size >= MAX_CACHED_DAYS) byDay.clear();
    byDay.set(key, h);
  }
  return { year: h.year, month: h.month, day: h.day }; // a copy: callers may change theirs
}

export function hijriMonthName(month: number, lang: HijriLang = 'en'): string {
  const list = lang === 'ar' ? HIJRI_MONTHS_AR : lang === 'ur' ? HIJRI_MONTHS_UR : HIJRI_MONTHS_EN;
  return list[(month - 1 + 12) % 12];
}

/** The same local wall-clock time `days` calendar days later (DST-safe: shifts the date, not 24 h). */
export function shiftDays(date: Date, days: number): Date {
  const d = new Date(date.getTime());
  d.setDate(d.getDate() + days);
  return d;
}

/**
 * The Hijri date with the user's "by sighting" adjustment (lib/hijriOffset): +1 means the month
 * began a day earlier where they live, so today is one Hijri day later. Display only; the prayer
 * engine keeps using `gregorianToHijri`.
 */
export function gregorianToHijriAdjusted(date: Date = new Date(), offset: number = 0): HijriParts {
  return gregorianToHijri(offset ? shiftDays(date, offset) : date);
}

/** e.g. "8 Jumada al-Thani 1448 AH"; in Urdu "8 جمادی الثانی 1448 ہجری" */
export function formatHijriParts(h: HijriParts, lang: HijriLang = 'en'): string {
  return `${h.day} ${hijriMonthName(h.month, lang)} ${h.year} ${lang === 'ur' ? 'ہجری' : 'AH'}`;
}

/** e.g. "8 Jumada al-Thani 1448 AH"; `offset` is the sighting adjustment in days (−1, 0, +1). */
export function formatHijri(date: Date = new Date(), lang: HijriLang = 'en', offset: number = 0): string {
  return formatHijriParts(gregorianToHijriAdjusted(date, offset), lang);
}
