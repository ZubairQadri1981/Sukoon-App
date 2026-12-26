/**
 * prayerZone — civil-day and clock-time helpers for a place's own IANA time zone
 * (pure; `Intl` only — no storage, no network, no React Native).
 *
 * Prayer times are absolute instants, so the ENGINE needs no zone. A zone matters
 * for two display questions only:
 *   • "which calendar day is it THERE right now?"  → civilDateIn / dayKeyIn
 *   • "what does that instant read on a clock THERE?" → formatInstantIn
 * Both default to the device's zone, which is exactly the behaviour before this
 * module existed. The zone is passed in explicitly (no zone lookup from lat/lng:
 * the GPS flow stores the device zone with the saved location, which IS the
 * location's zone at the moment of the fix).
 *
 * Every function falls back to device-local behaviour when `Intl` throws (an
 * unknown or malformed zone name, or an engine without time-zone support), so a
 * bad stored value can only ever degrade to "the old behaviour", never crash.
 */

const pad2 = (n: number) => String(n).padStart(2, '0');

/** The device's IANA zone (e.g. "Asia/Karachi"), or undefined if it cannot be read. */
export function deviceZone(): string | undefined {
  try {
    const z = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return typeof z === 'string' && z.length > 0 ? z : undefined;
  } catch {
    return undefined;
  }
}

// One formatter per zone: constructing Intl.DateTimeFormat is the expensive part and
// the scheduler formats ~180 instants in one pass. `null` caches "this zone is invalid".
const formatters = new Map<string, Intl.DateTimeFormat | null>();
const MAX_CACHED_ZONES = 16;

function formatterFor(tz: string): Intl.DateTimeFormat | null {
  const hit = formatters.get(tz);
  if (hit !== undefined) return hit;
  let f: Intl.DateTimeFormat | null = null;
  try {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      hourCycle: 'h23',
    });
  } catch {
    f = null;
  }
  if (formatters.size >= MAX_CACHED_ZONES) formatters.clear();
  formatters.set(tz, f);
  return f;
}

/** Is this a zone name the runtime's `Intl` accepts? */
export function isValidZone(tz: unknown): tz is string {
  return typeof tz === 'string' && tz.length > 0 && formatterFor(tz) !== null;
}

interface ZonedParts {
  year: number;
  month: number; // 1..12
  day: number;
  hour: number; // 0..23
  minute: number;
}

/** Wall-clock parts of an instant in `tz`; null if the zone is unusable. */
function partsIn(tz: string, ms: number): ZonedParts | null {
  if (!Number.isFinite(ms)) return null;
  const f = formatterFor(tz);
  if (!f) return null;
  try {
    const out: Partial<ZonedParts> = {};
    for (const p of f.formatToParts(new Date(ms))) {
      switch (p.type) {
        case 'year': out.year = Number(p.value); break;
        case 'month': out.month = Number(p.value); break;
        case 'day': out.day = Number(p.value); break;
        case 'hour': out.hour = Number(p.value) % 24; break; // some engines print "24" at midnight
        case 'minute': out.minute = Number(p.value); break;
      }
    }
    const { year, month, day, hour, minute } = out;
    if (
      year === undefined || month === undefined || day === undefined ||
      hour === undefined || minute === undefined ||
      [year, month, day, hour, minute].some((n) => !Number.isFinite(n))
    ) {
      return null;
    }
    return { year, month, day, hour, minute };
  } catch {
    return null;
  }
}

function localParts(ms: number): ZonedParts | null {
  if (!Number.isFinite(ms)) return null;
  const d = new Date(ms);
  return { year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate(), hour: d.getHours(), minute: d.getMinutes() };
}

/** Parts in `tz`, or in the device zone when `tz` is absent / the device zone / unusable. */
function resolveParts(ms: number, tz?: string | null): ZonedParts | null {
  if (tz && tz !== deviceZone()) {
    const z = partsIn(tz, ms);
    if (z) return z;
  }
  return localParts(ms);
}

function toMs(instant: Date | number): number {
  return instant instanceof Date ? instant.getTime() : instant;
}

/**
 * A Date whose LOCAL year/month/day equal the civil date in `tz` at `instant` (local
 * midnight) — the shape `computeDay` expects. Without a usable `tz` it is simply the
 * device-local day of the instant.
 */
export function civilDateIn(tz: string | null | undefined, instant: Date | number): Date {
  const p = resolveParts(toMs(instant), tz);
  if (!p) return new Date(NaN);
  return new Date(p.year, p.month - 1, p.day);
}

/** `YYYY-MM-DD` of the civil date in `tz` at `instant` (device zone without a usable `tz`). */
export function dayKeyIn(tz: string | null | undefined, instant: Date | number): string {
  const p = resolveParts(toMs(instant), tz);
  if (!p) return '';
  return `${p.year}-${pad2(p.month)}-${pad2(p.day)}`;
}

/** The day rolls a couple of seconds AFTER midnight, so the new day's first computation never lands a hair early. */
const MIDNIGHT_MARGIN_MS = 2000;
/** Retry delay if `now` is not a number — never a 0 ms timer, which would spin. */
const BAD_NOW_RETRY_MS = 60 * 60 * 1000;

/**
 * Milliseconds from `now` until the next midnight (plus 2 s) IN `tz` — what the day-rollover
 * timer waits for. Without a usable `tz`, or when `tz` is the device's own zone, it is the
 * device-local midnight (`setHours(24, 0, 2, 0)`), exactly what the timer always did.
 *
 * Another zone is searched, not computed ("now + 24 h − time of day" is an hour out across a
 * DST change, and a day can be 23 or 25 h long): the answer is the first minute whose civil date
 * differs from today's there, found by bisection (~11 `Intl` calls). Where a DST jump skips
 * midnight itself, the day starts at the first clock minute that exists (e.g. 01:00). Always
 * finite and > 2000, so a timer armed with it can never spin.
 */
export function msUntilNextMidnightIn(tz: string | null | undefined, now: Date | number = new Date()): number {
  const nowMs = toMs(now);
  if (!Number.isFinite(nowMs)) return BAD_NOW_RETRY_MS;

  const deviceMidnight = (): number => {
    const m = new Date(nowMs);
    m.setHours(24, 0, MIDNIGHT_MARGIN_MS / 1000, 0);
    return m.getTime() - nowMs;
  };
  if (!tz || tz === deviceZone()) return deviceMidnight();

  const day = (p: ZonedParts) => p.year * 10_000 + p.month * 100 + p.day;
  const today = partsIn(tz, nowMs);
  if (!today) return deviceMidnight();
  const k0 = day(today);

  const MIN = 60_000;
  let lo = Math.floor(nowMs / MIN); // a minute still on today's date (now's own)
  let hi = lo + 49 * 60; // 49 h ahead is always a later date, whatever the DST
  const end = partsIn(tz, hi * MIN);
  if (!end || day(end) <= k0) return deviceMidnight();
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    const p = partsIn(tz, mid * MIN);
    if (!p) return deviceMidnight();
    if (day(p) > k0) hi = mid;
    else lo = mid;
  }
  return hi * MIN + MIDNIGHT_MARGIN_MS - nowMs;
}

/**
 * Clock text for an instant in `tz`: "h:mm AM/PM" (default) or "HH:mm" with
 * `{ hour12: false }`. With no `tz`, or the device's own zone, the output is
 * character-for-character what `PrayerTimesService.formatInstant` always produced.
 */
export function formatInstantIn(ms: number, tz?: string | null, opts: { hour12?: boolean } = {}): string {
  const p = resolveParts(ms, tz);
  if (!p) return opts.hour12 === false ? '--:--' : '-:-- --';
  if (opts.hour12 === false) return `${pad2(p.hour)}:${pad2(p.minute)}`;
  const ampm = p.hour >= 12 ? 'PM' : 'AM';
  const h12 = p.hour % 12 || 12;
  return `${h12}:${pad2(p.minute)} ${ampm}`;
}
