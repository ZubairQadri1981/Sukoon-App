/**
 * What the home-screen widgets say, as plain strings (pure; tested in
 * __tests__/glance.test.ts and __tests__/widgets.render.test.ts).
 * widgets/PrayerWidget and widgets/AyahWidget only lay this out, so the
 * wording, the countdown, the RTL order, the "next" highlight and the verse's
 * line budget are decided here, where they can be tested without Android.
 */

import { i18n, ltr, t } from './i18n';
import { SALAH_KEYS } from './prayerEngine';
import type { PrayerKey } from './prayerEngine';
import { prayerNameKey } from './prayerFormat';
import { formatInstantIn } from './prayerZone';
import { columnClock } from './timetable';
import { ayahDeepLink, ayahReference } from './dailyAyah';
import { ayahAt, glanceAt } from './widgetBridge';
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
      /** "Asr · 3:45 PM", the clock kept whole in a right-to-left line. */
      headline: string;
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
  const headline = t('glance.title', { name, time: ltr(time) });
  const a11y = `${t('glance.widget.a11y', { name, time })}, ${countdown}` + (g.place ? ` · ${g.place}` : '');
  return { state: 'ok', heading, name, time, headline, countdown, place: g.place, cells, rtl, a11y };
}

// ── Daily Ayah ──────────────────────────────────────────────────────────

/** Font names the widget library looks up in android assets/fonts (app.json plugin `fonts`). */
export const AYAH_ARABIC_FONT = 'UthmanicHafs';
export const AYAH_URDU_FONT = 'JameelNooriNastaleeq';

/** Approximate line heights (dp) at the widget's sizes, for the line budget. */
const ARABIC_LINE = 28;
const LATIN_LINE = 17;
const NASTALIQ_LINE = 26;
/** Padding top+bottom plus the reference row and its gap. */
const AYAH_CHROME = 24 + 18;

/**
 * How many lines the verse and its translation get in a widget `height` dp
 * tall: about half the room for the Arabic (at least one line), the rest for
 * the translation (at least one). Longer text ends in "…"; a tap opens the
 * reader at the verse.
 */
export function ayahLines(height: number, urdu: boolean): { arabic: number; translation: number } {
  const room = Math.max(0, height - AYAH_CHROME);
  const arabic = Math.min(5, Math.max(1, Math.floor((room * 0.5) / ARABIC_LINE)));
  const line = urdu ? NASTALIQ_LINE : LATIN_LINE;
  const translation = Math.max(1, Math.floor((room - arabic * ARABIC_LINE) / line));
  return { arabic, translation };
}

export interface AyahView {
  arabic: string;
  /** In the app language: Saheeh International or Muhammad Junagarhi. */
  translation: string;
  /** "Ash-Sharh 94:5". */
  reference: string;
  brand: string;
  rtl: boolean;
  /** Font for the translation (null = the system font). */
  translationFont: string | null;
  lines: { arabic: number; translation: number };
  /** Opens the reader at the verse. */
  uri: string;
  a11y: string;
}

/** What the Daily Ayah widget says at `now` in a widget `height` dp tall. Null only if the bundled list is empty. */
export function ayahView(d: WidgetData | null, now: number, height: number): AyahView | null {
  const a = ayahAt(d, now);
  if (!a) return null;
  const urdu = i18n.getLocale() === 'ur';
  const translation = urdu ? a.ur : a.en;
  const reference = ayahReference(a);
  return {
    arabic: a.arabic,
    translation,
    reference,
    brand: t('glance.ayah.brand'),
    rtl: i18n.isRTL(),
    translationFont: urdu ? AYAH_URDU_FONT : null,
    lines: ayahLines(height, urdu),
    uri: ayahDeepLink(a),
    a11y: `${t('glance.ayah.a11y')}, ${reference}. ${translation}`,
  };
}
