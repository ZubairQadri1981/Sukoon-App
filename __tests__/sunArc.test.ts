/**
 * The Prayer Times sun arc (lib/sunArc.ts): geometry only. Times come from the real engine through
 * PrayerTimesService.computeFor, exactly as the screen gets them, so the arc is checked against
 * the same high-latitude rules the app uses.
 */

import { PrayerTimesService } from '../lib/prayerTimes';
import { ARC_KEYS, ArcPoint, arcPaths, arcPositions, currentArcKey, dayBounds, tokenPosition, SkyPhase } from '../lib/sunArc';
import { dayKeyIn } from '../lib/prayerZone';
import type { PrayerKey } from '../lib/prayerEngine';

const BOX = { width: 320, height: 110, pad: 12 };
const MIN = 60_000;

const PLACES = {
  makkah: { coords: { lat: 21.4225, lng: 39.8262 }, tz: 'Asia/Riyadh', country: 'SA' },
  london: { coords: { lat: 51.5074, lng: -0.1278 }, tz: 'Europe/London', country: 'GB' },
  tromso: { coords: { lat: 69.6492, lng: 18.9553 }, tz: 'Europe/Oslo', country: 'NO' },
  tokyo: { coords: { lat: 35.6762, lng: 139.6503 }, tz: 'Asia/Tokyo', country: 'JP' },
} as const;

type Place = keyof typeof PLACES;

/** Times for the civil day of `iso` (noon UTC, so the date is the same in every zone above). */
function timesFor(place: Place, iso: string) {
  const p = PLACES[place];
  return PrayerTimesService.computeFor(p.coords, new Date(`${iso}T12:00:00Z`), {
    prefs: { highLatRule: 'auto' },
    country: p.country,
    tz: p.tz,
  });
}

function byKey(pts: ArcPoint[]): Record<PrayerKey, ArcPoint> {
  const out = {} as Record<PrayerKey, ArcPoint>;
  for (const p of pts) out[p.key] = p;
  return out;
}

const CASES: Array<[Place, string]> = [
  ['makkah', '2026-01-15'],
  ['makkah', '2026-06-21'],
  ['london', '2026-06-21'],
  ['london', '2026-12-21'],
  ['tromso', '2026-06-21'],
  ['tromso', '2026-12-21'],
];

describe('arcPositions', () => {
  it.each(CASES)('%s %s: six dots, x monotonic, everything inside the box', (place, iso) => {
    const times = timesFor(place, iso);
    const pts = arcPositions(times, PLACES[place].tz, BOX);
    expect(pts.map((p) => p.key)).toEqual(ARC_KEYS);
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      expect(Number.isFinite(p.x) && Number.isFinite(p.y)).toBe(true);
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x).toBeLessThanOrEqual(BOX.width);
      expect(p.y).toBeGreaterThanOrEqual(0);
      expect(p.y).toBeLessThanOrEqual(BOX.height);
      if (i > 0) expect(p.x).toBeGreaterThanOrEqual(pts[i - 1].x);
    }
  });

  it('a normal day draws the sun path: Fajr and Isha on the night track, sunrise and Maghrib on the horizon, Dhuhr highest', () => {
    const times = timesFor('makkah', '2026-01-15');
    const by = byKey(arcPositions(times, 'Asia/Riyadh', BOX));
    const { horizonY } = arcPaths(times, 'Asia/Riyadh', BOX);
    expect(by.fajr.y).toBeCloseTo(BOX.height - BOX.pad, 5);
    expect(by.isha.y).toBeCloseTo(BOX.height - BOX.pad, 5);
    expect(by.sunrise.y).toBeCloseTo(horizonY, 5);
    expect(by.maghrib.y).toBeCloseTo(horizonY, 5);
    expect(by.dhuhr.y).toBeLessThan(by.asr.y);
    expect(by.asr.y).toBeLessThan(horizonY);
    expect(by.dhuhr.y).toBeLessThan(horizonY - 40);
  });

  it('a short winter day peaks lower than a long summer one (Tromsø: a low bump, not a spike)', () => {
    const peakY = (place: Place, iso: string) => byKey(arcPositions(timesFor(place, iso), PLACES[place].tz, BOX)).dhuhr.y;
    const { horizonY } = arcPaths(timesFor('tromso', '2026-12-21'), 'Europe/Oslo', BOX);
    expect(peakY('london', '2026-12-21')).toBeGreaterThan(peakY('london', '2026-06-21'));
    // Tromsø midwinter: still above the horizon, but no higher than a quarter of the way up.
    const winter = peakY('tromso', '2026-12-21');
    expect(winter).toBeLessThan(horizonY);
    expect(horizonY - winter).toBeLessThanOrEqual((horizonY - BOX.pad) * 0.25 + 1e-6);
  });

  it('clamps a missing or out-of-order time instead of breaking the order', () => {
    const times = timesFor('london', '2026-06-21');
    const broken = { ts: { ...times.ts, fajr: NaN, isha: times.ts.maghrib - 10 * MIN, asr: times.ts.dhuhr - 5 * MIN } };
    const pts = arcPositions(broken, 'Europe/London', BOX);
    for (let i = 1; i < pts.length; i++) expect(pts[i].x).toBeGreaterThanOrEqual(pts[i - 1].x);
    for (const p of pts) {
      expect(Number.isFinite(p.x) && Number.isFinite(p.y)).toBe(true);
      expect(p.y).toBeGreaterThanOrEqual(0);
      expect(p.y).toBeLessThanOrEqual(BOX.height);
    }
  });

  it('survives a zero-sized box (first render, before layout)', () => {
    const pts = arcPositions(timesFor('makkah', '2026-06-21'), 'Asia/Riyadh', { width: 0, height: 0 });
    for (const p of pts) expect(p).toMatchObject({ x: 0, y: 0 });
  });
});

describe('tokenPosition', () => {
  it.each(CASES)('%s %s: every 10 minutes of the day the token moves forward and stays on the arc', (place, iso) => {
    const times = timesFor(place, iso);
    const tz = PLACES[place].tz;
    const { start, end } = dayBounds(times, tz);
    let prevX = -Infinity;
    const phases: SkyPhase[] = [];
    for (let at = start; at < end; at += 10 * MIN) {
      const tok = tokenPosition(times, tz, at, BOX);
      expect(tok.x).toBeGreaterThanOrEqual(prevX);
      expect(tok.x).toBeGreaterThanOrEqual(0);
      expect(tok.x).toBeLessThanOrEqual(BOX.width);
      expect(tok.y).toBeGreaterThanOrEqual(0);
      expect(tok.y).toBeLessThanOrEqual(BOX.height);
      prevX = tok.x;
      if (phases[phases.length - 1] !== tok.phase) phases.push(tok.phase);
    }
    // The sky only ever moves forward through the day.
    const order: SkyPhase[] = ['night', 'dawn', 'day', 'dusk', 'night'];
    let cursor = 0;
    for (const ph of phases) {
      const idx = order.indexOf(ph, cursor);
      expect(idx).toBeGreaterThanOrEqual(cursor);
      cursor = idx;
    }
  });

  it('sits exactly on the Fajr dot at Fajr and on the Maghrib dot at Maghrib', () => {
    const times = timesFor('makkah', '2026-06-21');
    const by = byKey(arcPositions(times, 'Asia/Riyadh', BOX));
    const atFajr = tokenPosition(times, 'Asia/Riyadh', times.ts.fajr, BOX);
    const atMaghrib = tokenPosition(times, 'Asia/Riyadh', times.ts.maghrib, BOX);
    expect(atFajr.x).toBeCloseTo(by.fajr.x, 6);
    expect(atFajr.y).toBeCloseTo(by.fajr.y, 6);
    expect(atFajr).toMatchObject({ isSun: true, phase: 'dawn' });
    expect(atMaghrib.x).toBeCloseTo(by.maghrib.x, 6);
    expect(atMaghrib.y).toBeCloseTo(by.maghrib.y, 6);
    expect(atMaghrib).toMatchObject({ isSun: true, phase: 'dusk' });
    // A minute before Fajr is still night (the moon); Isha itself is night.
    expect(tokenPosition(times, 'Asia/Riyadh', times.ts.fajr - MIN, BOX)).toMatchObject({ isSun: false, phase: 'night' });
    expect(tokenPosition(times, 'Asia/Riyadh', times.ts.isha, BOX)).toMatchObject({ isSun: false, phase: 'night' });
  });

  it('noon is day and the sun is above the horizon', () => {
    const times = timesFor('london', '2026-12-21');
    const tok = tokenPosition(times, 'Europe/London', times.ts.dhuhr, BOX);
    expect(tok).toMatchObject({ isSun: true, phase: 'day' });
    expect(tok.y).toBeLessThan(arcPaths(times, 'Europe/London', BOX).horizonY);
  });

  it("rolls over at the LOCATION's midnight (Tokyo), not the device's", () => {
    const tz = 'Asia/Tokyo';
    const today = timesFor('tokyo', '2026-03-10');
    const { start, end } = dayBounds(today, tz);
    // The day's edges are Tokyo midnights (UTC+9, no DST): 15:00 UTC the evening before.
    expect(new Date(start).toISOString()).toBe('2026-03-09T15:00:00.000Z');
    expect(new Date(end).toISOString()).toBe('2026-03-10T15:00:00.000Z');
    expect(dayKeyIn(tz, start)).toBe('2026-03-10');

    const lateTonight = tokenPosition(today, tz, end - MIN, BOX);
    expect(lateTonight).toMatchObject({ isSun: false, phase: 'night' });
    expect(lateTonight.x).toBeGreaterThan(arcPositions(today, tz, BOX)[5].x);

    // Past midnight with yesterday's times still on screen: pinned to the right edge, never wrapped.
    const stale = tokenPosition(today, tz, end + 5 * MIN, BOX);
    expect(stale.x).toBeCloseTo(BOX.width - BOX.pad, 6);

    // The new day's times put the moon back at the left edge.
    const tomorrow = timesFor('tokyo', '2026-03-11');
    const fresh = tokenPosition(tomorrow, tz, end + 5 * MIN, BOX);
    expect(fresh.x).toBeLessThan(BOX.pad + 5);
    expect(fresh).toMatchObject({ isSun: false, phase: 'night' });
  });

  it('a DST day is 23 h long and still covers the whole width', () => {
    const times = timesFor('london', '2026-03-29'); // clocks go forward in the UK
    const { start, end } = dayBounds(times, 'Europe/London');
    expect(end - start).toBe(23 * 60 * MIN);
    expect(tokenPosition(times, 'Europe/London', start, BOX).x).toBeCloseTo(BOX.pad, 6);
    expect(tokenPosition(times, 'Europe/London', end, BOX).x).toBeCloseTo(BOX.width - BOX.pad, 6);
  });
});

describe('currentArcKey', () => {
  it('is null before Fajr, then the last time that has begun', () => {
    const times = timesFor('makkah', '2026-01-15');
    expect(currentArcKey(times, times.ts.fajr - MIN)).toBeNull();
    expect(currentArcKey(times, times.ts.fajr)).toBe('fajr');
    expect(currentArcKey(times, times.ts.sunrise + MIN)).toBe('sunrise');
    expect(currentArcKey(times, times.ts.asr + MIN)).toBe('asr');
    expect(currentArcKey(times, times.ts.isha + 3 * 60 * MIN)).toBe('isha');
  });
});

describe('arcPaths', () => {
  it('gives finite SVG path data inside the box', () => {
    const { full, daylight } = arcPaths(timesFor('tromso', '2026-06-21'), 'Europe/Oslo', BOX);
    for (const d of [full, daylight]) {
      expect(d.startsWith('M')).toBe(true);
      const nums = d.replace(/[ML]/g, ' ').trim().split(/[\s,]+/).map(Number);
      expect(nums.every(Number.isFinite)).toBe(true);
      for (let i = 0; i < nums.length; i += 2) {
        expect(nums[i]).toBeGreaterThanOrEqual(0);
        expect(nums[i]).toBeLessThanOrEqual(BOX.width);
        expect(nums[i + 1]).toBeGreaterThanOrEqual(0);
        expect(nums[i + 1]).toBeLessThanOrEqual(BOX.height);
      }
    }
  });
});
