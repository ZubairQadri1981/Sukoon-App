/**
 * What the Prayer Times widget says, as plain strings (pure; tested in
 * __tests__/glance.test.ts). widgets/PrayerWidget only lays this out, so the
 * wording, the countdown, the RTL order and the "next" highlight are decided
 * here, where they can be tested without Android.
 */

import { i18n, t } from './i18n';
import { SALAH_KEYS } from './prayerEngine';
import type { PrayerKey } from './prayerEngine';
import { prayerNameKey } from './prayerFormat';
import { formatInstantIn } from './prayerZone';
import { columnClock } from './timetable';
import { glanceAt } from './widgetBridge';
import type { WidgetData } from './widgetBridge';

export interface WidgetCell {
  key: PrayerKey;
  name: string;
  /** Column clock: AM/PM only where a time falls in the other half of the day. */
  time: string;
  isNext: boolean;
}

export type WidgetView =
  | {
      state: 'ok';
      /** "Next prayer", or "Tomorrow" after Isha. */
      heading: string;
      name: string;
      /** Full clock, e.g. "3:45 PM". */
      time: string;
      /** Coarse countdown, e.g. "in 1 h 20 m" (see `countdownText`). */
      countdown: string;
      place: string;
      /** The five salah of the next prayer's day, in reading order (reversed in RTL). */
      cells: WidgetCell[];
      rtl: boolean;
      a11y: string;
    }
  | {
      state: 'empty';
      heading: string;
      hint: string;
      rtl: boolean;
      a11y: string;
    };

const STEP_MS = 5 * 60 * 1000;

/**
 * "1 h 20 m" for the time left, rounded UP to the 5-minute step. The widget is
 * a picture, redrawn every 5 minutes while the phone is awake at the instants
 * this steps down (prayer − 5 min, − 10 min, …), so between redraws it always
 * reads "at most this long", and it is exact at each redraw.
 */
export function countdownSpan(ms: number): string {
  const totalMin = Math.max(1, Math.ceil(ms / STEP_MS)) * 5;
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h && m) return t('glance.span.hm', { h, m });
  if (h) return t('glance.span.h', { h });
  return t('glance.span.m', { m });
}

/** "in 1 h 20 m" / "1 گھنٹے 20 منٹ میں". */
export function countdownText(ms: number): string {
  return t('glance.widget.in', { span: countdownSpan(ms) });
}

export function widgetView(d: WidgetData | null, now: number): WidgetView {
  const rtl = i18n.isRTL();
  const g = glanceAt(d?.prayer, now);
  if (!g) {
    const heading = t('glance.widget.setLocation');
    const hint = t('glance.widget.tapToOpen');
    return { state: 'empty', heading, hint, rtl, a11y: `${heading}. ${hint}` };
  }
  const tz = g.tz || null;
  const name = t(prayerNameKey(g.nextKey, new Date(g.nextAt)));
  const time = formatInstantIn(g.nextAt, tz);
  const heading = g.isTomorrow ? t('glance.widget.tomorrow') : t('glance.widget.next');
  const countdown = countdownText(g.nextAt - now);
  const cells: WidgetCell[] = SALAH_KEYS.map((key) => ({
    key,
    name: t(prayerNameKey(key, new Date(g.dayTimes[key]))),
    time: columnClock(key, g.dayTimes[key], tz),
    isNext: key === g.nextKey,
  }));
  if (rtl) cells.reverse();
  const a11y = `${t('glance.widget.a11y', { name, time })}, ${countdown}` + (g.place ? ` · ${g.place}` : '');
  return { state: 'ok', heading, name, time, countdown, place: g.place, cells, rtl, a11y };
}
