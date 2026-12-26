/**
 * prayerRegions — the offline REGION → AUTHORITY table (pure; no storage, no
 * network, no React Native).
 *
 * Moved verbatim out of lib/prayerEngine.ts so that lib/prayerProfiles.ts (the
 * country-level table, which falls back to these regions) and the engine (which
 * asks the profiles for a method) do not import each other in a cycle. Everything
 * here is still re-exported from lib/prayerEngine.ts, so existing imports keep
 * working unchanged.
 */

import { CalculationMethod } from 'adhan';

export type MethodKey = Exclude<keyof typeof CalculationMethod, 'Other'>;
export type AsrSchool = 'standard' | 'hanafi';

export interface LatLng {
  lat: number;
  lng: number;
}

// ══════════════════════════════════════════════
// REGION → AUTHORITY (offline, deterministic)
// ══════════════════════════════════════════════

type Region = {
  name: string;
  method: MethodKey;
  /** Asr school the region's published timetables use. */
  asr: AsrSchool;
  /** Either a lat/lng box or a polygon of [lat, lng] vertices. */
  box?: { latMin: number; latMax: number; lngMin: number; lngMax: number };
  poly?: [number, number][];
};

/** Ray-casting point-in-polygon. Vertices are [lat, lng]. */
function inPolygon(lat: number, lng: number, poly: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [yi, xi] = poly[i];
    const [yj, xj] = poly[j];
    const crosses = yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi;
    if (crosses) inside = !inside;
  }
  return inside;
}

/**
 * Ordered most-specific → least-specific; the FIRST match wins, so a carve-out
 * must sit above the broader region it is cut from. Anything not matched
 * (Europe, Russia, East Asia, the Americas south of Mexico, southern Africa,
 * Oceania…) gets the Muslim World League with the standard Asr — the widely
 * accepted global default.
 *
 * This is a deliberately coarse table of regional authorities, not a country-
 * border database; its accuracy is pinned by the city matrix in
 * __tests__/prayerEngine.test.ts and the reference times in
 * __tests__/prayerGolden.test.ts.
 */
const REGIONS: Region[] = [
  // ── Gulf states that publish their own timetable ──
  { name: 'Kuwait', method: 'Kuwait', asr: 'standard', box: { latMin: 28.5, latMax: 30.2, lngMin: 46.5, lngMax: 48.6 } },
  { name: 'Qatar', method: 'Qatar', asr: 'standard', box: { latMin: 24.4, latMax: 26.3, lngMin: 50.6, lngMax: 51.8 } },
  { name: 'UAE', method: 'Dubai', asr: 'standard', box: { latMin: 22.6, latMax: 26.3, lngMin: 51.8, lngMax: 56.5 } },
  {
    name: 'Iran',
    method: 'Tehran',
    asr: 'standard',
    poly: [
      [39.4, 44.0], [38.4, 48.9], [37.3, 50.3], [36.9, 54.0], [37.4, 57.0], [37.4, 60.4],
      [35.0, 61.2], [31.0, 61.7], [25.3, 61.6], [25.2, 57.0], [27.0, 56.3], [26.5, 54.0],
      [27.0, 51.5], [28.9, 50.8], [30.0, 48.9], [30.4, 48.2], [32.0, 47.7], [34.0, 45.8],
      [35.8, 45.2], [37.0, 44.8], [38.3, 44.3],
    ],
  },
  // Diyanet's official timetables use the single-shadow Asr even though most Turks are
  // Hanafi — a Hanafi default here would put Asr ~40 min later than every Turkish timetable.
  { name: 'Turkey', method: 'Turkey', asr: 'standard', box: { latMin: 36.3, latMax: 42.2, lngMin: 26.0, lngMax: 44.8 } },

  // ── Egypt, the Levant and the Arabian Peninsula ──
  { name: 'Egypt', method: 'Egyptian', asr: 'standard', box: { latMin: 22.0, latMax: 31.7, lngMin: 24.7, lngMax: 34.9 } },
  { name: 'Levant', method: 'Egyptian', asr: 'standard', box: { latMin: 31.7, latMax: 36.3, lngMin: 34.2, lngMax: 42.4 } },
  { name: 'Arabian Peninsula', method: 'UmmAlQura', asr: 'standard', box: { latMin: 12.5, latMax: 29.5, lngMin: 38.5, lngMax: 59.9 } },
  { name: 'North-west Arabia', method: 'UmmAlQura', asr: 'standard', box: { latMin: 27.5, latMax: 32.0, lngMin: 34.8, lngMax: 48.6 } },

  // ── Maghreb: Fajr 18–19° / Isha 17–18°, closest to the Muslim World League. It also
  //    keeps southern Spain, Portugal and Sardinia out of the Egyptian rule below. ──
  { name: 'Maghreb', method: 'MuslimWorldLeague', asr: 'standard', box: { latMin: 27.0, latMax: 38.0, lngMin: -17.5, lngMax: 11.5 } },

  // ── South Asia. The Shafi'i-majority pockets are carved out FIRST so they keep the
  //    standard Asr; everywhere else in the region Hanafi is the norm. ──
  { name: 'Sri Lanka', method: 'Karachi', asr: 'standard', box: { latMin: 5.8, latMax: 9.9, lngMin: 79.5, lngMax: 82.0 } },
  { name: 'Kerala & Malabar coast', method: 'Karachi', asr: 'standard', box: { latMin: 8.1, latMax: 12.8, lngMin: 74.8, lngMax: 77.4 } },
  // Northern edge stops at 37.3° so Dushanbe/Termez-side Central Asia is not pulled in.
  { name: 'South Asia', method: 'Karachi', asr: 'hanafi', box: { latMin: 5.5, latMax: 37.3, lngMin: 60.8, lngMax: 97.5 } },

  { name: 'Central Asia', method: 'MuslimWorldLeague', asr: 'hanafi', box: { latMin: 35.0, latMax: 55.5, lngMin: 50.0, lngMax: 88.0 } },
  { name: 'South-East Asia', method: 'Singapore', asr: 'standard', box: { latMin: -11.0, latMax: 7.5, lngMin: 95.0, lngMax: 141.0 } },
  // Libya, Sudan, the Horn, East & West Africa. Stops at 34°N so Sicily, Crete, Malta and
  // Cyprus are not swallowed.
  { name: 'North & East Africa', method: 'Egyptian', asr: 'standard', box: { latMin: -12.0, latMax: 34.0, lngMin: -18.0, lngMax: 52.0 } },
  { name: 'North America', method: 'NorthAmerica', asr: 'standard', box: { latMin: 14.0, latMax: 72.0, lngMin: -170.0, lngMax: -52.0 } },
];

export interface RegionInfo {
  name: string;
  method: MethodKey;
  asr: AsrSchool;
}

const WORLDWIDE: RegionInfo = { name: 'Worldwide', method: 'MuslimWorldLeague', asr: 'standard' };

/** The regional authority + Asr school for a coordinate. Offline and deterministic. */
export function regionFor(coords: LatLng): RegionInfo {
  const { lat, lng } = coords;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return WORLDWIDE;
  for (const r of REGIONS) {
    const hit = r.box
      ? lat >= r.box.latMin && lat <= r.box.latMax && lng >= r.box.lngMin && lng <= r.box.lngMax
      : r.poly
        ? inPolygon(lat, lng, r.poly)
        : false;
    if (hit) return { name: r.name, method: r.method, asr: r.asr };
  }
  return WORLDWIDE;
}
