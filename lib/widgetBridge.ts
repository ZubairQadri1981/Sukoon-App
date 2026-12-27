/**
 * widgetBridge — the only thing the home-screen widgets and the next-prayer
 * notification read.
 *
 * The app writes a small snapshot of the engine's own times (today and the next
 * few days, as absolute instants) under `sukoon_widget_v1`. Everything a glance
 * shows is derived from it AT THE MOMENT IT IS DRAWN (`glanceAt`), so nothing
 * stored can go stale between redraws: "next" is always the first salah instant
 * after now. No prayer time is ever calculated here; `buildWidgetData` asks
 * PrayerTimesService, the same engine, prefs, country and zone as Prayer Times.
 *
 * Pure parts (`widgetDataFrom`, `glanceAt`, `needsRebuild`, `redrawTicks`) are
 * tested in __tests__/widgetBridge.test.ts. Storage is AsyncStorage, which the
 * headless widget task can read without the app being open.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { PRAYER_ORDER, SALAH_KEYS } from './prayerEngine';
import type { PrayerKey } from './prayerEngine';
import { dayKeyIn, msUntilNextMidnightIn } from './prayerZone';

export const WIDGET_DATA_KEY = 'sukoon_widget_v1';
/** Days of times kept: enough to carry the glance through a week without the app. */
export const WIDGET_DAYS = 7;
/** Rebuilt from the engine when older than this, even if days remain (prefs or place may have moved). */
export const WIDGET_MAX_AGE_MS = 12 * 60 * 60 * 1000;

export interface WidgetDay {
  /** `YYYY-MM-DD`, the civil day in the location's zone. */
  dateKey: string;
  /** The engine's instants (epoch ms) for that day. */
  ts: Record<PrayerKey, number>;
}

export interface WidgetData {
  v: 1;
  /** Place name as saved ('' when the app has coordinates only). */
  place: string;
  /** IANA zone of the location ('' = the device's zone). */
  tz: string;
  /** Today and the following days, in order. */
  days: WidgetDay[];
  updatedAt: number;
}

/** What a glance shows at one instant. */
export interface Glance {
  nextKey: PrayerKey;
  nextAt: number;
  /** The five salah (and sunrise) of the day the next prayer falls on. */
  dayTimes: Record<PrayerKey, number>;
  /** True when that day is not today in the location's zone (after Isha: tomorrow's Fajr). */
  isTomorrow: boolean;
  tz: string;
  place: string;
}

/** Shape of PrayerTimesService.getUpcomingDays entries that matter here. */
export interface EngineDay {
  dateKey: string;
  times: { ts: Record<PrayerKey, number> };
}

function validTs(ts: unknown): ts is Record<PrayerKey, number> {
  if (!ts || typeof ts !== 'object') return false;
  return PRAYER_ORDER.every((k) => Number.isFinite((ts as Record<string, unknown>)[k]));
}

/** Snapshot from engine days. Days with a missing or broken instant are dropped. */
export function widgetDataFrom(days: EngineDay[], place: string, tz: string | null | undefined, now: number): WidgetData {
  const out: WidgetDay[] = [];
  for (const d of days) {
    if (!d || typeof d.dateKey !== 'string' || !validTs(d.times?.ts)) continue;
    const ts = {} as Record<PrayerKey, number>;
    for (const k of PRAYER_ORDER) ts[k] = d.times.ts[k];
    out.push({ dateKey: d.dateKey, ts });
  }
  return { v: 1, place: place ?? '', tz: tz ?? '', days: out, updatedAt: now };
}

/** Stored JSON back to data; anything unexpected is null (the caller rebuilds). */
export function parseWidgetData(raw: string | null): WidgetData | null {
  if (!raw) return null;
  try {
    const o = JSON.parse(raw);
    if (!o || o.v !== 1 || !Array.isArray(o.days) || !Number.isFinite(o.updatedAt)) return null;
    const days: WidgetDay[] = o.days.filter((d: any) => d && typeof d.dateKey === 'string' && validTs(d.ts));
    return {
      v: 1,
      place: typeof o.place === 'string' ? o.place : '',
      tz: typeof o.tz === 'string' ? o.tz : '',
      days,
      updatedAt: o.updatedAt,
    };
  } catch {
    return null;
  }
}

/**
 * The glance at `now`: the first salah instant after now (sunrise is not a
 * prayer), and the day it falls on. After Isha that is tomorrow's Fajr, with
 * tomorrow's five times. Null when the snapshot has no prayer left after now.
 */
export function glanceAt(d: WidgetData | null, now: number): Glance | null {
  if (!d) return null;
  for (const day of d.days) {
    for (const key of SALAH_KEYS) {
      const at = day.ts[key];
      if (at > now) {
        return {
          nextKey: key,
          nextAt: at,
          dayTimes: day.ts,
          isTomorrow: day.dateKey !== dayKeyIn(d.tz || null, now),
          tz: d.tz,
          place: d.place,
        };
      }
    }
  }
  return null;
}

/** Rebuild from the engine when there is no snapshot, it is old, or it is about to run out. */
export function needsRebuild(d: WidgetData | null, now: number): boolean {
  if (!d || !d.days.length) return true;
  if (now - d.updatedAt > WIDGET_MAX_AGE_MS || d.updatedAt > now + 60_000) return true;
  // Fewer than two days of prayers left after now.
  const last = d.days[d.days.length - 1];
  return !(last.ts.isha > now + 24 * 60 * 60 * 1000);
}

/**
 * The instants at which what a glance shows changes, after `now`, in order:
 * every salah time, and each midnight in the location's zone (when "Tomorrow"
 * becomes "Today"). The native side wakes once at the first of them.
 */
export function redrawTicks(d: WidgetData | null, now: number, max = 24): number[] {
  if (!d) return [];
  const ticks = new Set<number>();
  for (const day of d.days) for (const key of SALAH_KEYS) if (day.ts[key] > now) ticks.add(day.ts[key]);
  let t = now;
  for (let i = 0; i < d.days.length; i++) {
    t += msUntilNextMidnightIn(d.tz || null, t);
    ticks.add(t);
  }
  return [...ticks].sort((a, b) => a - b).slice(0, max);
}

// ── storage ───────────────────────────────────────────────────────────────

export async function readWidgetData(): Promise<WidgetData | null> {
  try {
    return parseWidgetData(await AsyncStorage.getItem(WIDGET_DATA_KEY));
  } catch {
    return null;
  }
}

/** Saves the snapshot (null clears it: no location yet). */
export async function writeWidgetData(d: WidgetData | null): Promise<void> {
  try {
    if (d) await AsyncStorage.setItem(WIDGET_DATA_KEY, JSON.stringify(d));
    else await AsyncStorage.removeItem(WIDGET_DATA_KEY);
  } catch {}
}

/**
 * A fresh snapshot from the saved location through the one engine. Null when
 * the app has no location yet (the widget then says "Set location in Sukoon").
 */
export async function buildWidgetData(now: number = Date.now()): Promise<WidgetData | null> {
  // Required lazily: the engine pulls in prefs and profiles, which the pure helpers above don't need.
  const { PrayerTimesService } = require('./prayerTimes') as typeof import('./prayerTimes');
  const loc = await PrayerTimesService.getSavedLocation();
  if (!loc) return null;
  const days = await PrayerTimesService.getUpcomingDays(loc.lat, loc.lng, WIDGET_DAYS, new Date(now));
  const data = widgetDataFrom(days, loc.name, loc.tz, now);
  return data.days.length ? data : null;
}
