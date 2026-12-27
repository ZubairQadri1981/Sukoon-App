/**
 * What the home-screen widgets say, as plain strings (pure; tested in
 * __tests__/widgetBridge.test.ts). components/widget/GlanceWidgets only lays
 * this out, so the wording, the RTL order and the "next" highlight are decided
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
  const cells: WidgetCell[] = SALAH_KEYS.map((key) => ({
    key,
    name: t(prayerNameKey(key, new Date(g.dayTimes[key]))),
    time: columnClock(key, g.dayTimes[key], tz),
    isNext: key === g.nextKey,
  }));
  if (rtl) cells.reverse();
  const a11y = t('glance.widget.a11y', { name, time }) + (g.place ? ` · ${g.place}` : '');
  return { state: 'ok', heading, name, time, place: g.place, cells, rtl, a11y };
}
