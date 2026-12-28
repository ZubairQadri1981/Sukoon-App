/**
 * Glance — keeps Sukoon's Android glance surfaces current: the home-screen
 * widgets, the optional next-prayer notification and the Quick Settings tile.
 *
 *   refresh   NotificationService.syncSchedule() asks for one after every run
 *             (app start, every foreground, location or prayer-settings change,
 *             and the existing background task), so the glances follow the
 *             app's own update cadence. It rebuilds the snapshot from the
 *             engine (lib/widgetBridge), hands the native side its payload,
 *             and redraws any widget on the home screen.
 *   between   the native side wakes once per prayer boundary (and at midnight
 *             in the location's zone) to redraw: about six wakeups a day, none
 *             when there is no widget and the notification is off.
 *
 * Android only. Everything here is a no-op where the native module is missing
 * (iOS, web, Jest, older binaries).
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { ltr, t } from './i18n';
import { SALAH_KEYS } from './prayerEngine';
import type { PrayerKey } from './prayerEngine';
import { prayerNameKey } from './prayerFormat';
import { formatInstantIn } from './prayerZone';
import { buildWidgetData, redrawTicks, writeWidgetData } from './widgetBridge';
import type { WidgetData } from './widgetBridge';
import { glanceNative } from '../modules/sukoon-glance';
import type { GlancePayload } from '../modules/sukoon-glance';

export const GLANCE_ONGOING_KEY = 'sukoon_glance_ongoing';
/** The widget names declared in app.json (react-native-android-widget plugin). */
export const WIDGET_NAMES = ['Prayer', 'DailyAyah'] as const;
export type WidgetName = (typeof WIDGET_NAMES)[number];
/** Where every glance leads. */
export const PRAYER_URI = 'sukoon:///tools/prayer';
/** Next prayers handed to the native side (a week of five). */
const MAX_ENTRIES = 35;

/** "Asr" / "Jumu'ah" for a prayer at `at`. */
export function prayerLabel(key: PrayerKey, at: number): string {
  return t(prayerNameKey(key, new Date(at)));
}

/** The native payload for a snapshot at `now` (pure; strings in the current locale). */
export function glancePayload(d: WidgetData | null, now: number, ongoing: boolean): GlancePayload {
  const entries: GlancePayload['entries'] = [];
  const p = d?.prayer;
  if (p) {
    for (const day of p.days) {
      for (const key of SALAH_KEYS) {
        const at = day.ts[key];
        if (at > now && entries.length < MAX_ENTRIES) {
          entries.push({ at, title: t('glance.title', { name: prayerLabel(key, at), time: ltr(formatInstantIn(at, p.tz || null)) }) });
        }
      }
    }
  }
  return {
    ticks: redrawTicks(d, now),
    entries,
    ongoing,
    text: p?.place ? t('glance.text', { place: p.place }) : t('glance.textNoPlace'),
    channelName: t('glance.channel'),
    tileLabel: t('glance.tile'),
    uri: PRAYER_URI,
  };
}

// ── the next-prayer notification switch ─────────────────────────────────

export async function getGlanceOngoing(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(GLANCE_ONGOING_KEY)) === '1';
  } catch {
    return false;
  }
}

export async function setGlanceOngoing(on: boolean): Promise<void> {
  try {
    await AsyncStorage.setItem(GLANCE_ONGOING_KEY, on ? '1' : '0');
  } catch {}
  await refreshGlanceNow().catch(() => null);
}

/** Whether this build has the glance surfaces (Android, new enough binary). */
export function glanceSupported(): boolean {
  return Platform.OS === 'android' && !!glanceNative();
}

// ── refresh ─────────────────────────────────────────────────────────────

/** Hand the native side the payload for `data` (or clear it: no location). */
export async function syncGlanceNative(data: WidgetData | null, now: number = Date.now()): Promise<void> {
  const native = glanceNative();
  if (!native) return;
  const ongoing = await getGlanceOngoing();
  try {
    native.sync(JSON.stringify(glancePayload(data, now, ongoing)));
  } catch {}
}

/** Redraw every Sukoon widget on the home screen from `data`, from the app's JS. */
async function redrawWidgets(data: WidgetData | null, now: number): Promise<void> {
  try {
    const { requestWidgetUpdate } = require('react-native-android-widget');
    const { renderWidgetFor } = require('../widgets/render') as typeof import('../widgets/render');
    for (const widgetName of WIDGET_NAMES) {
      await requestWidgetUpdate({
        widgetName,
        renderWidget: (info: { width: number; height: number }) => renderWidgetFor(widgetName, data, now, info),
      });
    }
  } catch {}
}

/** Rebuild from the engine, store, hand to native, redraw. Returns the snapshot. */
export async function refreshGlanceNow(now: number = Date.now()): Promise<WidgetData | null> {
  if (!glanceSupported()) return null;
  const data = await buildWidgetData(now).catch(() => null);
  if (data) await writeWidgetData(data);
  await syncGlanceNative(data, now);
  await redrawWidgets(data, now);
  return data;
}

let inflight: Promise<void> | null = null;
let again = false;

/**
 * Fire-and-forget refresh, safe to call as often as you like: overlapping
 * calls collapse into at most one more run.
 */
export function requestGlanceRefresh(): void {
  if (!glanceSupported()) return;
  if (inflight) {
    again = true;
    return;
  }
  inflight = (async () => {
    do {
      again = false;
      await refreshGlanceNow().catch(() => null);
    } while (again);
  })().finally(() => {
    inflight = null;
  });
}
