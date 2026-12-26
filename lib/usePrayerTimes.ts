/**
 * usePrayerTimes — one source of truth for "where am I and when is prayer",
 * shared by the Home screen and the Prayer Times screen.
 *
 * Flow
 *  1. Paint instantly from the last-known location (computed offline — no
 *     network, no spinner on repeat visits).
 *  2. In the background, refresh the GPS fix. If the user has moved (> 3 km),
 *     recompute, persist the new location and re-lay the notification window.
 *     The OLD Home screen returned early whenever a cache existed and therefore
 *     never refreshed location — so travelling users kept stale times and a
 *     stale notification schedule.
 *  3. Recompute at midnight in the location's zone (device midnight when the zone is unknown or the
 *     same) and whenever the app returns to foreground.
 *
 * What it also exposes for the header / picker: which authority the times follow
 * (`authorityKey`), whether the location is above ±48° (`isHighLat`), the saved
 * high-latitude rule (`highLatRule`, kept even below 48° where it has no effect), the
 * location's zone (`tz`, pass it to `PrayerTimesService.formatInstant`) and today's
 * fast in minutes (`fastMinutes`, Fajr → Maghrib).
 *
 * The hook deliberately holds NO per-second state (a ticking hook would
 * re-render the whole Home screen every second). Live countdowns live in
 * <LiveCountdown/>, which asks the hook to `reload()` when a prayer time passes.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import * as Location from 'expo-location';
import { useFocusEffect } from 'expo-router';
import { PrayerTimesService, PrayerTimesData } from './prayerTimes';
import {
  distanceKm,
  HighLatRule,
  isHighLatitude,
  LatLng,
  NextPrayerInfo,
  nextPrayerAfter,
  resolveSettings,
} from './prayerEngine';
import { AuthorityKey, profileFor } from './prayerProfiles';
import { PrayerPrefsStore } from './prayerPrefs';
import { deviceZone, msUntilNextMidnightIn } from './prayerZone';
import { NotificationService } from './notificationService';
import { resolveLocation } from './locationName';
import { backfillCountry } from './countryBackfill';
import { getLocationFix } from './locationFix';

export type PrayerStatus = 'loading' | 'ready' | 'denied' | 'unavailable';
export type LocationPermission = 'granted' | 'denied' | 'undetermined';

/** Moving less than this keeps the same location (GPS jitter, same city). */
const MOVE_THRESHOLD_KM = 3;

export interface UsePrayerTimes {
  status: PrayerStatus;
  permission: LocationPermission;
  coords: LatLng | null;
  /** '' until resolved (UI should fall back to formatCoords). */
  locationName: string;
  times: PrayerTimesData | null;
  next: NextPrayerInfo | null;
  /** ISO-3166 alpha-2 of the location when known (best-effort reverse geocode). */
  country: string | null;
  /** IANA zone of the location (the device zone for GPS fixes); undefined on older saves. */
  tz: string | undefined;
  /** Which authority the times follow; null until there is a location. */
  authorityKey: AuthorityKey | null;
  /** |lat| > 48 — the only place the high-latitude rule has any effect. */
  isHighLat: boolean;
  /** The saved high-latitude rule (applies only while `isHighLat`). */
  highLatRule: HighLatRule;
  /** Today's fast in minutes (Maghrib − Fajr); null when there are no valid times. */
  fastMinutes: number | null;
  refreshing: boolean;
  /** Re-ask for a fresh GPS fix (pull-to-refresh / retry). Prompts if needed. */
  refresh: () => Promise<void>;
  /** Recompute with current settings (after a settings change / prayer elapsed). */
  reload: () => Promise<void>;
}

export function usePrayerTimes(
  opts: { askPermission?: 'never' | 'ifNoLocation' | 'always' } = {},
): UsePrayerTimes {
  const { askPermission = 'ifNoLocation' } = opts;

  const [status, setStatus] = useState<PrayerStatus>('loading');
  const [permission, setPermission] = useState<LocationPermission>('undetermined');
  const [coords, setCoords] = useState<LatLng | null>(null);
  const [locationName, setLocationName] = useState('');
  const [times, setTimes] = useState<PrayerTimesData | null>(null);
  const [next, setNext] = useState<NextPrayerInfo | null>(null);
  const [country, setCountry] = useState<string | null>(null);
  const [tz, setTz] = useState<string | undefined>(undefined);
  const [highLatRule, setHighLatRule] = useState<HighLatRule>(() => PrayerPrefsStore.get().highLatRule);
  const [refreshing, setRefreshing] = useState(false);

  const mounted = useRef(true);
  const coordsRef = useRef<LatLng | null>(null);
  const nameRef = useRef('');
  const countryRef = useRef<string | undefined>(undefined);
  const tzRef = useRef<string | undefined>(undefined);

  /** Recompute from the in-memory prefs cache + the current country / zone. */
  const recompute = useCallback(async (c: LatLng) => {
    const now = new Date();
    const prefs = PrayerPrefsStore.get();
    const ctry = countryRef.current;
    const zone = tzRef.current;
    const data = PrayerTimesService.computeFor(c, now, { prefs, country: ctry ?? null, tz: zone ?? null });
    const n = nextPrayerAfter(c, resolveSettings(c, prefs, ctry), now, zone);
    if (!mounted.current) return;
    setTimes(data);
    setNext(n);
    setHighLatRule(prefs.highLatRule);
  }, []);

  /** Re-read the stored prefs (another screen may have changed them) and recompute. */
  const reload = useCallback(async () => {
    if (!coordsRef.current) return;
    await PrayerPrefsStore.load();
    await recompute(coordsRef.current);
  }, [recompute]);

  /** Best-effort place name; never blocks anything. */
  const fillName = useCallback(async (c: LatLng) => {
    const loc = await resolveLocation(c.lat, c.lng);
    if (!loc.name || !mounted.current) return;
    // The user may have moved again while we were resolving.
    if (!coordsRef.current || distanceKm(coordsRef.current, c) > 1) return;
    nameRef.current = loc.name;
    setLocationName(loc.name);
    const countryChanged = !!loc.country && loc.country !== countryRef.current;
    if (loc.country) {
      countryRef.current = loc.country;
      setCountry(loc.country);
    }
    try {
      await PrayerTimesService.cacheLocation(c.lat, c.lng, loc.name, loc.country ? { country: loc.country } : undefined);
    } catch {}
    // A newly known country can select a different authority profile: refresh the times and
    // re-lay the azan window (a no-op diff when nothing actually moved).
    if (countryChanged) {
      await recompute(c);
      NotificationService.syncSchedule().catch(() => {});
    }
  }, [recompute]);

  /**
   * An existing install whose saved location has no country (it predates country capture, or
   * the geocode failed): resolve it ONCE, best-effort, and re-lay the window when it arrives.
   * Never awaited by the first paint, never throws; lib/countryBackfill.ts holds the
   * once-per-location-per-session guard and the persistence (name and zone are kept).
   */
  const fillCountry = useCallback(async (c: LatLng) => {
    const code = await backfillCountry(c, {
      resolve: resolveLocation,
      loadSaved: () => PrayerTimesService.getSavedLocation(),
      save: (lat, lng, name, meta) => PrayerTimesService.saveLocation(lat, lng, name, meta),
    });
    if (!code || !mounted.current) return;
    // The user may have moved while we were resolving: the answer is for the OLD place.
    if (!coordsRef.current || distanceKm(coordsRef.current, c) > 1) return;
    if (code === countryRef.current) return;
    countryRef.current = code;
    setCountry(code);
    // The same path as a country learned by fillName: new profile ⇒ new times ⇒ re-lay the azan window.
    await recompute(c);
    NotificationService.syncSchedule().catch(() => {});
  }, [recompute]);

  /**
   * Obtain a location fix and, if it differs from what we have, adopt it.
   * Returns what the caller should show if there is still no location at all.
   */
  const syncLocation = useCallback(
    async (o: { force: boolean; interactive: boolean }): Promise<'ok' | 'denied' | 'unavailable'> => {
      let perm = (await Location.getForegroundPermissionsAsync()).status;
      if (perm !== 'granted' && o.interactive) {
        perm = (await Location.requestForegroundPermissionsAsync()).status;
      }
      const mapped: LocationPermission = perm === 'granted' ? 'granted' : perm === 'denied' ? 'denied' : 'undetermined';
      if (mounted.current) setPermission(mapped);
      if (perm !== 'granted') return coordsRef.current ? 'ok' : 'denied';

      // A recent fix is good enough unless the user explicitly refreshed.
      if (!o.force && coordsRef.current && (await PrayerTimesService.getCachedLocation())) {
        NotificationService.syncSchedule().catch(() => {});
        return 'ok';
      }

      const fix = await getLocationFix();
      if (!fix) return coordsRef.current ? 'ok' : 'unavailable';

      const prev = coordsRef.current;
      const zone = deviceZone();
      if (!prev || distanceKm(prev, fix) > MOVE_THRESHOLD_KM) {
        // A new place: the old country no longer applies, and a GPS fix means the device
        // zone IS the location's zone.
        coordsRef.current = fix;
        nameRef.current = '';
        countryRef.current = undefined;
        tzRef.current = zone;
        if (mounted.current) {
          setCoords(fix);
          setLocationName('');
          setCountry(null);
          setTz(zone);
        }
        await PrayerTimesService.cacheLocation(fix.lat, fix.lng, '', { country: null, tz: zone ?? null });
        await recompute(fix);
        // New place ⇒ new times ⇒ re-lay the window (also saves the coords).
        NotificationService.syncSchedule(fix).catch(() => {});
        fillName(fix).catch(() => {});
      } else {
        // Same place: just reset the GPS TTL and make sure the window is topped up. The
        // device zone is still the location's zone (it may have changed, e.g. DST rules).
        await PrayerTimesService.cacheLocation(prev.lat, prev.lng, nameRef.current, {
          tz: zone,
          // Re-state a country learned this session so this write can never undo a backfill that landed meanwhile.
          ...(countryRef.current ? { country: countryRef.current } : {}),
        });
        if (zone && zone !== tzRef.current) {
          tzRef.current = zone;
          if (mounted.current) setTz(zone);
          await recompute(prev);
        }
        NotificationService.syncSchedule().catch(() => {});
      }
      return 'ok';
    },
    [recompute, fillName],
  );

  // ── Initial load ──
  useEffect(() => {
    mounted.current = true;
    (async () => {
      await PrayerPrefsStore.load();
      const saved = await PrayerTimesService.getSavedLocation();
      if (saved) {
        const c = { lat: saved.lat, lng: saved.lng };
        coordsRef.current = c;
        nameRef.current = saved.name;
        countryRef.current = saved.country;
        tzRef.current = saved.tz;
        setCoords(c);
        setLocationName(saved.name);
        setCountry(saved.country ?? null);
        setTz(saved.tz);
        await recompute(c);
        if (mounted.current) setStatus('ready');
        // No name yet: fillName resolves the name AND the country. A name but no country (an
        // install from before countries were captured): resolve just the country. Both are
        // fire-and-forget — the first paint above has already happened.
        if (!saved.name) fillName(c).catch(() => {});
        else if (!saved.country) fillCountry(c).catch(() => {});
      }

      const interactive = askPermission === 'always' || (askPermission === 'ifNoLocation' && !saved);
      try {
        const res = await syncLocation({ force: false, interactive });
        if (!saved && mounted.current) {
          setStatus(res === 'ok' ? 'ready' : res === 'denied' ? 'denied' : 'unavailable');
        }
      } catch {
        if (!saved && mounted.current) setStatus('unavailable');
      }
    })();
    return () => {
      mounted.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Re-read settings whenever the screen regains focus ──
  useFocusEffect(
    useCallback(() => {
      reload().catch(() => {});
    }, [reload]),
  );

  // ── The high-latitude rule was saved (e.g. from the settings picker) → recompute at once ──
  // Uses the cache the save just updated; it must NOT re-read storage, whose write may not have landed yet.
  useEffect(() => {
    return PrayerPrefsStore.subscribe(() => {
      if (coordsRef.current) recompute(coordsRef.current).catch(() => {});
    });
  }, [recompute]);

  // ── App returns to foreground → recompute (day may have rolled over) ──
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') reload().catch(() => {});
    });
    return () => sub.remove();
  }, [reload]);

  // ── The moment the next prayer arrives, roll over to the one after it ──
  // One timer (not a per-second tick), so Home and the Prayer screen never show
  // a prayer that has already passed as "next".
  const nextAt = next ? next.time.getTime() : null;
  useEffect(() => {
    if (nextAt == null || !Number.isFinite(nextAt)) return;
    const wait = nextAt - Date.now();
    // Bounded: setTimeout overflows past ~24.8 days, and a bad value must never spin.
    if (!Number.isFinite(wait) || wait > 2 ** 31 - 1) return;
    const id = setTimeout(() => { reload().catch(() => {}); }, Math.max(wait, 0) + 500);
    return () => clearTimeout(id);
  }, [nextAt, reload]);

  // ── Midnight → new day's times ──
  // Midnight in the LOCATION's zone (a saved place in another zone rolls its day at its own midnight, not
  // the device's); the device midnight when the zone is unknown or the same, as before. Re-armed when the
  // zone becomes known / changes — the first arm runs before the saved location has been read.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const arm = () => {
      timer = setTimeout(() => {
        reload().catch(() => {});
        arm();
      }, msUntilNextMidnightIn(tz, new Date()));
    };
    arm();
    return () => clearTimeout(timer);
  }, [reload, tz]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await syncLocation({ force: true, interactive: true });
      if (!coordsRef.current && mounted.current) {
        setStatus(res === 'denied' ? 'denied' : 'unavailable');
      } else if (mounted.current) {
        setStatus('ready');
        await reload();
      }
    } catch {
      if (!coordsRef.current && mounted.current) setStatus('unavailable');
    } finally {
      if (mounted.current) setRefreshing(false);
    }
  }, [syncLocation, reload]);

  const isHighLat = coords ? isHighLatitude(coords) : false;
  const authorityKey = coords ? profileFor(coords, country).authority : null;
  const fastMinutes = (() => {
    if (!times) return null;
    const m = (times.ts.maghrib - times.ts.fajr) / 60_000;
    return Number.isFinite(m) ? m : null;
  })();

  return {
    status,
    permission,
    coords,
    locationName,
    times,
    next,
    country,
    tz,
    authorityKey,
    isHighLat,
    highLatRule,
    fastMinutes,
    refreshing,
    refresh,
    reload,
  };
}
