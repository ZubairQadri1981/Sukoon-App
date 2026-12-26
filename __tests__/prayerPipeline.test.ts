/**
 * PrayerTimesService end to end (AsyncStorage = the jest mock): the saved location now
 * carries an optional country + zone, and the stored high-latitude preference reaches the
 * path the notification scheduler uses (getUpcomingDays).
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { computeDay, fastLengthMinutes, resolveSettings } from '../lib/prayerEngine';
import { PrayerPrefsStore } from '../lib/prayerPrefs';
import { PrayerTimesService } from '../lib/prayerTimes';
import { formatInstantIn } from '../lib/prayerZone';

const OSLO = { lat: 59.9139, lng: 10.7522 };
const KARACHI = { lat: 24.8607, lng: 67.0011 };
const LAGOS = { lat: 6.5244, lng: 3.3792 };
const LONDON = { lat: 51.5072, lng: -0.1276 };
const KEY = 'sukoon_saved_location';
const utc = (y: number, m: number, d: number, h = 0, min = 0) => Date.UTC(y, m - 1, d, h, min);

beforeEach(async () => {
  await AsyncStorage.clear();
  PrayerPrefsStore._resetForTests();
});

const rawSaved = async () => JSON.parse((await AsyncStorage.getItem(KEY)) as string);

describe('saved location: country and zone are optional extras', () => {
  it('stores and returns country + tz', async () => {
    await PrayerTimesService.saveLocation(KARACHI.lat, KARACHI.lng, 'Karachi, Pakistan', { country: 'pk', tz: 'Asia/Karachi' });
    expect(await rawSaved()).toEqual({ ...KARACHI, name: 'Karachi, Pakistan', country: 'PK', tz: 'Asia/Karachi' });
    expect(await PrayerTimesService.getSavedLocation()).toEqual({ ...KARACHI, name: 'Karachi, Pakistan', country: 'PK', tz: 'Asia/Karachi' });
  });

  it('an old install (no country / tz in storage) keeps working and returns no such keys', async () => {
    await AsyncStorage.setItem(KEY, JSON.stringify({ lat: 31.5, lng: 74.3, name: 'Lahore' }));
    const loc = await PrayerTimesService.getSavedLocation();
    expect(loc).toEqual({ lat: 31.5, lng: 74.3, name: 'Lahore' });
    expect('country' in loc!).toBe(false);
    expect('tz' in loc!).toBe(false);
  });

  it('an even older install (only the scheduling coords) still resolves', async () => {
    await AsyncStorage.setItem('sukoon_sched_coords', JSON.stringify({ lat: 31.5, lng: 74.3 }));
    expect(await PrayerTimesService.getSavedLocation()).toEqual({ lat: 31.5, lng: 74.3, name: '' });
  });

  it('drops a corrupt stored country / tz instead of trusting it', async () => {
    await AsyncStorage.setItem(KEY, JSON.stringify({ lat: 31.5, lng: 74.3, name: 'x', country: 'PAKISTAN', tz: 'Mars/Phobos' }));
    expect(await PrayerTimesService.getSavedLocation()).toEqual({ lat: 31.5, lng: 74.3, name: 'x' });
    await AsyncStorage.setItem(KEY, JSON.stringify({ lat: 31.5, lng: 74.3, name: 'x', country: 5, tz: { a: 1 } }));
    expect(await PrayerTimesService.getSavedLocation()).toEqual({ lat: 31.5, lng: 74.3, name: 'x' });
  });

  it('refuses to store a bad country / zone', async () => {
    await PrayerTimesService.saveLocation(KARACHI.lat, KARACHI.lng, 'K', { country: 'PAK', tz: 'Not/AZone' });
    expect(await rawSaved()).toEqual({ ...KARACHI, name: 'K' });
  });

  it('carries country and zone over when the SAME place is saved again (scheduler / GPS re-save)', async () => {
    await PrayerTimesService.saveLocation(KARACHI.lat, KARACHI.lng, 'Karachi', { country: 'PK', tz: 'Asia/Karachi' });
    await PrayerTimesService.saveLocation(KARACHI.lat, KARACHI.lng); // what syncSchedule(coords) does
    await PrayerTimesService.cacheLocation(KARACHI.lat + 0.001, KARACHI.lng, 'Karachi'); // 100 m of GPS jitter
    expect(await PrayerTimesService.getSavedLocation()).toMatchObject({ country: 'PK', tz: 'Asia/Karachi', name: 'Karachi' });
  });

  it('does NOT carry the old country or zone to a different place (a user who travelled)', async () => {
    await PrayerTimesService.saveLocation(LONDON.lat, LONDON.lng, 'London', { country: 'GB', tz: 'Europe/London' });
    await PrayerTimesService.saveLocation(KARACHI.lat, KARACHI.lng); // moved, nothing known yet
    const loc = await PrayerTimesService.getSavedLocation();
    expect(loc).toEqual({ ...KARACHI, name: 'London' }); // the name quirk is unchanged: it stays until a new name resolves
    expect(loc && 'country' in loc).toBe(false);
    expect(loc && 'tz' in loc).toBe(false);
  });

  it('null clears; undefined keeps', async () => {
    await PrayerTimesService.saveLocation(KARACHI.lat, KARACHI.lng, 'K', { country: 'PK', tz: 'Asia/Karachi' });
    await PrayerTimesService.saveLocation(KARACHI.lat, KARACHI.lng, 'K', { country: null });
    expect(await PrayerTimesService.getSavedLocation()).toEqual({ ...KARACHI, name: 'K', tz: 'Asia/Karachi' });
    await PrayerTimesService.saveLocation(KARACHI.lat, KARACHI.lng, 'K', { tz: null });
    expect(await PrayerTimesService.getSavedLocation()).toEqual({ ...KARACHI, name: 'K' });
  });

  it('cacheLocation passes the extras through and still writes the scheduling coords', async () => {
    await PrayerTimesService.cacheLocation(KARACHI.lat, KARACHI.lng, 'K', { country: 'PK', tz: 'Asia/Karachi' });
    expect(await PrayerTimesService.getSavedLocation()).toMatchObject({ country: 'PK', tz: 'Asia/Karachi' });
    expect(await PrayerTimesService.getSchedulingCoords()).toEqual(KARACHI);
    expect(await PrayerTimesService.getCachedLocation()).toEqual({ ...KARACHI, name: 'K' }); // unchanged shape
  });

  it('ignores invalid coordinates', async () => {
    await PrayerTimesService.saveLocation(NaN, 5, 'x', { country: 'PK' });
    expect(await AsyncStorage.getItem(KEY)).toBeNull();
  });
});

describe('getUpcomingDays reads the stored preference (the scheduler and the background task share this path)', () => {
  const start = new Date(2027, 5, 21, 6, 0); // 21 June 2027, local

  async function fastOnDay0(): Promise<number> {
    const days = await PrayerTimesService.getUpcomingDays(OSLO.lat, OSLO.lng, 3, start);
    return fastLengthMinutes(days[0].instants) / 60;
  }

  it('default prefs: identical to the plain engine', async () => {
    const days = await PrayerTimesService.getUpcomingDays(OSLO.lat, OSLO.lng, 3, start);
    const direct = computeDay(OSLO, new Date(2027, 5, 21), resolveSettings(OSLO));
    expect(days[0].instants.fajr.getTime()).toBe(direct.fajr.getTime());
    expect(days[0].instants.maghrib.getTime()).toBe(direct.maghrib.getTime());
    expect(days[0].dateKey).toBe('2027-06-21');
  });

  it('saving nearest_latitude changes the next call — no restart, no explicit reload', async () => {
    const before = await fastOnDay0();
    expect(before).toBeGreaterThan(19); // Oslo midsummer under auto
    await PrayerPrefsStore.save({ highLatRule: 'nearest_latitude' });
    const after = await fastOnDay0();
    expect(after).toBeLessThan(19);
  });

  it('a cold start (empty cache) loads the stored rule from disk by itself', async () => {
    await AsyncStorage.setItem('sukoon_prayer_prefs', JSON.stringify({ v: 1, highLatRule: 'nearest_latitude' }));
    PrayerPrefsStore._resetForTests(); // the background task starts with nothing in memory
    expect(await fastOnDay0()).toBeLessThan(19);
    expect(PrayerPrefsStore.get().highLatRule).toBe('nearest_latitude');
  });

  it('a corrupt stored value behaves as auto', async () => {
    await AsyncStorage.setItem('sukoon_prayer_prefs', '{oops');
    PrayerPrefsStore._resetForTests();
    const days = await PrayerTimesService.getUpcomingDays(OSLO.lat, OSLO.lng, 1, start);
    expect(days[0].instants.fajr.getTime()).toBe(computeDay(OSLO, new Date(2027, 5, 21), resolveSettings(OSLO)).fajr.getTime());
  });

  it('every day of the window agrees with computeDay under the stored rule', async () => {
    await PrayerPrefsStore.save({ highLatRule: 'middle_of_night' });
    const days = await PrayerTimesService.getUpcomingDays(OSLO.lat, OSLO.lng, 30, start);
    const s = resolveSettings(OSLO, { highLatRule: 'middle_of_night' });
    expect(days).toHaveLength(30);
    for (const d of days) {
      const t = computeDay(OSLO, d.date, s);
      expect(d.instants.fajr.getTime()).toBe(t.fajr.getTime());
      expect(d.instants.isha.getTime()).toBe(t.isha.getTime());
    }
  });

  it('the rule has no effect below 48° even when saved', async () => {
    await PrayerPrefsStore.save({ highLatRule: 'nearest_latitude' });
    const days = await PrayerTimesService.getUpcomingDays(KARACHI.lat, KARACHI.lng, 2, start);
    const direct = computeDay(KARACHI, new Date(2027, 5, 21), resolveSettings(KARACHI));
    expect(days[0].instants.fajr.getTime()).toBe(direct.fajr.getTime());
    expect(days[0].instants.maghrib.getTime()).toBe(direct.maghrib.getTime());
  });

  it('explicit options beat the stored ones', async () => {
    await PrayerPrefsStore.save({ highLatRule: 'nearest_latitude' });
    const forced = await PrayerTimesService.getUpcomingDays(OSLO.lat, OSLO.lng, 1, start, { prefs: { highLatRule: 'auto' } });
    expect(fastLengthMinutes(forced[0].instants) / 60).toBeGreaterThan(19);
  });
});

describe('getUpcomingDays uses the saved location\'s country and zone — for that place only', () => {
  it('country: the same coordinates give a different authority under a different country', async () => {
    const date = new Date(2026, 10, 19, 6, 0);
    const plain = await PrayerTimesService.getUpcomingDays(LAGOS.lat, LAGOS.lng, 1, date);
    expect(plain[0].instants.fajr.getTime()).toBe(computeDay(LAGOS, new Date(2026, 10, 19), { method: 'Egyptian', asr: 'standard' }).fajr.getTime());
    await PrayerTimesService.saveLocation(LAGOS.lat, LAGOS.lng, 'Lagos', { country: 'GB' }); // (contrived) MWL row
    const gb = await PrayerTimesService.getUpcomingDays(LAGOS.lat, LAGOS.lng, 1, date);
    expect(gb[0].instants.fajr.getTime()).toBe(computeDay(LAGOS, new Date(2026, 10, 19), { method: 'MuslimWorldLeague', asr: 'standard' }).fajr.getTime());
    expect(gb[0].instants.fajr.getTime()).not.toBe(plain[0].instants.fajr.getTime());
  });

  it('a stored country is NOT applied to other coordinates', async () => {
    await PrayerTimesService.saveLocation(LAGOS.lat, LAGOS.lng, 'Lagos', { country: 'GB' });
    const date = new Date(2026, 10, 19, 6, 0);
    const k = await PrayerTimesService.getUpcomingDays(KARACHI.lat, KARACHI.lng, 1, date);
    expect(k[0].instants.fajr.getTime()).toBe(computeDay(KARACHI, new Date(2026, 10, 19), resolveSettings(KARACHI)).fajr.getTime());
  });

  it('zone: the window starts on the location\'s civil day and the strings are on its clock', async () => {
    await PrayerTimesService.saveLocation(KARACHI.lat, KARACHI.lng, 'Karachi', { country: 'PK', tz: 'Asia/Karachi' });
    // 20:00 UTC on the 19th = 01:00 on the 20th in Karachi.
    const days = await PrayerTimesService.getUpcomingDays(KARACHI.lat, KARACHI.lng, 3, new Date(utc(2026, 11, 19, 20, 0)));
    expect(days.map((d) => d.dateKey)).toEqual(['2026-11-20', '2026-11-21', '2026-11-22']);
    const expected = computeDay(KARACHI, new Date(2026, 10, 20), resolveSettings(KARACHI, undefined, 'PK'));
    expect(days[0].instants.fajr.getTime()).toBe(expected.fajr.getTime());
    expect(days[0].times.Fajr).toBe(formatInstantIn(expected.fajr.getTime(), 'Asia/Karachi', { hour12: false }));
    expect(days[0].times.date).toBe('20 Nov 2026');
    expect(days[0].date.getDate()).toBe(20); // local y/m/d of `date` = the civil day (Jumu'ah etc. keep working)
  });

  it('explicit tz option overrides the stored zone', async () => {
    await PrayerTimesService.saveLocation(KARACHI.lat, KARACHI.lng, 'Karachi', { tz: 'Asia/Karachi' });
    const days = await PrayerTimesService.getUpcomingDays(KARACHI.lat, KARACHI.lng, 1, new Date(utc(2026, 11, 19, 20, 0)), { tz: 'Europe/London' });
    expect(days[0].dateKey).toBe('2026-11-19');
  });

  it('getNextPrayerInfo rolls the day in the location zone', async () => {
    await PrayerTimesService.saveLocation(KARACHI.lat, KARACHI.lng, 'Karachi', { tz: 'Asia/Karachi' });
    const nov20 = computeDay(KARACHI, new Date(2026, 10, 20), resolveSettings(KARACHI));
    const n = await PrayerTimesService.getNextPrayerInfo(KARACHI.lat, KARACHI.lng, new Date(nov20.fajr.getTime() - 600_000));
    expect(n).toMatchObject({ key: 'fajr', isTomorrow: false });
    expect(n!.time.getTime()).toBe(nov20.fajr.getTime());
  });
});

describe('the other entry points follow the same rule', () => {
  it('getByCoordinates (used by getCachedPrayerTimes) applies the stored rule and the saved country', async () => {
    await PrayerPrefsStore.save({ highLatRule: 'nearest_latitude' });
    const june = new Date(2027, 5, 21, 12, 0);
    const d = await PrayerTimesService.getByCoordinates(OSLO.lat, OSLO.lng, june);
    expect(d).not.toBeNull();
    expect((d!.ts.maghrib - d!.ts.fajr) / 3_600_000).toBeLessThan(19);
  });

  it('computeFor without options still equals the plain engine (default prefs, no country, no zone)', () => {
    const date = new Date(2026, 10, 19, 9, 30);
    const data = PrayerTimesService.computeFor(KARACHI, date);
    const t = computeDay(KARACHI, date, resolveSettings(KARACHI));
    expect(data.ts.fajr).toBe(t.fajr.getTime());
    expect(data.ts.isha).toBe(t.isha.getTime());
    expect(data.date).toBe('19 Nov 2026');
  });

  it('computeFor with explicit prefs previews a rule without touching the stored one (the picker rows)', () => {
    const june = new Date(2027, 5, 21, 12, 0);
    const auto = PrayerTimesService.computeFor(OSLO, june, { prefs: { highLatRule: 'auto' } });
    const nearest = PrayerTimesService.computeFor(OSLO, june, { prefs: { highLatRule: 'nearest_latitude' } });
    expect(nearest.ts.maghrib).not.toBe(auto.ts.maghrib);
    expect(PrayerPrefsStore.get().highLatRule).toBe('auto');
  });

  it('invalid coordinates still yield nothing', async () => {
    expect(await PrayerTimesService.getUpcomingDays(NaN, 0, 3)).toEqual([]);
    expect(await PrayerTimesService.getNextPrayerInfo(95, 0)).toBeNull();
    expect(await PrayerTimesService.getByCoordinates(0, 200)).toBeNull();
  });
});
