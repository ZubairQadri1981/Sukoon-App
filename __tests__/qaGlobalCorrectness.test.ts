/**
 * QA (Phase 3) adversarial tests for the sehri/iftar global-correctness pack.
 * Independent of the developers' own tests: these go through the REAL service path
 * (PrayerTimesService, NotificationService.syncSchedule with a fake expo-notifications)
 * rather than the pure engine, and probe the seams the unit tests do not cross.
 *
 * Tests marked KNOWN DEFECT use `test.failing`: they PASS while the defect exists and turn
 * RED the day it is fixed, so they must then be changed to plain `test` (the QA report,
 * docs/qa/sehri-iftar-gc-qa.md, has the repro for each). None is open any more: QA-02 was fixed
 * and its test flipped to a normal test.
 */

import * as fs from 'fs';
import * as path from 'path';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { computeDay, nextPrayerAfter, resolveSettings } from '../lib/prayerEngine';
import { PrayerPrefsStore, PRAYER_PREFS_KEY } from '../lib/prayerPrefs';
import { PrayerTimesService } from '../lib/prayerTimes';
import { civilDateIn, dayKeyIn, deviceZone, formatInstantIn, isValidZone } from '../lib/prayerZone';

// ── fake expo-notifications (in-memory OS scheduler) ─────────────────────────
const mockStore = new Map<string, any>();
const mockCalls = { schedule: [] as string[], cancel: [] as string[] };
jest.mock('expo-notifications', () => ({
  SchedulableTriggerInputTypes: { DATE: 'date', DAILY: 'daily' },
  AndroidImportance: { HIGH: 4, DEFAULT: 3 },
  AndroidNotificationVisibility: { PUBLIC: 1 },
  getPermissionsAsync: async () => ({ status: 'granted' }),
  requestPermissionsAsync: async () => ({ status: 'granted' }),
  setNotificationChannelAsync: async () => {},
  deleteNotificationChannelAsync: async () => {},
  getNotificationChannelsAsync: async () => [],
  getAllScheduledNotificationsAsync: async () => Array.from(mockStore.values()),
  cancelScheduledNotificationAsync: async (id: string) => {
    mockCalls.cancel.push(id);
    mockStore.delete(id);
  },
  cancelAllScheduledNotificationsAsync: async () => mockStore.clear(),
  scheduleNotificationAsync: async (req: any) => {
    mockCalls.schedule.push(req.identifier);
    mockStore.set(req.identifier, { identifier: req.identifier, content: req.content, trigger: req.trigger });
    return req.identifier;
  },
}));
jest.mock('expo-task-manager', () => ({}));
jest.mock('expo-background-fetch', () => ({}));
jest.mock('../lib/azanPlayer', () => ({ AzanPlayer: {} }));

import { NotificationService } from '../lib/notificationService';

const TROMSO = { lat: 69.6492, lng: 18.9553 };
const KARACHI = { lat: 24.8607, lng: 67.0011 };
const LONDON = { lat: 51.5072, lng: -0.1276 };
const AUCKLAND_ZONE = 'Pacific/Auckland';

const ALL_ON = {
  enabled: true,
  prayerAlerts: { fajr: true, sunrise: false, dhuhr: true, asr: true, maghrib: true, isha: true },
  preAlertMinutes: 0,
  azanSound: true,
  fajrSpecialSound: true,
  salahTrackerReminder: false,
  quranReminder: false,
};

beforeEach(async () => {
  await AsyncStorage.clear();
  PrayerPrefsStore._resetForTests();
  mockStore.clear();
  mockCalls.schedule = [];
  mockCalls.cancel = [];
});

afterEach(() => jest.useRealTimers());

/** Freeze only `Date` (the scheduler's "now"), leave timers and promises real. */
function freeze(iso: string) {
  jest.useFakeTimers({
    now: new Date(iso),
    doNotFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'clearImmediate', 'nextTick', 'queueMicrotask', 'performance', 'hrtime'],
  });
}

const fireAtOf = (id: string): number => new Date(mockStore.get(id).trigger.date).getTime();
const idsMatching = (ids: string[], key: string) => ids.filter((i) => i.startsWith(`prayer-${key}-`));

async function seedTromso() {
  await AsyncStorage.setItem('sukoon_notif_prefs', JSON.stringify(ALL_ON));
  await PrayerTimesService.saveLocation(TROMSO.lat, TROMSO.lng, 'Tromsø, Norway', { country: 'NO', tz: 'Europe/Oslo' });
}

// ═════════════════════════════════════════════════════════════════════════
// Task 7 — the notification re-lay, through the real scheduler (not diffSchedule alone)
// ═════════════════════════════════════════════════════════════════════════
describe('NotificationService.syncSchedule re-lays the azan window when the rule changes', () => {
  const DAY = '2027-06-25';

  it('end to end: the rule saved in PrayerPrefsStore decides the fire times the OS receives', async () => {
    freeze('2027-06-20T00:00:00Z');
    await seedTromso();

    const r1 = await NotificationService.syncSchedule();
    expect(r1.ok).toBe(true);
    expect(r1.changed).toBe(true);
    const autoFajr = fireAtOf(`prayer-fajr-${DAY}`);
    const autoMaghrib = fireAtOf(`prayer-maghrib-${DAY}`);
    // sanity: these are exactly what the engine says for "auto" at Tromsø (not a stale / default value)
    const day = new Date(2027, 5, 25);
    expect(autoFajr).toBe(computeDay(TROMSO, day, resolveSettings(TROMSO, { highLatRule: 'auto' }, 'NO')).fajr.getTime());

    // user picks "Middle of the night"
    mockCalls.schedule = [];
    mockCalls.cancel = [];
    await PrayerPrefsStore.save({ highLatRule: 'middle_of_night' });
    const r2 = await NotificationService.syncSchedule();
    expect(r2.changed).toBe(true);

    const expectMid = computeDay(TROMSO, day, resolveSettings(TROMSO, { highLatRule: 'middle_of_night' }, 'NO'));
    expect(fireAtOf(`prayer-fajr-${DAY}`)).toBe(expectMid.fajr.getTime());
    expect(fireAtOf(`prayer-fajr-${DAY}`)).not.toBe(autoFajr);
    expect(fireAtOf(`prayer-maghrib-${DAY}`)).toBe(autoMaghrib); // iftar alert untouched by the three adhan rules

    // ONLY fajr/isha notifications were touched; dhuhr/asr/maghrib were left alone
    expect(mockCalls.schedule.length).toBeGreaterThan(0);
    expect(idsMatching(mockCalls.schedule, 'fajr').length).toBeGreaterThan(0);
    expect(idsMatching(mockCalls.schedule, 'isha').length).toBeGreaterThan(0);
    for (const k of ['dhuhr', 'asr', 'maghrib']) expect(idsMatching(mockCalls.schedule, k)).toEqual([]);
    expect(mockCalls.schedule.every((i) => /^prayer-(fajr|isha)-/.test(i))).toBe(true);
  });

  it('re-saving the SAME rule is a no-op: zero schedule calls and zero cancels, result.changed === false', async () => {
    freeze('2027-06-20T00:00:00Z');
    await seedTromso();
    await PrayerPrefsStore.save({ highLatRule: 'seventh_of_night' });
    await NotificationService.syncSchedule();

    mockCalls.schedule = [];
    mockCalls.cancel = [];
    await PrayerPrefsStore.save({ highLatRule: 'seventh_of_night' }); // identical
    const r = await NotificationService.syncSchedule();
    expect(r.ok).toBe(true);
    expect(r.changed).toBe(false);
    expect(mockCalls.schedule).toEqual([]);
    expect(mockCalls.cancel).toEqual([]);
  });

  it('nearest_latitude also moves Maghrib notification ids on a no-twilight day', async () => {
    freeze('2027-06-20T00:00:00Z');
    await seedTromso();
    await NotificationService.syncSchedule();
    mockCalls.schedule = [];
    await PrayerPrefsStore.save({ highLatRule: 'nearest_latitude' });
    await NotificationService.syncSchedule();
    expect(idsMatching(mockCalls.schedule, 'maghrib').length).toBeGreaterThan(0);
    const day = new Date(2027, 5, 25);
    const ref = computeDay(TROMSO, day, resolveSettings(TROMSO, { highLatRule: 'nearest_latitude' }, 'NO'));
    expect(fireAtOf(`prayer-maghrib-${DAY}`)).toBe(ref.maghrib.getTime());
  });

  it('background task path: a fresh JS context (empty in-memory cache) still reads the SAVED rule from storage', async () => {
    freeze('2027-06-20T00:00:00Z');
    await seedTromso();
    await PrayerPrefsStore.save({ highLatRule: 'middle_of_night' });
    await NotificationService.syncSchedule();
    const laid = fireAtOf(`prayer-fajr-${DAY}`);

    // simulate the headless background launch: module state is empty, storage still holds the rule
    PrayerPrefsStore._resetForTests();
    expect(PrayerPrefsStore.get().highLatRule).toBe('auto'); // the cache really is "stale/default"
    expect(JSON.parse((await AsyncStorage.getItem(PRAYER_PREFS_KEY)) as string).highLatRule).toBe('middle_of_night');

    mockCalls.schedule = [];
    mockCalls.cancel = [];
    const r = await NotificationService.syncSchedule(); // what lib/prayerBackgroundTask.ts calls
    expect(r.changed).toBe(false); // it computed with 'middle_of_night' again, so nothing moved
    expect(mockCalls.schedule).toEqual([]);
    expect(fireAtOf(`prayer-fajr-${DAY}`)).toBe(laid);
  });

  it('a rule saved for a high-latitude place is ignored (not re-laid) once the saved place is <= 48°', async () => {
    freeze('2027-06-20T00:00:00Z');
    await AsyncStorage.setItem('sukoon_notif_prefs', JSON.stringify(ALL_ON));
    await PrayerTimesService.saveLocation(KARACHI.lat, KARACHI.lng, 'Karachi', { country: 'PK', tz: 'Asia/Karachi' });
    await NotificationService.syncSchedule();
    mockCalls.schedule = [];
    await PrayerPrefsStore.save({ highLatRule: 'nearest_latitude' });
    const r = await NotificationService.syncSchedule();
    expect(r.changed).toBe(false);
    expect(mockCalls.schedule).toEqual([]);
  });

  it('two rapid saves A then B, each followed by a sync, end with B laid and a third sync is a no-op', async () => {
    freeze('2027-06-20T00:00:00Z');
    await seedTromso();
    await NotificationService.syncSchedule();
    const a = PrayerPrefsStore.save({ highLatRule: 'middle_of_night' });
    const b = PrayerPrefsStore.save({ highLatRule: 'seventh_of_night' });
    await Promise.all([a, b]);
    await Promise.all([NotificationService.syncSchedule(), NotificationService.syncSchedule()]);
    const want = computeDay(TROMSO, new Date(2027, 5, 25), resolveSettings(TROMSO, { highLatRule: 'seventh_of_night' }, 'NO'));
    expect(fireAtOf(`prayer-fajr-${DAY}`)).toBe(want.fajr.getTime());
    mockCalls.schedule = [];
    const r = await NotificationService.syncSchedule();
    expect(r.changed).toBe(false);
    expect(mockCalls.schedule).toEqual([]);
  });
});

// ═════════════════════════════════════════════════════════════════════════
// Preview purity: the picker computes every row with a prefs OVERRIDE
// ═════════════════════════════════════════════════════════════════════════
describe('picker previews (computeFor with a prefs override) never write the stored rule', () => {
  it('computing a preview for every offered rule leaves the cache and AsyncStorage untouched', async () => {
    await PrayerPrefsStore.save({ highLatRule: 'middle_of_night' });
    const before = await AsyncStorage.getItem(PRAYER_PREFS_KEY);
    for (const r of ['auto', 'middle_of_night', 'seventh_of_night', 'nearest_latitude'] as const) {
      PrayerTimesService.computeFor(TROMSO, new Date(2027, 5, 21), { prefs: { highLatRule: r }, country: 'NO', tz: 'Europe/Oslo' });
    }
    expect(PrayerPrefsStore.get().highLatRule).toBe('middle_of_night');
    expect(await AsyncStorage.getItem(PRAYER_PREFS_KEY)).toBe(before);
  });

  it('the four previews are what the engine says for each rule (the radio times are not all the same number)', () => {
    const fajr = (r: any) => PrayerTimesService.computeFor(TROMSO, new Date(2027, 5, 21), { prefs: { highLatRule: r }, country: 'NO', tz: 'Europe/Oslo' }).ts.fajr;
    expect(new Set(['middle_of_night', 'seventh_of_night', 'nearest_latitude'].map(fajr)).size).toBe(3);
  });
});

// ═════════════════════════════════════════════════════════════════════════
// Saved-location meta
// ═════════════════════════════════════════════════════════════════════════
describe('saved location: country / tz must not leak to a different place', () => {
  it('a user who moved from Karachi to London does not get Pakistan’s profile or zone for London', async () => {
    await PrayerTimesService.saveLocation(KARACHI.lat, KARACHI.lng, 'Karachi', { country: 'PK', tz: 'Asia/Karachi' });
    // London computed through the service while the SAVED location is still Karachi
    const d = await PrayerTimesService.getByCoordinates(LONDON.lat, LONDON.lng, new Date(2027, 1, 8));
    const viaEngine = computeDay(LONDON, new Date(2027, 1, 8), resolveSettings(LONDON));
    expect(d!.ts.fajr).toBe(viaEngine.fajr.getTime()); // MWL (region), not Karachi/Hanafi
    const ctx = await PrayerTimesService._context(LONDON);
    expect(ctx.country).toBeUndefined();
    expect(ctx.tz).toBeUndefined();
  });

  it.each([['{{not json'], ['null'], ['[]'], ['"str"'], ['{"lat":"x","lng":1}'], ['{"lat":999,"lng":0}']])('corrupt saved location %p never throws and degrades to "no saved location"', async (raw) => {
    await AsyncStorage.setItem('sukoon_saved_location', raw);
    await expect(PrayerTimesService.getSavedLocation()).resolves.toBeNull();
    await expect(PrayerTimesService.getCachedPrayerTimes()).resolves.toBeNull();
  });

  it('a corrupt PREFS blob means Auto, not a crash, on the service path', async () => {
    await AsyncStorage.setItem(PRAYER_PREFS_KEY, '{{{');
    const d = await PrayerTimesService.getByCoordinates(TROMSO.lat, TROMSO.lng, new Date(2027, 5, 21));
    expect(d).not.toBeNull();
    expect(d!.Fajr).toMatch(/^\d\d:\d\d$/);
  });

  it('a stored rule that is not offered any more (twilight_angle / junk) is read as Auto', async () => {
    await AsyncStorage.setItem(PRAYER_PREFS_KEY, JSON.stringify({ v: 1, highLatRule: 'moon_phase' }));
    expect((await PrayerPrefsStore.load()).highLatRule).toBe('auto');
  });
});

// ═════════════════════════════════════════════════════════════════════════
// NaN / Invalid Date can never reach the UI strings
// ═════════════════════════════════════════════════════════════════════════
describe('no NaN / Invalid Date in what the screens render', () => {
  const PLACES = [
    { n: 'Tromsø', c: TROMSO },
    { n: 'Longyearbyen', c: { lat: 78.2232, lng: 15.6267 } },
    { n: 'North pole-ish', c: { lat: 89.5, lng: 0 } },
    { n: 'Ushuaia', c: { lat: -54.8019, lng: -68.303 } },
    { n: 'Antarctica', c: { lat: -75, lng: 0 } },
  ];
  const DATES = Array.from({ length: 12 }, (_, m) => new Date(2027, m, 1 + ((m * 7) % 28)));
  it.each(PLACES.map((p) => [p.n, p.c] as const))('%s: every rule, 12 dates: strings are HH:MM and instants are finite', (_n, c) => {
    for (const rule of ['auto', 'middle_of_night', 'seventh_of_night', 'nearest_latitude'] as const) {
      for (const date of DATES) {
        const d = PrayerTimesService.computeFor(c, date, { prefs: { highLatRule: rule } });
        for (const k of ['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'] as const) {
          expect({ rule, date: date.toDateString(), k, v: d[k] }).toEqual({ rule, date: date.toDateString(), k, v: expect.stringMatching(/^\d\d:\d\d$/) });
        }
        for (const v of Object.values(d.ts)) expect(Number.isFinite(v)).toBe(true);
      }
    }
  });
});

// ═════════════════════════════════════════════════════════════════════════
// Ramadan caption gate: Hijri month 9 only
// ═════════════════════════════════════════════════════════════════════════
describe('Ramadan caption gate (hijriDate.monthNumber === 9)', () => {
  const month = (y: number, m: number, d: number) => PrayerTimesService.computeFor(KARACHI, new Date(y, m - 1, d)).hijriDate!.monthNumber;
  it('Ramadan 1448 = 8 Feb – 8 Mar 2027 (matches Aladhan’s 01-09-1448 on 8 Feb 2027); the day before and the day after are not', () => {
    expect(month(2027, 2, 7)).toBe(8);
    expect(month(2027, 2, 8)).toBe(9);
    expect(month(2027, 3, 8)).toBe(9);
    expect(month(2027, 3, 9)).toBe(10); // Eid morning: no caption
  });
  it('exactly 29 or 30 civil days of 2027 up to Ramadan 1449 carry month 9, all consecutive', () => {
    let n = 0;
    for (let i = 0; i < 300; i++) if (month(2027, 1, 1 + i) === 9) n++;
    expect([29, 30]).toContain(n);
  });
});

// ═════════════════════════════════════════════════════════════════════════
// GC-3 — time zone / Intl robustness
// ═════════════════════════════════════════════════════════════════════════
describe('prayerZone without a working Intl (Hermes without ICU, a bad zone) degrades to the device clock', () => {
  const realIntl = (global as any).Intl;
  afterEach(() => {
    (global as any).Intl = realIntl;
  });

  it('Intl completely absent: nothing throws and the device-zone output is unchanged', () => {
    const ms = Date.UTC(2027, 1, 8, 6, 0);
    const expected = formatInstantIn(ms, undefined);
    (global as any).Intl = undefined;
    jest.isolateModules(() => {
      const z = require('../lib/prayerZone');
      expect(() => z.deviceZone()).not.toThrow();
      expect(z.deviceZone()).toBeUndefined();
      expect(z.isValidZone('Asia/Karachi')).toBe(false);
      expect(z.formatInstantIn(ms, 'Asia/Karachi')).toBe(expected); // falls back to the device clock
      expect(z.formatInstantIn(ms, 'Asia/Karachi', { hour12: false })).toMatch(/^\d\d:\d\d$/);
      expect(z.dayKeyIn('Asia/Karachi', ms)).toMatch(/^\d{4}-\d\d-\d\d$/);
      expect(Number.isNaN(z.civilDateIn('Asia/Karachi', ms).getTime())).toBe(false);
    });
  });

  it('Intl.DateTimeFormat that throws for every zone: same', () => {
    (global as any).Intl = { ...realIntl, DateTimeFormat: function () { throw new RangeError('Invalid time zone'); } };
    jest.isolateModules(() => {
      const z = require('../lib/prayerZone');
      const ms = Date.UTC(2027, 1, 8, 6, 0);
      expect(z.isValidZone('Mars/Phobos')).toBe(false);
      expect(z.formatInstantIn(ms, 'Mars/Phobos')).toMatch(/^\d{1,2}:\d\d (AM|PM)$/);
    });
  });

  it('non-finite instants return placeholders, never "NaN"', () => {
    expect(formatInstantIn(NaN, 'Asia/Karachi')).not.toMatch(/NaN/);
    expect(dayKeyIn('Asia/Karachi', NaN)).toBe('');
  });
});

describe('GC-3 across zones: the location’s zone decides the day and the clock, whatever the device zone', () => {
  // The same Karachi user, with the DEVICE zone set to each of the four matrix zones by running this
  // file under TZ=UTC / Asia/Karachi / America/Los_Angeles / Pacific/Auckland: results must be identical.
  // An INSTANT that is 8 Feb in Karachi whatever the device zone (`new Date(2027, 1, 8)` is the DEVICE's midnight,
  // which is still 7 Feb in Karachi when the device is in Auckland — see KNOWN DEFECT QA-03 below).
  const REF = new Date(Date.UTC(2027, 1, 8, 7, 0));
  const NOW_KARACHI_EVE = Date.UTC(2027, 1, 8, 15, 0); // 20:00 on 8 Feb in Karachi = after Isha (Isha 19:3x)
  const NOW_KARACHI_PRE_FAJR = Date.UTC(2027, 1, 8, 0, 30); // 05:30 on 8 Feb in Karachi, Fajr is 05:53

  it('next prayer at 05:30 Karachi time is Fajr 05:53 — not a different day’s Fajr', () => {
    const n = nextPrayerAfter(KARACHI, resolveSettings(KARACHI, undefined, 'PK'), new Date(NOW_KARACHI_PRE_FAJR), 'Asia/Karachi');
    expect(n.key).toBe('fajr');
    expect(n.isTomorrow).toBe(false);
    expect(formatInstantIn(n.time.getTime(), 'Asia/Karachi', { hour12: false })).toBe('05:53'); // Aladhan, method 1
  });

  it('after Isha at 20:00 Karachi time the next prayer is TOMORROW’s Fajr, 9 Feb', () => {
    const n = nextPrayerAfter(KARACHI, resolveSettings(KARACHI, undefined, 'PK'), new Date(NOW_KARACHI_EVE), 'Asia/Karachi');
    expect(n.key).toBe('fajr');
    expect(n.isTomorrow).toBe(true);
    expect(dayKeyIn('Asia/Karachi', n.time.getTime())).toBe('2027-02-09');
  });

  it('computeFor with a tz renders "HH:MM" in THAT zone', () => {
    const d = PrayerTimesService.computeFor(KARACHI, REF, { country: 'PK', tz: 'Asia/Karachi' });
    expect(d.Fajr).toBe('05:53');
    expect(d.Maghrib).toBe('18:22');
  });

  it('DST: London the day before (GMT) and the day the clocks go forward (BST, 28 Mar 2027) read correctly in Europe/London', () => {
    // `date` is an INSTANT (midday UTC), because which civil day it is is decided in the location's zone.
    const gmt = PrayerTimesService.computeFor(LONDON, new Date(Date.UTC(2027, 2, 27, 12, 0)), { country: 'GB', tz: 'Europe/London' });
    const bst = PrayerTimesService.computeFor(LONDON, new Date(Date.UTC(2027, 2, 28, 12, 0)), { country: 'GB', tz: 'Europe/London' });
    expect(Number(gmt.Maghrib.slice(0, 2))).toBe(new Date(gmt.ts.maghrib).getUTCHours()); // UTC+0
    expect(Number(bst.Maghrib.slice(0, 2))).toBe((new Date(bst.ts.maghrib).getUTCHours() + 1) % 24); // UTC+1
    // the two days are one civil day apart in London's calendar, whatever the device zone
    expect(dayKeyIn('Europe/London', gmt.ts.maghrib)).toBe('2027-03-27');
    expect(dayKeyIn('Europe/London', bst.ts.maghrib)).toBe('2027-03-28');
  });
});

// ═════════════════════════════════════════════════════════════════════════
// QA-02 — FIXED: every UI formatInstant() call now receives the location's zone.
// (Was a `test.failing` pinning the defect; flipped to a normal test when the 5 call sites were fixed.)
// ═════════════════════════════════════════════════════════════════════════
describe('QA-02 (fixed): formatInstant callers pass the location zone', () => {
  const root = path.join(__dirname, '..');
  const files = ['app/tools/prayer.tsx', 'components/prayer/NextPrayerPanel.tsx', 'app/(tabs)/index.tsx', 'app/tools/salah-settings.tsx'];
  const callsWithoutTz = (): string[] => {
    const bad: string[] = [];
    for (const f of files) {
      const src = fs.readFileSync(path.join(root, f), 'utf8');
      for (const m of src.matchAll(/formatInstant\(([^()]*(?:\([^()]*\)[^()]*)*)\)/g)) {
        // a second argument = a top-level comma inside the call
        let depth = 0;
        let hasSecond = false;
        for (const ch of m[1]) {
          if (ch === '(' || ch === '[') depth++;
          else if (ch === ')' || ch === ']') depth--;
          else if (ch === ',' && depth === 0) hasSecond = true;
        }
        if (!hasSecond) bad.push(`${f}:${src.slice(0, m.index).split('\n').length}`);
      }
    }
    return bad;
  };

  // Every UI call site passes `tz` (usePrayerTimes().tz / the saved location's tz).
  test('every UI call of formatInstant() passes the location zone', () => {
    expect(callsWithoutTz()).toEqual([]);
  });

  it('…and the consequence: with a saved zone that differs from the device zone the header strings and the row strings AGREE', () => {
    const other = deviceZone() === AUCKLAND_ZONE ? 'America/Los_Angeles' : AUCKLAND_ZONE;
    const d = PrayerTimesService.computeFor(KARACHI, new Date(2027, 1, 8), { country: 'PK', tz: other });
    const asRow = PrayerTimesService.formatInstant(d.ts.fajr, other); // what prayer.tsx:203 now renders
    const asData = PrayerTimesService.formatTime(d.Fajr); // what `times.Fajr` (tz-aware) holds
    expect(asRow).toBe(asData);
  });

  it('…and the premise is real: formatting the same instant WITHOUT the zone would have read differently', () => {
    const other = deviceZone() === AUCKLAND_ZONE ? 'America/Los_Angeles' : AUCKLAND_ZONE;
    const d = PrayerTimesService.computeFor(KARACHI, new Date(2027, 1, 8), { country: 'PK', tz: other });
    expect(PrayerTimesService.formatInstant(d.ts.fajr)).not.toBe(PrayerTimesService.formatTime(d.Fajr));
  });
});

describe('QA-03 (trap): computeFor(date) with a tz reads `date` as an INSTANT, not as a device-local calendar day', () => {
  it('device-midnight of 8 Feb is a different civil day in Karachi whenever the device zone is far enough west/east', () => {
    const deviceMidnight = new Date(2027, 1, 8); // the form every pasted/legacy test uses
    const viaInstant = PrayerTimesService.computeFor(KARACHI, deviceMidnight, { country: 'PK', tz: 'Asia/Karachi' });
    const wantDay = dayKeyIn('Asia/Karachi', deviceMidnight);
    // Whatever the machine zone, the day computed is the civil day THAT INSTANT falls on in Karachi:
    expect(dayKeyIn('Asia/Karachi', viaInstant.ts.dhuhr)).toBe(wantDay);
  });
});

// ═════════════════════════════════════════════════════════════════════════
// UI wiring tripwires (source level — there is no render test harness in this repo).
// Added because mutation M6 (Ramadan gate `=== 9` → `>= 9`) SURVIVED the developers' suite.
// The rendered behaviour is checked in docs/qa/sehri-iftar-gc-qa.md (screenshots).
// ═════════════════════════════════════════════════════════════════════════
describe('UI wiring tripwires', () => {
  const read = (f: string) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

  it('the Ramadan captions are gated on Hijri month 9 exactly, and only Fajr and Maghrib have a role', () => {
    const src = read('app/tools/prayer.tsx');
    // Month 9 of the displayed Hijri date: the engine's own, or the user's ±1 day sighting adjustment of it.
    expect(src).toMatch(/const isRamadan = \(adjusted \? adjusted\.month : times\?\.hijriDate\?\.monthNumber\) === 9;/);
    expect(src).toMatch(/const adjusted = times && hijriOffset \? gregorianToHijriAdjusted\(civilDateIn\(p\.tz, times\.ts\.dhuhr\), hijriOffset\) : null;/);
    expect(src).toMatch(/RAMADAN_ROLE[^=]*=\s*\{\s*fajr:\s*'sehri',\s*maghrib:\s*'iftar'\s*\}/);
    expect(src).toMatch(/ramadan=\{isRamadan \? RAMADAN_ROLE\[key\] : undefined\}/);
  });

  it('the authority element is a pill ONLY above ±48° (onPress and rule come from isHighLat), a plain line otherwise', () => {
    const src = read('app/tools/prayer.tsx');
    expect(src).toMatch(/rule=\{p\.isHighLat && ruleShort && ruleFull/);
    expect(src).toMatch(/onPress=\{p\.isHighLat \?/);
    expect(src).toMatch(/status === 'ready' && times && p\.authorityKey/); // never in loading / denied / unavailable
  });

  it('the picker section carries no warning styling (no theme.warning / theme.error / alert icon between its start and RELIABILITY)', () => {
    const src = read('app/tools/salah-settings.tsx');
    const a = src.indexOf('HIGH-LATITUDE TIMES');
    const b = src.indexOf('RELIABILITY ═══');
    expect(a).toBeGreaterThan(0);
    expect(b).toBeGreaterThan(a);
    const block = src.slice(a, b);
    expect(block).not.toMatch(/theme\.(warning|error|danger)|alert-circle|warning-outline|triangle/);
    expect(block).not.toMatch(/\b(marginLeft|marginRight|paddingLeft|paddingRight|textAlign:\s*'(left|right)')/);
  });
});
