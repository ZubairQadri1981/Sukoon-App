/**
 * prayerZone — civil day and clock text in a place's own time zone.
 *
 * Every expectation passes an EXPLICIT IANA zone (or compares two code paths against each
 * other), so the file gives the same result under any machine zone:
 *   TZ=UTC · TZ=Asia/Karachi · TZ=America/Los_Angeles · TZ=Pacific/Auckland
 */

import { computeDay, nextPrayerAfter, resolveSettings } from '../lib/prayerEngine';
import { PrayerTimesService } from '../lib/prayerTimes';
import { civilDateIn, dayKeyIn, deviceZone, formatInstantIn, isValidZone, msUntilNextMidnightIn } from '../lib/prayerZone';

const utc = (y: number, m: number, d: number, h = 0, min = 0, s = 0) => Date.UTC(y, m - 1, d, h, min, s);
const ymd = (d: Date) => [d.getFullYear(), d.getMonth() + 1, d.getDate()];

describe('deviceZone / isValidZone', () => {
  it('deviceZone is a usable zone name (or undefined)', () => {
    const z = deviceZone();
    if (z !== undefined) expect(isValidZone(z)).toBe(true);
  });

  it.each(['Asia/Karachi', 'Europe/London', 'America/New_York', 'Pacific/Auckland', 'UTC', 'Etc/GMT-5', 'Asia/Kathmandu'])('accepts %s', (z) => {
    expect(isValidZone(z)).toBe(true);
  });

  it.each([['Mars/Phobos'], [''], ['UTC+5'], ['not a zone'], [null], [undefined], [5], [{}]])('rejects %p', (z) => {
    expect(isValidZone(z)).toBe(false);
  });
});

describe('civilDateIn / dayKeyIn: Karachi vs London across midnight', () => {
  // 19 Nov 2026 20:00 UTC: Karachi (UTC+5) is already 01:00 on the 20th; London (UTC+0) is 20:00 on the 19th.
  const instant = utc(2026, 11, 19, 20, 0);

  it('the same instant is a different civil day in the two places', () => {
    expect(ymd(civilDateIn('Asia/Karachi', instant))).toEqual([2026, 11, 20]);
    expect(ymd(civilDateIn('Europe/London', instant))).toEqual([2026, 11, 19]);
    expect(dayKeyIn('Asia/Karachi', instant)).toBe('2026-11-20');
    expect(dayKeyIn('Europe/London', instant)).toBe('2026-11-19');
  });

  it('flips exactly at local midnight (Karachi 00:00 = 19:00 UTC)', () => {
    expect(dayKeyIn('Asia/Karachi', utc(2026, 11, 19, 18, 59, 59))).toBe('2026-11-19');
    expect(dayKeyIn('Asia/Karachi', utc(2026, 11, 19, 19, 0, 0))).toBe('2026-11-20');
    expect(dayKeyIn('Europe/London', utc(2026, 11, 19, 23, 59, 59))).toBe('2026-11-19');
    expect(dayKeyIn('Europe/London', utc(2026, 11, 20, 0, 0, 0))).toBe('2026-11-20');
  });

  it('crosses a year and a month boundary correctly', () => {
    expect(dayKeyIn('Asia/Karachi', utc(2026, 12, 31, 20, 0))).toBe('2027-01-01');
    expect(dayKeyIn('Europe/London', utc(2026, 12, 31, 20, 0))).toBe('2026-12-31');
    expect(dayKeyIn('Asia/Karachi', utc(2027, 2, 28, 19, 30))).toBe('2027-03-01');
    expect(dayKeyIn('America/Los_Angeles', utc(2027, 3, 1, 5, 0))).toBe('2027-02-28');
  });

  it('accepts a Date or epoch ms, and the result is a Date whose LOCAL y/m/d are the civil date', () => {
    const d = civilDateIn('Asia/Karachi', new Date(instant));
    expect(d).toBeInstanceOf(Date);
    expect([d.getFullYear(), d.getMonth(), d.getDate()]).toEqual([2026, 10, 20]);
    expect(civilDateIn('Asia/Karachi', instant).getTime()).toBe(d.getTime());
  });

  it('half-hour and 45-minute zones', () => {
    expect(dayKeyIn('Asia/Kolkata', utc(2026, 11, 19, 18, 29))).toBe('2026-11-19');
    expect(dayKeyIn('Asia/Kolkata', utc(2026, 11, 19, 18, 30))).toBe('2026-11-20');
    expect(dayKeyIn('Asia/Kathmandu', utc(2026, 11, 19, 18, 14))).toBe('2026-11-19');
    expect(dayKeyIn('Asia/Kathmandu', utc(2026, 11, 19, 18, 15))).toBe('2026-11-20');
  });

  it('an invalid instant yields an invalid Date / empty key rather than throwing', () => {
    expect(Number.isNaN(civilDateIn('Asia/Karachi', NaN).getTime())).toBe(true);
    expect(dayKeyIn('Asia/Karachi', new Date(NaN))).toBe('');
  });
});

describe('formatInstantIn: clock text', () => {
  it('"h:mm AM/PM" in the named zone', () => {
    const instant = utc(2026, 11, 19, 20, 0); // 20:00 UTC
    expect(formatInstantIn(instant, 'Asia/Karachi')).toBe('1:00 AM');
    expect(formatInstantIn(instant, 'Europe/London')).toBe('8:00 PM');
    expect(formatInstantIn(instant, 'America/New_York')).toBe('3:00 PM');
    expect(formatInstantIn(instant, 'Asia/Kolkata')).toBe('1:30 AM');
    expect(formatInstantIn(instant, 'Asia/Kathmandu')).toBe('1:45 AM');
  });

  it('12-hour edge cases: midnight, noon, 12:05', () => {
    expect(formatInstantIn(utc(2026, 11, 19, 0, 0), 'UTC')).toBe('12:00 AM');
    expect(formatInstantIn(utc(2026, 11, 19, 0, 5), 'UTC')).toBe('12:05 AM');
    expect(formatInstantIn(utc(2026, 11, 19, 12, 0), 'UTC')).toBe('12:00 PM');
    expect(formatInstantIn(utc(2026, 11, 19, 12, 59), 'UTC')).toBe('12:59 PM');
    expect(formatInstantIn(utc(2026, 11, 19, 13, 7), 'UTC')).toBe('1:07 PM');
    expect(formatInstantIn(utc(2026, 11, 19, 23, 59), 'UTC')).toBe('11:59 PM');
  });

  it('{hour12:false} is zero-padded 24-hour and never prints 24:xx at midnight', () => {
    expect(formatInstantIn(utc(2026, 11, 19, 0, 5), 'UTC', { hour12: false })).toBe('00:05');
    expect(formatInstantIn(utc(2026, 11, 19, 19, 0), 'Asia/Karachi', { hour12: false })).toBe('00:00');
    expect(formatInstantIn(utc(2026, 11, 19, 14, 9), 'UTC', { hour12: false })).toBe('14:09');
  });

  it('uses plain ASCII "AM"/"PM" with a regular space (no narrow no-break space from newer ICU)', () => {
    const s = formatInstantIn(utc(2026, 11, 19, 20, 0), 'Europe/London');
    expect(s).toMatch(/^[0-9]{1,2}:[0-9]{2} (AM|PM)$/);
  });

  it('non-finite instants do not throw', () => {
    expect(formatInstantIn(NaN, 'Asia/Karachi')).toBe('-:-- --');
    expect(formatInstantIn(NaN, undefined, { hour12: false })).toBe('--:--');
  });
});

describe('daylight-saving transitions', () => {
  it('London spring-forward 2027-03-28: 01:00Z is 02:00 BST, and 1:xx AM does not exist', () => {
    expect(formatInstantIn(utc(2027, 3, 28, 0, 59), 'Europe/London')).toBe('12:59 AM');
    expect(formatInstantIn(utc(2027, 3, 28, 1, 0), 'Europe/London')).toBe('2:00 AM');
    for (let m = 0; m < 24 * 60; m += 5) {
      expect(formatInstantIn(utc(2027, 3, 28, 0, 0) + m * 60_000, 'Europe/London')).not.toMatch(/^1:[0-9]{2} AM$/);
    }
  });

  it('London fall-back 2027-10-31: 1:30 AM happens twice (00:30Z in BST, 01:30Z in GMT) on the SAME civil day', () => {
    const first = utc(2027, 10, 31, 0, 30);
    const second = utc(2027, 10, 31, 1, 30);
    expect(formatInstantIn(first, 'Europe/London')).toBe('1:30 AM');
    expect(formatInstantIn(second, 'Europe/London')).toBe('1:30 AM');
    expect(dayKeyIn('Europe/London', first)).toBe('2027-10-31');
    expect(dayKeyIn('Europe/London', second)).toBe('2027-10-31');
  });

  it('the civil day rolls at LOCAL midnight even when the offset changed that day (London 2027-03-28 → BST)', () => {
    expect(dayKeyIn('Europe/London', utc(2027, 3, 28, 22, 59))).toBe('2027-03-28'); // 23:59 BST
    expect(dayKeyIn('Europe/London', utc(2027, 3, 28, 23, 0))).toBe('2027-03-29'); // 00:00 BST
  });

  it('New York spring-forward 2027-03-14: 06:59Z → 1:59 AM EST, 07:00Z → 3:00 AM EDT', () => {
    expect(formatInstantIn(utc(2027, 3, 14, 6, 59), 'America/New_York')).toBe('1:59 AM');
    expect(formatInstantIn(utc(2027, 3, 14, 7, 0), 'America/New_York')).toBe('3:00 AM');
    expect(dayKeyIn('America/New_York', utc(2027, 3, 15, 3, 30))).toBe('2027-03-14'); // 23:30 EDT
    expect(dayKeyIn('America/New_York', utc(2027, 3, 15, 4, 0))).toBe('2027-03-15');
  });

  it('southern hemisphere: Sydney fall-back 2027-04-04 (AEDT → AEST)', () => {
    expect(formatInstantIn(utc(2027, 4, 3, 15, 30), 'Australia/Sydney')).toBe('2:30 AM'); // 02:30 AEDT (first)
    expect(formatInstantIn(utc(2027, 4, 3, 16, 30), 'Australia/Sydney')).toBe('2:30 AM'); // 02:30 AEST (second)
    expect(dayKeyIn('Australia/Sydney', utc(2027, 4, 3, 12, 59))).toBe('2027-04-03'); // 23:59 AEDT (UTC+11)
    expect(dayKeyIn('Australia/Sydney', utc(2027, 4, 3, 13, 0))).toBe('2027-04-04'); // 00:00 AEDT
  });
});

describe('falls back to device-local behaviour', () => {
  const samples = Array.from({ length: 24 * 4 }, (_, i) => utc(2026, 11, 19, 0, 0) + i * 15 * 60_000 + 7 * 60_000);

  /** What PrayerTimesService.formatInstant always produced: local getters → "h:mm AM/PM". */
  const legacy = (ms: number) => {
    const d = new Date(ms);
    const h = d.getHours();
    return `${h % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
  };

  it('no zone → exactly the legacy device-local text', () => {
    for (const ms of samples) {
      expect(formatInstantIn(ms)).toBe(legacy(ms));
      expect(formatInstantIn(ms, undefined)).toBe(legacy(ms));
      expect(formatInstantIn(ms, null)).toBe(legacy(ms));
      expect(PrayerTimesService.formatInstant(ms)).toBe(legacy(ms));
    }
  });

  it('the device zone itself → the same text as no zone', () => {
    const z = deviceZone();
    if (!z) return;
    for (const ms of samples) {
      expect(formatInstantIn(ms, z)).toBe(legacy(ms));
      expect(PrayerTimesService.formatInstant(ms, z)).toBe(legacy(ms));
    }
  });

  it.each([['Mars/Phobos'], ['UTC+5'], [''], ['   ']])('an unusable zone (%p) → device-local text, local day, no throw', (bad) => {
    for (const ms of samples) {
      expect(formatInstantIn(ms, bad)).toBe(legacy(ms));
      expect(PrayerTimesService.formatInstant(ms, bad)).toBe(legacy(ms));
      const d = new Date(ms);
      expect(ymd(civilDateIn(bad, ms))).toEqual([d.getFullYear(), d.getMonth() + 1, d.getDate()]);
      expect(dayKeyIn(bad, ms)).toBe(
        `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
      );
    }
  });

  it('a zone that differs from the device zone really changes the text (so the tests above are not vacuous)', () => {
    const ms = utc(2026, 11, 19, 20, 0);
    const texts = new Set(['Asia/Karachi', 'Europe/London', 'America/New_York', 'Pacific/Auckland'].map((z) => formatInstantIn(ms, z)));
    expect(texts.size).toBe(4);
  });
});

describe('PrayerTimesService / engine use the location zone, not the device zone', () => {
  const karachi = { lat: 24.8607, lng: 67.0011 };
  const tz = 'Asia/Karachi';
  const settings = resolveSettings(karachi);
  const nov20 = computeDay(karachi, new Date(2026, 10, 20), settings); // civil 20 Nov
  const nov19 = computeDay(karachi, new Date(2026, 10, 19), settings);

  it('nextPrayerAfter: just before Karachi Fajr on the 20th, "today" is the 20th in Karachi', () => {
    const now = new Date(nov20.fajr.getTime() - 10 * 60_000);
    const n = nextPrayerAfter(karachi, settings, now, tz);
    expect(n.key).toBe('fajr');
    expect(n.isTomorrow).toBe(false);
    expect(n.time.getTime()).toBe(nov20.fajr.getTime());
  });

  it('nextPrayerAfter: after Karachi Isha on the 19th it rolls to the 20th\'s Fajr', () => {
    const now = new Date(nov19.isha.getTime() + 60_000);
    const n = nextPrayerAfter(karachi, settings, now, tz);
    expect(n.key).toBe('fajr');
    expect(n.isTomorrow).toBe(true);
    expect(n.time.getTime()).toBe(nov20.fajr.getTime());
  });

  it('nextPrayerAfter: between Dhuhr and Asr → Asr, whatever the machine zone', () => {
    const now = new Date(nov19.dhuhr.getTime() + 60_000);
    expect(nextPrayerAfter(karachi, settings, now, tz).key).toBe('asr');
  });

  it('nextPrayerAfter without a zone behaves exactly as before (device day)', () => {
    const now = new Date(nov19.dhuhr.getTime() + 60_000);
    const a = nextPrayerAfter(karachi, settings, now);
    const b = nextPrayerAfter(karachi, settings, now, undefined);
    expect(a).toEqual(b);
  });

  it('computeFor picks the civil day in the location zone and formats the clock there', () => {
    // 20:00 UTC on 19 Nov is 01:00 on the 20th in Karachi.
    const instant = new Date(utc(2026, 11, 19, 20, 0));
    const data = PrayerTimesService.computeFor(karachi, instant, { tz, prefs: { highLatRule: 'auto' } });
    expect(data.date).toBe('20 Nov 2026');
    expect(data.Fajr).toBe(formatInstantIn(nov20.fajr.getTime(), tz, { hour12: false }));
    expect(data.ts.fajr).toBe(nov20.fajr.getTime());
    expect(data.ts.maghrib).toBe(nov20.maghrib.getTime());
    // …and the same instant seen from London is still the 19th, in London clock text.
    const london = { lat: 51.5072, lng: -0.1276 };
    const l = PrayerTimesService.computeFor(london, instant, { tz: 'Europe/London' });
    expect(l.date).toBe('19 Nov 2026');
    expect(l.Fajr).toBe(formatInstantIn(l.ts.fajr, 'Europe/London', { hour12: false }));
  });

  it('computeFor clock strings agree with formatInstant for the same zone', () => {
    const data = PrayerTimesService.computeFor(karachi, new Date(utc(2026, 11, 19, 6, 0)), { tz });
    for (const k of ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'] as const) {
      const pretty = PrayerTimesService.formatInstant(data.ts[k], tz);
      expect(PrayerTimesService.formatTime(data[(k[0].toUpperCase() + k.slice(1)) as 'Fajr']).replace(/^0/, '')).toBe(pretty);
    }
  });

  it('an unusable zone in computeFor degrades to device-local, like no zone at all', () => {
    const instant = new Date(utc(2026, 11, 19, 6, 0));
    const withBad = PrayerTimesService.computeFor(karachi, instant, { tz: 'Mars/Phobos' });
    const without = PrayerTimesService.computeFor(karachi, instant);
    expect(withBad).toEqual(without);
  });
});

// ──────────────────────────────────────────────────────────────────────────
// QA-07: the day-rollover timer waits for midnight in the LOCATION's zone.
// Explicit zones only (machine-zone independent); the fallbacks are compared with an
// independent device-local calculation.
// ──────────────────────────────────────────────────────────────────────────
describe('msUntilNextMidnightIn', () => {
  const H = 3_600_000;
  const MIN = 60_000;
  const SEC = 1000; // the 2 s margin after midnight
  const at = (iso: string) => new Date(iso);

  it('fixed-offset zones: Karachi (+5), Kolkata (+5:30), Kathmandu (+5:45), Kiritimati (+14), Pago Pago (−11)', () => {
    expect(msUntilNextMidnightIn('Asia/Karachi', at('2027-03-20T10:00:00Z'))).toBe(9 * H + 2 * SEC); // 15:00 → 24:00
    expect(msUntilNextMidnightIn('Asia/Kolkata', at('2027-03-20T10:00:00Z'))).toBe(8.5 * H + 2 * SEC); // 15:30
    expect(msUntilNextMidnightIn('Asia/Kathmandu', at('2027-03-20T10:00:00Z'))).toBe(8 * H + 15 * MIN + 2 * SEC); // 15:45
    expect(msUntilNextMidnightIn('Pacific/Kiritimati', at('2027-03-20T12:00:00Z'))).toBe(22 * H + 2 * SEC); // 02:00
    expect(msUntilNextMidnightIn('Pacific/Pago_Pago', at('2027-03-20T12:00:00Z'))).toBe(23 * H + 2 * SEC); // 01:00
  });

  it('the same instant is a different distance from midnight in different zones — the QA-07 case', () => {
    const now = at('2027-03-20T19:30:00Z'); // 00:30 on the 21st in Karachi
    const karachi = msUntilNextMidnightIn('Asia/Karachi', now);
    const la = msUntilNextMidnightIn('America/Los_Angeles', now); // PDT starts 14 Mar 2027 → UTC−7: 12:30 → 11.5 h
    const auckland = msUntilNextMidnightIn('Pacific/Auckland', now); // NZDT +13: 08:30 on the 21st → 15.5 h
    expect(karachi).toBe(23.5 * H + 2 * SEC);
    expect(la).toBe(11.5 * H + 2 * SEC);
    expect(auckland).toBe(15.5 * H + 2 * SEC);
  });

  it('exactly at midnight the next one is a full day away; 1 ms before it is 2.001 s away', () => {
    expect(msUntilNextMidnightIn('Asia/Karachi', at('2027-03-20T19:00:00.000Z'))).toBe(24 * H + 2 * SEC);
    expect(msUntilNextMidnightIn('Asia/Karachi', at('2027-03-20T18:59:59.999Z'))).toBe(1 + 2 * SEC);
  });

  describe('across a DST change (a day is 23 or 25 hours long)', () => {
    it('London spring forward, Sun 28 Mar 2027 (01:00 GMT → 02:00 BST): a 23-hour day', () => {
      expect(msUntilNextMidnightIn('Europe/London', at('2027-03-28T00:00:00Z'))).toBe(23 * H + 2 * SEC); // from 00:00 GMT
      // before the jump, "24 h − time of day" would say 23.5 h; the real answer is an hour less
      expect(msUntilNextMidnightIn('Europe/London', at('2027-03-28T00:30:00Z'))).toBe(22.5 * H + 2 * SEC);
      // after the jump it is plain again: 11:00 BST → 13 h
      expect(msUntilNextMidnightIn('Europe/London', at('2027-03-28T10:00:00Z'))).toBe(13 * H + 2 * SEC);
    });

    it('London fall back, Sun 31 Oct 2027 (02:00 BST → 01:00 GMT): a 25-hour day', () => {
      expect(msUntilNextMidnightIn('Europe/London', at('2027-10-30T23:00:00Z'))).toBe(25 * H + 2 * SEC); // 00:00 BST on the 31st
      // 01:30 BST: naive "24 h − 1.5 h" = 22.5 h; the day is an hour longer
      expect(msUntilNextMidnightIn('Europe/London', at('2027-10-31T00:30:00Z'))).toBe(23.5 * H + 2 * SEC);
      // the day before is an ordinary 24 h day, ending at 23:00Z (BST still)
      expect(msUntilNextMidnightIn('Europe/London', at('2027-10-30T12:00:00Z'))).toBe(11 * H + 2 * SEC);
    });

    it('Sydney (southern hemisphere): DST ends Sun 4 Apr 2027 → 25 h; starts Sun 3 Oct 2027 → 23 h', () => {
      expect(msUntilNextMidnightIn('Australia/Sydney', at('2027-04-03T13:00:00Z'))).toBe(25 * H + 2 * SEC); // 00:00 AEDT on the 4th
      expect(msUntilNextMidnightIn('Australia/Sydney', at('2027-10-02T14:00:00Z'))).toBe(23 * H + 2 * SEC); // 00:00 AEST on the 3rd
    });

    it('Auckland: DST starts Sun 26 Sep 2027 → a 23-hour day', () => {
      expect(msUntilNextMidnightIn('Pacific/Auckland', at('2027-09-25T12:00:00Z'))).toBe(23 * H + 2 * SEC); // 00:00 NZST on the 26th
    });

    it('America/New_York: DST starts Sun 14 Mar 2027 → 23 h; ends Sun 7 Nov 2027 → 25 h', () => {
      expect(msUntilNextMidnightIn('America/New_York', at('2027-03-14T05:00:00Z'))).toBe(23 * H + 2 * SEC); // 00:00 EST
      expect(msUntilNextMidnightIn('America/New_York', at('2027-11-07T04:00:00Z'))).toBe(25 * H + 2 * SEC); // 00:00 EDT
    });

    it('Lord Howe (a 30-minute DST step) still lands on a midnight', () => {
      const now = at('2027-04-02T20:00:00Z');
      const r = msUntilNextMidnightIn('Australia/Lord_Howe', now);
      const m = now.getTime() + r - 2 * SEC;
      expect(formatInstantIn(m, 'Australia/Lord_Howe', { hour12: false })).toBe('00:00');
    });
  });

  describe('property: the answer is the first instant of the next civil day, +2 s', () => {
    const zones = [
      'UTC', 'Asia/Karachi', 'Asia/Kolkata', 'Asia/Kathmandu', 'Europe/London', 'Europe/Oslo', 'America/New_York',
      'America/Los_Angeles', 'Australia/Sydney', 'Australia/Lord_Howe', 'Pacific/Auckland', 'Pacific/Kiritimati',
      'Pacific/Pago_Pago', 'Africa/Cairo',
    ].filter(isValidZone);

    it.each(zones)('%s: 400 instants across 2027', (zone) => {
      let seed = 12345;
      const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
      const start = utc(2027, 1, 1);
      const span = 365 * 24 * H;
      for (let i = 0; i < 400; i++) {
        const now = start + Math.floor(rnd() * span);
        const r = msUntilNextMidnightIn(zone, now);
        expect(Number.isFinite(r)).toBe(true);
        expect(r).toBeGreaterThan(2 * SEC);
        expect(r).toBeLessThanOrEqual(25 * H + 2 * SEC);
        const mid = now + r - 2 * SEC; // the instant the new day starts
        // the minute before is still today's date; the instant itself is the next one
        expect(dayKeyIn(zone, mid - MIN)).toBe(dayKeyIn(zone, now));
        expect(dayKeyIn(zone, mid) > dayKeyIn(zone, now)).toBe(true);
        // …and it IS midnight (01:00 only where a DST jump skips 00:00 itself)
        expect(['00:00', '01:00']).toContain(formatInstantIn(mid, zone, { hour12: false }));
      }
    });
  });

  describe('falls back to the device midnight (the old behaviour)', () => {
    const deviceLocal = (now: Date) => {
      const m = new Date(now);
      m.setHours(24, 0, 2, 0);
      return m.getTime() - now.getTime();
    };
    const now = at('2027-06-15T08:20:30.250Z');

    it.each([[undefined], [null], ['']])('no zone (%p)', (tz) => {
      expect(msUntilNextMidnightIn(tz as any, now)).toBe(deviceLocal(now));
    });

    it('an unusable zone', () => {
      expect(msUntilNextMidnightIn('Mars/Phobos', now)).toBe(deviceLocal(now));
    });

    it("the device's own zone", () => {
      const z = deviceZone();
      if (z) expect(msUntilNextMidnightIn(z, now)).toBe(deviceLocal(now));
    });

    it('a non-finite `now` yields a safe one-hour retry, never a 0 ms (spinning) timer', () => {
      expect(msUntilNextMidnightIn('Asia/Karachi', new Date(NaN))).toBe(H);
      expect(msUntilNextMidnightIn(undefined, NaN)).toBe(H);
    });
  });

  it('accepts a number as well as a Date', () => {
    const now = utc(2027, 3, 20, 10, 0);
    expect(msUntilNextMidnightIn('Asia/Karachi', now)).toBe(msUntilNextMidnightIn('Asia/Karachi', new Date(now)));
  });
});

describe('the hook arms its day-rollover timer in the location zone (source tripwire — the hook cannot run under node jest)', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'lib', 'usePrayerTimes.ts'), 'utf8') as string;
  it('uses msUntilNextMidnightIn(tz, …) and re-arms when tz changes; no setHours(24…) left in the hook', () => {
    expect(src).toMatch(/msUntilNextMidnightIn\(tz, new Date\(\)\)/);
    expect(src).toMatch(/\}, \[reload, tz\]\);/);
    expect(src).not.toMatch(/setHours\(24/);
  });
});
