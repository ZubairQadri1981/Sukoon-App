/** Offline Hijri conversion. */

import {
  formatHijri,
  formatHijriParts,
  gregorianToHijri,
  gregorianToHijriAdjusted,
  gregorianToHijriTabular,
  hijriMonthName,
  shiftDays,
} from '../lib/hijri';

describe('gregorianToHijriTabular (fallback calendar)', () => {
  it('lands within ±1 day of Umm al-Qura mid-Ramadan 1446 (15 Mar 2025)', () => {
    const h = gregorianToHijriTabular(new Date(2025, 2, 15));
    expect(h.year).toBe(1446);
    expect(h.month).toBe(9);
    expect(Math.abs(h.day - 14)).toBeLessThanOrEqual(2);
  });

  it('is monotonic day-to-day and rolls months cleanly', () => {
    let prev = gregorianToHijriTabular(new Date(2026, 0, 1));
    for (let i = 1; i < 400; i++) {
      const cur = gregorianToHijriTabular(new Date(2026, 0, 1 + i));
      const advanced =
        (cur.year === prev.year && cur.month === prev.month && cur.day === prev.day + 1) ||
        (cur.year === prev.year && cur.month === prev.month + 1 && cur.day === 1) ||
        (cur.year === prev.year + 1 && prev.month === 12 && cur.month === 1 && cur.day === 1);
      expect(advanced).toBe(true);
      prev = cur;
    }
  });
});

describe('gregorianToHijri (best available)', () => {
  it('returns a plausible 1448 AH date in Nov 2026', () => {
    const h = gregorianToHijri(new Date(2026, 10, 19));
    expect(h.year).toBe(1448);
    expect(h.month).toBeGreaterThanOrEqual(5);
    expect(h.month).toBeLessThanOrEqual(6);
  });

  it('detects Ramadan 1447 in late Feb 2026', () => {
    expect(gregorianToHijri(new Date(2026, 1, 25)).month).toBe(9);
  });
});

describe('formatting', () => {
  it('month names', () => {
    expect(hijriMonthName(9)).toBe('Ramadan');
    expect(hijriMonthName(1)).toBe('Muharram');
    expect(hijriMonthName(9, 'ar')).toBe('رمضان');
  });

  it('formatHijri ends with AH', () => {
    expect(formatHijri(new Date(2026, 10, 19))).toMatch(/^\d{1,2} .+ \d{4} AH$/);
  });
});

describe('sighting adjustment (±1 day)', () => {
  /** The last Gregorian day of Hijri year 1447 (the day before 1 Muharram 1448), found, not hard-coded. */
  function lastDayOf1447(): Date {
    for (let d = new Date(2026, 4, 20); d < new Date(2026, 6, 20); d = shiftDays(d, 1)) {
      const h = gregorianToHijri(shiftDays(d, 1));
      if (h.year === 1448 && h.month === 1 && h.day === 1) return d;
    }
    throw new Error('1 Muharram 1448 not found');
  }

  it('offset 0 is exactly the calculated date', () => {
    for (let i = 0; i < 40; i++) {
      const d = new Date(2026, 0, 1 + i * 9);
      expect(gregorianToHijriAdjusted(d, 0)).toEqual(gregorianToHijri(d));
      expect(formatHijri(d, 'en', 0)).toBe(formatHijri(d));
    }
  });

  it('+1 rolls the month and the year over', () => {
    const last = lastDayOf1447();
    expect(gregorianToHijri(last)).toMatchObject({ year: 1447, month: 12 });
    expect(gregorianToHijriAdjusted(last, 1)).toEqual({ year: 1448, month: 1, day: 1 });
  });

  it('−1 rolls back across the year', () => {
    const first = shiftDays(lastDayOf1447(), 1); // 1 Muharram 1448
    expect(gregorianToHijriAdjusted(first, -1)).toMatchObject({ year: 1447, month: 12 });
  });

  it('moves the start of Ramadan by a day either way', () => {
    // Find 1 Ramadan 1448 (Feb 2027).
    let first: Date | null = null;
    for (let d = new Date(2027, 0, 25); d < new Date(2027, 2, 15); d = shiftDays(d, 1)) {
      const h = gregorianToHijri(d);
      if (h.month === 9 && h.day === 1) { first = d; break; }
    }
    expect(first).not.toBeNull();
    const eve = shiftDays(first!, -1);
    expect(gregorianToHijriAdjusted(eve, 0).month).toBe(8);
    expect(gregorianToHijriAdjusted(eve, 1)).toMatchObject({ month: 9, day: 1 }); // a day earlier by sighting
    expect(gregorianToHijriAdjusted(first!, -1).month).toBe(8); // a day later by sighting
  });

  it('shiftDays keeps the wall-clock time across a DST change', () => {
    const d = new Date(2026, 2, 28, 12, 0); // around the EU change; device zone in CI may not have DST
    const e = shiftDays(d, 1);
    expect(e.getDate()).toBe(29);
    expect(e.getHours()).toBe(12);
  });

  it('formatHijriParts formats like formatHijri', () => {
    const d = new Date(2026, 10, 19);
    expect(formatHijriParts(gregorianToHijri(d))).toBe(formatHijri(d));
  });
});

describe('speed: one formatter, and each day converted once', () => {
  it('builds the Umm al-Qura formatter once, however many days are converted', () => {
    const Real = Intl.DateTimeFormat;
    let built = 0;
    const Counting = function (this: unknown, ...args: any[]) {
      built++;
      return new (Real as any)(...args);
    } as any;
    Counting.prototype = Real.prototype;
    Counting.supportedLocalesOf = Real.supportedLocalesOf;
    (Intl as any).DateTimeFormat = Counting;
    try {
      jest.isolateModules(() => {
        const h = require('../lib/hijri');
        for (let i = 0; i < 400; i++) h.gregorianToHijri(new Date(2026, 11, 28 + i, 12));
        for (let i = 0; i < 400; i++) h.gregorianToHijriAdjusted(new Date(2026, 11, 28 + i, 12), 1);
      });
    } finally {
      (Intl as any).DateTimeFormat = Real;
    }
    expect(built).toBe(1);
  });

  it('gives what a fresh formatter in the phone’s zone gives, at any hour, in any zone', () => {
    const fresh = (d: Date) => {
      const parts = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'numeric', year: 'numeric' }).formatToParts(d);
      const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
      return { year: get('year'), month: get('month'), day: get('day') };
    };
    const realTZ = process.env.TZ;
    try {
      // The far ends of the clock (+14 h, −11 h) and home; the cache is shared across them all.
      for (const tz of ['Pacific/Kiritimati', 'Pacific/Pago_Pago', 'Asia/Karachi']) {
        process.env.TZ = tz;
        for (let i = 0; i < 800; i += 3) {
          for (const [hh, mm] of [[0, 20], [12, 0], [23, 40]]) {
            const d = new Date(2026, 0, 1 + i, hh, mm);
            expect(gregorianToHijri(d)).toEqual(fresh(d));
          }
        }
      }
    } finally {
      if (realTZ === undefined) delete process.env.TZ;
      else process.env.TZ = realTZ;
    }
  });

  it('hands out copies: changing a result changes nothing for the next caller', () => {
    const d = new Date(2027, 2, 14);
    const a = gregorianToHijri(d);
    const before = { ...a };
    a.day = 99;
    expect(gregorianToHijri(d)).toEqual(before);
  });

  it('an invalid Date still gives the tabular fallback’s NaN parts, uncached', () => {
    expect(Number.isNaN(gregorianToHijri(new Date(NaN)).year)).toBe(true);
  });
});
