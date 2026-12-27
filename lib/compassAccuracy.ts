/**
 * compassAccuracy — how far to trust the compass right now (pure: no sensors, no React).
 *
 * Two sources, matching the two compass modes on the Qibla screen:
 *
 *  • The OS heading (`Location.watchHeadingAsync`) reports its own calibration in `accuracy`:
 *    Android gives a level 0–3, iOS the maximum error in degrees (negative = invalid).
 *  • The raw magnetometer reports no accuracy at all, so it is judged from the samples:
 *      – field strength: the Earth's field is about 25–65 µT everywhere; far outside that means
 *        a magnet, metal or a sensor that has not been calibrated;
 *      – steadiness of the strength: a calibrated sensor reads the same strength whichever way
 *        the phone points; an uncalibrated one (a hard-iron offset) swings as it turns;
 *      – noise: jumps from one sample to the next that a steady turn cannot explain (the second
 *        difference of the heading, so turning the phone on purpose does not count as noise).
 *    The worst of the three wins.
 *
 * A level only changes after it has held for a short run of samples, so the ring does not flicker.
 */

export type CompassAccuracy = 'low' | 'medium' | 'high';

const RANK: Record<CompassAccuracy, number> = { low: 0, medium: 1, high: 2 };
const worst = (...levels: CompassAccuracy[]): CompassAccuracy =>
  levels.reduce((a, b) => (RANK[b] < RANK[a] ? b : a), 'high');

/** Earth's field, µT: inside GOOD is normal, outside PLAUSIBLE is interference. */
export const FIELD_GOOD_UT: readonly [number, number] = [25, 65];
export const FIELD_PLAUSIBLE_UT: readonly [number, number] = [20, 80];

/**
 * Accuracy from the OS heading event. `os` is Platform.OS: Android's `accuracy` is a level 0–3
 * (3 = high), iOS's is the error in degrees.
 */
export function accuracyFromHeading(accuracy: number | null | undefined, os: string): CompassAccuracy | null {
  if (accuracy == null || !Number.isFinite(accuracy)) return null;
  if (os === 'ios') {
    if (accuracy < 0) return 'low';
    if (accuracy <= 10) return 'high';
    if (accuracy <= 25) return 'medium';
    return 'low';
  }
  if (accuracy >= 3) return 'high';
  if (accuracy >= 2) return 'medium';
  return 'low';
}

/** Smallest signed difference b − a in degrees, in (−180, 180]. */
function angleDiff(a: number, b: number): number {
  let d = (b - a) % 360;
  if (d > 180) d -= 360;
  if (d <= -180) d += 360;
  return d;
}

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export interface FieldStats {
  /** Median field strength, µT. */
  strength: number;
  /** (max − min) / median of the strength over the window. */
  swing: number;
  /** Mean |second difference| of the heading, degrees per sample. */
  noise: number;
}

/** The verdict for one window of samples. */
export function accuracyFromStats({ strength, swing, noise }: FieldStats): CompassAccuracy {
  const field: CompassAccuracy =
    strength < FIELD_PLAUSIBLE_UT[0] || strength > FIELD_PLAUSIBLE_UT[1]
      ? 'low'
      : strength < FIELD_GOOD_UT[0] || strength > FIELD_GOOD_UT[1]
        ? 'medium'
        : 'high';
  const steady: CompassAccuracy = swing > 0.3 ? 'low' : swing > 0.12 ? 'medium' : 'high';
  const calm: CompassAccuracy = noise > 9 ? 'low' : noise > 4 ? 'medium' : 'high';
  return worst(field, steady, calm);
}

/** Statistics of a window of raw samples (x, y, z in µT, heading in degrees). */
export function fieldStats(samples: ReadonlyArray<{ x: number; y: number; z: number; heading: number }>): FieldStats | null {
  if (samples.length < 3) return null;
  const strengths = samples.map((s) => Math.hypot(s.x, s.y, s.z));
  const strength = median(strengths);
  const swing = strength > 0 ? (Math.max(...strengths) - Math.min(...strengths)) / strength : Infinity;
  let sum = 0;
  for (let i = 2; i < samples.length; i++) {
    const d1 = angleDiff(samples[i - 1].heading, samples[i].heading);
    const d0 = angleDiff(samples[i - 2].heading, samples[i - 1].heading);
    sum += Math.abs(d1 - d0);
  }
  return { strength, swing, noise: sum / (samples.length - 2) };
}

export interface AccuracyMonitor {
  /** Feed one magnetometer sample; returns the current (debounced) level, null until known. */
  push(x: number, y: number, z: number, heading: number): CompassAccuracy | null;
  /** Feed a level that is already known (the OS heading); same debouncing. */
  pushLevel(level: CompassAccuracy | null): CompassAccuracy | null;
  current(): CompassAccuracy | null;
  reset(): void;
}

/**
 * Debounced accuracy over a sliding window. `window` samples are judged together (45 ≈ 1.5 s at
 * 30 Hz); a new level must hold for `hold` consecutive samples before it is reported.
 */
export function createAccuracyMonitor(window = 45, hold = 12): AccuracyMonitor {
  let buf: Array<{ x: number; y: number; z: number; heading: number }> = [];
  let shown: CompassAccuracy | null = null;
  let pending: CompassAccuracy | null = null;
  let streak = 0;

  const settle = (level: CompassAccuracy | null): CompassAccuracy | null => {
    if (level == null) return shown;
    if (shown == null) {
      // First verdict: show it at once (an empty ring would say nothing).
      shown = level;
      pending = null;
      streak = 0;
      return shown;
    }
    if (level === shown) {
      pending = null;
      streak = 0;
      return shown;
    }
    if (level === pending) streak += 1;
    else {
      pending = level;
      streak = 1;
    }
    if (streak >= hold) {
      shown = level;
      pending = null;
      streak = 0;
    }
    return shown;
  };

  return {
    push(x, y, z, heading) {
      if (![x, y, z, heading].every(Number.isFinite)) return shown;
      buf.push({ x, y, z, heading });
      if (buf.length > window) buf = buf.slice(buf.length - window);
      if (buf.length < Math.min(15, window)) return shown;
      const stats = fieldStats(buf);
      return settle(stats ? accuracyFromStats(stats) : null);
    },
    pushLevel(level) {
      return settle(level);
    },
    current() {
      return shown;
    },
    reset() {
      buf = [];
      shown = null;
      pending = null;
      streak = 0;
    },
  };
}
