/**
 * The widget snapshot (lib/widgetBridge): "what's next" at any instant, the
 * snapshot's storage and freshness, and the redraw instants, against hand-made
 * days and the real engine.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { PrayerTimesService } from '../lib/prayerTimes';
import { PrayerPrefsStore } from '../lib/prayerPrefs';
import { SALAH_KEYS } from '../lib/prayerEngine';
import type { PrayerKey } from '../lib/prayerEngine';
import { dayKeyIn, formatInstantIn } from '../lib/prayerZone';
import {
  buildWidgetData,
  glanceAt,
  needsRebuild,
  parseWidgetData,
  readWidgetData,
  redrawTicks,
  widgetDataFrom,
  writeWidgetData,
  WIDGET_DAYS,
  WIDGET_MAX_AGE_MS,
} from '../lib/widgetBridge';
import type { WidgetData } from '../lib/widgetBridge';

const TZ = 'Asia/Karachi'; // UTC+5, no DST
const H = 60 * 60 * 1000;

/** An instant at local clock h:m in Karachi on y-m-d. */
const pkt = (y: number, mo: number, d: number, h: number, m = 0) => Date.UTC(y, mo - 1, d, h - 5, m);

function day(y: number, mo: number, d: number): { dateKey: string; times: { ts: Record<PrayerKey, number> } } {
  const dateKey = `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  return {
    dateKey,
    times: {
      ts: {
        fajr: pkt(y, mo, d, 5, 40),
        sunrise: pkt(y, mo, d, 7, 5),
        dhuhr: pkt(y, mo, d, 12, 25),
        asr: pkt(y, mo, d, 15, 35),
        maghrib: pkt(y, mo, d, 17, 50),
        isha: pkt(y, mo, d, 19, 15),
      },
    },
  };
}

// Mon 28, Tue 29, Wed 30 Dec 2026 and Fri 1 Jan 2027 (for Jumu'ah).
const DAYS = [day(2026, 12, 28), day(2026, 12, 29), day(2026, 12, 30)];
const snap = (now: number, days = DAYS, place = 'Karachi'): WidgetData => widgetDataFrom(days, place, TZ, now);

beforeEach(async () => {
  await AsyncStorage.clear();
  PrayerPrefsStore._resetForTests();
});

describe('glanceAt — the next prayer at any instant', () => {
  it('between Dhuhr and Asr: Asr, today', () => {
    const now = pkt(2026, 12, 28, 14, 0);
    const g = glanceAt(snap(now), now)!;
    expect([g.nextKey, g.nextAt, g.isTomorrow]).toEqual(['asr', DAYS[0].times.ts.asr, false]);
    expect(g.dayTimes).toEqual(DAYS[0].times.ts);
  });

  it('exactly at a prayer the next one is the following prayer', () => {
    const now = DAYS[0].times.ts.asr;
    expect(glanceAt(snap(now), now)!.nextKey).toBe('maghrib');
  });

  it('skips sunrise: after Fajr the next prayer is Dhuhr', () => {
    const now = pkt(2026, 12, 28, 6, 30);
    expect(glanceAt(snap(now), now)!.nextKey).toBe('dhuhr');
  });

  it('after Isha: tomorrow\'s Fajr, with tomorrow\'s five times', () => {
    const now = pkt(2026, 12, 28, 21, 0);
    const g = glanceAt(snap(now), now)!;
    expect([g.nextKey, g.nextAt, g.isTomorrow]).toEqual(['fajr', DAYS[1].times.ts.fajr, true]);
    expect(g.dayTimes).toEqual(DAYS[1].times.ts);
  });

  it('across midnight in the location\'s zone the same Fajr becomes today\'s', () => {
    const before = pkt(2026, 12, 28, 23, 59);
    const after = pkt(2026, 12, 29, 0, 1);
    const d = snap(before);
    expect(glanceAt(d, before)).toMatchObject({ nextKey: 'fajr', nextAt: DAYS[1].times.ts.fajr, isTomorrow: true });
    expect(glanceAt(d, after)).toMatchObject({ nextKey: 'fajr', nextAt: DAYS[1].times.ts.fajr, isTomorrow: false });
  });

  it('at the last prayer of the snapshot there is nothing to show: null (the task rebuilds)', () => {
    const now = DAYS[2].times.ts.isha;
    expect(glanceAt(snap(now), now)).toBeNull();
    expect(glanceAt(null, now)).toBeNull();
  });
});

describe('the snapshot', () => {
  it('drops days with a missing or broken instant, and round-trips through storage', async () => {
    const broken = { dateKey: '2026-12-31', times: { ts: { ...DAYS[0].times.ts, asr: NaN } } };
    const d = widgetDataFrom([DAYS[0], broken as any, DAYS[1]], 'Karachi', TZ, 1);
    expect(d.days.map((x) => x.dateKey)).toEqual(['2026-12-28', '2026-12-29']);
    await writeWidgetData(d);
    expect(await readWidgetData()).toEqual(d);
    await writeWidgetData(null);
    expect(await readWidgetData()).toBeNull();
  });

  it('anything unexpected in storage reads as null', () => {
    for (const raw of [null, '', 'nope', '{}', '{"v":2,"days":[],"updatedAt":1}', '{"v":1,"days":{},"updatedAt":1}']) {
      expect(parseWidgetData(raw as any)).toBeNull();
    }
  });

  it('is rebuilt when missing, old, from the future, or with under a day of prayers left', () => {
    const now = pkt(2026, 12, 28, 14, 0);
    expect(needsRebuild(null, now)).toBe(true);
    expect(needsRebuild(snap(now), now)).toBe(false);
    expect(needsRebuild(snap(now - WIDGET_MAX_AGE_MS - 1), now)).toBe(true);
    expect(needsRebuild(snap(now + 2 * H), now)).toBe(true);
    const late = pkt(2026, 12, 29, 20, 0); // only Wednesday's prayers left
    expect(needsRebuild(snap(late), late)).toBe(true);
  });
});

describe('redrawTicks — when a glance changes', () => {
  it('every salah after now and each midnight in the zone, in order, never sunrise', () => {
    const now = pkt(2026, 12, 28, 14, 0);
    const ticks = redrawTicks(snap(now), now);
    expect(ticks).toEqual([...ticks].sort((a, b) => a - b));
    expect(ticks[0]).toBe(DAYS[0].times.ts.asr);
    expect(ticks).toContain(DAYS[1].times.ts.fajr);
    expect(ticks).not.toContain(DAYS[1].times.ts.sunrise);
    const midnights = ticks.filter((t) => dayKeyIn(TZ, t - 5000) !== dayKeyIn(TZ, t));
    expect(midnights.length).toBeGreaterThanOrEqual(2);
    expect(ticks.every((t) => t > now)).toBe(true);
    expect(redrawTicks(null, now)).toEqual([]);
  });
});

describe('the engine path (buildWidgetData)', () => {
  it('no saved location: null (the widget asks for one)', async () => {
    expect(await buildWidgetData()).toBeNull();
  });

  it('a week of the engine\'s own instants; "next" agrees with Prayer Times', async () => {
    await PrayerTimesService.saveLocation(24.8607, 67.0011, 'Karachi', { country: 'PK', tz: TZ });
    const now = Date.parse('2026-12-28T09:00:00Z'); // 14:00 in Karachi
    const d = (await buildWidgetData(now))!;
    expect(d.days).toHaveLength(WIDGET_DAYS);
    expect(d.days[0].dateKey).toBe('2026-12-28');
    expect([d.place, d.tz]).toEqual(['Karachi', TZ]);
    for (const step of [0, 2.5 * H, 6 * H, 11 * H, 30 * H, 55 * H]) {
      const at = now + step;
      const mine = glanceAt(d, at)!;
      const theirs = (await PrayerTimesService.getNextPrayerInfo(24.8607, 67.0011, new Date(at)))!;
      expect([mine.nextKey, mine.nextAt, mine.isTomorrow]).toEqual([theirs.key, theirs.time.getTime(), theirs.isTomorrow]);
    }
  });
});
