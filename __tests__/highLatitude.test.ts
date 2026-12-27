/**
 * High-latitude rules (GC-1).
 *
 * Three facts shape these tests (measured with adhan 4.4.6, 21 June, Maghrib − Fajr):
 *   Tromsø  auto 23.0 h · middle 23.3 · one-seventh 23.0 · twilight 23.1 · 45° place 18.2
 *   London  auto 17.7 h · middle 20.3 · one-seventh 17.7 · twilight 18.8 · 45° place 18.2
 * 1. The three adhan rules only move Fajr and Isha — never Maghrib — so none of them can
 *    make a midsummer fast humane; only `nearest_latitude` (Aqrab al-Bilad) can.
 * 2. `nearest_latitude` takes ALL six times from the 45° place on days without local
 *    twilight, so iftar may come before local sunset. That is waived for it alone.
 * 3. At the polar margins adhan itself can return an Asr at/after Maghrib (pre-existing,
 *    independent of the rule). Ordering is therefore asserted strictly for
 *    `nearest_latitude` and "never worse than auto" for the rest.
 */

import { CalculationMethod, Coordinates, HighLatitudeRule, PolarCircleResolution, PrayerTimes } from 'adhan';
import {
  computeDay,
  computeRange,
  DayTimes,
  fastLengthMinutes,
  HIGH_LAT_RULES,
  HIGH_LAT_THRESHOLD,
  HighLatRule,
  isDayOrdered,
  isHighLatitude,
  isTwilightAbsent,
  LatLng,
  LONG_FAST_MINUTES,
  MethodKey,
  NEAREST_LATITUDE_REF,
  PRAYER_ORDER,
  resolveSettings,
  ResolvedSettings,
} from '../lib/prayerEngine';
import { buildSchedule, diffSchedule, platformBudget, SchedulePrefs } from '../lib/prayerSchedule';

const CITIES: Record<string, LatLng> = {
  Tromso: { lat: 69.6492, lng: 18.9553 },
  Reykjavik: { lat: 64.1466, lng: -21.9426 },
  Anchorage: { lat: 61.2181, lng: -149.9003 },
  Oslo: { lat: 59.9139, lng: 10.7522 },
  London: { lat: 51.5072, lng: -0.1276 },
};

const ADHAN_RULES: HighLatRule[] = ['middle_of_night', 'seventh_of_night', 'twilight_angle'];

/** 12 dates: both solstices, both equinoxes, and the rest of the year. */
const DATES: Date[] = [
  new Date(2027, 0, 15),
  new Date(2027, 1, 15),
  new Date(2027, 2, 20), // March equinox
  new Date(2027, 3, 15),
  new Date(2027, 4, 15),
  new Date(2027, 5, 21), // June solstice
  new Date(2027, 6, 15),
  new Date(2027, 7, 15),
  new Date(2027, 8, 23), // September equinox
  new Date(2027, 9, 15),
  new Date(2027, 10, 15),
  new Date(2027, 11, 21), // December solstice
];

const base = (c: LatLng) => resolveSettings(c);
const withRule = (c: LatLng, rule: HighLatRule): ResolvedSettings => ({ ...base(c), highLat: rule });
const ms = (t: DayTimes) => PRAYER_ORDER.map((k) => t[k].getTime());
const finite = (t: DayTimes) => ms(t).every(Number.isFinite);
const sameTimes = (a: DayTimes, b: DayTimes) => ms(a).every((v, i) => v === ms(b)[i]);
const hours = (t: DayTimes) => fastLengthMinutes(t) / 60;

describe('isHighLatitude / threshold', () => {
  it('is |lat| > 48, both hemispheres', () => {
    expect(HIGH_LAT_THRESHOLD).toBe(48);
    expect(isHighLatitude({ lat: 48, lng: 0 })).toBe(false);
    expect(isHighLatitude({ lat: 48.0001, lng: 0 })).toBe(true);
    expect(isHighLatitude({ lat: -48, lng: 0 })).toBe(false);
    expect(isHighLatitude({ lat: -48.5, lng: 0 })).toBe(true);
    expect(isHighLatitude({ lat: 90, lng: 0 })).toBe(true);
  });

  it('is false for invalid coordinates instead of throwing', () => {
    for (const bad of [null, undefined, {}, { lat: NaN, lng: 0 }, { lat: 60, lng: Infinity }, { lat: 91, lng: 0 }, 'x', { lat: '60', lng: 0 }]) {
      expect(isHighLatitude(bad as any)).toBe(false);
    }
  });
});

describe('resolveSettings with a high-latitude preference', () => {
  it('without prefs it is exactly the old {method, asr} shape', () => {
    expect(resolveSettings(CITIES.Oslo)).toEqual({ method: 'MuslimWorldLeague', asr: 'standard' });
    expect(Object.keys(resolveSettings(CITIES.Oslo))).toEqual(['method', 'asr']);
  });

  it("'auto' leaves no highLat key; an explicit rule sets it above 48°", () => {
    expect('highLat' in resolveSettings(CITIES.Oslo, { highLatRule: 'auto' })).toBe(false);
    expect(resolveSettings(CITIES.Oslo, { highLatRule: 'seventh_of_night' }).highLat).toBe('seventh_of_night');
    expect(resolveSettings({ lat: -54.8, lng: -68.3 }, { highLatRule: 'nearest_latitude' }).highLat).toBe('nearest_latitude');
  });

  it('ignores the rule at |lat| <= 48 and ignores unknown rule strings', () => {
    const lahore = { lat: 31.5204, lng: 74.3587 };
    for (const rule of HIGH_LAT_RULES) expect('highLat' in resolveSettings(lahore, { highLatRule: rule })).toBe(false);
    expect('highLat' in resolveSettings(CITIES.Oslo, { highLatRule: 'bogus' as any })).toBe(false);
  });

  it('the country argument selects the profile; the REGIONS result is unchanged without it', () => {
    // Lagos: Egyptian today (see TODO(owner) in prayerProfiles). Without a country, REGIONS decide.
    const lagos = { lat: 6.5244, lng: 3.3792 };
    expect(resolveSettings(lagos)).toEqual({ method: 'Egyptian', asr: 'standard' });
    expect(resolveSettings(lagos, undefined, 'NG')).toEqual({ method: 'Egyptian', asr: 'standard' });
    // Same coordinates, a different country row wins.
    expect(resolveSettings(lagos, undefined, 'GB')).toEqual({ method: 'MuslimWorldLeague', asr: 'standard' });
  });
});

describe('the rule is ignored at |lat| <= 48', () => {
  const NEAR_BOUNDARY: LatLng[] = [
    { lat: 47.99, lng: 8 }, // Switzerland
    { lat: 48, lng: 11 },
    { lat: -47.5, lng: 170 }, // south of New Zealand
    { lat: -48, lng: -70 },
    { lat: 31.5204, lng: 74.3587 }, // Lahore
    { lat: 21.4225, lng: 39.8262 }, // Makkah
  ];

  it.each(NEAR_BOUNDARY.map((c) => [`${c.lat},${c.lng}`, c] as const))('%s: every rule equals the plain calculation', (_n, c) => {
    for (const date of DATES) {
      const plain = computeDay(c, date, base(c));
      for (const rule of HIGH_LAT_RULES) {
        expect(sameTimes(computeDay(c, date, withRule(c, rule)), plain)).toBe(true);
      }
    }
  });

  it('is bit-for-bit the adhan calculation for the default (no rule) path', () => {
    // 'auto' at <= 48° and in the north IS adhan's recommended rule — pinned against adhan directly.
    for (const c of [{ lat: 31.5204, lng: 74.3587 }, CITIES.Oslo, CITIES.Tromso]) {
      const date = new Date(2027, 5, 21);
      const params = CalculationMethod.MuslimWorldLeague();
      params.highLatitudeRule = HighLatitudeRule.recommended(new Coordinates(c.lat, c.lng));
      params.polarCircleResolution = PolarCircleResolution.AqrabYaum;
      params.adjustments.isha += 0;
      const direct = new PrayerTimes(new Coordinates(c.lat, c.lng), date, params);
      const ours = computeDay(c, date, { method: 'MuslimWorldLeague', asr: 'standard' });
      expect(ours.fajr.getTime()).toBe(direct.fajr.getTime());
      expect(ours.maghrib.getTime()).toBe(direct.maghrib.getTime());
      expect(ours.isha.getTime()).toBe(direct.isha.getTime());
    }
  });
});

describe("'auto' is hemisphere-symmetric (deliberately differs from adhan's recommended())", () => {
  // adhan's recommended() tests `latitude > 48` without Math.abs, so it gives the SOUTH
  // middle-of-the-night where the north gets one-seventh. 'auto' fixes that: one-seventh at |lat| > 48.
  const USHUAIA = { lat: -54.8019, lng: -68.303 };
  const PUNTA_ARENAS = { lat: -53.1638, lng: -70.9171 };
  const midsummer = new Date(2027, 11, 21); // southern summer: twilight is unreliable

  it.each([
    ['Ushuaia', USHUAIA],
    ['Punta Arenas', PUNTA_ARENAS],
  ])('%s: auto equals one-seventh and differs from adhan recommended() (middle of the night)', (_n, c) => {
    const s = base(c);
    const auto = computeDay(c, midsummer, s);
    const seventh = computeDay(c, midsummer, { ...s, highLat: 'seventh_of_night' });
    const middle = computeDay(c, midsummer, { ...s, highLat: 'middle_of_night' });
    expect(sameTimes(auto, seventh)).toBe(true);
    expect(sameTimes(auto, middle)).toBe(false);

    // And adhan's own recommended() really is the thing that disagreed:
    const params = CalculationMethod.MuslimWorldLeague();
    params.highLatitudeRule = HighLatitudeRule.recommended(new Coordinates(c.lat, c.lng));
    params.polarCircleResolution = PolarCircleResolution.AqrabYaum;
    const adhanDefault = new PrayerTimes(new Coordinates(c.lat, c.lng), midsummer, params);
    expect(adhanDefault.isha.getTime()).toBe(middle.isha.getTime());
    expect(adhanDefault.isha.getTime()).not.toBe(auto.isha.getTime());
  });

  it('a mirror-image northern place gets the same rule (one-seventh)', () => {
    const north = { lat: 54.8019, lng: -68.303 };
    const june = new Date(2027, 5, 21);
    const n = computeDay(north, june, base(north));
    const nSeventh = computeDay(north, june, { ...base(north), highLat: 'seventh_of_night' });
    expect(sameTimes(n, nSeventh)).toBe(true);
  });

  it('is unchanged at |lat| <= 48 in both hemispheres (adhan recommended = middle of the night)', () => {
    for (const c of [{ lat: -41.29, lng: 174.78 }, { lat: -33.87, lng: 151.21 }, { lat: 45, lng: 10 }]) {
      const d = new Date(2027, 5, 21);
      const params = CalculationMethod.MuslimWorldLeague();
      params.highLatitudeRule = HighLatitudeRule.recommended(new Coordinates(c.lat, c.lng));
      params.polarCircleResolution = PolarCircleResolution.AqrabYaum;
      const direct = new PrayerTimes(new Coordinates(c.lat, c.lng), d, params);
      const ours = computeDay(c, d, base(c));
      expect(ours.fajr.getTime()).toBe(direct.fajr.getTime());
      expect(ours.isha.getTime()).toBe(direct.isha.getTime());
    }
  });
});

describe('every rule gives finite times for the reference cities on 12 dates', () => {
  const cases = Object.keys(CITIES).flatMap((city) => HIGH_LAT_RULES.map((rule) => [city, rule] as const));

  it.each(cases)('%s / %s', (city, rule) => {
    const c = CITIES[city];
    for (const date of DATES) {
      const t = computeDay(c, date, withRule(c, rule));
      expect({ city, rule, date: date.toDateString(), finite: finite(t) }).toEqual({ city, rule, date: date.toDateString(), finite: true });
      const auto = computeDay(c, date, base(c));
      if (rule === 'nearest_latitude') {
        // The strong claim: always strictly fajr < sunrise < dhuhr < asr < maghrib < isha.
        expect({ city, date: date.toDateString(), ordered: isDayOrdered(t) }).toEqual({ city, date: date.toDateString(), ordered: true });
      } else if (isDayOrdered(auto)) {
        // Never worse than the baseline: an ordered day stays ordered.
        expect({ city, rule, date: date.toDateString(), ordered: isDayOrdered(t) }).toEqual({ city, rule, date: date.toDateString(), ordered: true });
      } else {
        // adhan's own polar-margin quirk: the rule falls back to auto, i.e. changes nothing.
        expect(sameTimes(t, auto)).toBe(true);
      }
    }
  });

  it('non-polar reference cities are strictly ordered under every rule on all 12 dates', () => {
    for (const city of ['Reykjavik', 'Anchorage', 'Oslo', 'London']) {
      const c = CITIES[city];
      for (const rule of HIGH_LAT_RULES) {
        for (const date of DATES) {
          expect({ city, rule, date: date.toDateString(), ordered: isDayOrdered(computeDay(c, date, withRule(c, rule))) }).toEqual({
            city,
            rule,
            date: date.toDateString(),
            ordered: true,
          });
        }
      }
    }
  });
});

describe('the three adhan rules only move Fajr and Isha', () => {
  it('Sunrise, Dhuhr, Asr and — above all — Maghrib never move vs auto', () => {
    for (const city of Object.keys(CITIES)) {
      const c = CITIES[city];
      for (const date of DATES) {
        const auto = computeDay(c, date, base(c));
        for (const rule of ADHAN_RULES) {
          const t = computeDay(c, date, withRule(c, rule));
          // (When the result would be unordered the guard returns auto, which also has the same Maghrib.)
          for (const k of ['sunrise', 'dhuhr', 'asr', 'maghrib'] as const) {
            expect({ city, rule, k, same: t[k].getTime() === auto[k].getTime() }).toEqual({ city, rule, k, same: true });
          }
        }
      }
    }
  });

  it('iftar is never earlier than local sunset under these rules (Maghrib == auto == sunset)', () => {
    const c = CITIES.Oslo;
    const june = new Date(2027, 5, 21);
    const auto = computeDay(c, june, base(c));
    for (const rule of ADHAN_RULES) expect(computeDay(c, june, withRule(c, rule)).maghrib.getTime()).toBe(auto.maghrib.getTime());
  });

  it.each(['Oslo', 'Reykjavik'])('%s midsummer: middle, one-seventh and twilight angle all differ from each other', (city) => {
    const c = CITIES[city];
    const june = new Date(2027, 5, 21);
    const mid = computeDay(c, june, withRule(c, 'middle_of_night'));
    const sev = computeDay(c, june, withRule(c, 'seventh_of_night'));
    const twi = computeDay(c, june, withRule(c, 'twilight_angle'));
    const differ = (a: DayTimes, b: DayTimes) => a.fajr.getTime() !== b.fajr.getTime() || a.isha.getTime() !== b.isha.getTime();
    expect(differ(mid, sev)).toBe(true);
    expect(differ(mid, twi)).toBe(true);
    expect(differ(sev, twi)).toBe(true);
  });

  it('none of them can make Tromsø midsummer humane (the reason nearest_latitude exists)', () => {
    const c = CITIES.Tromso;
    const june = new Date(2027, 5, 21);
    for (const rule of ADHAN_RULES) expect(hours(computeDay(c, june, withRule(c, rule)))).toBeGreaterThan(LONG_FAST_MINUTES / 60);
  });
});

describe('nearest_latitude (Aqrab al-Bilad, 45°)', () => {
  const june = new Date(2027, 5, 21);

  it.each(Object.keys(CITIES))('%s: the 21 June fast is under 19 h', (city) => {
    const c = CITIES[city];
    const h = hours(computeDay(c, june, withRule(c, 'nearest_latitude')));
    expect(h).toBeLessThan(19);
    expect(h).toBeGreaterThan(16);
  });

  it('southern midsummer (Ushuaia, 21 Dec) is humane too', () => {
    const c = { lat: -54.8019, lng: -68.303 };
    const t = computeDay(c, new Date(2027, 11, 21), withRule(c, 'nearest_latitude'));
    expect(hours(t)).toBeLessThan(19);
  });

  it('equals auto on a normal day', () => {
    for (const [city, date] of [
      ['Oslo', new Date(2027, 11, 21)],
      ['Oslo', new Date(2027, 1, 15)],
      ['London', new Date(2027, 11, 21)],
      ['London', new Date(2027, 2, 20)],
      ['Reykjavik', new Date(2027, 11, 21)],
      ['Anchorage', new Date(2027, 0, 15)],
    ] as const) {
      const c = CITIES[city];
      expect(isTwilightAbsent(c, date, base(c))).toBe(false);
      expect(sameTimes(computeDay(c, date, withRule(c, 'nearest_latitude')), computeDay(c, date, base(c)))).toBe(true);
    }
  });

  it('on a day without local twilight ALL SIX times come from the 45° place at the same longitude', () => {
    for (const city of ['Oslo', 'Reykjavik', 'Anchorage', 'London']) {
      const c = CITIES[city];
      expect(isTwilightAbsent(c, june, base(c))).toBe(true);
      const nearest = computeDay(c, june, withRule(c, 'nearest_latitude'));
      const ref = computeDay({ lat: NEAREST_LATITUDE_REF, lng: c.lng }, june, base({ lat: NEAREST_LATITUDE_REF, lng: c.lng }));
      // Same method/Asr as the user's own place (the settings are the user's), times of the 45° place.
      const refSameSettings = computeDay({ lat: NEAREST_LATITUDE_REF, lng: c.lng }, june, base(c));
      expect(sameTimes(nearest, refSameSettings)).toBe(true);
      expect(ref.dhuhr.getTime()).toBe(nearest.dhuhr.getTime()); // same longitude ⇒ same solar noon
      // And it really differs from local: Maghrib moved (iftar may precede local sunset).
      expect(nearest.maghrib.getTime()).not.toBe(computeDay(c, june, base(c)).maghrib.getTime());
    }
  });

  it('southern hemisphere: the reference place keeps the sign (-45°) and the same longitude', () => {
    const c = { lat: -54.8019, lng: -68.303 };
    const dec = new Date(2027, 11, 21);
    expect(isTwilightAbsent(c, dec, base(c))).toBe(true);
    const nearest = computeDay(c, dec, withRule(c, 'nearest_latitude'));
    const south = computeDay({ lat: -NEAREST_LATITUDE_REF, lng: c.lng }, dec, base(c));
    const north = computeDay({ lat: NEAREST_LATITUDE_REF, lng: c.lng }, dec, base(c));
    expect(sameTimes(nearest, south)).toBe(true);
    expect(sameTimes(nearest, north)).toBe(false);
    // …and on the southern normal day (21 June) it equals auto.
    const jun = new Date(2027, 5, 21);
    expect(isTwilightAbsent(c, jun, base(c))).toBe(false);
    expect(sameTimes(computeDay(c, jun, withRule(c, 'nearest_latitude')), computeDay(c, jun, base(c)))).toBe(true);
  });

  it('keeps Umm al-Qura\'s +30 min Isha adjustment in Ramadan (applied at the reference place)', () => {
    const c = CITIES.Tromso;
    const ummAlQura: ResolvedSettings = { method: 'UmmAlQura', asr: 'standard', highLat: 'nearest_latitude' };
    const ramadan = new Date(2023, 3, 15); // Ramadan 1444
    const normal = new Date(2023, 5, 15);
    expect(isTwilightAbsent(c, ramadan, ummAlQura)).toBe(true);
    expect(isTwilightAbsent(c, normal, ummAlQura)).toBe(true);
    const gap = (d: Date) => {
      const t = computeDay(c, d, ummAlQura);
      return Math.round((t.isha.getTime() - t.maghrib.getTime()) / 60000);
    };
    expect(gap(normal)).toBe(90);
    expect(gap(ramadan)).toBe(120);
  });

  it('keeps the polar-circle resolution: Longyearbyen is finite and ordered all year', () => {
    const c = { lat: 78.2232, lng: 15.6267 };
    for (let i = 0; i < 366; i += 3) {
      const t = computeDay(c, new Date(2027, 0, 1 + i), withRule(c, 'nearest_latitude'));
      expect(isDayOrdered(t)).toBe(true);
    }
  });

  it('rescues days where adhan\'s own local result is unusable (sun barely clears the horizon at 69°N)', () => {
    const c = { lat: 69, lng: 10 };
    let rescued = 0;
    for (let i = 0; i < 90; i++) {
      const date = new Date(2027, 0, 1 + i);
      const auto = computeDay(c, date, base(c));
      const nearest = computeDay(c, date, withRule(c, 'nearest_latitude'));
      expect(isDayOrdered(nearest)).toBe(true);
      if (!isDayOrdered(auto)) rescued++;
    }
    // adhan's auto has an Asr at/after Maghrib on a number of these days (pre-existing).
    expect(rescued).toBeGreaterThan(0);
  });

  it('has no effect at |lat| <= 48 even on days with the longest twilight', () => {
    const c = { lat: 44, lng: 12 };
    expect(sameTimes(computeDay(c, june, withRule(c, 'nearest_latitude')), computeDay(c, june, base(c)))).toBe(true);
  });
});

describe('isDayOrdered (the sanity guard)', () => {
  const D = (...h: number[]) => {
    const [fajr, sunrise, dhuhr, asr, maghrib, isha] = h.map((x) => new Date(Date.UTC(2027, 0, 1, x)));
    return { fajr, sunrise, dhuhr, asr, maghrib, isha } as DayTimes;
  };
  it('accepts strictly increasing finite times', () => expect(isDayOrdered(D(1, 2, 3, 4, 5, 6))).toBe(true));
  it('rejects a tie', () => expect(isDayOrdered(D(1, 2, 3, 3, 5, 6))).toBe(false));
  it('rejects Asr after Maghrib', () => expect(isDayOrdered(D(1, 2, 3, 6, 5, 7))).toBe(false));
  it('rejects an invalid date', () => {
    const t = D(1, 2, 3, 4, 5, 6);
    t.isha = new Date(NaN);
    expect(isDayOrdered(t)).toBe(false);
  });
});

describe('fastLengthMinutes', () => {
  it('is Maghrib − Fajr in minutes', () => {
    const t = { fajr: new Date(Date.UTC(2027, 0, 1, 3)), maghrib: new Date(Date.UTC(2027, 0, 1, 20, 30)) };
    expect(fastLengthMinutes(t)).toBe(17.5 * 60);
    expect(LONG_FAST_MINUTES).toBe(19 * 60);
  });
});

// ──────────────────────────────────────────────────────────────────────────
// isTwilightAbsent vs adhan's OWN behaviour.
// adhan marks angle-based Fajr/Isha "absent" by producing NaN (then falls back to the night
// portion), and a missing sunrise/sunset triggers its polar resolution. We observe that
// through the public API: with the night-portion fallback pushed 1000 nights away, an
// angle-based time that exists stays put, and one that does not lands >2 days off.
// ──────────────────────────────────────────────────────────────────────────
describe('isTwilightAbsent agrees with adhan\'s own NaN behaviour', () => {
  function adhanSaysAbsent(c: LatLng, date: Date, method: MethodKey): boolean {
    const mk = (d: Date) => {
      const p = CalculationMethod[method]();
      p.highLatitudeRule = HighLatitudeRule.MiddleOfTheNight;
      p.polarCircleResolution = PolarCircleResolution.Unresolved;
      p.nightPortions = () => ({ fajr: 1000, isha: 1000 });
      return new PrayerTimes(new Coordinates(c.lat, c.lng), d, p);
    };
    const t = mk(date);
    const tomorrow = mk(new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1));
    const sunriseOk = !Number.isNaN(t.sunrise.getTime());
    const sunsetOk = !Number.isNaN(t.maghrib.getTime());
    const tomorrowOk = !Number.isNaN(tomorrow.sunrise.getTime());
    const DAY2 = 2 * 86_400_000;
    const fajrOk = sunriseOk && t.sunrise.getTime() - t.fajr.getTime() < DAY2;
    const ishaOk = sunsetOk && t.isha.getTime() - t.maghrib.getTime() < DAY2;
    return !(sunriseOk && sunsetOk && tomorrowOk && fajrOk && ishaOk);
  }

  it('matches on every day of the year for several methods, latitudes and longitudes', () => {
    const methods: MethodKey[] = ['MuslimWorldLeague', 'Egyptian', 'UmmAlQura', 'Singapore', 'NorthAmerica'];
    const lats = [48.5, 50, 55, 60, 64, 66.5, 69.65, 78, -52, -60];
    let total = 0;
    let mismatches = 0;
    let absentSeen = 0;
    for (const method of methods) {
      for (const lat of lats) {
        for (const lng of [10, -150]) {
          for (let i = 0; i < 365; i++) {
            const date = new Date(2027, 0, 1 + i);
            const c = { lat, lng };
            const mine = isTwilightAbsent(c, date, { method });
            const theirs = adhanSaysAbsent(c, date, method);
            total++;
            if (theirs) absentSeen++;
            if (mine !== theirs) mismatches++;
          }
        }
      }
    }
    expect(absentSeen).toBeGreaterThan(total * 0.2); // the grid really exercises both sides
    // The declination series is good to ~0.01°, so a day can flip only when the sun's lowest
    // depression is within ~0.03° of the angle (a handful of days in ~100k).
    expect(mismatches / total).toBeLessThan(0.0005);
  });

  it('is false for invalid input and true for polar night / polar day', () => {
    expect(isTwilightAbsent({ lat: NaN, lng: 0 }, new Date(2027, 5, 21), { method: 'MuslimWorldLeague' })).toBe(false);
    expect(isTwilightAbsent(CITIES.Oslo, new Date(NaN), { method: 'MuslimWorldLeague' })).toBe(false);
    expect(isTwilightAbsent(CITIES.Tromso, new Date(2027, 11, 21), { method: 'MuslimWorldLeague' })).toBe(true); // sun never rises
    expect(isTwilightAbsent(CITIES.Tromso, new Date(2027, 5, 21), { method: 'MuslimWorldLeague' })).toBe(true); // sun never sets
    expect(isTwilightAbsent({ lat: 21.4225, lng: 39.8262 }, new Date(2027, 5, 21), { method: 'UmmAlQura' })).toBe(false);
  });

  it('uses the larger of the two angles, and only Fajr for an Isha-by-interval method', () => {
    // 52°N, 8 June: lowest depression ≈ 90 − 52 − 22.9 ≈ 15.1°. NorthAmerica (15/15) still has twilight,
    // MWL (18/17) does not.
    const c = { lat: 52, lng: 0 };
    const d = new Date(2027, 5, 8);
    expect(isTwilightAbsent(c, d, { method: 'NorthAmerica' })).toBe(false);
    expect(isTwilightAbsent(c, d, { method: 'MuslimWorldLeague' })).toBe(true);
  });
});

// ──────────────────────────────────────────────────────────────────────────
// Property test: 365 days × latitudes × every rule.
// ──────────────────────────────────────────────────────────────────────────
describe('property: every day of the year, every rule', () => {
  const LATS = [49, 52, 55, 60, 64, 69, -50, -55];

  it.each(LATS)('lat %s: finite for every rule; ordered (strictly) wherever the baseline is', (lat) => {
    for (const lng of [10, -100, 150]) {
      const c = { lat, lng };
      const s = base(c);
      for (let i = 0; i < 365; i++) {
        const date = new Date(2027, 0, 1 + i);
        const auto = computeDay(c, date, s);
        for (const rule of HIGH_LAT_RULES) {
          const t = computeDay(c, date, { ...s, highLat: rule });
          if (!finite(t)) throw new Error(`not finite: lat ${lat} lng ${lng} ${rule} ${date.toDateString()}`);
          if (rule === 'nearest_latitude') {
            if (!isDayOrdered(t)) throw new Error(`nearest_latitude unordered: lat ${lat} lng ${lng} ${date.toDateString()}`);
          } else if (isDayOrdered(auto) && !isDayOrdered(t)) {
            throw new Error(`${rule} made an ordered day unordered: lat ${lat} lng ${lng} ${date.toDateString()}`);
          }
        }
      }
    }
  });

  it('nearest_latitude never produces a fast of 19 h or more, anywhere in the year, for any of these latitudes', () => {
    for (const lat of LATS) {
      const c = { lat, lng: 10 };
      const s = { ...base(c), highLat: 'nearest_latitude' as HighLatRule };
      for (let i = 0; i < 365; i++) {
        const t = computeDay(c, new Date(2027, 0, 1 + i), s);
        // The local day (on days it is used) is under 19 h at these latitudes; the 45° day is ≤ 18.2 h.
        if (hours(t) >= 19) throw new Error(`fast ${hours(t).toFixed(1)} h at lat ${lat} day ${i}`);
      }
    }
  });

  it('iftar-safety: auto and the three adhan rules never put Maghrib before the auto (local sunset) Maghrib', () => {
    for (const lat of LATS) {
      const c = { lat, lng: 10 };
      const s = base(c);
      for (let i = 0; i < 365; i += 2) {
        const date = new Date(2027, 0, 1 + i);
        const auto = computeDay(c, date, s);
        for (const rule of ADHAN_RULES) {
          if (computeDay(c, date, { ...s, highLat: rule }).maghrib.getTime() < auto.maghrib.getTime()) {
            throw new Error(`${rule} moved Maghrib earlier at lat ${lat}, day ${i}`);
          }
        }
      }
    }
  });
});

// ──────────────────────────────────────────────────────────────────────────
// Changing the rule really re-lays the azan window.
// ──────────────────────────────────────────────────────────────────────────
describe('changing the rule re-lays exactly the azans that moved (diffSchedule)', () => {
  const prefs: SchedulePrefs = {
    enabled: true,
    prayerAlerts: { fajr: true, sunrise: false, dhuhr: true, asr: true, maghrib: true, isha: true },
    preAlertMinutes: 0,
    azanSound: true,
    fajrSpecialSound: true,
    salahTrackerReminder: false,
    salahTrackerTime: '22:00',
    quranReminder: false,
    quranReminderTime: '08:00',
  };
  // `now` is far before the first day, so every time is in the future whatever the machine zone;
  // the window itself starts on the local civil day of 31 May.
  const now = new Date(Date.UTC(2027, 4, 1));
  const windowStart = new Date(2027, 4, 31);

  function plan(c: LatLng, rule: HighLatRule) {
    const days = computeRange(c, 30, withRule(c, rule), windowStart).map((d) => ({ dateKey: d.dateKey, date: d.date, times: d.times }));
    const r = buildSchedule({ days, prefs, now, budget: platformBudget('android') });
    return r.specs.map((s) => ({ id: s.id, sig: s.data.sig as string }));
  }
  const idsFor = (ids: string[], key: string) => ids.filter((i) => i.startsWith(`prayer-${key}-`));

  it('middle-of-night vs auto: Fajr and Isha ids change; Dhuhr, Asr and Maghrib are left alone', () => {
    const c = CITIES.Oslo;
    const before = plan(c, 'auto');
    const after = plan(c, 'middle_of_night');
    const d = diffSchedule(after, before.map((b) => ({ identifier: b.id, sig: b.sig })));
    expect(d.cancel).toEqual([]); // same ids, so nothing is cancelled — changed ones are re-scheduled in place
    expect(idsFor(d.add, 'fajr').length).toBeGreaterThan(0);
    expect(idsFor(d.add, 'isha').length).toBeGreaterThan(0);
    expect(idsFor(d.add, 'dhuhr')).toEqual([]);
    expect(idsFor(d.add, 'asr')).toEqual([]);
    expect(idsFor(d.add, 'maghrib')).toEqual([]);
  });

  it('nearest-latitude vs auto: Maghrib ids change too on days without local twilight', () => {
    const c = CITIES.Oslo;
    const before = plan(c, 'auto');
    const after = plan(c, 'nearest_latitude');
    const d = diffSchedule(after, before.map((b) => ({ identifier: b.id, sig: b.sig })));
    expect(idsFor(d.add, 'maghrib').length).toBeGreaterThan(0);
    expect(idsFor(d.add, 'dhuhr')).toEqual([]); // same longitude ⇒ same solar noon
  });

  it('re-applying the same rule is a no-op', () => {
    const c = CITIES.Oslo;
    const a = plan(c, 'nearest_latitude');
    expect(diffSchedule(a, a.map((x) => ({ identifier: x.id, sig: x.sig })))).toEqual({ cancel: [], add: [] });
  });
});
