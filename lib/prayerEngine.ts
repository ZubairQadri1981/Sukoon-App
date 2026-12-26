/**
 * prayerEngine — fully offline, worldwide prayer-time calculation.
 *
 * Pure functions only (no storage, no network, no React Native imports) so the
 * notification scheduler, the Prayer Times screen and the Home screen all share
 * one deterministic source of truth, and it can be unit-tested in plain Node.
 *
 * Times are computed from the device's coordinates with the `adhan` astronomical
 * library and returned as absolute `Date` instants. That means
 *   • notifications can be laid down weeks ahead with no network,
 *   • there is no timezone/DST ambiguity (an instant is an instant),
 *   • it works identically for every country.
 *
 * There is deliberately NO calculation setting for ordinary users. The calculation
 * method and Asr school are derived from WHERE the user is, using the authority
 * that people in that region actually follow (lib/prayerProfiles.ts, falling back
 * to the REGIONS boxes in lib/prayerRegions.ts). The one exception is the
 * high-latitude rule (HighLatRule), which only has an effect above ±48° — where
 * twilight can last all night and scholars genuinely differ.
 */

import {
  Coordinates,
  CalculationMethod,
  HighLatitudeRule,
  Madhab,
  PolarCircleResolution,
  PrayerTimes,
} from 'adhan';
import { gregorianToHijri } from './hijri';
import { civilDateIn } from './prayerZone';
import { profileFor } from './prayerProfiles';
import { AsrSchool, LatLng, MethodKey, regionFor } from './prayerRegions';
import type { RegionInfo } from './prayerRegions';

// The region table moved to lib/prayerRegions.ts (so the profile table can fall back
// to it without an import cycle). Re-exported: every existing import keeps working.
export { regionFor };
export type { AsrSchool, LatLng, MethodKey, RegionInfo };

// ══════════════════════════════════════════════
// TYPES
// ══════════════════════════════════════════════

export type PrayerKey = 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';

/** Display/notification order of the day's times. */
export const PRAYER_ORDER: PrayerKey[] = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];

/** The five obligatory prayers (sunrise is a marker, not a salah). */
export const SALAH_KEYS: PrayerKey[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];

/**
 * How Fajr/Isha are bounded where twilight is unreliable (|lat| > 48°).
 *   auto              — one-seventh of the night (the standard recommendation)
 *   middle_of_night   — Fajr/Isha never beyond the middle of the night
 *   seventh_of_night  — Fajr/Isha at one-seventh of the night
 *   twilight_angle    — night portion = angle / 60 (in the type + engine, not offered in the UI)
 *   nearest_latitude  — Aqrab al-Bilad: on days with no local twilight signs, ALL six
 *                       times come from the place 45° from the equator at the same
 *                       longitude; otherwise identical to auto
 * Lives here (pure) so the engine never imports storage; lib/prayerPrefs.ts re-exports it.
 */
export const HIGH_LAT_RULES = [
  'auto',
  'middle_of_night',
  'seventh_of_night',
  'twilight_angle',
  'nearest_latitude',
] as const;
export type HighLatRule = (typeof HIGH_LAT_RULES)[number];

export function isHighLatRule(x: unknown): x is HighLatRule {
  return typeof x === 'string' && (HIGH_LAT_RULES as readonly string[]).includes(x);
}

/** What the calculation uses for a location. Always derived. */
export interface ResolvedSettings {
  method: MethodKey;
  asr: AsrSchool;
  /**
   * The user's high-latitude choice. Absent (never 'auto') unless a non-default rule is
   * in force; `computeDay` ignores it at |lat| <= 48 either way.
   */
  highLat?: HighLatRule;
}

export type DayTimes = Record<PrayerKey, Date>;

/** Above this (absolute) latitude twilight can fail and the high-latitude rule applies. */
export const HIGH_LAT_THRESHOLD = 48;

/** True for a valid coordinate beyond ±48° latitude. False for invalid coordinates. */
export function isHighLatitude(coords: unknown): boolean {
  return isValidCoords(coords) && Math.abs(coords.lat) > HIGH_LAT_THRESHOLD;
}

/**
 * What to calculate with at this location.
 *
 * `country` (ISO-3166 alpha-2, when known) selects a country profile; without it the
 * REGIONS boxes decide, exactly as before. `prefs.highLatRule` only takes effect
 * above ±48° — below that the result is identical to `resolveSettings(coords)`.
 */
export function resolveSettings(
  coords: LatLng,
  prefs?: { highLatRule?: HighLatRule },
  country?: string | null,
): ResolvedSettings {
  const { method, asr } = profileFor(coords, country);
  const out: ResolvedSettings = { method, asr };
  const rule = prefs?.highLatRule;
  if (isHighLatRule(rule) && rule !== 'auto' && isHighLatitude(coords)) out.highLat = rule;
  return out;
}

// ══════════════════════════════════════════════
// CALCULATION
// ══════════════════════════════════════════════

/** Valid, finite coordinate pair? */
export function isValidCoords(c: any): c is LatLng {
  return (
    !!c &&
    Number.isFinite(c.lat) &&
    Number.isFinite(c.lng) &&
    Math.abs(c.lat) <= 90 &&
    Math.abs(c.lng) <= 180
  );
}

/** Local-midnight copy of a date (adhan reads y/m/d from the local components). */
function dayStart(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

/** The place `nearest_latitude` borrows its day from: same longitude, 45° in the same hemisphere. */
export const NEAREST_LATITUDE_REF = 45;

/** A fast longer than this (Maghrib − Fajr) is what the picker's neutral hint talks about. */
export const LONG_FAST_MINUTES = 19 * 60;

type AdhanHighLatRule = (typeof HighLatitudeRule)[keyof Omit<typeof HighLatitudeRule, 'recommended'>];

/** Map our rule onto adhan's. `auto` (and anything unknown) is one-seventh above ±48°. */
function adhanRuleFor(rule: HighLatRule | undefined, c: Coordinates): AdhanHighLatRule {
  switch (rule) {
    case 'middle_of_night':
      return HighLatitudeRule.MiddleOfTheNight;
    case 'seventh_of_night':
      return HighLatitudeRule.SeventhOfTheNight;
    case 'twilight_angle':
      return HighLatitudeRule.TwilightAngle;
    default:
      // adhan's own recommended() tests `latitude > 48` WITHOUT Math.abs, so south of 48°S
      // (Ushuaia, Punta Arenas) it would pick middle-of-the-night while the north gets
      // one-seventh. 'auto' is deliberately hemisphere-symmetric; at |lat| <= 48 and in the
      // north it is exactly adhan's recommended().
      return Math.abs(c.latitude) > HIGH_LAT_THRESHOLD ? HighLatitudeRule.SeventhOfTheNight : HighLatitudeRule.recommended(c);
  }
}

/** One adhan evaluation at `coords` with the given high-latitude rule (no nearest-latitude logic). */
function computeWith(coords: LatLng, date: Date, settings: ResolvedSettings, rule: HighLatRule | undefined): DayTimes {
  const c = new Coordinates(coords.lat, coords.lng);
  const params = CalculationMethod[settings.method]();
  params.madhab = settings.asr === 'hanafi' ? Madhab.Hanafi : Madhab.Shafi;
  params.highLatitudeRule = adhanRuleFor(rule, c);
  // Inside the polar circles the sun may not rise/set for weeks, which would
  // otherwise yield Invalid Dates (and "NaN:NaN" on screen). Borrow the nearest
  // day that has valid times instead — the standard fallback.
  params.polarCircleResolution = PolarCircleResolution.AqrabYaum;

  // Umm al-Qura: Isha is a fixed 90 min after Maghrib, and the authority adds
  // 30 min during Ramadan (adhan docs). Hijri month 9 = Ramadan.
  if (settings.method === 'UmmAlQura') {
    const h = gregorianToHijri(date);
    if (h.month === 9) params.adjustments.isha += 30;
  }

  const t = new PrayerTimes(c, dayStart(date), params);
  return {
    fajr: t.fajr,
    sunrise: t.sunrise,
    dhuhr: t.dhuhr,
    asr: t.asr,
    maghrib: t.maghrib,
    isha: t.isha,
  };
}

/**
 * Sanity guard: every time finite and strictly fajr < sunrise < dhuhr < asr < maghrib < isha.
 * (adhan can break this at the polar margins — e.g. an Asr at or after Maghrib while the sun
 * barely clears the horizon — which is why a rule's result is checked before it is used.)
 */
export function isDayOrdered(t: DayTimes): boolean {
  let prev = -Infinity;
  for (const k of PRAYER_ORDER) {
    const ms = t[k] instanceof Date ? t[k].getTime() : NaN;
    if (!Number.isFinite(ms) || ms <= prev) return false;
    prev = ms;
  }
  return true;
}

// ── Twilight detection (for nearest_latitude) ──

/**
 * Sun's declination in degrees at 00:00 UT of the civil date y/m/d (month 0-based).
 * Low-precision almanac series, good to ~0.01°. 00:00 UT is deliberately the instant
 * adhan itself uses (SolarTime → SolarCoordinates(julianDay at hour 0)), so this
 * reproduces adhan's own notion of "twilight does not exist today".
 */
function solarDeclinationDeg(y: number, m0: number, d: number): number {
  const n = Date.UTC(y, m0, d) / 86_400_000 + 2440587.5 - 2451545.0; // days since J2000.0
  const rad = Math.PI / 180;
  const meanLon = 280.46 + 0.9856474 * n;
  const anomaly = (357.528 + 0.9856003 * n) * rad;
  const lon = (meanLon + 1.915 * Math.sin(anomaly) + 0.02 * Math.sin(2 * anomaly)) * rad;
  const obliquity = (23.439 - 0.0000004 * n) * rad;
  return Math.asin(Math.sin(obliquity) * Math.sin(lon)) / rad;
}

/** How far below the geometric horizon the sun's centre is at sunrise/sunset (refraction + semi-diameter) — adhan's 50'. */
const HORIZON_DEPRESSION = 50 / 60;

/**
 * For one civil day at `lat`: how far below the horizon the sun gets at its lowest
 * (under ~0.83° means it never sets), and whether it ever rises.
 */
function sunProfile(lat: number, y: number, m0: number, d: number): { minDepression: number; rises: boolean } {
  const dec = solarDeclinationDeg(y, m0, d);
  const hemisphere = lat < 0 ? -1 : 1;
  return {
    minDepression: 90 - Math.abs(lat) - hemisphere * dec,
    rises: 90 - Math.abs(lat - dec) >= -HORIZON_DEPRESSION,
  };
}

/**
 * True when this civil day has no usable local twilight: the sun never gets as far
 * below the horizon as the method's Fajr/Isha angle (the larger of the two — an
 * Isha-by-interval method such as Umm al-Qura has only its Fajr angle), OR it does not
 * rise/set today or tomorrow (the cases adhan resolves by borrowing another day).
 *
 * Mirrors adhan: its angle-based Fajr/Isha become NaN exactly when the sun's lowest
 * depression is under the angle, evaluated with the declination at 00:00 UT of the day.
 * Verified against adhan's own NaN behaviour in __tests__/highLatitude.test.ts.
 * `date`: only its local y/m/d matter (as in computeDay).
 */
export function isTwilightAbsent(coords: LatLng, date: Date, settings: Pick<ResolvedSettings, 'method'>): boolean {
  if (!isValidCoords(coords) || !(date instanceof Date) || !Number.isFinite(date.getTime())) return false;
  const params = CalculationMethod[settings.method]();
  const angle = Math.max(params.fajrAngle, params.ishaInterval > 0 ? 0 : params.ishaAngle);

  const y = date.getFullYear();
  const m0 = date.getMonth();
  const d = date.getDate();
  const today = sunProfile(coords.lat, y, m0, d);
  if (today.minDepression < angle || !today.rises) return true;
  // adhan also borrows another day when TOMORROW's sunrise is missing.
  const tomorrow = sunProfile(coords.lat, y, m0, d + 1);
  return tomorrow.minDepression < HORIZON_DEPRESSION || !tomorrow.rises;
}

/**
 * Compute one calendar day's six times as absolute instants.
 * `date` selects the day; only its local year/month/day matter.
 *
 * Above ±48° `settings.highLat` picks the high-latitude rule (see HighLatRule); at or
 * below it the field is ignored and the result is the plain adhan calculation. A rule
 * result that is not finite and strictly ordered is replaced by the `auto` result
 * (for nearest_latitude: by the 45° place first, then `auto`).
 */
export function computeDay(coords: LatLng, date: Date, settings: ResolvedSettings): DayTimes {
  const rule = settings.highLat;
  if (!rule || rule === 'auto' || !isHighLatitude(coords)) {
    return computeWith(coords, date, settings, 'auto');
  }

  if (rule === 'nearest_latitude') {
    // Same as auto — unless today has no local twilight signs / no sunrise-sunset, or the
    // local day is unusable (adhan can return an Asr at/after Maghrib while the sun barely
    // clears the horizon). Then the nearest place with a normal day supplies all six times.
    const local = isTwilightAbsent(coords, date, settings) ? null : computeWith(coords, date, settings, 'auto');
    if (local && isDayOrdered(local)) return local;
    const ref: LatLng = { lat: Math.sign(coords.lat) * NEAREST_LATITUDE_REF, lng: coords.lng };
    const viaRef = computeWith(ref, date, settings, 'auto');
    return isDayOrdered(viaRef) ? viaRef : (local ?? computeWith(coords, date, settings, 'auto'));
  }

  const candidate = computeWith(coords, date, settings, rule);
  return isDayOrdered(candidate) ? candidate : computeWith(coords, date, settings, 'auto');
}

/** Length of the fast in minutes: Fajr to Maghrib (NaN if either is invalid). */
export function fastLengthMinutes(times: Pick<DayTimes, 'fajr' | 'maghrib'>): number {
  return (times.maghrib.getTime() - times.fajr.getTime()) / 60_000;
}

/** `YYYY-MM-DD` for a local date. */
export function dateKeyOf(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export interface DayEntry {
  dateKey: string;
  date: Date; // local midnight of that day
  times: DayTimes;
}

/** `numDays` consecutive days starting at `start` (default: today). */
export function computeRange(
  coords: LatLng,
  numDays: number,
  settings: ResolvedSettings,
  start: Date = new Date(),
): DayEntry[] {
  const out: DayEntry[] = [];
  const first = dayStart(start);
  for (let i = 0; i < numDays; i++) {
    const d = new Date(first);
    d.setDate(first.getDate() + i);
    out.push({ dateKey: dateKeyOf(d), date: d, times: computeDay(coords, d, settings) });
  }
  return out;
}

// ══════════════════════════════════════════════
// NEXT PRAYER
// ══════════════════════════════════════════════

export interface NextPrayerInfo {
  key: PrayerKey;
  time: Date;
  /** True when the next prayer is tomorrow's Fajr (all of today's have passed). */
  isTomorrow: boolean;
}

/**
 * Next *salah* after `now` (sunrise is skipped — it is not a prayer).
 * After Isha it rolls over to tomorrow's Fajr, computed properly rather than
 * re-using today's already-past time.
 *
 * `tz` (IANA zone of the LOCATION): which civil day it is at `now` is decided in that
 * zone. Omitted → the device zone, as before.
 */
export function nextPrayerAfter(
  coords: LatLng,
  settings: ResolvedSettings,
  now: Date = new Date(),
  tz?: string | null,
): NextPrayerInfo {
  const day = tz ? civilDateIn(tz, now) : now;
  const today = computeDay(coords, day, settings);
  for (const key of SALAH_KEYS) {
    if (today[key].getTime() > now.getTime()) return { key, time: today[key], isTomorrow: false };
  }

  const tomorrow = new Date(day);
  tomorrow.setDate(tomorrow.getDate() + 1);
  return { key: 'fajr', time: computeDay(coords, tomorrow, settings).fajr, isTomorrow: true };
}

/** Distance between two points in km (haversine). Used to decide re-scheduling. */
export function distanceKm(a: LatLng, b: LatLng): number {
  const R = 6371;
  const toRad = (x: number) => (x * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}
