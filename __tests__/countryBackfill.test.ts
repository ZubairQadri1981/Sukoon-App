/**
 * QA-04 — an existing install (saved location with a name but no country) gets its country,
 * once, best-effort, without touching its name or zone.
 *
 * The hook (lib/usePrayerTimes.ts) cannot run in this node-only jest environment, so the
 * behaviour lives in lib/countryBackfill.ts (injected deps) and is tested here both with fakes
 * and against the real PrayerTimesService + the AsyncStorage mock. The hook's wiring is pinned
 * by source tripwires at the bottom.
 */

import * as fs from 'fs';
import * as path from 'path';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { backfillCountry, CountryBackfillDeps, _resetCountryBackfillForTests } from '../lib/countryBackfill';
import { PrayerTimesService } from '../lib/prayerTimes';
import { PrayerPrefsStore } from '../lib/prayerPrefs';
import { resolveSettings } from '../lib/prayerEngine';

const ERBIL = { lat: 36.1901, lng: 44.0092 };
const SAVED_KEY = 'sukoon_saved_location';
const GPS_KEY = 'sukoon_location_cache';

beforeEach(async () => {
  await AsyncStorage.clear();
  PrayerPrefsStore._resetForTests();
  _resetCountryBackfillForTests();
});

function fakeDeps(over: Partial<CountryBackfillDeps> = {}) {
  const calls = { resolve: 0, save: [] as any[] };
  const deps: CountryBackfillDeps = {
    resolve: async () => {
      calls.resolve++;
      return { name: 'Erbil, Iraq', country: 'IQ' };
    },
    loadSaved: async () => ({ ...ERBIL }),
    save: async (lat, lng, name, meta) => {
      calls.save.push([lat, lng, name, meta]);
    },
    ...over,
  };
  return { deps, calls };
}

describe('backfillCountry (fake deps)', () => {
  it('resolves the country and persists ONLY the country (no name, so the stored one is kept)', async () => {
    const { deps, calls } = fakeDeps();
    expect(await backfillCountry(ERBIL, deps)).toBe('IQ');
    expect(calls.save).toEqual([[ERBIL.lat, ERBIL.lng, undefined, { country: 'IQ' }]]);
  });

  it('is at most ONE lookup per location per session — repeats and concurrent callers share it', async () => {
    const { deps, calls } = fakeDeps();
    const [a, b] = await Promise.all([backfillCountry(ERBIL, deps), backfillCountry(ERBIL, deps)]);
    const c = await backfillCountry({ lat: ERBIL.lat + 0.0003, lng: ERBIL.lng }, deps); // the same ~1 km cell
    expect([a, b, c]).toEqual(['IQ', 'IQ', 'IQ']);
    expect(calls.resolve).toBe(1);
    expect(calls.save).toHaveLength(1);
  });

  it('a FAILED lookup is not retried in the same session either (no hammering a blocked geocoder)', async () => {
    const { deps, calls } = fakeDeps({ resolve: async () => ({ name: '' }) });
    expect(await backfillCountry(ERBIL, deps)).toBeNull();
    expect(await backfillCountry(ERBIL, deps)).toBeNull();
    expect(calls.save).toEqual([]);
  });

  it('a different location is a different attempt', async () => {
    const { deps, calls } = fakeDeps();
    await backfillCountry(ERBIL, deps);
    await backfillCountry({ lat: 31.5204, lng: 74.3587 }, { ...deps, loadSaved: async () => ({ lat: 31.5204, lng: 74.3587 }) });
    expect(calls.resolve).toBe(2);
  });

  it('never throws or rejects: a throwing geocoder → null', async () => {
    const { deps } = fakeDeps({
      resolve: async () => {
        throw new Error('offline');
      },
    });
    await expect(backfillCountry(ERBIL, deps)).resolves.toBeNull();
  });

  it('never throws: a geocoder that returns junk → null', async () => {
    const { deps } = fakeDeps({ resolve: async () => undefined as any });
    await expect(backfillCountry(ERBIL, deps)).resolves.toBeNull();
  });

  it('a failing storage read or write still returns the country (it is right for this session)', async () => {
    const a = fakeDeps({ loadSaved: async () => { throw new Error('disk'); } });
    await expect(backfillCountry(ERBIL, a.deps)).resolves.toBe('IQ');
    _resetCountryBackfillForTests();
    const b = fakeDeps({ save: async () => { throw new Error('disk full'); } });
    await expect(backfillCountry(ERBIL, b.deps)).resolves.toBe('IQ');
  });

  it('writes nothing when the saved location has moved on in the meantime', async () => {
    const { deps, calls } = fakeDeps({ loadSaved: async () => ({ lat: 31.5204, lng: 74.3587 }) }); // now Lahore
    expect(await backfillCountry(ERBIL, deps)).toBe('IQ'); // the answer is true for Erbil — the CALLER discards it
    expect(calls.save).toEqual([]);
  });

  it('writes nothing when another screen already stored a country', async () => {
    const { deps, calls } = fakeDeps({ loadSaved: async () => ({ ...ERBIL, country: 'IQ' }) });
    await backfillCountry(ERBIL, deps);
    expect(calls.save).toEqual([]);
  });

  it('writes nothing when there is no saved location at all', async () => {
    const { deps, calls } = fakeDeps({ loadSaved: async () => null });
    await backfillCountry(ERBIL, deps);
    expect(calls.save).toEqual([]);
  });
});

describe('backfillCountry against the real PrayerTimesService (AsyncStorage mock)', () => {
  const deps = (resolve: CountryBackfillDeps['resolve']): CountryBackfillDeps => ({
    resolve,
    loadSaved: () => PrayerTimesService.getSavedLocation(),
    save: (lat, lng, name, meta) => PrayerTimesService.saveLocation(lat, lng, name, meta),
  });

  it('an existing install: name and zone survive, the country is added, the GPS TTL is untouched', async () => {
    // What an install from before country capture has on disk: coordinates + name (+ the zone GC-3 added).
    await AsyncStorage.setItem(SAVED_KEY, JSON.stringify({ ...ERBIL, name: 'Erbil, Iraq', tz: 'Asia/Baghdad' }));
    expect(await AsyncStorage.getItem(GPS_KEY)).toBeNull();

    const got = await backfillCountry(ERBIL, deps(async () => ({ name: 'Something Else, Iraq', country: 'IQ' })));
    expect(got).toBe('IQ');

    expect(JSON.parse((await AsyncStorage.getItem(SAVED_KEY))!)).toEqual({ ...ERBIL, name: 'Erbil, Iraq', country: 'IQ', tz: 'Asia/Baghdad' });
    expect(await AsyncStorage.getItem(GPS_KEY)).toBeNull(); // a backfill is not a GPS fix: no TTL reset
    expect(await PrayerTimesService.getCachedLocation()).toBeNull();
  });

  it('works for the oldest shape too (name only, no tz)', async () => {
    await AsyncStorage.setItem(SAVED_KEY, JSON.stringify({ ...ERBIL, name: 'Erbil' }));
    await backfillCountry(ERBIL, deps(async () => ({ name: 'Erbil, Iraq', country: 'IQ' })));
    expect(await PrayerTimesService.getSavedLocation()).toEqual({ ...ERBIL, name: 'Erbil', country: 'IQ' });
  });

  it('then the scheduler path sees the country: the next getByCoordinates uses the Iraq profile', async () => {
    await AsyncStorage.setItem(SAVED_KEY, JSON.stringify({ ...ERBIL, name: 'Erbil, Iraq' }));
    const day = new Date(Date.UTC(2027, 2, 20, 9, 0));
    const before = await PrayerTimesService.getByCoordinates(ERBIL.lat, ERBIL.lng, day);
    await backfillCountry(ERBIL, deps(async () => ({ name: 'Erbil, Iraq', country: 'IQ' })));
    const after = await PrayerTimesService.getByCoordinates(ERBIL.lat, ERBIL.lng, day);
    // Erbil is a QA-01 declared difference: no country → Worldwide/MWL, Iraq row → Egyptian (Fajr earlier).
    expect(resolveSettings(ERBIL).method).toBe('MuslimWorldLeague');
    expect(resolveSettings(ERBIL, undefined, 'IQ').method).toBe('Egyptian');
    expect(after!.ts.fajr).toBeLessThan(before!.ts.fajr);
  });

  it('a geocoder that finds no country leaves the stored location byte-identical', async () => {
    const raw = JSON.stringify({ ...ERBIL, name: 'Erbil, Iraq', tz: 'Asia/Baghdad' });
    await AsyncStorage.setItem(SAVED_KEY, raw);
    await backfillCountry(ERBIL, deps(async () => ({ name: 'Erbil' })));
    expect(await AsyncStorage.getItem(SAVED_KEY)).toBe(raw);
  });
});

describe('the hook wires it (source tripwires — the hook itself cannot run under node jest)', () => {
  const hook = fs.readFileSync(path.join(__dirname, '..', 'lib', 'usePrayerTimes.ts'), 'utf8');

  it('the initial load resolves the country for a saved location that has a name but no country, without awaiting it', () => {
    expect(hook).toMatch(/else if \(!saved\.country\) fillCountry\(c\)\.catch\(\(\) => \{\}\);/);
    // it sits after the first-paint status flip, never before it
    expect(hook.indexOf("setStatus('ready')")).toBeLessThan(hook.indexOf('fillCountry(c).catch'));
  });

  it('adopts the result only for the place the user is still at, then recomputes and re-lays the window', () => {
    const body = hook.slice(hook.indexOf('const fillCountry'), hook.indexOf('const syncLocation'));
    expect(body).toContain('distanceKm(coordsRef.current, c) > 1');
    expect(body).toContain('await recompute(c)');
    expect(body).toContain('NotificationService.syncSchedule()');
    expect(body).toContain('saveLocation(lat, lng, name, meta)'); // never cacheLocation: it would reset the GPS TTL
    expect(body).not.toContain('cacheLocation');
  });
});
