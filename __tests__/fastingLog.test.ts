/** The private fasting & qada log (lib/fastingLog.ts): model, qada maths and the Hijri helpers. */

import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  canLogExtraFast,
  countInMonth,
  dayKey,
  dayPick,
  MAX_OWED_BEFORE,
  setOwedBefore,
  toggleFast,
  defaultRamadanYear,
  emptyLog,
  nextMonThuFast,
  ramadanCells,
  FASTING_LOG_KEY,
  FastingStore,
  getDay,
  hijriMonthDays,
  isNoFastDay,
  isRamadanDay,
  logMakeUp,
  madeUpCount,
  menstruationKeys,
  missedCount,
  nextHijriDate,
  nextMonThu,
  parseFastingLog,
  qadaOutstanding,
  ramadanDays,
  setDay,
  shawwalCount,
  voluntaryCount,
  voluntaryKindOf,
} from '../lib/fastingLog';
import { gregorianToHijri, gregorianToHijriAdjusted } from '../lib/hijri';

describe('parseFastingLog', () => {
  it('is empty for nothing or junk, and drops bad entries', () => {
    expect(parseFastingLog(null)).toEqual(emptyLog());
    expect(parseFastingLog('{oops')).toEqual(emptyLog());
    const log = parseFastingLog(
      JSON.stringify({
        days: {
          '2026-03-01': { kind: 'missed', reason: 'travel' },
          '2026-03-02': { kind: 'missed', reason: 'gone fishing' },
          '2026-03-03': { kind: 'eaten' },
          'not-a-date': { kind: 'makeup' },
          '2026-04-10': { kind: 'makeup' },
        },
        shawwalReminder: true,
      }),
    );
    expect(log.days).toEqual({
      '2026-03-01': { kind: 'missed', reason: 'travel' },
      '2026-03-02': { kind: 'missed', reason: 'other' },
      '2026-04-10': { kind: 'makeup' },
    });
    expect(log.shawwalReminder).toBe(true);
  });
});

describe('qada maths', () => {
  it('missed − made up, never below zero; setting null returns a day to the default', () => {
    let log = emptyLog();
    log = setDay(log, '2026-02-20', { kind: 'missed', reason: 'travel' });
    log = setDay(log, '2026-02-21', { kind: 'missed', reason: 'menstruation' });
    log = setDay(log, '2026-02-22', { kind: 'missed', reason: 'health' });
    expect(qadaOutstanding(log)).toBe(3);
    log = logMakeUp(log, '2026-04-06');
    expect([missedCount(log), madeUpCount(log), qadaOutstanding(log)]).toEqual([3, 1, 2]);
    log = setDay(log, '2026-02-22', null); // "actually I fasted"
    expect(getDay(log, '2026-02-22')).toBeNull();
    expect(qadaOutstanding(log)).toBe(1);
    log = logMakeUp(logMakeUp(log, '2026-04-07'), '2026-04-08');
    expect(qadaOutstanding(log)).toBe(0); // three made up for two missed: not negative
    expect([...menstruationKeys(log)]).toEqual(['2026-02-21']);
  });

  it('setDay is pure', () => {
    const a = emptyLog();
    const b = setDay(a, '2026-02-20', { kind: 'voluntary' });
    expect(a.days).toEqual({});
    expect(b).not.toBe(a);
  });
});

describe('Ramadan and the voluntary days', () => {
  it('Ramadan 1447 is 29 or 30 consecutive days starting mid-February 2026', () => {
    const days = ramadanDays(1447);
    expect([29, 30]).toContain(days.length);
    expect(days[0].hijriDay).toBe(1);
    expect(days[0].key >= '2026-02-15' && days[0].key <= '2026-02-21').toBe(true);
    for (let i = 1; i < days.length; i++) {
      expect(days[i].hijriDay).toBe(i + 1);
      const gap = (days[i].date.getTime() - days[i - 1].date.getTime()) / 86_400_000;
      expect(Math.round(gap)).toBe(1);
    }
    for (const d of days) expect(gregorianToHijri(d.date)).toMatchObject({ year: 1447, month: 9 });
  });

  it('the sighting adjustment moves Ramadan by a day', () => {
    const calc = ramadanDays(1447, 0);
    const ahead = ramadanDays(1447, 1); // month began a day earlier locally
    const behind = ramadanDays(1447, -1);
    const shift = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);
    expect(shift(calc[0].key, ahead[0].key)).toBe(-1);
    expect(shift(calc[0].key, behind[0].key)).toBe(1);
  });

  it('Ramadan 1448 falls in February–March 2027', () => {
    const days = ramadanDays(1448);
    expect(days[0].key.startsWith('2027-02') || days[0].key.startsWith('2027-03')).toBe(true);
  });

  it('nextHijriDate finds 2 Shawwal (the day after Eid) and Ashura', () => {
    const from = new Date(2026, 11, 27);
    const shawwal2 = nextHijriDate(from, 10, 2)!;
    expect(gregorianToHijri(shawwal2)).toMatchObject({ month: 10, day: 2, year: 1448 });
    const ashura = nextHijriDate(from, 1, 10)!;
    expect(gregorianToHijri(ashura)).toMatchObject({ month: 1, day: 10 });
    expect(ashura > from).toBe(true);
    // A date that is already the target is returned as is.
    expect(dayKey(nextHijriDate(shawwal2, 10, 2)!)).toBe(dayKey(shawwal2));
  });

  it('nextHijriDate lands on the same day as walking there one day at a time', () => {
    // The plain walk it replaced: the reference.
    const walk = (from: Date, month: number, day: number, offset: number, maxDays = 400) => {
      const start = new Date(from.getFullYear(), from.getMonth(), from.getDate(), 12);
      for (let i = 0; i <= maxDays; i++) {
        const d = new Date(start);
        d.setDate(d.getDate() + i);
        const h = gregorianToHijriAdjusted(d, offset);
        if (h.month === month && h.day === day) return dayKey(d);
      }
      return null;
    };
    const key = (d: Date | null) => (d ? dayKey(d) : null);
    // 2 Shawwal, Ashura (9, 10), 1 Ramadan, Eids, a mid-month day, and 30ths some months lack.
    const targets: [number, number][] = [[10, 2], [1, 9], [1, 10], [9, 1], [10, 1], [12, 10], [7, 27], [9, 30], [2, 30], [12, 30]];
    for (let i = 0; i < 1200; i += 6) {
      const from = new Date(2025, 0, 1 + i, 9);
      for (const offset of [-1, 0, 1]) {
        for (const [m, d] of targets) expect(key(nextHijriDate(from, m, d, offset))).toBe(walk(from, m, d, offset));
      }
    }
    // A short horizon still means "none within it".
    const from = new Date(2026, 11, 28);
    expect(nextHijriDate(from, 1, 9, 0, 30)).toBeNull();
    expect(key(nextHijriDate(from, 1, 9, 0, 300))).toBe(walk(from, 1, 9, 0, 300));
  });

  it('nextHijriDate converts a handful of days, not the months up to the date', () => {
    const formatToParts = jest.spyOn(Intl.DateTimeFormat.prototype, 'formatToParts');
    try {
      jest.isolateModules(() => {
        const fresh = require('../lib/fastingLog'); // with an empty conversion cache
        formatToParts.mockClear();
        // From late Rajab, 9 Muharram is about 170 days on.
        expect(fresh.nextHijriDate(new Date(2026, 11, 28), 1, 9)).not.toBeNull();
      });
      expect(formatToParts.mock.calls.length).toBeLessThanOrEqual(16);
    } finally {
      formatToParts.mockRestore();
    }
  });

  it('voluntaryKindOf: never on Eid, Tashreeq or in Ramadan; 2 Shawwal on; Ashura; Mondays and Thursdays', () => {
    const eid = nextHijriDate(new Date(2026, 11, 27), 10, 1)!;
    expect(gregorianToHijriAdjusted(eid).day).toBe(1);
    expect(isNoFastDay(eid)).toBe(true);
    // Every day of both Eids and Tashreeq is "no fast", even when it is a Monday or Thursday.
    const adha = nextHijriDate(new Date(2026, 11, 27), 12, 10)!;
    for (let i = 0; i < 4; i++) {
      const d = new Date(adha);
      d.setDate(d.getDate() + i);
      expect(isNoFastDay(d)).toBe(true);
      expect(voluntaryKindOf(d)).toBeNull();
    }
    expect(isNoFastDay(new Date(adha.getFullYear(), adha.getMonth(), adha.getDate() - 1, 12))).toBe(false); // Arafah
    for (const d of ramadanDays(1448)) {
      expect(isRamadanDay(d.date)).toBe(true);
      expect(voluntaryKindOf(d.date)).toBeNull(); // Mondays included
    }
    // A Monday or Thursday that is Eid: still not a fast. Scan a few decades of Shawwal for one.
    let found = 0;
    for (let y = 1448; y < 1480 && found < 2; y++) {
      const e = hijriMonthDays(y, 10)[0].date;
      if (e.getDay() === 1 || e.getDay() === 4) {
        expect(voluntaryKindOf(e)).toBeNull();
        found++;
      }
    }
    expect(found).toBeGreaterThan(0);
    expect(voluntaryKindOf(nextHijriDate(eid, 10, 2)!)).toBe('shawwal');
    expect(voluntaryKindOf(nextHijriDate(new Date(2026, 11, 27), 1, 10)!)).toBe('ashura');
    expect(voluntaryKindOf(new Date(2026, 11, 28, 12))).toBe('monthu'); // Monday, Rajab
    expect(voluntaryKindOf(new Date(2026, 11, 29, 12))).toBeNull(); // Tuesday, Rajab
  });

  it('nextMonThu', () => {
    expect(nextMonThu(new Date(2026, 11, 27)).getDay()).toBe(1); // Sunday → Monday
    expect(dayKey(nextMonThu(new Date(2026, 11, 31)))).toBe('2026-12-31'); // a Thursday is itself
  });

  it('counts the six of Shawwal and the year\'s voluntary fasts', () => {
    const s2 = nextHijriDate(new Date(2026, 11, 27), 10, 2)!;
    let log = emptyLog();
    for (let i = 0; i < 4; i++) {
      const d = new Date(s2);
      d.setDate(d.getDate() + i * 2);
      log = setDay(log, dayKey(d), { kind: 'voluntary' });
    }
    log = setDay(log, '2026-12-28', { kind: 'voluntary' }); // a Monday in Rajab 1448
    expect(shawwalCount(log, 1448)).toBe(4);
    expect(voluntaryCount(log, 1448)).toBe(5);
    expect(shawwalCount(log, 1447)).toBe(0);
  });
});

describe('the screen\'s helpers', () => {
  it('defaultRamadanYear: this year once Ramadan has begun, else last year', () => {
    const r1447 = ramadanDays(1447);
    const dayBefore = new Date(r1447[0].date);
    dayBefore.setDate(dayBefore.getDate() - 1);
    expect(defaultRamadanYear(dayBefore)).toBe(1446);
    expect(defaultRamadanYear(r1447[0].date)).toBe(1447);
    expect(defaultRamadanYear(new Date(2026, 11, 28))).toBe(1447); // Rajab 1448
  });

  it('ramadanCells: past / today / future, and the reason of a missed day', () => {
    const days = ramadanDays(1447);
    const todayKey = days[10].key;
    const log = setDay(emptyLog(), days[3].key, { kind: 'missed', reason: 'travel' });
    const cells = ramadanCells(log, 1447, todayKey);
    expect(cells).toHaveLength(days.length);
    expect(cells[3].missed).toBe('travel');
    expect(cells[4].missed).toBeNull();
    expect([cells[9].when, cells[10].when, cells[11].when]).toEqual(['past', 'today', 'future']);
  });

  it('canLogExtraFast and nextMonThuFast skip Ramadan and the Eids', () => {
    const r = ramadanDays(1448);
    expect(canLogExtraFast(r[5].date)).toBe(false);
    const eid = nextHijriDate(new Date(2026, 11, 28), 10, 1)!;
    expect(canLogExtraFast(eid)).toBe(false);
    expect(canLogExtraFast(new Date(2026, 11, 28, 12))).toBe(true);
    // From the start of Ramadan, the next Mon/Thu fast is after Eid.
    const next = nextMonThuFast(r[0].date);
    expect(next > r[r.length - 1].date).toBe(true);
    expect([1, 4]).toContain(next.getDay());
    expect(canLogExtraFast(next)).toBe(true);
    expect(dayKey(nextMonThuFast(new Date(2026, 11, 28)))).toBe('2026-12-28'); // an ordinary Monday
  });
});

describe('fasts owed from earlier years', () => {
  it('count towards what is owed, and are clamped to a whole number', () => {
    let log = setOwedBefore(emptyLog(), 12);
    log = setDay(log, '2026-02-22', { kind: 'missed', reason: 'travel' });
    log = logMakeUp(log, '2026-04-09');
    expect(qadaOutstanding(log)).toBe(12); // 12 + 1 missed − 1 made up
    expect(setOwedBefore(log, -4).owedBefore).toBe(0);
    expect(setOwedBefore(log, 2.7).owedBefore).toBe(2);
    expect(setOwedBefore(log, 5000).owedBefore).toBe(MAX_OWED_BEFORE);
    expect(setOwedBefore(log, NaN).owedBefore).toBe(0);
  });

  it('a log saved before this field existed loads with 0', () => {
    const old = JSON.stringify({ v: 1, days: { '2026-04-09': { kind: 'makeup' } }, shawwalReminder: false });
    expect(parseFastingLog(old).owedBefore).toBe(0);
    expect(parseFastingLog(JSON.stringify({ days: {}, owedBefore: '7' })).owedBefore).toBe(7);
    expect(parseFastingLog(JSON.stringify({ days: {}, owedBefore: 'lots' })).owedBefore).toBe(0);
  });
});

describe('add on another day (the day calendar)', () => {
  const today = '2026-12-28';

  it('a past ordinary day toggles on and off; the count follows', () => {
    let log = emptyLog();
    expect(dayPick(log, '2026-12-21', 'voluntary', today)).toBe('off');
    log = toggleFast(log, '2026-12-21', 'voluntary', today);
    log = toggleFast(log, '2026-12-24', 'voluntary', today);
    expect(dayPick(log, '2026-12-21', 'voluntary', today)).toBe('on');
    expect(countInMonth(log, 'voluntary', 2026, 12)).toBe(2);
    log = toggleFast(log, '2026-12-21', 'voluntary', today);
    expect(getDay(log, '2026-12-21')).toBeNull();
    expect(countInMonth(log, 'voluntary', 2026, 12)).toBe(1);
    expect(countInMonth(log, 'makeup', 2026, 12)).toBe(0);
  });

  it('today counts; the future, Ramadan and Eid do not', () => {
    const log = emptyLog();
    expect(dayPick(log, today, 'makeup', today)).toBe('off');
    expect(dayPick(log, '2026-12-29', 'makeup', today)).toBe('blocked');
    const r = ramadanDays(1447);
    expect(dayPick(log, r[3].key, 'makeup', today)).toBe('blocked');
    expect(dayPick(log, r[3].key, 'voluntary', today)).toBe('blocked');
    const eid = dayKey(nextHijriDate(r[r.length - 1].date, 10, 1)!);
    expect(dayPick(log, eid, 'voluntary', today)).toBe('blocked');
    expect(toggleFast(log, eid, 'voluntary', today)).toBe(log); // untouched
  });

  it('one fast a day: a day holding the other kind is left alone', () => {
    let log = toggleFast(emptyLog(), '2026-12-21', 'makeup', today);
    expect(dayPick(log, '2026-12-21', 'voluntary', today)).toBe('other');
    const after = toggleFast(log, '2026-12-21', 'voluntary', today);
    expect(after).toBe(log);
    expect(getDay(log, '2026-12-21')).toEqual({ kind: 'makeup' });
    // A make-up logged in the calendar is made up like any other.
    log = setDay(log, '2026-02-22', { kind: 'missed', reason: 'health' });
    expect(qadaOutstanding(log)).toBe(0);
  });
});

describe('FastingStore', () => {
  it('round-trips under the private key only', async () => {
    await AsyncStorage.clear();
    const log = setDay(emptyLog(), '2026-02-20', { kind: 'missed', reason: 'pregnancy' });
    await FastingStore.save(log);
    expect(await AsyncStorage.getAllKeys()).toEqual([FASTING_LOG_KEY]);
    expect(await FastingStore.load()).toEqual(log);
  });
});
