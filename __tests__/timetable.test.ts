/**
 * Monthly timetable (lib/timetable.ts) against the real engine path: the rows come from
 * PrayerTimesService.getUpcomingDays exactly as the screen asks for them.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { PrayerTimesService } from '../lib/prayerTimes';
import { PrayerPrefsStore } from '../lib/prayerPrefs';
import { dayKeyIn, formatInstantIn } from '../lib/prayerZone';
import { columnClock, hijriSpan, monthWindow, shortClock, splitAmPm, timetableRows, MAX_MONTHS_AHEAD } from '../lib/timetable';

const KHI = { lat: 24.8607, lng: 67.0011 };
const TOKYO = { lat: 35.6762, lng: 139.6503 };
const TROMSO = { lat: 69.6492, lng: 18.9553 };

beforeEach(async () => {
  await AsyncStorage.clear();
  PrayerPrefsStore._resetForTests();
});

async function month(coords: { lat: number; lng: number }, tz: string, now: number, offset = 0) {
  const w = monthWindow(tz, now, offset);
  const days = await PrayerTimesService.getUpcomingDays(coords.lat, coords.lng, w.days, w.start, { tz, country: null });
  return { w, days };
}

describe('monthWindow', () => {
  it('this month in the location\'s zone, whatever the time of day there', () => {
    // 27 Dec 2026, 23:50 in Karachi (18:50 UTC) and 00:10 on 28 Dec (19:10 UTC).
    for (const iso of ['2026-12-27T18:50:00Z', '2026-12-27T19:10:00Z', '2026-12-01T00:30:00Z', '2026-12-31T18:00:00Z']) {
      const w = monthWindow('Asia/Karachi', Date.parse(iso));
      expect([w.year, w.month, w.days, w.label]).toEqual([2026, 12, 31, 'December 2026']);
      expect(dayKeyIn('Asia/Karachi', w.start)).toBe('2026-12-01');
    }
  });

  it('a device in another zone still gets the LOCATION\'s month (Tokyo is already in January)', () => {
    const now = Date.parse('2026-12-31T16:00:00Z'); // 1 Jan 01:00 in Tokyo
    const w = monthWindow('Asia/Tokyo', now);
    expect([w.year, w.month, w.days]).toEqual([2027, 1, 31]);
    expect(dayKeyIn('Asia/Tokyo', w.start)).toBe('2027-01-01');
  });

  it('steps forward across the year and a leap February, and clamps the range', () => {
    const now = Date.parse('2027-11-15T08:00:00Z');
    const feb = monthWindow('Europe/London', now, 3);
    expect([feb.year, feb.month, feb.days]).toEqual([2028, 2, 29]);
    expect(dayKeyIn('Europe/London', feb.start)).toBe('2028-02-01');
    expect(monthWindow('Europe/London', now, -4).month).toBe(11);
    expect(monthWindow('Europe/London', now, 99).month).toBe(monthWindow('Europe/London', now, MAX_MONTHS_AHEAD).month);
  });

  it('the start instant survives a DST change on the way (London, March → April)', () => {
    const now = Date.parse('2026-03-20T23:30:00Z');
    const apr = monthWindow('Europe/London', now, 1);
    expect(dayKeyIn('Europe/London', apr.start)).toBe('2026-04-01');
  });
});

describe('timetableRows (real engine days)', () => {
  it('a full month: one row per day, ordered times, today and Fridays marked', async () => {
    const now = Date.parse('2026-12-27T09:00:00Z');
    const { w, days } = await month(KHI, 'Asia/Karachi', now);
    const rows = timetableRows(days, 'Asia/Karachi', dayKeyIn('Asia/Karachi', now));
    expect(rows).toHaveLength(31);
    expect(rows.map((r) => r.day)).toEqual(Array.from({ length: 31 }, (_, i) => i + 1));
    expect(rows.filter((r) => r.isToday).map((r) => r.day)).toEqual([27]);
    expect(rows.filter((r) => r.isFriday).map((r) => r.day)).toEqual([4, 11, 18, 25]);
    for (const d of days) {
      const ms = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'].map((k) => (d.instants as any)[k].getTime());
      for (let i = 1; i < ms.length; i++) expect(ms[i]).toBeGreaterThan(ms[i - 1]);
    }
    expect(w.label).toBe('December 2026');
  });

  it('clock text is the location\'s own, short form, and agrees with the Prayer Times screen', async () => {
    const now = Date.parse('2026-12-27T09:00:00Z');
    const { days } = await month(KHI, 'Asia/Karachi', now);
    const rows = timetableRows(days, 'Asia/Karachi', '2026-12-27');
    const today = PrayerTimesService.computeFor(KHI, new Date(now), { tz: 'Asia/Karachi', country: null });
    const r27 = rows[26];
    for (const k of ['fajr', 'dhuhr', 'maghrib'] as const) {
      expect(r27.timesFull[k]).toBe(formatInstantIn(today.ts[k], 'Asia/Karachi'));
      expect(r27.times[k]).toBe(r27.timesFull[k].replace(/ [AP]M$/, ''));
    }
    expect(shortClock(Date.parse('2026-12-27T00:53:00Z'), 'Asia/Karachi')).toBe('5:53');
  });

  it('Tokyo from a device elsewhere: the rows are Tokyo\'s civil days', async () => {
    const now = Date.parse('2026-12-31T16:00:00Z');
    const { days } = await month(TOKYO, 'Asia/Tokyo', now);
    const rows = timetableRows(days, 'Asia/Tokyo', dayKeyIn('Asia/Tokyo', now));
    expect(rows[0].dateKey).toBe('2027-01-01');
    expect(rows[0].isToday).toBe(true);
    // Fajr on 1 Jan reads as an early-morning Tokyo time.
    expect(rows[0].timesFull.fajr).toMatch(/^[45]:\d\d AM$/);
  });

  it('marks where each Hijri month starts, and follows the sighting adjustment', async () => {
    const now = Date.parse('2026-12-27T09:00:00Z');
    const { days } = await month(KHI, 'Asia/Karachi', now);
    const plain = timetableRows(days, 'Asia/Karachi', '', 0);
    const ahead = timetableRows(days, 'Asia/Karachi', '', 1);
    expect(plain[0].hijriMonthStart).not.toBeNull();
    const starts = plain.filter((r, i) => i > 0 && r.hijriMonthStart);
    expect(starts).toHaveLength(1); // December 2026 spans two Hijri months
    expect(starts[0].hijriDay).toBe(1);
    const startsAhead = ahead.filter((r, i) => i > 0 && r.hijriMonthStart);
    expect(startsAhead[0].day).toBe(starts[0].day - 1);
    expect(hijriSpan(days)).toMatch(/^.+ – .+ 1448 AH$/);
  });
});

describe('columnClock (no bare "12:20" that looks like noon)', () => {
  const at = (iso: string) => Date.parse(iso);
  it('drops AM/PM where the column makes it obvious', () => {
    expect(columnClock('fajr', at('2026-12-27T00:53:00Z'), 'Asia/Karachi')).toBe('5:53');
    expect(columnClock('maghrib', at('2026-12-27T12:51:00Z'), 'Asia/Karachi')).toBe('5:51');
    expect(columnClock('dhuhr', at('2026-12-27T06:30:00Z'), 'Asia/Karachi')).toBe('11:30');
  });
  it('keeps it when a time falls in the other half of the day', () => {
    // Maghrib / Isha after midnight, Fajr after noon: only at extreme latitudes, but never ambiguous.
    expect(columnClock('maghrib', at('2026-06-21T22:20:00Z'), 'Europe/Oslo')).toBe('12:20 AM');
    expect(columnClock('isha', at('2026-06-21T23:25:00Z'), 'Europe/Oslo')).toBe('1:25 AM');
    expect(columnClock('fajr', at('2026-06-21T11:00:00Z'), 'Europe/Oslo')).toBe('1:00 PM');
  });
  it('Tromsø midsummer rows say AM on the after-midnight Maghrib and Isha', async () => {
    const now = Date.parse('2026-06-21T16:00:00Z');
    const w = monthWindow('Europe/Oslo', now);
    const days = await PrayerTimesService.getUpcomingDays(TROMSO.lat, TROMSO.lng, w.days, w.start, { tz: 'Europe/Oslo', country: 'NO' });
    const rows = timetableRows(days, 'Europe/Oslo', '');
    for (const r of rows) {
      for (const k of ['maghrib', 'isha'] as const) {
        if (/^12:\d\d$/.test(r.times[k])) throw new Error(`${r.dateKey} ${k} reads ${r.times[k]}`);
      }
    }
  });
});

describe('splitAmPm (the half is set small under the time, so the column never truncates)', () => {
  it('splits a kept AM/PM and leaves a bare time alone', () => {
    expect(splitAmPm('12:20 AM')).toEqual(['12:20', 'AM']);
    expect(splitAmPm('1:05 PM')).toEqual(['1:05', 'PM']);
    expect(splitAmPm('5:53')).toEqual(['5:53', null]);
    expect(splitAmPm('—')).toEqual(['—', null]);
  });

  it('every off-half time from columnClock splits into a short clock', () => {
    const at = (iso: string) => Date.parse(iso);
    const [clock, half] = splitAmPm(columnClock('maghrib', at('2026-06-21T22:20:00Z'), 'Europe/Oslo'));
    expect(half).toBe('AM');
    expect(clock).toMatch(/^\d{1,2}:\d\d$/);
  });
});
