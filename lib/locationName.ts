/**
 * Human-readable place names (and the ISO country code) for a coordinate.
 *
 * Prayer times are computed from coordinates and never WAIT for this. The name is a
 * nicety, resolved best-effort over the network with short timeouts, and the UI falls
 * back to correctly-signed coordinates ("31.52°N, 74.36°E") when it can't be found
 * (offline, blocked, rate-limited). The country code only refines which authority's
 * profile is used (lib/prayerProfiles.ts); without it the region boxes decide, which
 * is what every user got before the country was captured.
 */

import * as Location from 'expo-location';

/** "31.52°N, 74.36°E" — hemisphere-correct (the old screen hard-coded N/E). */
export function formatCoords(lat: number, lng: number): string {
  const ns = lat >= 0 ? 'N' : 'S';
  const ew = lng >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(2)}°${ns}, ${Math.abs(lng).toFixed(2)}°${ew}`;
}

async function fetchJson(url: string, headers: Record<string, string>, timeoutMs: number): Promise<any> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { headers, signal: ctrl.signal });
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

function join(city: string, country: string): string {
  if (city && country) return `${city}, ${country}`;
  return city || country || '';
}

/** "pk", " PK " → "PK"; anything that is not a 2-letter code → undefined. */
function isoCountry(code: unknown): string | undefined {
  if (typeof code !== 'string') return undefined;
  const c = code.trim().toUpperCase();
  return /^[A-Z]{2}$/.test(c) ? c : undefined;
}

export interface ResolvedLocation {
  /** "City, Country" — '' when nothing could be resolved. */
  name: string;
  /** ISO-3166 alpha-2 country code, upper-case, when a geocoder reported one. */
  country?: string;
}

/**
 * City, Country AND the ISO country code for a coordinate. Waterfall: BigDataCloud →
 * Nominatim → expo-location. The country code is best-effort and never blocks the
 * name: it is what lets the prayer engine pick a country profile
 * (lib/prayerProfiles.ts). `name` is '' when nothing could be resolved.
 */
export async function resolveLocation(lat: number, lng: number, timeoutMs = 6000): Promise<ResolvedLocation> {
  // 1. BigDataCloud (accurate, free, no key)
  try {
    const d = await fetchJson(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=en`,
      { Accept: 'application/json' },
      timeoutMs,
    );
    const name = join(d?.city || d?.locality || d?.principalSubdivision || '', d?.countryName || '');
    if (name) return { name, country: isoCountry(d?.countryCode) };
  } catch {}

  // 2. Nominatim
  try {
    const d = await fetchJson(
      `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json&addressdetails=1&accept-language=en&zoom=10`,
      { 'User-Agent': 'SukoonApp/1.0', Accept: 'application/json' },
      timeoutMs,
    );
    const a = d?.address;
    if (a) {
      const name = join(a.city || a.state_district || a.county || a.state || a.town || '', a.country || '');
      if (name) return { name, country: isoCountry(a.country_code) };
    }
  } catch {}

  // 3. Platform geocoder
  try {
    const [geo] = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng });
    if (geo) {
      const name = join(geo.city || geo.district || geo.subregion || geo.region || '', geo.country || '');
      if (name) return { name, country: isoCountry(geo.isoCountryCode) };
    }
  } catch {}

  return { name: '' };
}

/**
 * City, Country for a coordinate ('' when nothing could be resolved).
 * Same behaviour as always — see `resolveLocation` for the variant that also returns the country code.
 */
export async function resolveLocationName(lat: number, lng: number, timeoutMs = 6000): Promise<string> {
  return (await resolveLocation(lat, lng, timeoutMs)).name;
}
