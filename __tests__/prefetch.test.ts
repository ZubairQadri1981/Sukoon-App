/**
 * Reading a screen's data before it opens (lib/prefetch): the trackers open on the finished page.
 * A read counts only while fresh, so a screen opened any other way loads as before.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { FRESH_MS, within } from '../lib/prefetch';
import { emptyLog, FASTING_LOG_KEY, FastingStore } from '../lib/fastingLog';
import { STREAK_PAUSE_KEY, StreakPauseStore } from '../lib/streakPause';
import { prefetchFor } from '../lib/toolPrefetch';
import { salahWarm, warmSalahTracker } from '../lib/salah/trackerWarm';
import { sk } from '../lib/salah/trackerDays';

describe('within: wait for a read, but never long', () => {
  afterEach(() => jest.useRealTimers());

  it('resolves as soon as the read does, and when it fails', async () => {
    await expect(within(Promise.resolve(1), 10_000)).resolves.toBeUndefined();
    await expect(within(Promise.reject(new Error('disk')), 10_000)).resolves.toBeUndefined();
  });

  it('gives up after `ms` on a read that hangs', async () => {
    jest.useFakeTimers();
    let done = false;
    within(new Promise(() => {}), 300).then(() => { done = true; });
    await Promise.resolve();
    jest.advanceTimersByTime(299);
    await Promise.resolve();
    expect(done).toBe(false);
    jest.advanceTimersByTime(1);
    await Promise.resolve();
    expect(done).toBe(true);
  });
});

describe('a read counts only while it is fresh', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('FastingStore.fresh: the log just read or written; null once stale', async () => {
    await AsyncStorage.setItem(FASTING_LOG_KEY, JSON.stringify({ ...emptyLog(), owedBefore: 3 }));
    const log = await FastingStore.load();
    const t = Date.now();
    expect(FastingStore.fresh(t)).toEqual(log);
    expect(FastingStore.fresh(t + FRESH_MS + 1)).toBeNull();
    const next = { ...log, owedBefore: 4 };
    await FastingStore.save(next);
    expect(FastingStore.fresh()).toEqual(next);
  });

  it('StreakPauseStore.fresh: likewise', async () => {
    await AsyncStorage.setItem(STREAK_PAUSE_KEY, JSON.stringify([{ from: '2026-12-01', to: null }]));
    const ranges = await StreakPauseStore.load();
    expect(StreakPauseStore.fresh()).toEqual(ranges);
    expect(StreakPauseStore.fresh(Date.now() + FRESH_MS + 1)).toBeNull();
  });

  it('salahWarm: this month as just read; null for another month or once stale', async () => {
    await AsyncStorage.setItem(sk('2026-12-27'), JSON.stringify({ fajr: 'prayed', zuhr: 'jamaah', asr: 'none', maghrib: 'missed', isha: 'qasr' }));
    await AsyncStorage.setItem(sk('2026-11-30'), JSON.stringify({ fajr: 'prayed' }));
    await warmSalahTracker(new Date(2026, 11, 28, 9));
    const w = salahWarm(2026, 11)!;
    expect(w).not.toBeNull();
    expect(Object.keys(w.days)).toEqual(['2026-12-27']);
    expect(w.days['2026-12-27'].zuhr).toBe('jamaah');
    expect(w.paused('2026-12-27')).toBe(false);
    expect(salahWarm(2026, 10)).toBeNull();
    expect(salahWarm(2026, 11, w.at + FRESH_MS + 1)).toBeNull();
  });

  it('prefetchFor: the two trackers read first; screens without saved data need nothing', async () => {
    expect(prefetchFor('/tools/qiblah')).toBeNull();
    expect(prefetchFor('/tools/prayer')).toBeNull();
    const fasting = prefetchFor('/tools/fasting');
    const tracker = prefetchFor('/tools/salah-tracker');
    expect(fasting).toBeInstanceOf(Promise);
    expect(tracker).toBeInstanceOf(Promise);
    await Promise.all([fasting, tracker]);
    expect(FastingStore.fresh()).not.toBeNull();
    const now = new Date();
    expect(salahWarm(now.getFullYear(), now.getMonth())).not.toBeNull();
  });
});
