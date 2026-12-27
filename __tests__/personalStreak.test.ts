/**
 * The Salah Tracker's personal streak (lib/salah/personalStreak.ts) and the pause
 * (lib/streakPause.ts). The extraction must be behaviour-identical: the old in-screen calcStreak is
 * copied here verbatim and compared on many random histories.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { countPrayed, localKey, personalStreak } from '../lib/salah/personalStreak';
import {
  activePause,
  addDaysKey,
  endPause,
  PAUSE_MAX_DAYS,
  isPaused,
  loadPauseChecker,
  parsePauses,
  setPause,
  startPause,
  STREAK_PAUSE_KEY,
  StreakPauseStore,
} from '../lib/streakPause';
import { FASTING_LOG_KEY, FastingStore, emptyLog, setDay } from '../lib/fastingLog';

type Mark = 'none' | 'prayed' | 'jamaah' | 'qasr' | 'missed';
type Day = { fajr: Mark; zuhr: Mark; asr: Mark; maghrib: Mark; isha: Mark };

// ── The pre-extraction code from app/tools/salah-tracker.tsx, verbatim ──
const dk = (y: number, m: number, d: number) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const countDone = (d: Day) => Object.values(d).filter((v) => v === 'prayed' || v === 'jamaah' || v === 'qasr').length;
function legacyCalcStreak(cache: Record<string, Day>, today: Date): number {
  let totalPrayers = 0;
  const d = new Date(today);
  for (let i = 0; i < 365; i++) {
    const k = dk(d.getFullYear(), d.getMonth(), d.getDate());
    const data = cache[k];
    const prayed = data ? countDone(data) : 0;
    if (prayed > 0) {
      totalPrayers += prayed;
      d.setDate(d.getDate() - 1);
    } else if (i === 0) {
      d.setDate(d.getDate() - 1);
    } else {
      break;
    }
  }
  return totalPrayers;
}

const MARKS: Mark[] = ['none', 'prayed', 'jamaah', 'qasr', 'missed'];
function rng(seed: number) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
function randomHistory(today: Date, days: number, r: () => number, gapChance: number): Record<string, Day> {
  const out: Record<string, Day> = {};
  const d = new Date(today);
  for (let i = 0; i < days; i++) {
    if (r() > gapChance) {
      const pick = () => MARKS[Math.floor(r() * MARKS.length)];
      out[localKey(d)] = { fajr: pick(), zuhr: pick(), asr: pick(), maghrib: pick(), isha: pick() };
    }
    d.setDate(d.getDate() - 1);
  }
  return out;
}
const day = (n: number): Day => {
  const ks: (keyof Day)[] = ['fajr', 'zuhr', 'asr', 'maghrib', 'isha'];
  const o = { fajr: 'none', zuhr: 'none', asr: 'none', maghrib: 'none', isha: 'none' } as Day;
  ks.slice(0, n).forEach((k) => (o[k] = 'prayed'));
  return o;
};

describe('personalStreak — identical to the old calcStreak without a pause', () => {
  it('matches on 400 random histories, across month and year ends', () => {
    const r = rng(42);
    for (let i = 0; i < 400; i++) {
      const today = new Date(2026, Math.floor(r() * 12), 1 + Math.floor(r() * 28), 9 + Math.floor(r() * 12));
      const hist = randomHistory(today, 60, r, [0.02, 0.1, 0.3][i % 3]);
      expect(personalStreak(hist, today)).toBe(legacyCalcStreak(hist, today));
    }
  });

  it('counts prayed, jamaah and qasr; not missed or none', () => {
    expect(countPrayed({ fajr: 'prayed', zuhr: 'jamaah', asr: 'qasr', maghrib: 'missed', isha: 'none' })).toBe(3);
    expect(countPrayed(undefined)).toBe(0);
  });
});

describe('personalStreak — the pause', () => {
  const today = new Date(2026, 11, 27, 14);
  const key = (back: number) => {
    const d = new Date(today);
    d.setDate(d.getDate() - back);
    return localKey(d);
  };

  it('a paused gap neither breaks the streak nor adds to it', () => {
    // Prayed 5/day for 3 days, then 6 empty paused days, then 5/day for 4 more days.
    const hist: Record<string, Day> = {};
    for (const b of [1, 2, 3]) hist[key(b)] = day(5);
    for (const b of [10, 11, 12, 13]) hist[key(b)] = day(5);
    const paused = new Set([4, 5, 6, 7, 8, 9].map(key));
    expect(personalStreak(hist, today)).toBe(15); // without the pause: broken at day 4
    expect(personalStreak(hist, today, (k) => paused.has(k))).toBe(35);
  });

  it('a pause that is still on (today and back) keeps the streak waiting', () => {
    const hist: Record<string, Day> = { [key(3)]: day(5), [key(4)]: day(4) };
    const paused = new Set([key(0), key(1), key(2)]);
    expect(personalStreak(hist, today, (k) => paused.has(k))).toBe(9);
  });

  it('prayers marked on a paused day still count', () => {
    const hist: Record<string, Day> = { [key(1)]: day(2), [key(2)]: day(5) };
    expect(personalStreak(hist, today, (k) => k === key(1))).toBe(7);
  });

  it('a day that is NOT paused still breaks it', () => {
    const hist: Record<string, Day> = { [key(1)]: day(5), [key(3)]: day(5) };
    expect(personalStreak(hist, today, (k) => k === key(5))).toBe(5);
  });
});

describe('streakPause ranges', () => {
  it('parses defensively', () => {
    expect(parsePauses('nope')).toEqual([]);
    expect(parsePauses(JSON.stringify([{ from: '2026-12-01', to: null }, { from: 'x', to: null }, { from: '2026-12-05', to: '2026-12-01' }]))).toEqual([
      { from: '2026-12-01', to: null },
    ]);
  });

  it('start, check, end', () => {
    let r = startPause([], '2026-12-20');
    expect(activePause(r, '2026-12-20')).toEqual({ from: '2026-12-20', to: null });
    expect(startPause(r, '2026-12-22')).toEqual(r); // already on
    expect(isPaused(r, '2026-12-19')).toBe(false);
    expect(isPaused(r, '2026-12-25')).toBe(true);
    r = endPause(r, '2026-12-26');
    expect(activePause(r, '2026-12-26')).toBeNull();
    expect(isPaused(r, '2026-12-26')).toBe(true);
    expect(isPaused(r, '2026-12-27')).toBe(false);
    expect(setPause(r, '2027-01-05', '2027-01-01')).toEqual(r); // backwards range refused
  });

  it(`a pause left on lapses after ${PAUSE_MAX_DAYS} days, across a year end`, () => {
    const r = startPause([], '2026-12-10');
    const last = addDaysKey('2026-12-10', PAUSE_MAX_DAYS - 1);
    expect(last).toBe('2027-01-18');
    expect(isPaused(r, last)).toBe(true);
    expect(isPaused(r, '2027-01-19')).toBe(false);
    expect(activePause(r, last)).not.toBeNull();
    expect(activePause(r, '2027-01-19')).toBeNull();
    // Switching it off late closes it at the cap; switching on again starts a fresh range.
    expect(endPause(r, '2027-03-01')).toEqual([{ from: '2026-12-10', to: last }]);
    expect(startPause(r, '2027-03-01')).toEqual([
      { from: '2026-12-10', to: last },
      { from: '2027-03-01', to: null },
    ]);
  });

  it('addDaysKey crosses DST and month ends', () => {
    expect(addDaysKey('2026-03-28', 2)).toBe('2026-03-30');
    expect(addDaysKey('2026-10-24', 3)).toBe('2026-10-27');
    expect(addDaysKey('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDaysKey('2027-01-01', -1)).toBe('2026-12-31');
  });

  it('loadPauseChecker joins the switch and the menstruation days from the fasting log', async () => {
    await AsyncStorage.clear();
    expect((await loadPauseChecker())('2026-12-01')).toBe(false);
    await StreakPauseStore.save([{ from: '2026-12-10', to: '2026-12-12' }]);
    await FastingStore.save(setDay(emptyLog(), '2026-03-03', { kind: 'missed', reason: 'menstruation' }));
    const paused = await loadPauseChecker();
    expect(paused('2026-12-11')).toBe(true);
    expect(paused('2026-03-03')).toBe(true);
    expect(paused('2026-03-04')).toBe(false);
    // Only the two private keys were written.
    expect([...(await AsyncStorage.getAllKeys())].sort()).toEqual([FASTING_LOG_KEY, STREAK_PAUSE_KEY].sort());
  });
});
