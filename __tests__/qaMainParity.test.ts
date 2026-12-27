/**
 * QA regression pin against `main` (bfae82d) — 221 world cities × 12 dates × 6 times.
 *
 * __tests__/fixtures/mainBaselineGrid.json holds a hash per city-date of what the PRISTINE main engine
 * produced (resolveSettings(coords), no country, no prefs). This file proves, for the branch engine:
 *
 *   1. no country, |lat| <= 48 (every hemisphere) .......... bit-for-bit identical, all six times;
 *   2. no country, north of 48° ............................ identical (the high-latitude rule is Auto);
 *   3. no country, south of -48° ........................... ONLY Fajr and Isha differ (the one declared
 *      behaviour change: 'auto' is now one-seventh in the south too, where adhan's recommended() said
 *      middle-of-the-night);
 *   4. the CORRECT country supplied ........................ moves the times of exactly the cities in
 *      COUNTRY_ROW_MOVES below and nobody else. All 12 are declared, with a verified reason, in
 *      INTENTIONAL_DIFFERENCES (prayerProfiles.test.ts): the first 7 by the developers, the last 5
 *      (QA-01: Banda Aceh, Hebron, Erbil, Kirkuk, Mekelle) were found by this grid and declared
 *      afterwards. A city that moves and is NOT declared there fails below.
 *
 * To regenerate the fixture (only if main's behaviour is deliberately superseded): compile main's
 * lib/prayerEngine.ts + hijri.ts and hash `computeDay` per city-date as described in the fixture's `meta`.
 */

import * as fs from 'fs';
import * as crypto from 'crypto';
import * as path from 'path';
import { computeDay, PRAYER_ORDER, resolveSettings } from '../lib/prayerEngine';

interface City { cc: string; name: string; lat: number; lng: number }
const FIX = path.join(__dirname, 'fixtures');
const cities: City[] = JSON.parse(fs.readFileSync(path.join(FIX, 'qaCities.json'), 'utf8'));
const base: { meta: { dates: string[] }; cities: Record<string, { all: string[]; partial: string[] }> } = JSON.parse(
  fs.readFileSync(path.join(FIX, 'mainBaselineGrid.json'), 'utf8'),
);
const DATES = base.meta.dates.map((s) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
});

const sha = (parts: string[]) => crypto.createHash('sha1').update(parts.join(',')).digest('hex').slice(0, 10);
function hashes(times: Record<string, Date>): { all: string; partial: string } {
  const ms = PRAYER_ORDER.map((k) => String(times[k].getTime()));
  return { all: sha(ms), partial: sha([ms[1], ms[2], ms[3], ms[4]]) };
}

const key = (c: City) => `${c.cc}|${c.name}`;
const isNorthOrMid = (c: City) => c.lat >= -48; // |lat| <= 48, or north of 48
const isSouthHigh = (c: City) => c.lat < -48;

/** Cities whose times change when their country's profile row is applied (vs main). */
const COUNTRY_ROW_MOVES: { key: string; declared: boolean; why: string }[] = [
  { key: 'IQ|Basra', declared: true, why: 'UmmAlQura → Egyptian (Iraq row)' },
  { key: 'IQ|Najaf', declared: true, why: 'UmmAlQura → Egyptian (Iraq row)' },
  { key: 'IQ|Mosul', declared: true, why: 'Turkey → Egyptian (Iraq row)' },
  { key: 'JO|Aqaba', declared: true, why: 'UmmAlQura → Egyptian (Jordan row)' },
  { key: 'DZ|Tamanrasset', declared: true, why: 'Egyptian → MWL (Algeria row)' },
  { key: 'MA|Dakhla', declared: true, why: 'Egyptian → MWL (Morocco row)' },
  { key: 'LY|Ghadames', declared: true, why: 'MWL → Egyptian (Libya row)' },
  // QA-01: found by this grid, now declared in INTENTIONAL_DIFFERENCES as well
  { key: 'ID|Banda Aceh', declared: true, why: 'Karachi/Hanafi (South-Asia box wrongly covers Aceh) → Singapore/standard: Asr −60 min, Fajr −9 min' },
  { key: 'PS|Hebron', declared: true, why: 'UmmAlQura (north-west-Arabia box) → Egyptian: Isha −40 min, Fajr −6 min' },
  { key: 'IQ|Erbil', declared: true, why: 'MWL (world default) → Egyptian: Fajr −12 min' },
  { key: 'IQ|Kirkuk', declared: true, why: 'MWL (world default) → Egyptian: Fajr −11 min' },
  { key: 'ET|Mekelle', declared: true, why: 'UmmAlQura (Arabian-Peninsula box) → Egyptian: Isha −49 min, Fajr −5 min' },
];

describe('the fixture is what it says it is', () => {
  it('covers every city × 12 dates', () => {
    expect(cities.length).toBeGreaterThanOrEqual(200);
    expect(DATES).toHaveLength(12);
    for (const c of cities) {
      expect(base.cities[key(c)].all).toHaveLength(12);
      expect(base.cities[key(c)].partial).toHaveLength(12);
    }
  });
  it('includes every REGIONS carve-out, every country-table country and both hemispheres above 48°', () => {
    const have = new Set(cities.map((c) => c.cc));
    for (const cc of 'PK IN BD AF LK ID MY SG BN TR IR SA OM YE BH AE QA KW EG JO SY LB PS LY SD ET SO KE TZ SN NG IQ DZ MA TN UZ KZ KG TJ TM US CA GB DE FR NL ES ZA AU NZ'.split(' ')) {
      expect(have.has(cc)).toBe(true);
    }
    expect(cities.some((c) => c.lat > 48)).toBe(true);
    expect(cities.some((c) => c.lat < -48)).toBe(true);
  });
});

describe('no country, no prefs: the branch engine vs main', () => {
  const mid = cities.filter(isNorthOrMid);
  it.each(mid.map((c) => [key(c), c] as const))('%s: all six times identical on all 12 dates', (_n, c) => {
    const s = resolveSettings({ lat: c.lat, lng: c.lng });
    const got = DATES.map((d) => hashes(computeDay({ lat: c.lat, lng: c.lng }, d, s) as any).all);
    expect(got).toEqual(base.cities[key(c)].all);
  });

  const south = cities.filter(isSouthHigh);
  it.each(south.map((c) => [key(c), c] as const))('%s (south of 48°): sunrise, Dhuhr, Asr and Maghrib identical; only Fajr/Isha may move', (_n, c) => {
    const s = resolveSettings({ lat: c.lat, lng: c.lng });
    const got = DATES.map((d) => hashes(computeDay({ lat: c.lat, lng: c.lng }, d, s) as any).partial);
    expect(got).toEqual(base.cities[key(c)].partial);
  });

  it('the declared southern change is real: Ushuaia moves Fajr/Isha on most dates', () => {
    const c = cities.find((x) => x.name === 'Ushuaia')!;
    const s = resolveSettings({ lat: c.lat, lng: c.lng });
    const moved = DATES.filter((d, i) => hashes(computeDay({ lat: c.lat, lng: c.lng }, d, s) as any).all !== base.cities[key(c)].all[i]);
    expect(moved.length).toBeGreaterThanOrEqual(6);
  });
});

describe('with the correct country: exactly the pinned cities move', () => {
  it('the set of cities whose times differ from main is COUNTRY_ROW_MOVES, no more, no less', () => {
    const moved: string[] = [];
    for (const c of cities.filter(isNorthOrMid)) {
      const s = resolveSettings({ lat: c.lat, lng: c.lng }, undefined, c.cc);
      const any = DATES.some((d, i) => hashes(computeDay({ lat: c.lat, lng: c.lng }, d, s) as any).all !== base.cities[key(c)].all[i]);
      if (any) moved.push(key(c));
    }
    expect(moved.sort()).toEqual(COUNTRY_ROW_MOVES.map((m) => m.key).sort());
  });

  it('QA-01 (fixed): every one of those moves is declared in prayerProfiles.test.ts INTENTIONAL_DIFFERENCES', () => {
    const src = fs.readFileSync(path.join(__dirname, 'prayerProfiles.test.ts'), 'utf8');
    const declaredNames = [...src.matchAll(/country: '(\w+)', name: '([^']+)'/g)].map((m) => `${m[1]}|${m[2]}`);
    const undeclared = COUNTRY_ROW_MOVES.map((m) => m.key).filter((k) => !declaredNames.includes(k));
    expect(undeclared).toEqual([]);
    expect(COUNTRY_ROW_MOVES.filter((m) => !m.declared)).toEqual([]);
    expect(declaredNames.sort()).toEqual(COUNTRY_ROW_MOVES.map((m) => m.key).sort()); // and nothing declared that does not move
  });

  it('north of 48° nothing moves with a country (London, Berlin, Edmonton, Astana, Glasgow…)', () => {
    for (const c of cities.filter((x) => x.lat > 48)) {
      const s = resolveSettings({ lat: c.lat, lng: c.lng }, undefined, c.cc);
      DATES.forEach((d, i) => {
        expect({ c: key(c), i, h: hashes(computeDay({ lat: c.lat, lng: c.lng }, d, s) as any).all }).toEqual({ c: key(c), i, h: base.cities[key(c)].all[i] });
      });
    }
  });
});
