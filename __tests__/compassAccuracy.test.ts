/**
 * Qibla polish: compass accuracy (lib/compassAccuracy.ts) and the ±3° success cue
 * (isPreciselyFacing in lib/qiblahService.ts). The bearing maths itself is covered by qiblah.test.ts.
 */

import {
  accuracyFromHeading,
  accuracyFromStats,
  createAccuracyMonitor,
  fieldStats,
} from '../lib/compassAccuracy';
import { calculateQiblahBearing, isFacingQibla, isPreciselyFacing, PRECISE_ENTER_DEG } from '../lib/qiblahService';

/** A phone held flat in a 45 µT field (30 µT horizontal), turned steadily; optional offset/noise. */
function samples(n: number, opts: { offset?: [number, number, number]; jitterDeg?: number; turnDegPerSample?: number } = {}) {
  const [ox, oy, oz] = opts.offset ?? [0, 0, 0];
  const out: Array<{ x: number; y: number; z: number; heading: number }> = [];
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  for (let i = 0; i < n; i++) {
    const h = (i * (opts.turnDegPerSample ?? 2) + (opts.jitterDeg ?? 0) * rand() + 360) % 360;
    const a = (h * Math.PI) / 180;
    out.push({ x: 30 * Math.cos(a) + ox, y: -30 * Math.sin(a) + oy, z: -33.5 + oz, heading: h });
  }
  return out;
}

describe('accuracyFromHeading', () => {
  it('reads Android levels 0–3', () => {
    expect(accuracyFromHeading(3, 'android')).toBe('high');
    expect(accuracyFromHeading(2, 'android')).toBe('medium');
    expect(accuracyFromHeading(1, 'android')).toBe('low');
    expect(accuracyFromHeading(0, 'android')).toBe('low');
  });
  it('reads iOS degrees of error', () => {
    expect(accuracyFromHeading(5, 'ios')).toBe('high');
    expect(accuracyFromHeading(20, 'ios')).toBe('medium');
    expect(accuracyFromHeading(40, 'ios')).toBe('low');
    expect(accuracyFromHeading(-1, 'ios')).toBe('low');
  });
  it('is unknown without a value', () => {
    expect(accuracyFromHeading(undefined, 'android')).toBeNull();
    expect(accuracyFromHeading(NaN, 'ios')).toBeNull();
  });
});

describe('field statistics', () => {
  it('a calibrated sensor turning steadily is high: Earth-strength field, steady, no noise', () => {
    const st = fieldStats(samples(45))!;
    expect(st.strength).toBeCloseTo(45, 0);
    expect(st.swing).toBeLessThan(0.01);
    expect(st.noise).toBeLessThan(0.01); // a steady turn is not noise
    expect(accuracyFromStats(st)).toBe('high');
  });

  it('a hard-iron offset makes the strength swing as the phone turns: low', () => {
    const st = fieldStats(samples(45, { offset: [25, -10, 0], turnDegPerSample: 8 }))!;
    expect(st.swing).toBeGreaterThan(0.3);
    expect(accuracyFromStats(st)).toBe('low');
  });

  it('a magnet nearby (field far too strong) is low', () => {
    expect(accuracyFromStats({ strength: 140, swing: 0.02, noise: 1 })).toBe('low');
  });

  it('a field just outside the normal range, or a jittery heading, is medium', () => {
    expect(accuracyFromStats({ strength: 70, swing: 0.02, noise: 1 })).toBe('medium');
    expect(accuracyFromStats({ strength: 45, swing: 0.02, noise: 6 })).toBe('medium');
    expect(accuracyFromStats({ strength: 45, swing: 0.02, noise: 12 })).toBe('low');
  });

  it('the worst signal wins', () => {
    expect(accuracyFromStats({ strength: 45, swing: 0.5, noise: 0 })).toBe('low');
  });
});

describe('createAccuracyMonitor', () => {
  it('is unknown until it has enough samples, then reports at once', () => {
    const m = createAccuracyMonitor(45, 12);
    const good = samples(60);
    for (let i = 0; i < 14; i++) expect(m.push(good[i].x, good[i].y, good[i].z, good[i].heading)).toBeNull();
    expect(m.push(good[14].x, good[14].y, good[14].z, good[14].heading)).toBe('high');
  });

  it('needs a level to hold before switching, so one bad sample cannot flicker the ring', () => {
    const m = createAccuracyMonitor(5, 3);
    expect(m.pushLevel('high')).toBe('high');
    expect(m.pushLevel('low')).toBe('high');
    expect(m.pushLevel('high')).toBe('high'); // the run is broken
    expect(m.pushLevel('low')).toBe('high');
    expect(m.pushLevel('low')).toBe('high');
    expect(m.pushLevel('low')).toBe('low'); // held three times
  });

  it('reset forgets everything (recalibrate)', () => {
    const m = createAccuracyMonitor();
    m.pushLevel('low');
    m.reset();
    expect(m.current()).toBeNull();
  });

  it('ignores non-finite samples', () => {
    const m = createAccuracyMonitor();
    expect(m.push(NaN, 1, 1, 0)).toBeNull();
  });
});

describe('isPreciselyFacing (±3° success cue)', () => {
  const qibla = calculateQiblahBearing(24.8607, 67.0011); // Karachi

  it('enters within 3°, leaves past 4.5°', () => {
    expect(isPreciselyFacing(false, qibla, qibla + PRECISE_ENTER_DEG)).toBe(true);
    expect(isPreciselyFacing(false, qibla, qibla + 3.5)).toBe(false);
    expect(isPreciselyFacing(true, qibla, qibla - 4)).toBe(true);
    expect(isPreciselyFacing(true, qibla, qibla - 5)).toBe(false);
  });

  it('works across the 0°/360° seam', () => {
    expect(isPreciselyFacing(false, 359, 1)).toBe(true);
    expect(isPreciselyFacing(false, 1, 357)).toBe(false);
  });

  it('is always inside "facing" (it never fires while the text says turn)', () => {
    for (let off = -10; off <= 10; off += 0.5) {
      if (isPreciselyFacing(false, qibla, qibla + off)) expect(isFacingQibla(false, qibla, qibla + off)).toBe(true);
    }
  });
});
