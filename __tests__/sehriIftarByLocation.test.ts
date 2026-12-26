/**
 * Golden test — sehri & iftar correctness by location (QA, Phase 3).
 *
 * WHAT THIS PROVES
 *   Sehri ends at FAJR and iftar is at MAGHRIB, computed from the user's coordinates
 *   through the app's real engine (lib/prayerEngine.ts) AND through the real service path
 *   (PrayerTimesService.computeFor, which is what the screens render). Each city's times
 *   are within ±2 minutes of an INDEPENDENT reference — the trust bar from the PRD.
 *
 * WHERE THE REFERENCE VALUES COME FROM (nothing below is the engine's own output)
 *   Source ...... Aladhan prayer-times API v1  https://api.aladhan.com/v1/timings/{DD-MM-YYYY}
 *   Queried ..... 2026-12-26 (UTC), by the QA agent, one request per city
 *   Query date .. 08-02-2027 (8 Feb 2027 ≈ 1 Ramadan 1448: Aladhan itself reports 01-09-1448)
 *   Query shape . ?latitude=<lat>&longitude=<lng>&method=<n>&timezonestring=<IANA tz>
 *                 — only the public coordinates, the date and the method were sent.
 *   Reported in . the IANA zone in the `tz` column (Aladhan echoes it back as meta.timezone).
 *
 *   city        lat      lng       Aladhan method (the authority people there follow)   Fajr   Maghrib
 *   Lahore      31.5204  74.3587   1  University of Islamic Sciences, Karachi          05:28  17:43
 *   Karachi     24.8607  67.0011   1  University of Islamic Sciences, Karachi          05:53  18:22
 *   Islamabad   33.6844  73.0479   1  University of Islamic Sciences, Karachi          05:35  17:45
 *   Multan      30.1575  71.5249   1  University of Islamic Sciences, Karachi          05:39  17:56
 *   Peshawar    34.0151  71.5249   1  University of Islamic Sciences, Karachi          05:41  17:51
 *   London      51.5074  -0.1278   3  Muslim World League                              05:34  17:02
 *   Dubai       25.2048  55.2708   16 Dubai (experimental)                             05:40  18:11
 *   New York    40.7128  -74.0060  2  ISNA (Islamic Society of North America)          05:42  17:22
 *
 *   Aladhan is an independent implementation of the same published angle sets, not an
 *   official mosque/ministry timetable; it is the reference the repo's other golden test
 *   (prayerGolden.test.ts) uses, so a match here means the method, latitude handling and
 *   day logic agree with a second implementation. It does NOT prove a local mosque's
 *   printed timetable (which may add its own offsets) — see docs/qa/sehri-iftar-gc-qa.md.
 *
 *   NOTE: these eight numbers happen to be identical to the ones the owner pasted in the
 *   original test file. They were nevertheless re-fetched independently for this file.
 *   NOTE: the pasted coordinates for Multan (lng 71.5249) equal Peshawar's; Multan is
 *   really ≈71.47°E. Kept as pasted (Aladhan was queried with the same point, so the
 *   comparison is apples to apples; 0.05° of longitude is ~12 s of time).
 *
 * TIME ZONES
 *   The engine returns absolute instants; they are formatted in each city's IANA zone, so
 *   the assertions are independent of the machine's zone (run under TZ=UTC, Asia/Karachi,
 *   America/Los_Angeles and Pacific/Auckland in the QA matrix).
 *
 * KNOWN GAPS
 *   A city that misses by more than TOLERANCE_MIN must NOT be loosened silently: put it in
 *   KNOWN_GAPS with a reason and its assertion runs as `test.failing` (it stays visible,
 *   and flips red the day it is fixed, so the entry cannot rot). It is currently empty.
 */

import {
  computeDay,
  fastLengthMinutes,
  HighLatRule,
  isHighLatitude,
  LatLng,
  MethodKey,
  PrayerKey,
  resolveSettings,
} from '../lib/prayerEngine';
import { PrayerPrefsStore } from '../lib/prayerPrefs';
import { PrayerTimesService } from '../lib/prayerTimes';
import { formatInstantIn } from '../lib/prayerZone';

// One Ramadan day. Keep it fixed so the reference values are stable.
const REF_DATE = new Date(2027, 1, 8); // local civil day 8 Feb 2027 (the engine reads y/m/d only)
const REF_INSTANT = new Date(Date.UTC(2027, 1, 8, 12, 0)); // an instant that is 8 Feb in every zone below
const TOLERANCE_MIN = 2;

interface Golden {
  city: string;
  coords: LatLng;
  tz: string; // IANA zone the reference is printed in
  country: string; // ISO-2 the app saves for a user there
  aladhanMethod: number;
  expectMethod: MethodKey; // the adhan method that corresponds to `aladhanMethod`
  sehri: string; // "HH:MM" Aladhan Fajr
  iftar: string; // "HH:MM" Aladhan Maghrib
}

const GOLDEN: Golden[] = [
  { city: 'Lahore', coords: { lat: 31.5204, lng: 74.3587 }, tz: 'Asia/Karachi', country: 'PK', aladhanMethod: 1, expectMethod: 'Karachi', sehri: '05:28', iftar: '17:43' },
  { city: 'Karachi', coords: { lat: 24.8607, lng: 67.0011 }, tz: 'Asia/Karachi', country: 'PK', aladhanMethod: 1, expectMethod: 'Karachi', sehri: '05:53', iftar: '18:22' },
  { city: 'Islamabad', coords: { lat: 33.6844, lng: 73.0479 }, tz: 'Asia/Karachi', country: 'PK', aladhanMethod: 1, expectMethod: 'Karachi', sehri: '05:35', iftar: '17:45' },
  { city: 'Multan', coords: { lat: 30.1575, lng: 71.5249 }, tz: 'Asia/Karachi', country: 'PK', aladhanMethod: 1, expectMethod: 'Karachi', sehri: '05:39', iftar: '17:56' },
  { city: 'Peshawar', coords: { lat: 34.0151, lng: 71.5249 }, tz: 'Asia/Karachi', country: 'PK', aladhanMethod: 1, expectMethod: 'Karachi', sehri: '05:41', iftar: '17:51' },
  { city: 'London', coords: { lat: 51.5074, lng: -0.1278 }, tz: 'Europe/London', country: 'GB', aladhanMethod: 3, expectMethod: 'MuslimWorldLeague', sehri: '05:34', iftar: '17:02' },
  { city: 'Dubai', coords: { lat: 25.2048, lng: 55.2708 }, tz: 'Asia/Dubai', country: 'AE', aladhanMethod: 16, expectMethod: 'Dubai', sehri: '05:40', iftar: '18:11' },
  { city: 'New York', coords: { lat: 40.7128, lng: -74.006 }, tz: 'America/New_York', country: 'US', aladhanMethod: 2, expectMethod: 'NorthAmerica', sehri: '05:42', iftar: '17:22' },
];

/** `city/field/path` → why it is allowed to miss. EMPTY = every city is within tolerance. */
const KNOWN_GAPS: Record<string, string> = {};

// ── helpers ──────────────────────────────────────────────────────────────

/** Minutes since local midnight of an instant on the clock of `tz` (Intl, independent of the app's own formatter). */
function minutesInZone(ms: number, tz: string): number {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(ms));
  const h = Number(parts.find((p) => p.type === 'hour')!.value) % 24;
  const m = Number(parts.find((p) => p.type === 'minute')!.value);
  return h * 60 + m;
}
const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};
/** Signed difference on a 24 h clock (handles the midnight wrap). */
function signedDelta(actualMin: number, refMin: number): number {
  let d = actualMin - refMin;
  if (d > 720) d -= 1440;
  if (d < -720) d += 1440;
  return d;
}
const dateKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const hours = (min: number) => min / 60;

type Field = 'sehri' | 'iftar';
const FIELDS: { field: Field; key: PrayerKey; label: string }[] = [
  { field: 'sehri', key: 'fajr', label: 'sehri (Fajr)' },
  { field: 'iftar', key: 'maghrib', label: 'iftar (Maghrib)' },
];

/** `test`, or `test.failing` when the cell is a documented known gap. */
function cell(g: Golden, field: Field, path: string): jest.It {
  const gap = KNOWN_GAPS[`${g.city}/${field}/${path}`];
  return (gap ? test.failing : test) as jest.It;
}

// ── 1. engine vs reference ───────────────────────────────────────────────

describe('sehri & iftar by location (within ±2 min of the independent reference)', () => {
  for (const g of GOLDEN) {
    for (const { field, key, label } of FIELDS) {
      const ref = g[field];

      // (a) no country known (offline / geocoder blocked / older install): the REGIONS boxes decide
      cell(g, field, 'region')(`${g.city}: ${label} ≈ ${ref} — region only`, () => {
        const times = computeDay(g.coords, REF_DATE, resolveSettings(g.coords));
        const delta = signedDelta(minutesInZone(times[key].getTime(), g.tz), toMinutes(ref));
        expect({ city: g.city, field, deltaMin: Math.abs(delta) <= TOLERANCE_MIN ? 'within tolerance' : delta }).toEqual({ city: g.city, field, deltaMin: 'within tolerance' });
      });

      // (b) the saved country is known: the country profile decides
      cell(g, field, 'country')(`${g.city}: ${label} ≈ ${ref} — with country ${g.country}`, () => {
        const times = computeDay(g.coords, REF_DATE, resolveSettings(g.coords, undefined, g.country));
        const delta = signedDelta(minutesInZone(times[key].getTime(), g.tz), toMinutes(ref));
        expect({ city: g.city, field, deltaMin: Math.abs(delta) <= TOLERANCE_MIN ? 'within tolerance' : delta }).toEqual({ city: g.city, field, deltaMin: 'within tolerance' });
      });

      // (c) the strings the screens actually render (PrayerTimesService → toData → formatInstantIn in the city's zone)
      cell(g, field, 'service')(`${g.city}: ${label} ≈ ${ref} — as rendered by PrayerTimesService`, () => {
        // `computeFor` reads its date as an INSTANT whose civil day is decided in `tz`: pass noon UTC of the reference
        // day (8 Feb in every zone used here), NOT `new Date(2027, 1, 8)` (device midnight — a different civil day
        // in the city's zone when the device zone is far away, e.g. TZ=Pacific/Auckland).
        const data = PrayerTimesService.computeFor(g.coords, REF_INSTANT, { country: g.country, tz: g.tz, prefs: { highLatRule: 'auto' } });
        const shown = (data as any)[key === 'fajr' ? 'Fajr' : 'Maghrib'] as string;
        expect(shown).toMatch(/^\d{2}:\d{2}$/);
        const delta = signedDelta(toMinutes(shown), toMinutes(ref));
        expect({ city: g.city, field, deltaMin: Math.abs(delta) <= TOLERANCE_MIN ? 'within tolerance' : delta }).toEqual({ city: g.city, field, deltaMin: 'within tolerance' });
      });
    }

    test(`${g.city}: the authority chosen is the one the reference used (Aladhan method ${g.aladhanMethod} = adhan ${g.expectMethod})`, () => {
      expect(resolveSettings(g.coords).method).toBe(g.expectMethod);
      expect(resolveSettings(g.coords, undefined, g.country).method).toBe(g.expectMethod);
    });

    test(`${g.city}: the real formatter (formatInstantIn) agrees with plain Intl on both instants`, () => {
      const times = computeDay(g.coords, REF_DATE, resolveSettings(g.coords, undefined, g.country));
      for (const { key } of FIELDS) {
        const shown = formatInstantIn(times[key].getTime(), g.tz, { hour12: false });
        const m = minutesInZone(times[key].getTime(), g.tz);
        expect(shown).toBe(`${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`);
      }
    });
  }

  test('iftar is always after sehri on the same day', () => {
    for (const g of GOLDEN) {
      const t = computeDay(g.coords, REF_DATE, resolveSettings(g.coords, undefined, g.country));
      expect(t.maghrib.getTime()).toBeGreaterThan(t.fajr.getTime());
    }
  });

  test('every reference is a plausible Ramadan fast (10–13 h in February)', () => {
    for (const g of GOLDEN) {
      const f = toMinutes(g.iftar) - toMinutes(g.sehri);
      expect(f).toBeGreaterThan(10 * 60);
      expect(f).toBeLessThan(13 * 60);
    }
  });

  test('a high-latitude rule never degrades an ordinary winter day (London, 8 Feb, every offered rule)', () => {
    const london = GOLDEN.find((g) => g.city === 'London')!;
    for (const rule of ['auto', 'middle_of_night', 'seventh_of_night', 'nearest_latitude'] as HighLatRule[]) {
      const t = computeDay(london.coords, REF_DATE, resolveSettings(london.coords, { highLatRule: rule }, 'GB'));
      expect({ rule, sehri: Math.abs(signedDelta(minutesInZone(t.fajr.getTime(), london.tz), toMinutes(london.sehri))) <= TOLERANCE_MIN }).toEqual({ rule, sehri: true });
      expect({ rule, iftar: Math.abs(signedDelta(minutesInZone(t.maghrib.getTime(), london.tz), toMinutes(london.iftar))) <= TOLERANCE_MIN }).toEqual({ rule, iftar: true });
    }
  });
});

// ── 2. WORLDWIDE INVARIANTS (pasted suite; needs no reference) ───────────────

const WORLD: Array<{ city: string; coords: LatLng; highLat?: boolean }> = [
  { city: 'Tromso', coords: { lat: 69.6492, lng: 18.9553 }, highLat: true },
  { city: 'Reykjavik', coords: { lat: 64.1466, lng: -21.9426 }, highLat: true },
  { city: 'Anchorage', coords: { lat: 61.2181, lng: -149.9003 }, highLat: true },
  { city: 'Oslo', coords: { lat: 59.9139, lng: 10.7522 }, highLat: true },
  { city: 'London', coords: { lat: 51.5074, lng: -0.1278 } },
  { city: 'Istanbul', coords: { lat: 41.0082, lng: 28.9784 } },
  { city: 'Jakarta', coords: { lat: -6.2088, lng: 106.8456 } },
  { city: 'Singapore', coords: { lat: 1.3521, lng: 103.8198 } },
  { city: 'Johannesburg', coords: { lat: -26.2041, lng: 28.0473 } },
  { city: 'Sydney', coords: { lat: -33.8688, lng: 151.2093 } },
  { city: 'Auckland', coords: { lat: -36.8485, lng: 174.7633 } },
];
const SEASONS = [new Date(2027, 1, 8), new Date(2027, 5, 21), new Date(2027, 8, 23)]; // winter, summer, equinox

describe('worldwide invariants (no NaN, iftar>sehri, sane fast length)', () => {
  for (const w of WORLD) {
    for (const date of SEASONS) {
      const s = resolveSettings(w.coords);
      const t = computeDay(w.coords, date, s);
      const label = `${w.city} ${dateKey(date)}`;

      test(`${label}: finite times, iftar after sehri`, () => {
        expect(Number.isNaN(t.fajr.getTime())).toBe(false); // polar resolution must prevent NaN
        expect(Number.isNaN(t.maghrib.getTime())).toBe(false);
        expect(t.maghrib.getTime()).toBeGreaterThan(t.fajr.getTime());
      });

      test(`${label}: fast length within human bounds`, () => {
        const mins = (t.maghrib.getTime() - t.fajr.getTime()) / 60000;
        if (!w.highLat) {
          // Non-high-latitude cities must stay within a humane window.
          // (London is 51.5°N — above the 48° picker threshold — but its AUTO rule is
          // one-seventh, which keeps 21 June under 19 h; the pasted suite lists it as ordinary.)
          expect(mins).toBeGreaterThan(120); // > 2 h
          expect(mins).toBeLessThan(1140); // < 19 h
        } else {
          // High-latitude cities are EXPECTED to exceed it with auto (Tromsø midsummer ≈ 23 h): that is
          // exactly why the picker exists. Finite and positive is all that can be asked of them here.
          expect(mins).toBeGreaterThan(120);
          expect(Number.isFinite(mins)).toBe(true);
        }
      });
    }
  }
});

// ── 3. GC-1: the high-latitude picker's rules, as far as physics allows ───────

const SUMMER = new Date(2027, 5, 21); // 21 June 2027
const MIDWINTER = new Date(2027, 11, 21);
const OFFERED: HighLatRule[] = ['auto', 'middle_of_night', 'seventh_of_night', 'nearest_latitude'];
const ADHAN_RULES: HighLatRule[] = ['middle_of_night', 'seventh_of_night'];

describe('GC-1 — high-latitude rules (Tromsø / Reykjavik / Anchorage, midsummer)', () => {
  const places = WORLD.filter((w) => ['Tromso', 'Reykjavik', 'Anchorage'].includes(w.city));

  describe.each(places.map((p) => [p.city, p] as const))('%s', (_n, p) => {
    const run = (rule: HighLatRule, date = SUMMER) => computeDay(p.coords, date, resolveSettings(p.coords, { highLatRule: rule }));

    it.each(OFFERED.map((r) => [r] as const))('%s gives a finite sehri and a finite iftar on 21 June', (rule) => {
      const t = run(rule);
      expect(Number.isFinite(t.fajr.getTime())).toBe(true);
      expect(Number.isFinite(t.maghrib.getTime())).toBe(true);
      expect(t.maghrib.getTime()).toBeGreaterThan(t.fajr.getTime());
    });

    it.each(OFFERED.map((r) => [r] as const))('%s gives finite, strictly ordered times on midwinter day too', (rule) => {
      const t = run(rule, MIDWINTER);
      for (const k of ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'] as PrayerKey[]) expect(Number.isFinite(t[k].getTime())).toBe(true);
      expect(t.fajr.getTime()).toBeLessThan(t.maghrib.getTime());
    });

    it.each(ADHAN_RULES.map((r) => [r] as const))('%s never moves Maghrib vs auto (iftar-safety), every week of 2027', (rule) => {
      const moved: string[] = [];
      for (let d = 0; d < 365; d += 7) {
        const day = new Date(2027, 0, 1 + d);
        const a = run('auto', day).maghrib.getTime();
        const b = run(rule, day).maghrib.getTime();
        if (a !== b) moved.push(dateKey(day));
      }
      expect(moved).toEqual([]);
    });

    it('nearest_latitude gives a humane fast (< 19 h) on 21 June, where auto does not', () => {
      const auto = fastLengthMinutes(run('auto'));
      const nearest = fastLengthMinutes(run('nearest_latitude'));
      expect(hours(auto)).toBeGreaterThan(19); // the problem the picker exists for
      expect(hours(nearest)).toBeLessThan(19);
      expect(hours(nearest)).toBeGreaterThan(14); // not absurdly short either
    });

    it('none of the three adhan rules (nor auto) can make the midsummer fast humane', () => {
      for (const rule of ['auto', ...ADHAN_RULES] as HighLatRule[]) expect(hours(fastLengthMinutes(run(rule)))).toBeGreaterThan(19);
    });
  });
});

describe('GC-1 — the picker is hidden at |lat| <= 48 (isHighLatitude)', () => {
  it('48.0 exactly is hidden, anything beyond it shows, both hemispheres', () => {
    expect(isHighLatitude({ lat: 48, lng: 0 })).toBe(false);
    expect(isHighLatitude({ lat: -48, lng: 0 })).toBe(false);
    expect(isHighLatitude({ lat: 48.0001, lng: 0 })).toBe(true);
    expect(isHighLatitude({ lat: -48.0001, lng: 0 })).toBe(true);
  });

  it('the owner’s cities: shown for Tromsø/Reykjavik/Anchorage/Oslo/London, hidden for the rest', () => {
    const shown = WORLD.filter((w) => isHighLatitude(w.coords)).map((w) => w.city);
    expect(shown).toEqual(['Tromso', 'Reykjavik', 'Anchorage', 'Oslo', 'London']);
    // every golden-test city except London is below the threshold
    expect(GOLDEN.filter((g) => isHighLatitude(g.coords)).map((g) => g.city)).toEqual(['London']);
  });

  it('a saved rule is IGNORED at |lat| <= 48: every offered rule gives the identical day (Istanbul, NYC, Karachi, Auckland, 21 June)', () => {
    for (const c of [{ lat: 41.0082, lng: 28.9784 }, { lat: 40.7128, lng: -74.006 }, { lat: 24.8607, lng: 67.0011 }, { lat: -36.8485, lng: 174.7633 }]) {
      const base = computeDay(c, SUMMER, resolveSettings(c));
      for (const rule of OFFERED) {
        const t = computeDay(c, SUMMER, resolveSettings(c, { highLatRule: rule }));
        for (const k of Object.keys(base) as PrayerKey[]) expect((t[k] as Date).getTime()).toBe((base[k] as Date).getTime());
      }
    }
  });

  it('the Settings screen decides visibility with this same predicate', () => {
    // A source-level tripwire (the rendered check is in the QA screenshots): the picker must be
    // gated on the engine's isHighLatitude(), not a re-typed 48.
    const fs = require('fs') as typeof import('fs');
    const src = fs.readFileSync(require('path').join(__dirname, '..', 'app', 'tools', 'salah-settings.tsx'), 'utf8');
    expect(src).toMatch(/isHighLatitude\(/);
    expect(src).not.toMatch(/Math\.abs\([^)]*\)\s*>\s*48/);
  });
});

afterAll(() => PrayerPrefsStore._resetForTests());
