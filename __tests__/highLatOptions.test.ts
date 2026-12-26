/**
 * The pure decisions behind the high-latitude picker and the authority pill:
 * which rules are offered, how a stored rule is shown, and when the neutral
 * "19 h" hint appears. The previews use the real engine (adhan) for Tromsø and
 * London, the same two places the design spec's examples come from.
 */

import {
  fastMinutesBetween,
  highLatRuleKey,
  longFastHint,
  OFFERED_HIGH_LAT_RULES,
  toOfferedRule,
} from '../lib/highLatOptions';
import { HIGH_LAT_RULES, LONG_FAST_MINUTES } from '../lib/prayerEngine';
import { PrayerPrefsStore } from '../lib/prayerPrefs';
import { PrayerTimesService } from '../lib/prayerTimes';

describe('toOfferedRule', () => {
  it.each(OFFERED_HIGH_LAT_RULES)('keeps the offered rule %s', (r) => {
    expect(toOfferedRule(r)).toBe(r);
  });

  it('shows a stored twilight_angle (in the engine, not offered) as Auto', () => {
    expect(HIGH_LAT_RULES).toContain('twilight_angle');
    expect(toOfferedRule('twilight_angle')).toBe('auto');
  });

  it.each([undefined, null, '', 'nonsense', 7, {}])('treats %p as Auto', (x) => {
    expect(toOfferedRule(x)).toBe('auto');
  });

  it('builds the i18n key the strings use', () => {
    expect(highLatRuleKey('seventh_of_night', 'short')).toBe('prayer.highLat.opt.seventh_of_night.short');
  });
});

describe('longFastHint', () => {
  const H = 60;

  it('is shown when the current fast is over 19 h and Nearest latitude is shorter', () => {
    expect(longFastHint(23 * H, 18 * H + 12)).toEqual({ hours: 23, nearest: 18 });
  });

  it('rounds to whole hours', () => {
    expect(longFastHint(20 * H + 31, 18 * H + 29)).toEqual({ hours: 21, nearest: 18 });
  });

  it('is not shown at exactly 19 h, or under it', () => {
    expect(longFastHint(LONG_FAST_MINUTES, 10 * H)).toBeNull();
    expect(longFastHint(17 * H + 42, 18 * H + 12)).toBeNull();
  });

  it('is not shown when Nearest latitude is not shorter (never recommend something not shorter)', () => {
    expect(longFastHint(21 * H, 21 * H)).toBeNull(); // e.g. Nearest latitude is the current rule
    expect(longFastHint(21 * H, 22 * H)).toBeNull();
  });

  it('is not shown unless both numbers are finite', () => {
    expect(longFastHint(NaN, 18 * H)).toBeNull();
    expect(longFastHint(21 * H, NaN)).toBeNull();
    expect(longFastHint(null, 18 * H)).toBeNull();
    expect(longFastHint(21 * H, undefined)).toBeNull();
    expect(longFastHint(Infinity, 18 * H)).toBeNull();
  });
});

describe('fastMinutesBetween', () => {
  it('is Maghrib − Fajr in minutes', () => {
    expect(fastMinutesBetween(Date.UTC(2027, 5, 21, 0, 0), Date.UTC(2027, 5, 21, 18, 30))).toBe(18.5 * 60);
  });
  it('is null for a non-finite time', () => {
    expect(fastMinutesBetween(NaN, 1)).toBeNull();
    expect(fastMinutesBetween(1, NaN)).toBeNull();
    expect(fastMinutesBetween(undefined, 1)).toBeNull();
  });
});

describe('previews from the real engine (the picker computes them exactly like this)', () => {
  const tromso = { lat: 69.6492, lng: 18.9553 };
  const london = { lat: 51.5074, lng: -0.1278 };
  const midsummer = new Date(2027, 5, 21, 12, 0, 0);

  function fastFor(coords: { lat: number; lng: number }, rule: (typeof OFFERED_HIGH_LAT_RULES)[number]) {
    const d = PrayerTimesService.computeFor(coords, midsummer, { prefs: { highLatRule: rule }, country: null, tz: null });
    return { fajr: d.ts.fajr, fast: fastMinutesBetween(d.ts.fajr, d.ts.maghrib) };
  }

  beforeEach(() => PrayerPrefsStore._resetForTests());

  it('every offered rule has a finite Fajr at Tromsø and London in midsummer', () => {
    for (const c of [tromso, london]) {
      for (const r of OFFERED_HIGH_LAT_RULES) {
        expect(Number.isFinite(fastFor(c, r).fajr)).toBe(true);
      }
    }
  });

  it('Tromsø, midsummer: the hint shows for Auto / Middle / One-seventh and not for Nearest latitude', () => {
    const nearest = fastFor(tromso, 'nearest_latitude').fast;
    for (const r of ['auto', 'middle_of_night', 'seventh_of_night'] as const) {
      const hint = longFastHint(fastFor(tromso, r).fast, nearest);
      expect(hint).not.toBeNull();
      expect(hint!.hours).toBeGreaterThanOrEqual(19);
      expect(hint!.nearest).toBeLessThan(hint!.hours);
    }
    expect(longFastHint(nearest, nearest)).toBeNull();
  });

  it('London, midsummer: Auto is already under 19 h, so no hint', () => {
    expect(longFastHint(fastFor(london, 'auto').fast, fastFor(london, 'nearest_latitude').fast)).toBeNull();
  });

  it('previewing with a rule override never changes the stored rule', () => {
    for (const r of OFFERED_HIGH_LAT_RULES) fastFor(tromso, r);
    expect(PrayerPrefsStore.get().highLatRule).toBe('auto');
  });
});
