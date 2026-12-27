/**
 * prayerPrefs — the ONE user-facing prayer-calculation preference: the
 * high-latitude rule (only has an effect above ±48°; see lib/prayerEngine.ts).
 *
 * Stored under AsyncStorage `sukoon_prayer_prefs` as `{ v: 1, highLatRule }`.
 *
 * ⚠ Callers that SAVE a preference (the Salah settings picker) must afterwards call
 *   `NotificationService.syncSchedule()` so the azan window is re-laid with the new
 *   times. This module deliberately does NOT do that itself — it must not import
 *   notificationService / prayerTimes (that would be an import cycle, since both of
 *   them read these prefs). `subscribe()` lets screens that only DISPLAY times
 *   (usePrayerTimes) recompute the moment a preference is saved.
 *
 * Reads never throw: a missing, corrupt or future-shaped value yields the defaults,
 * and an unknown rule string is treated as 'auto'.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { HighLatRule, HIGH_LAT_RULES, isHighLatRule } from './prayerEngine';

export type { HighLatRule };
export { HIGH_LAT_RULES };

export interface PrayerPrefs {
  highLatRule: HighLatRule;
}

export const DEFAULT_PRAYER_PREFS: Readonly<PrayerPrefs> = Object.freeze({ highLatRule: 'auto' as HighLatRule });

export const PRAYER_PREFS_KEY = 'sukoon_prayer_prefs';
const SCHEMA_VERSION = 1;

/** Any value → a valid rule. Unknown strings, non-strings, undefined → 'auto'. */
export function normalizeHighLatRule(x: unknown): HighLatRule {
  return isHighLatRule(x) ? x : 'auto';
}

/** Pure parse of the stored string (null / corrupt JSON / wrong shape → defaults). */
export function parsePrayerPrefs(raw: string | null | undefined): PrayerPrefs {
  if (!raw) return { ...DEFAULT_PRAYER_PREFS };
  try {
    const o = JSON.parse(raw);
    if (!o || typeof o !== 'object' || Array.isArray(o)) return { ...DEFAULT_PRAYER_PREFS };
    return { highLatRule: normalizeHighLatRule((o as any).highLatRule) };
  } catch {
    return { ...DEFAULT_PRAYER_PREFS };
  }
}

let cache: PrayerPrefs = { ...DEFAULT_PRAYER_PREFS };
let loaded = false;
// Bumped by every save so a slow load() that started earlier cannot overwrite a newer value.
let generation = 0;
// Saves whose storage write has not finished: storage may still hold the OLD value, so a
// load() in that window must not apply it over the (optimistic) cache.
let savesInFlight = 0;
const listeners = new Set<(prefs: PrayerPrefs) => void>();

function emit(): void {
  const snapshot = { ...cache };
  for (const fn of Array.from(listeners)) {
    try { fn(snapshot); } catch {}
  }
}

export const PrayerPrefsStore = {
  /** Read from storage into the in-memory cache. Never throws (defaults on any failure). */
  async load(): Promise<PrayerPrefs> {
    if (savesInFlight > 0) return { ...cache };
    const startedAt = generation;
    let fresh: PrayerPrefs;
    try {
      fresh = parsePrayerPrefs(await AsyncStorage.getItem(PRAYER_PREFS_KEY));
    } catch {
      fresh = { ...DEFAULT_PRAYER_PREFS };
    }
    if (startedAt === generation && savesInFlight === 0) {
      const changed = fresh.highLatRule !== cache.highLatRule;
      cache = fresh;
      loaded = true;
      if (changed) emit();
    }
    return { ...cache };
  },

  /** Synchronous read of the cache: the defaults until `load()` (or `save()`) has run. */
  get(): PrayerPrefs {
    return { ...cache };
  },

  /** Has `load()` / `save()` populated the cache yet? */
  isLoaded(): boolean {
    return loaded;
  },

  /**
   * Merge `partial` into the prefs and persist. Invalid values are normalised ('auto'),
   * never thrown. The cache (and subscribers) update immediately — optimistic. If the
   * storage write FAILS the cache is rolled back to the previous prefs and the error is
   * re-thrown, so the caller can revert its UI (the picker reverts the radio).
   * Returns the prefs now in force.
   * Remember to call `NotificationService.syncSchedule()` afterwards (see file header).
   */
  async save(partial: Partial<PrayerPrefs>): Promise<PrayerPrefs> {
    const previous = cache;
    const next: PrayerPrefs = {
      highLatRule: 'highLatRule' in (partial ?? {}) ? normalizeHighLatRule(partial.highLatRule) : cache.highLatRule,
    };
    generation++;
    cache = next;
    loaded = true;
    emit();
    savesInFlight++;
    try {
      await AsyncStorage.setItem(PRAYER_PREFS_KEY, JSON.stringify({ v: SCHEMA_VERSION, ...next }));
    } catch (e) {
      // Only roll back if nothing newer was saved in the meantime.
      if (cache === next) {
        generation++;
        cache = previous;
        emit();
      }
      throw e;
    } finally {
      savesInFlight--;
    }
    return { ...next };
  },

  /** Notified (with a copy of the prefs) whenever they change. Returns the unsubscribe function. */
  subscribe(listener: (prefs: PrayerPrefs) => void): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  /** Test helper: forget the cache and listeners. */
  _resetForTests(): void {
    cache = { ...DEFAULT_PRAYER_PREFS };
    loaded = false;
    generation = 0;
    savesInFlight = 0;
    listeners.clear();
  },
};
