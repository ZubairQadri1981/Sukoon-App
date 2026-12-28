/**
 * The Salah Tracker's day records on this device: their shape, how they are parsed, and reading a
 * month of them. Moved out of app/tools/salah-tracker.tsx unchanged, so the tap that opens the
 * Tracker can read the month the same way before the screen mounts (lib/salah/trackerWarm).
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

export type PrayerStatus = 'none' | 'prayed' | 'jamaah' | 'qasr' | 'missed';
export type PrayerKey = 'fajr' | 'zuhr' | 'asr' | 'maghrib' | 'isha';

export interface DayData {
  fajr: PrayerStatus;
  zuhr: PrayerStatus;
  asr: PrayerStatus;
  maghrib: PrayerStatus;
  isha: PrayerStatus;
}

export const EMPTY_DAY: DayData = { fajr: 'none', zuhr: 'none', asr: 'none', maghrib: 'none', isha: 'none' };

/** `YYYY-MM-DD` for a 0-based month. */
export const dk = (y: number, m: number, d: number) =>
  `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
/** The storage key of a day's record. */
export const sk = (key: string) => `sukoon_salah_${key}`;
export const daysIn = (y: number, m: number) => new Date(y, m + 1, 0).getDate();

/** Safe JSON parse — returns null on corrupt data instead of crashing */
export function safeJsonParse<T>(raw: string | null | undefined): T | null {
  if (!raw) return null;
  try { return JSON.parse(raw) as T; } catch { return null; }
}

/** Validate that an object is a valid DayData (all 5 prayer keys present with valid status) */
const VALID_STATUSES = new Set<string>(['none', 'prayed', 'jamaah', 'qasr', 'missed']);
export function validateDayData(obj: any): DayData {
  if (!obj || typeof obj !== 'object') return { ...EMPTY_DAY };
  const result = { ...EMPTY_DAY };
  for (const key of ['fajr', 'zuhr', 'asr', 'maghrib', 'isha'] as PrayerKey[]) {
    if (obj[key] && VALID_STATUSES.has(obj[key])) {
      result[key] = obj[key] as PrayerStatus;
    }
  }
  return result;
}

/**
 * Unwrap salah data that may be stored in {data: {...}, updatedAt} wrapper
 * from DataSyncService.saveLocal. Handles both wrapped and flat formats.
 */
export function unwrapSalahData(raw: any): any {
  if (!raw || typeof raw !== 'object') return raw;
  // DataSyncService.saveLocal wraps as {data: actualPayload, updatedAt: ts}
  if (raw.data !== undefined && typeof raw.data === 'object' && !('fajr' in raw)) {
    return raw.data;
  }
  return raw;
}

/** Stored `[key, value]` pairs → the days that have a readable record, by `YYYY-MM-DD`. */
export function parseSalahMonth(entries: ReadonlyArray<readonly [string, string | null]>): Record<string, DayData> {
  const c: Record<string, DayData> = {};
  for (const [k, v] of entries) {
    if (!v) continue;
    const parsed = safeJsonParse<any>(v);
    if (parsed) {
      const dateKey = k.replace('sukoon_salah_', '');
      c[dateKey] = validateDayData(unwrapSalahData(parsed));
    }
  }
  return c;
}

/** The month's records from this device (0-based month). */
export async function readSalahMonth(y: number, m: number): Promise<Record<string, DayData>> {
  const keys = Array.from({ length: daysIn(y, m) }, (_, i) => sk(dk(y, m, i + 1)));
  return parseSalahMonth(await AsyncStorage.multiGet(keys));
}
