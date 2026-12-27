/**
 * countryBackfill — give an EXISTING install its country (QA-04).
 *
 * The country (ISO-3166 alpha-2) is what lets the engine pick a country profile
 * (lib/prayerProfiles.ts). It is captured while reverse-geocoding a NEW place, so a user
 * who installed before it existed — or whose geocode failed — would keep a saved location
 * with no country for ever, and could see different times from a neighbour who installed
 * later. This resolves it once, best-effort, for the location we already have.
 *
 * Contract (every line is pinned in __tests__/countryBackfill.test.ts):
 *  - never throws, never rejects: any failure just means "no country this time";
 *  - at most one attempt per location per app session (module-level, so Home and the Prayer
 *    screen — which both mount usePrayerTimes — share ONE lookup and its result);
 *  - persists with `saveLocation(lat, lng, undefined, { country })`: the stored name and
 *    zone are carried over untouched and the GPS-fix TTL is NOT reset (this is not a fix);
 *  - writes nothing if the saved location has moved on, or already has a country;
 *  - the caller decides whether the result is still wanted (it may have moved) — see the hook.
 *
 * Pure: the network, the storage and the clock arrive as `deps`, so there is no React Native
 * import here and the hook can stay a thin wiring layer.
 */

import { distanceKm, LatLng } from './prayerEngine';

/** Same tolerance as PrayerTimesService's "same spot". */
const SAME_SPOT_KM = 1;

export interface CountryBackfillDeps {
  /** Reverse geocode — `resolveLocation` from lib/locationName.ts. */
  resolve: (lat: number, lng: number) => Promise<{ name: string; country?: string }>;
  /** The persisted location — `PrayerTimesService.getSavedLocation`. */
  loadSaved: () => Promise<{ lat: number; lng: number; country?: string } | null>;
  /** Persist — `PrayerTimesService.saveLocation` (name omitted ⇒ kept; tz omitted ⇒ carried over). */
  save: (lat: number, lng: number, name: undefined, meta: { country: string }) => Promise<void>;
}

/** One lookup per ~1 km cell per session; the promise is kept so concurrent callers share it. */
const attempts = new Map<string, Promise<string | null>>();

function cellKey(c: LatLng): string {
  return `${c.lat.toFixed(2)},${c.lng.toFixed(2)}`;
}

async function run(c: LatLng, deps: CountryBackfillDeps): Promise<string | null> {
  let country: string | undefined;
  try {
    country = (await deps.resolve(c.lat, c.lng))?.country;
  } catch {
    return null;
  }
  if (!country) return null;

  try {
    const saved = await deps.loadSaved();
    // Only write when the stored place is still this one and nobody has set a country meanwhile.
    if (saved && distanceKm(saved, c) < SAME_SPOT_KM && !saved.country) {
      await deps.save(c.lat, c.lng, undefined, { country });
    }
  } catch {
    // The country is still right for this session even if it could not be persisted.
  }
  return country;
}

/**
 * Resolve (and persist) the country of `c`. Resolves to the ISO code, or null when there is
 * none to offer — including every failure and every repeat attempt that found nothing.
 */
export function backfillCountry(c: LatLng, deps: CountryBackfillDeps): Promise<string | null> {
  const key = cellKey(c);
  const existing = attempts.get(key);
  if (existing) return existing;
  const p = run(c, deps).catch(() => null);
  attempts.set(key, p);
  return p;
}

/** Forget every attempt (tests only). */
export function _resetCountryBackfillForTests(): void {
  attempts.clear();
}
