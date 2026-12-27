/**
 * PrayerTimesService — fully OFFLINE prayer times for anywhere in the world.
 *
 * Times are computed on-device from coordinates by `prayerEngine` (the `adhan`
 * astronomical library). There is no network dependency for times, so:
 *   • the screen renders instantly and works in airplane mode,
 *   • the notification scheduler can lay down weeks of alerts without the app
 *     being opened (see lib/prayerSchedule.ts),
 *   • results are absolute instants, so device-vs-location timezone and DST can
 *     never shift a notification.
 *
 * There is no calculation setting to configure for ordinary users: the method and
 * Asr school are derived from the user's location (country profile when the country
 * is known, otherwise the region boxes — see lib/prayerProfiles.ts), so everyone
 * simply sees the correct times for where they are. The single exception is the
 * high-latitude rule above ±48° (lib/prayerPrefs.ts), which is read here and threaded
 * into every calculation — the screens, the Home screen and the notification
 * scheduler (and its background task) all go through this module, so they cannot
 * disagree.
 *
 * Time zones: results are absolute instants. An optional IANA `tz` (the zone of the
 * LOCATION, stored with the saved location) decides which civil day it is and how
 * times read on the clock; omitted, everything is in the device zone as before.
 *
 * This module keeps the public shape the screens already use (`PrayerTimesData`
 * with "HH:MM" strings) and adds epoch `ts` values for accurate countdowns.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  computeDay,
  computeRange,
  DayTimes,
  distanceKm,
  HighLatRule,
  isValidCoords,
  LatLng,
  nextPrayerAfter,
  NextPrayerInfo,
  PRAYER_ORDER,
  PrayerKey,
  resolveSettings,
  ResolvedSettings,
} from './prayerEngine';
import { normalizeCountry } from './prayerProfiles';
import { PrayerPrefsStore } from './prayerPrefs';
import { civilDateIn, formatInstantIn, isValidZone } from './prayerZone';
import { gregorianToHijri, HIJRI_MONTHS_AR, HIJRI_MONTHS_EN } from './hijri';

// ── Storage keys ──
const CACHE_KEYS = {
  /** Short-lived GPS result (decides when to re-ask the OS for a fix). */
  LOCATION: 'sukoon_location_cache', // { lat, lng, name, timestamp }
  /** Persistent last-known coords. The scheduler's only input. No TTL. */
  SCHED_COORDS: 'sukoon_sched_coords', // { lat, lng }
  /** Persistent last-known location incl. display name. No TTL. */
  SAVED_LOCATION: 'sukoon_saved_location', // { lat, lng, name, country?, tz? }
};

/** The same place, for the purpose of carrying its country / zone over (GPS jitter, same city). */
const SAME_SPOT_KM = 1;

/** Where the user last was. `country` (ISO-2) and `tz` (IANA) are absent on older installs. */
export interface SavedLocation {
  lat: number;
  lng: number;
  name: string;
  country?: string;
  tz?: string;
}

/**
 * Extra facts saved with a location. `undefined` = "keep what is stored if this is the
 * same place"; `null` = "there is none" (clears it).
 */
export interface LocationMeta {
  country?: string | null;
  tz?: string | null;
}

/**
 * Optional inputs to a calculation. Anything omitted falls back to the stored value
 * (async methods) or to the defaults (sync `computeFor`): prefs → PrayerPrefsStore,
 * country → none (region boxes), tz → the device zone.
 */
export interface CalcOptions {
  prefs?: { highLatRule?: HighLatRule };
  /** ISO-3166 alpha-2; `null` = explicitly unknown. */
  country?: string | null;
  /**
   * IANA zone of the location; `null`/omitted = the device zone.
   * Beware: with a zone, the Date you pass as the day (`computeFor`'s `instant`, `getByCoordinates`'s
   * `date`, `getUpcomingDays`'s `start`) is an INSTANT whose civil day is read IN THIS ZONE — it is no
   * longer "the device-local calendar day". See `computeFor`.
   */
  tz?: string | null;
}

const LOCATION_TTL_MS = 30 * 60 * 1000; // GPS rarely changes within 30 minutes

export interface HijriDate {
  day: string;
  month: string;
  monthArabic: string;
  monthNumber: number;
  year: string;
  weekday: string;
  weekdayArabic: string;
  fullDate: string;
  holidays: string[];
}

export interface IslamicCalendarData {
  hijri: HijriDate;
  gregorian: {
    day: string;
    month: string;
    year: string;
    weekday: string;
    date: string;
  };
}

export interface PrayerTimesData {
  /** "HH:MM", 24-hour, in the location's zone (the device zone when none was given). */
  Fajr: string;
  Sunrise: string;
  Dhuhr: string;
  Asr: string;
  Maghrib: string;
  Isha: string;
  /** Human-readable date, e.g. "19 Nov 2026". */
  date: string;
  hijriDate?: HijriDate;
  /** Absolute instants (epoch ms) — use these for countdowns & scheduling. */
  ts: Record<PrayerKey, number>;
}

export interface UpcomingDay {
  dateKey: string;
  date: Date;
  times: PrayerTimesData;
  instants: DayTimes;
}

const WEEKDAYS_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const WEEKDAYS_AR = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** "HH:MM" of an instant in `tz` (device zone when omitted). */
function hhmm(d: Date, tz?: string | null): string {
  return formatInstantIn(d.getTime(), tz, { hour12: false });
}

function readableDate(d: Date): string {
  return `${d.getDate()} ${MONTHS_EN[d.getMonth()].slice(0, 3)} ${d.getFullYear()}`;
}

function buildHijri(date: Date): HijriDate {
  const h = gregorianToHijri(date);
  const month = HIJRI_MONTHS_EN[(h.month - 1 + 12) % 12];
  return {
    day: String(h.day),
    month,
    monthArabic: HIJRI_MONTHS_AR[(h.month - 1 + 12) % 12],
    monthNumber: h.month,
    year: String(h.year),
    weekday: WEEKDAYS_EN[date.getDay()],
    weekdayArabic: WEEKDAYS_AR[date.getDay()],
    fullDate: `${h.day} ${month} ${h.year} AH`,
    holidays: [],
  };
}

/**
 * `date` is the CIVIL day (its local y/m/d are the day shown); `tz` is the zone the
 * clock strings are rendered in.
 */
function toData(times: DayTimes, date: Date, tz?: string | null): PrayerTimesData {
  const ts = {} as Record<PrayerKey, number>;
  for (const k of PRAYER_ORDER) ts[k] = times[k].getTime();
  return {
    Fajr: hhmm(times.fajr, tz),
    Sunrise: hhmm(times.sunrise, tz),
    Dhuhr: hhmm(times.dhuhr, tz),
    Asr: hhmm(times.asr, tz),
    Maghrib: hhmm(times.maghrib, tz),
    Isha: hhmm(times.isha, tz),
    date: readableDate(date),
    hijriDate: buildHijri(date),
    ts,
  };
}

export const PrayerTimesService = {
  // ════════════════════════════════════════
  // HELPERS
  // ════════════════════════════════════════

  _safeParse<T>(raw: string | null): T | null {
    if (!raw) return null;
    try { return JSON.parse(raw) as T; } catch { return null; }
  },

  // ════════════════════════════════════════
  // LOCATION
  // ════════════════════════════════════════

  /** Fresh GPS fix still within TTL — used to avoid hammering the OS. */
  async getCachedLocation(): Promise<{ lat: number; lng: number; name: string } | null> {
    try {
      const cached = this._safeParse<{ lat: number; lng: number; name: string; timestamp: number }>(
        await AsyncStorage.getItem(CACHE_KEYS.LOCATION),
      );
      if (!cached || !isValidCoords(cached)) return null;
      if (Date.now() - cached.timestamp > LOCATION_TTL_MS) return null;
      return { lat: cached.lat, lng: cached.lng, name: cached.name };
    } catch { return null; }
  },

  /**
   * Remember a location. Writes the short-lived GPS cache AND the persistent
   * last-known location, so the scheduler can always compute future times even
   * if the user never opens the Prayer screen — and even with alerts off at the
   * time, so enabling them later has coordinates ready.
   * `meta` carries the country / zone along (see `saveLocation`).
   */
  async cacheLocation(lat: number, lng: number, name: string, meta?: LocationMeta): Promise<void> {
    if (!isValidCoords({ lat, lng })) return;
    try {
      await AsyncStorage.setItem(CACHE_KEYS.LOCATION, JSON.stringify({ lat, lng, name, timestamp: Date.now() }));
    } catch {}
    await this.saveLocation(lat, lng, name, meta);
  },

  /**
   * Persistent (no TTL) last-known location. Keeps the old name if the new one is blank.
   *
   * `meta.country` / `meta.tz` that are `undefined` are carried over from the stored
   * location ONLY when this is the same place (< 1 km) — a user who has moved must not
   * keep the old country's profile or zone. `null` clears.
   */
  async saveLocation(lat: number, lng: number, name?: string, meta?: LocationMeta): Promise<void> {
    if (!isValidCoords({ lat, lng })) return;
    try {
      const prev = await this.getSavedLocation();
      const sameSpot = !!prev && distanceKm(prev, { lat, lng }) < SAME_SPOT_KM;

      let finalName = name ?? '';
      if (!finalName && prev?.name) finalName = prev.name;

      const country =
        meta?.country !== undefined ? normalizeCountry(meta.country) : sameSpot ? prev?.country : undefined;
      const tzIn = meta?.tz !== undefined ? meta.tz : sameSpot ? prev?.tz : undefined;
      const tz = tzIn && isValidZone(tzIn) ? tzIn : undefined;

      await AsyncStorage.setItem(
        CACHE_KEYS.SAVED_LOCATION,
        JSON.stringify({ lat, lng, name: finalName, ...(country && { country }), ...(tz && { tz }) }),
      );
      await AsyncStorage.setItem(CACHE_KEYS.SCHED_COORDS, JSON.stringify({ lat, lng }));
    } catch {}
  },

  async getSavedLocation(): Promise<SavedLocation | null> {
    try {
      const s = this._safeParse<{ lat: number; lng: number; name?: string; country?: unknown; tz?: unknown }>(
        await AsyncStorage.getItem(CACHE_KEYS.SAVED_LOCATION),
      );
      if (s && isValidCoords(s)) {
        const country = normalizeCountry(typeof s.country === 'string' ? s.country : undefined);
        const tz = isValidZone(s.tz) ? s.tz : undefined;
        return { lat: s.lat, lng: s.lng, name: s.name ?? '', ...(country && { country }), ...(tz && { tz }) };
      }
      // Older installs only have the scheduling coords.
      const c = await this.getSchedulingCoords();
      return c ? { ...c, name: '' } : null;
    } catch { return null; }
  },

  /** Kept for existing callers; same persistent store as `saveLocation`. */
  async cacheSchedulingCoords(lat: number, lng: number): Promise<void> {
    await this.saveLocation(lat, lng);
  },

  async getSchedulingCoords(): Promise<LatLng | null> {
    try {
      const c = this._safeParse<LatLng>(await AsyncStorage.getItem(CACHE_KEYS.SCHED_COORDS));
      return c && isValidCoords(c) ? { lat: c.lat, lng: c.lng } : null;
    } catch { return null; }
  },

  // ════════════════════════════════════════
  // TIMES (offline)
  // ════════════════════════════════════════

  /**
   * Everything a calculation needs beyond the coordinates, with stored values filling
   * whatever `opts` leaves out: the prefs (PrayerPrefsStore.load()), and — when the
   * coordinates are the saved location's — its country and zone.
   */
  async _context(
    coords: LatLng,
    opts?: CalcOptions,
  ): Promise<{ settings: ResolvedSettings; tz?: string; country?: string }> {
    const prefs = opts?.prefs ?? (await PrayerPrefsStore.load());
    let country = opts?.country;
    let tz = opts?.tz;
    if (country === undefined || tz === undefined) {
      const saved = await this.getSavedLocation();
      if (saved && distanceKm(saved, coords) < SAME_SPOT_KM) {
        if (country === undefined) country = saved.country;
        if (tz === undefined) tz = saved.tz;
      }
    }
    return {
      settings: resolveSettings(coords, prefs, country),
      tz: tz && isValidZone(tz) ? tz : undefined,
      country: normalizeCountry(country),
    };
  },

  /**
   * One day's times for a location (pure, synchronous, no I/O).
   *
   * `instant` is a moment in time (what `Date` really is), and the day computed is the CIVIL
   * DAY THAT MOMENT FALLS ON in `opts.tz` (the device zone when `tz` is omitted).
   *
   * TRAP: do not build it as a device-midnight calendar date (`new Date(2027, 1, 8)`) when a
   * `tz` is given. That instant is 8 Feb 00:00 in the DEVICE zone, which can be 7 Feb or 9 Feb
   * in the location's zone (device in Auckland, location in Karachi ⇒ 7 Feb), so you would get
   * the wrong day. Pass `new Date()` ("now"), or an instant that is clearly inside the wanted
   * day in that zone (for example 12:00 local time there). Without a `tz` the device-local
   * calendar day of `instant` is used, so `new Date(y, m, d)` is fine there.
   *
   * Prefs default to the in-memory PrayerPrefsStore cache.
   */
  computeFor(coords: LatLng, instant: Date, opts: CalcOptions = {}): PrayerTimesData {
    const tz = opts.tz && isValidZone(opts.tz) ? opts.tz : undefined;
    const day = tz ? civilDateIn(tz, instant) : instant;
    const settings = resolveSettings(coords, opts.prefs ?? PrayerPrefsStore.get(), opts.country);
    return toData(computeDay(coords, day, settings), day, tz);
  },

  /**
   * One day's times for any coordinates. Never touches the network.
   * `date` follows `computeFor`'s `instant` rule: with a zone (passed or stored for this spot) it is
   * an instant whose civil day is read in that zone; the default (now) is always safe.
   */
  async getByCoordinates(
    lat: number,
    lng: number,
    date: Date = new Date(),
    opts?: CalcOptions,
  ): Promise<PrayerTimesData | null> {
    const coords = { lat, lng };
    if (!isValidCoords(coords)) return null;
    try {
      const ctx = await this._context(coords, opts);
      return this.computeFor(coords, date, { prefs: PrayerPrefsStore.get(), country: ctx.country ?? null, tz: ctx.tz ?? null });
    } catch (e) {
      if (__DEV__) console.warn('[PrayerTimes] compute failed:', e);
      return null;
    }
  },

  /**
   * Today's times for the last-known location, instantly and offline. Replaces
   * the old "cached prayer times" blob — it is always current, never stale.
   * (Name kept for the screens that already call it.)
   */
  async getCachedPrayerTimes(): Promise<{ data: PrayerTimesData; locationName: string } | null> {
    const loc = await this.getSavedLocation();
    if (!loc) return null;
    const data = await this.getByCoordinates(loc.lat, loc.lng);
    return data ? { data, locationName: loc.name } : null;
  },

  /** No-op kept for compatibility: times are derived, not cached. */
  async cachePrayerTimes(_data: PrayerTimesData, _locationName: string): Promise<void> {},

  /**
   * The next `numDays` days (starting today) — the notification scheduler's
   * input. Synchronous maths under the hood, so a 30-day window costs ~ms.
   * Reads the high-latitude preference (and the saved location's country / zone)
   * itself, so the foreground sync and the background task always agree.
   */
  async getUpcomingDays(
    lat: number,
    lng: number,
    numDays: number,
    start: Date = new Date(),
    opts?: CalcOptions,
  ): Promise<UpcomingDay[]> {
    const coords = { lat, lng };
    if (!isValidCoords(coords)) return [];
    const { settings, tz } = await this._context(coords, opts);
    const first = tz ? civilDateIn(tz, start) : start;
    return computeRange(coords, numDays, settings, first).map((d) => ({
      dateKey: d.dateKey,
      date: d.date,
      instants: d.times,
      times: toData(d.times, d.date, tz),
    }));
  },

  /** Next salah (rolls to tomorrow's Fajr after Isha). */
  async getNextPrayerInfo(lat: number, lng: number, now: Date = new Date(), opts?: CalcOptions): Promise<NextPrayerInfo | null> {
    const coords = { lat, lng };
    if (!isValidCoords(coords)) return null;
    const { settings, tz } = await this._context(coords, opts);
    return nextPrayerAfter(coords, settings, now, tz);
  },

  /**
   * Back-compat helper for callers that only hold a `PrayerTimesData`.
   * Uses the absolute instants, and reports after-Isha correctly (`isActive:
   * false` means the returned Fajr is tomorrow's — the time string is today's
   * Fajr clock time, which is a close approximation for display).
   */
  getNextPrayer(times: PrayerTimesData, now: Date = new Date()): { name: string; time: string; isActive: boolean } | null {
    if (!times?.ts) return null;
    const list: { name: string; key: PrayerKey; time: string }[] = [
      { name: 'Fajr', key: 'fajr', time: times.Fajr },
      { name: 'Dhuhr', key: 'dhuhr', time: times.Dhuhr },
      { name: 'Asr', key: 'asr', time: times.Asr },
      { name: 'Maghrib', key: 'maghrib', time: times.Maghrib },
      { name: 'Isha', key: 'isha', time: times.Isha },
    ];
    for (const p of list) {
      if (times.ts[p.key] > now.getTime()) return { name: p.name, time: p.time, isActive: true };
    }
    return { name: 'Fajr', time: times.Fajr, isActive: false };
  },

  /** Hijri/Gregorian date for today — computed locally, no network. */
  async getIslamicDate(date: Date = new Date()): Promise<IslamicCalendarData | null> {
    try {
      const hijri = buildHijri(date);
      return {
        hijri,
        gregorian: {
          day: String(date.getDate()),
          month: MONTHS_EN[date.getMonth()],
          year: String(date.getFullYear()),
          weekday: WEEKDAYS_EN[date.getDay()],
          date: readableDate(date),
        },
      };
    } catch { return null; }
  },

  // ════════════════════════════════════════
  // FORMATTING
  // ════════════════════════════════════════

  /** "HH:MM" (24h) → "h:mm AM/PM". */
  formatTime(time24: string): string {
    const [h, m] = time24.split(':').map(Number);
    const ampm = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 || 12;
    return `${h12}:${String(m).padStart(2, '0')} ${ampm}`;
  },

  /**
   * Epoch ms → "h:mm AM/PM" on the clock of `tz` (an IANA zone; the device's local time
   * when omitted or unusable).
   */
  formatInstant(ms: number, tz?: string | null): string {
    return formatInstantIn(ms, tz);
  },
};
