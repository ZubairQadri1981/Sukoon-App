/**
 * sunArc — the geometry of the Prayer Times sun arc (pure: no React, no storage).
 *
 * The arc is the day drawn as a sun path, on a box `width × height`:
 *
 *        ·  ·  Dhuhr  ·  ·
 *      ·                   · Asr
 *   ─Sunrise───────────────Maghrib─   ← horizon
 *    ·                           ·
 *   Fajr ─ ─ night track ─ ─ ─ ─ Isha
 *
 *  • x is TIME, monotonic: the night before Fajr takes a narrow band on the left, Fajr → Isha the
 *    wide middle, the night after Isha a narrow band on the right. The bands meet, so x never goes
 *    backwards and a token moving with the clock only ever moves forward.
 *  • y is a sun-altitude proxy: a half-sine above the horizon from Sunrise to Maghrib (peak near
 *    Dhuhr; a 12 h day reaches the top, a shorter one peaks lower, so a polar winter "day" is a low
 *    bump, not a spike), a quarter-wave below it for the twilights (Fajr → Sunrise, Maghrib → Isha),
 *    and the flat night track outside Fajr … Isha.
 *
 * The times are the engine's instants (`PrayerTimesData.ts`): nothing is recomputed here. The day's
 * edges are midnight IN THE LOCATION'S ZONE (`tz`), so a place in another zone rolls over at its own
 * midnight. Bad input (a missing or out-of-order high-latitude time, an instant outside the day) is
 * clamped: every point stays inside the box and the order never breaks.
 */

import type { PrayerKey } from './prayerEngine';
import { msUntilNextMidnightIn } from './prayerZone';

export type SkyPhase = 'night' | 'dawn' | 'day' | 'dusk';

export const ARC_KEYS: PrayerKey[] = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];

export interface ArcBox {
  width: number;
  height: number;
  /** Inner padding so dots and the token never touch the edge. Default 12. */
  pad?: number;
}

export interface ArcPoint {
  key: PrayerKey;
  /** The instant used (clamped into the day). */
  t: number;
  x: number;
  y: number;
}

export interface TokenPosition {
  x: number;
  y: number;
  phase: SkyPhase;
  /** true from Fajr until Isha (the sun, above or just below the horizon); false at night (the moon). */
  isSun: boolean;
}

type Times = { ts: Record<PrayerKey, number> };

const HOUR = 3_600_000;
/** `msUntilNextMidnightIn` lands 2 s after midnight; take that margin back off. */
const MIDNIGHT_MARGIN_MS = 2000;
/** Each night band's share of the drawable width. */
const NIGHT_SHARE = 0.08;
/** Where the horizon sits between the top and bottom of the drawable box (0 = top). */
const HORIZON_AT = 0.66;
/** The arc reaches the top of the box for a 12 h day; shorter days peak lower (never below 25 %). */
const FULL_DAY_MS = 12 * HOUR;
const MIN_PEAK = 0.25;
/** Dawn lasts until this long after sunrise; dusk starts this long before Maghrib (but not before Asr). */
const DAWN_AFTER_SUNRISE = 30 * 60_000;
const DUSK_BEFORE_MAGHRIB = 45 * 60_000;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
/** (t − a) / (b − a), 0 when the span is empty, always within [0, 1]. */
const frac = (t: number, a: number, b: number) => (b > a ? clamp((t - a) / (b - a), 0, 1) : 0);

/**
 * The civil day [start, end) in `tz` that the times belong to: the day containing Dhuhr (the first
 * finite time if Dhuhr is missing; `fallback` if none is). DST-safe: both edges are searched, not
 * derived as "start + 24 h".
 */
export function dayBounds(times: Times, tz?: string | null, fallback: number = Date.now()): { start: number; end: number } {
  const ref = [times.ts.dhuhr, ...ARC_KEYS.map((k) => times.ts[k]), fallback].find((v) => Number.isFinite(v)) as number;
  const end = ref + msUntilNextMidnightIn(tz, ref) - MIDNIGHT_MARGIN_MS;
  // 30 h before Dhuhr is always on the previous civil date (Dhuhr is never before 06:00), so the
  // next midnight after it is the start of Dhuhr's own day.
  const prev = ref - 30 * HOUR;
  let start = prev + msUntilNextMidnightIn(tz, prev) - MIDNIGHT_MARGIN_MS;
  if (!(start < end) || end - start > 26 * HOUR) start = end - 24 * HOUR;
  return { start, end };
}

/** The six instants clamped into [start, end] and forced into order (a running maximum). */
function orderedTimes(times: Times, start: number, end: number): Record<PrayerKey, number> {
  const out = {} as Record<PrayerKey, number>;
  let floor = start;
  for (const k of ARC_KEYS) {
    const raw = times.ts[k];
    const v = Number.isFinite(raw) ? clamp(raw, start, end) : floor;
    floor = Math.max(floor, v);
    out[k] = floor;
  }
  return out;
}

interface Frame {
  start: number;
  end: number;
  t: Record<PrayerKey, number>;
  x0: number;
  x1: number;
  band: number;
  top: number;
  horizon: number;
  bottom: number;
  w: number;
  h: number;
}

function frameOf(times: Times, tz: string | null | undefined, box: ArcBox, fallback?: number): Frame {
  const pad = box.pad ?? 12;
  const w = Math.max(0, box.width);
  const h = Math.max(0, box.height);
  const { start, end } = dayBounds(times, tz, fallback);
  const x0 = Math.min(pad, w / 2);
  const x1 = Math.max(w - pad, w / 2);
  const top = Math.min(pad, h / 2);
  const bottom = Math.max(h - pad, h / 2);
  return {
    start,
    end,
    t: orderedTimes(times, start, end),
    x0,
    x1,
    band: (x1 - x0) * NIGHT_SHARE,
    top,
    horizon: top + (bottom - top) * HORIZON_AT,
    bottom,
    w,
    h,
  };
}

function xAt(f: Frame, at: number): number {
  const t = clamp(at, f.start, f.end);
  const { fajr, isha } = f.t;
  if (t <= fajr) return f.x0 + f.band * frac(t, f.start, fajr);
  if (t <= isha) return f.x0 + f.band + (f.x1 - f.x0 - 2 * f.band) * frac(t, fajr, isha);
  return clamp(f.x1 - f.band + f.band * frac(t, isha, f.end), 0, f.w);
}

function yAt(f: Frame, at: number): number {
  const t = clamp(at, f.start, f.end);
  const { fajr, sunrise, maghrib, isha } = f.t;
  const depth = f.bottom - f.horizon;
  let y: number;
  if (t <= fajr || t >= isha) y = f.bottom;
  else if (t < sunrise) y = f.horizon + depth * Math.cos((Math.PI / 2) * frac(t, fajr, sunrise));
  else if (t <= maghrib) {
    const peak = clamp((maghrib - sunrise) / FULL_DAY_MS, MIN_PEAK, 1);
    y = f.horizon - (f.horizon - f.top) * peak * Math.sin(Math.PI * frac(t, sunrise, maghrib));
  }
  else y = f.horizon + depth * Math.sin((Math.PI / 2) * frac(t, maghrib, isha));
  return clamp(y, 0, f.h);
}

/** The six prayer dots, left to right. */
export function arcPositions(times: Times, tz: string | null | undefined, box: ArcBox): ArcPoint[] {
  const f = frameOf(times, tz, box);
  return ARC_KEYS.map((key) => ({ key, t: f.t[key], x: xAt(f, f.t[key]), y: yAt(f, f.t[key]) }));
}

/** Where the sun (or moon) is at `now`, and which sky to paint. */
export function tokenPosition(times: Times, tz: string | null | undefined, now: number, box: ArcBox): TokenPosition {
  const f = frameOf(times, tz, box, now);
  const t = clamp(now, f.start, f.end);
  return { x: xAt(f, t), y: yAt(f, t), phase: phaseAt(f.t, t), isSun: t >= f.t.fajr && t < f.t.isha };
}

function phaseAt(t: Record<PrayerKey, number>, at: number): SkyPhase {
  if (at < t.fajr || at >= t.isha) return 'night';
  const dawnEnd = Math.min(t.sunrise + DAWN_AFTER_SUNRISE, t.dhuhr);
  if (at < dawnEnd) return 'dawn';
  const duskStart = Math.max(t.maghrib - DUSK_BEFORE_MAGHRIB, t.asr);
  return at < duskStart ? 'day' : 'dusk';
}

/** The time marker we are in: the last of the six that has begun; null before Fajr. */
export function currentArcKey(times: Times, now: number): PrayerKey | null {
  let cur: PrayerKey | null = null;
  for (const k of ARC_KEYS) {
    const v = times.ts[k];
    if (Number.isFinite(v) && v <= now) cur = k;
  }
  return cur;
}

/**
 * SVG path data for the whole curve (night → twilight → day → twilight → night) and for its
 * daylight part alone (Sunrise → Maghrib, drawn brighter). Sampled densely enough to look smooth.
 */
export function arcPaths(times: Times, tz: string | null | undefined, box: ArcBox, samples = 48): { full: string; daylight: string; horizonY: number } {
  const f = frameOf(times, tz, box);
  const pt = (t: number) => `${xAt(f, t).toFixed(1)},${yAt(f, t).toFixed(1)}`;
  const span = (a: number, b: number, n: number) => {
    const out: number[] = [];
    for (let i = 0; i <= n; i++) out.push(a + ((b - a) * i) / n);
    return out;
  };
  const { fajr, sunrise, maghrib, isha } = f.t;
  const fullTimes = [
    f.start,
    ...span(fajr, sunrise, 8),
    ...span(sunrise, maghrib, samples),
    ...span(maghrib, isha, 8),
    f.end,
  ];
  const full = `M${fullTimes.map(pt).join(' L')}`;
  const daylight = `M${span(sunrise, maghrib, samples).map(pt).join(' L')}`;
  return { full, daylight, horizonY: f.horizon };
}
