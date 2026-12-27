/**
 * prayerProfiles — which calculation authority a COUNTRY follows (pure; no
 * storage, no network, no React Native).
 *
 * Why this exists next to the REGIONS table (lib/prayerRegions.ts): regions are
 * coarse lat/lng boxes. Once the ISO-3166 country of the user's location is
 * known (lib/locationName.ts captures it best-effort during reverse geocoding),
 * a country row is exact where a box can only approximate — and it also gives
 * the UI a stable `authority` id to show ("Times by Umm al-Qura").
 *
 * Resolution order (profileFor):
 *   1. country code in the table  → that row,
 *   2. otherwise                  → the REGIONS box match (the historic behaviour).
 * So a user with no country (offline, geocoder blocked, older install) gets
 * exactly the times they got before this module existed.
 *
 * Every row below was chosen so that, for the country's main cities, it agrees
 * with what REGIONS already returned. It does NOT for 12 cities, where the coarse
 * REGIONS box is wrong or silent and the row is the correction: Basra, Najaf,
 * Mosul, Erbil and Kirkuk (IQ), Aqaba (JO), Hebron (PS), Mekelle (ET),
 * Banda Aceh (ID), Tamanrasset (DZ), Dakhla (MA) and Ghadames (LY). Those 12
 * are declared, each with its reason, in INTENTIONAL_DIFFERENCES in
 * __tests__/prayerProfiles.test.ts, and __tests__/qaMainParity.test.ts pins them
 * against the pristine `main` engine: any other city moving fails a test.
 * Note the table applies only once a country is known — with no country the
 * REGIONS answer (the old behaviour) is used, so those cities keep the old times.
 *
 * `COUNTRY_PROFILES` has the same shape as the future Remote Config JSON
 * `prayer_profile_by_country`; `applyRemoteProfiles()` merges such a JSON over
 * the bundled table (validated, junk entries ignored). It is deliberately NOT
 * wired to anything yet.
 */

import { AsrSchool, LatLng, MethodKey, regionFor } from './prayerRegions';

// ══════════════════════════════════════════════
// AUTHORITY KEYS
// ══════════════════════════════════════════════

/**
 * Stable id of the authority behind a calculation method. The UI localises it as
 * `prayer.authority.<key>`; `authorityEnglishName` is only the fallback text.
 * Never rename a key — they are persisted in Remote Config JSON and i18n files.
 */
export type AuthorityKey =
  | 'umm_al_qura'
  | 'diyanet'
  | 'mwl'
  | 'isna'
  | 'egyptian'
  | 'karachi'
  | 'tehran'
  | 'kuwait'
  | 'qatar'
  | 'dubai'
  | 'singapore'
  | 'moonsighting';

/** One authority per adhan calculation method. */
const METHOD_AUTHORITY: Record<MethodKey, AuthorityKey> = {
  UmmAlQura: 'umm_al_qura',
  Turkey: 'diyanet',
  MuslimWorldLeague: 'mwl',
  NorthAmerica: 'isna',
  Egyptian: 'egyptian',
  Karachi: 'karachi',
  Tehran: 'tehran',
  Kuwait: 'kuwait',
  Qatar: 'qatar',
  Dubai: 'dubai',
  Singapore: 'singapore',
  MoonsightingCommittee: 'moonsighting',
};

export const METHOD_KEYS = Object.keys(METHOD_AUTHORITY) as MethodKey[];
/** Every key the type allows (used to validate remote JSON). */
export const AUTHORITY_KEYS = Object.values(METHOD_AUTHORITY) as AuthorityKey[];
/**
 * The keys a user can actually see today (the bundled table and REGIONS never
 * resolve to `moonsighting`). The UI needs `prayer.authority.<key>` (+ `.full`) strings
 * for exactly these; `moonsighting` is reserved until a profile first uses it.
 */
export const ACTIVE_AUTHORITY_KEYS = AUTHORITY_KEYS.filter((k) => k !== 'moonsighting');

export function authorityKeyFor(method: MethodKey): AuthorityKey {
  return METHOD_AUTHORITY[method] ?? 'mwl';
}

/** Same wording as docs/design/sehri-iftar-gc.md C1 (the on-screen English names). */
const AUTHORITY_ENGLISH: Record<AuthorityKey, string> = {
  umm_al_qura: 'Umm al-Qura, Makkah',
  diyanet: 'Diyanet, Türkiye',
  mwl: 'Muslim World League',
  isna: 'ISNA (North America)',
  egyptian: 'Egyptian Survey Authority',
  karachi: 'Islamic Sciences, Karachi',
  tehran: 'Univ. of Tehran',
  kuwait: 'Ministry of Awqaf, Kuwait',
  qatar: 'Ministry of Awqaf, Qatar',
  dubai: 'Dubai (UAE)',
  // adhan's "Singapore" method (Fajr 20° / Isha 18°) is the one MUIS (Singapore),
  // JAKIM (Malaysia) and Kemenag (Indonesia) all publish; it is attributed to MUIS.
  singapore: 'MUIS, Singapore',
  moonsighting: 'Moonsighting Committee',
};

/** Fallback English text for an authority (the UI should prefer its i18n key). */
export function authorityEnglishName(key: AuthorityKey): string {
  return AUTHORITY_ENGLISH[key] ?? AUTHORITY_ENGLISH.mwl;
}

// ══════════════════════════════════════════════
// COUNTRY TABLE
// ══════════════════════════════════════════════

export interface PrayerProfile {
  method: MethodKey;
  /** Asr school the country's published timetables use. */
  asr: AsrSchool;
  authority: AuthorityKey;
}

/**
 * ISO-3166 alpha-2 → profile. Plain data, same shape as the Remote Config JSON.
 */
export const COUNTRY_PROFILES: Readonly<Record<string, PrayerProfile>> = {
  // ── South Asia (Hanafi) ──
  PK: { method: 'Karachi', asr: 'hanafi', authority: 'karachi' },
  // Kerala / Malabar (Shafi'i) is carved out in profileFor — see SHAFII_POCKETS.
  IN: { method: 'Karachi', asr: 'hanafi', authority: 'karachi' },
  BD: { method: 'Karachi', asr: 'hanafi', authority: 'karachi' },
  AF: { method: 'Karachi', asr: 'hanafi', authority: 'karachi' },

  // ── South-East Asia: the Fajr 20° / Isha 18° method (Kemenag, JAKIM, MUIS) ──
  ID: { method: 'Singapore', asr: 'standard', authority: 'singapore' },
  MY: { method: 'Singapore', asr: 'standard', authority: 'singapore' },
  SG: { method: 'Singapore', asr: 'standard', authority: 'singapore' },
  BN: { method: 'Singapore', asr: 'standard', authority: 'singapore' },

  // ── Turkey: Diyanet publishes the single-shadow Asr (see REGIONS) ──
  TR: { method: 'Turkey', asr: 'standard', authority: 'diyanet' },

  // ── Iran ──
  IR: { method: 'Tehran', asr: 'standard', authority: 'tehran' },

  // ── Arabian Peninsula ──
  SA: { method: 'UmmAlQura', asr: 'standard', authority: 'umm_al_qura' },
  OM: { method: 'UmmAlQura', asr: 'standard', authority: 'umm_al_qura' },
  BH: { method: 'UmmAlQura', asr: 'standard', authority: 'umm_al_qura' },
  YE: { method: 'UmmAlQura', asr: 'standard', authority: 'umm_al_qura' },
  AE: { method: 'Dubai', asr: 'standard', authority: 'dubai' },
  QA: { method: 'Qatar', asr: 'standard', authority: 'qatar' },
  KW: { method: 'Kuwait', asr: 'standard', authority: 'kuwait' },

  // ── Egypt, the Levant, the Nile valley and East Africa: Egyptian General Authority ──
  EG: { method: 'Egyptian', asr: 'standard', authority: 'egyptian' },
  JO: { method: 'Egyptian', asr: 'standard', authority: 'egyptian' },
  SY: { method: 'Egyptian', asr: 'standard', authority: 'egyptian' },
  LB: { method: 'Egyptian', asr: 'standard', authority: 'egyptian' },
  PS: { method: 'Egyptian', asr: 'standard', authority: 'egyptian' },
  LY: { method: 'Egyptian', asr: 'standard', authority: 'egyptian' },
  SD: { method: 'Egyptian', asr: 'standard', authority: 'egyptian' },
  ET: { method: 'Egyptian', asr: 'standard', authority: 'egyptian' },
  SO: { method: 'Egyptian', asr: 'standard', authority: 'egyptian' },
  KE: { method: 'Egyptian', asr: 'standard', authority: 'egyptian' },
  TZ: { method: 'Egyptian', asr: 'standard', authority: 'egyptian' },
  SN: { method: 'Egyptian', asr: 'standard', authority: 'egyptian' },
  // TODO(owner): the owner's addendum maps NG → MWL, but the engine has always given
  // Nigeria the Egyptian method (REGIONS "North & East Africa") and the golden test pins
  // Lagos against Aladhan method 5 (Egyptian). With no independent evidence that MWL is
  // what Nigerian timetables follow, this row KEEPS THE CURRENT behaviour. To switch:
  // change it to { method: 'MuslimWorldLeague', asr: 'standard', authority: 'mwl' },
  // regenerate the Lagos/Kano golden references, and update prayerProfiles.test.ts.
  NG: { method: 'Egyptian', asr: 'standard', authority: 'egyptian' },

  // Iraq: the REGIONS boxes are incoherent here (Baghdad → Egyptian, Mosul → Diyanet, Basra and
  // Najaf → Umm al-Qura). Baghdad's CURRENT answer is kept for the whole country, so the capital
  // does not move; Mosul, Basra and Najaf stop borrowing Turkey's / Saudi Arabia's authority.
  // TODO(owner): Iraqi Sunni and Shia endowments publish their own timetables — confirm.
  IQ: { method: 'Egyptian', asr: 'standard', authority: 'egyptian' },

  // ── Maghreb: Muslim World League (18° / 17°) ──
  DZ: { method: 'MuslimWorldLeague', asr: 'standard', authority: 'mwl' },
  MA: { method: 'MuslimWorldLeague', asr: 'standard', authority: 'mwl' },
  TN: { method: 'MuslimWorldLeague', asr: 'standard', authority: 'mwl' },

  // ── Central Asia (Hanafi) ──
  UZ: { method: 'MuslimWorldLeague', asr: 'hanafi', authority: 'mwl' },
  KZ: { method: 'MuslimWorldLeague', asr: 'hanafi', authority: 'mwl' },
  KG: { method: 'MuslimWorldLeague', asr: 'hanafi', authority: 'mwl' },
  TJ: { method: 'MuslimWorldLeague', asr: 'hanafi', authority: 'mwl' },
  TM: { method: 'MuslimWorldLeague', asr: 'hanafi', authority: 'mwl' },
  // CN is deliberately absent: Xinjiang is already Hanafi via the REGIONS "Central Asia"
  // box, while Beijing and the east fall through to the worldwide default (standard Asr).
  // A single country row would change one of the two, with nothing independent to say which.

  // ── Sri Lanka: Shafi'i majority (also what REGIONS gives) ──
  LK: { method: 'Karachi', asr: 'standard', authority: 'karachi' },

  // ── North America: ISNA ──
  US: { method: 'NorthAmerica', asr: 'standard', authority: 'isna' },
  CA: { method: 'NorthAmerica', asr: 'standard', authority: 'isna' },

  // ── Europe, southern Africa, Oceania: Muslim World League ──
  GB: { method: 'MuslimWorldLeague', asr: 'standard', authority: 'mwl' },
  DE: { method: 'MuslimWorldLeague', asr: 'standard', authority: 'mwl' },
  FR: { method: 'MuslimWorldLeague', asr: 'standard', authority: 'mwl' },
  NL: { method: 'MuslimWorldLeague', asr: 'standard', authority: 'mwl' },
  ES: { method: 'MuslimWorldLeague', asr: 'standard', authority: 'mwl' },
  ZA: { method: 'MuslimWorldLeague', asr: 'standard', authority: 'mwl' },
  AU: { method: 'MuslimWorldLeague', asr: 'standard', authority: 'mwl' },
  NZ: { method: 'MuslimWorldLeague', asr: 'standard', authority: 'mwl' },
};

/**
 * Region names (lib/prayerRegions.ts) that are carved OUT of a broader country
 * default because the community there differs (Shafi'i Kerala inside Hanafi
 * India). Inside one of these the REGIONS answer beats the country row, so adding
 * the country table can never move a Kerala user to the Hanafi Asr.
 */
const SHAFII_POCKETS: ReadonlySet<string> = new Set(['Sri Lanka', 'Kerala & Malabar coast']);

// ══════════════════════════════════════════════
// REMOTE OVERRIDES (unwired — see header)
// ══════════════════════════════════════════════

let remoteOverrides: Record<string, PrayerProfile> = {};

const ISO2 = /^[A-Z]{2}$/;

/** "pk", " PK " → "PK"; anything that is not a 2-letter code → undefined. */
export function normalizeCountry(country: string | null | undefined): string | undefined {
  if (typeof country !== 'string') return undefined;
  const c = country.trim().toUpperCase();
  return ISO2.test(c) ? c : undefined;
}

function isMethodKey(x: unknown): x is MethodKey {
  return typeof x === 'string' && (METHOD_KEYS as string[]).includes(x);
}
function isAuthorityKey(x: unknown): x is AuthorityKey {
  return typeof x === 'string' && (AUTHORITY_KEYS as string[]).includes(x);
}

/** Validate one remote entry. `authority` is optional (derived from the method). */
function parseProfile(raw: any): PrayerProfile | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  if (!isMethodKey(raw.method)) return null;
  if (raw.asr !== 'standard' && raw.asr !== 'hanafi') return null;
  if (raw.authority !== undefined && !isAuthorityKey(raw.authority)) return null;
  return { method: raw.method, asr: raw.asr, authority: raw.authority ?? authorityKeyFor(raw.method) };
}

/**
 * Merge a Remote-Config-shaped JSON (object or JSON string) over the bundled
 * table. Entries with a bad country code, unknown method, unknown Asr school or
 * unknown authority are ignored; the rest apply. Never throws. Calling it again
 * REPLACES the previous overrides (the remote value is the whole truth).
 */
export function applyRemoteProfiles(json: unknown): { applied: string[]; rejected: string[] } {
  const out = { applied: [] as string[], rejected: [] as string[] };
  let data: unknown = json;
  if (typeof json === 'string') {
    try { data = JSON.parse(json); } catch { return out; }
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return out;

  const next: Record<string, PrayerProfile> = {};
  for (const [key, value] of Object.entries(data as Record<string, unknown>)) {
    const code = ISO2.test(key) ? key : undefined; // keys must already be upper-case ISO-2
    const profile = code ? parseProfile(value) : null;
    if (code && profile) {
      next[code] = profile;
      out.applied.push(code);
    } else {
      out.rejected.push(key);
    }
  }
  remoteOverrides = next;
  return out;
}

/** Drop any remote overrides (tests / sign-out). */
export function resetRemoteProfiles(): void {
  remoteOverrides = {};
}

// ══════════════════════════════════════════════
// LOOKUP
// ══════════════════════════════════════════════

/** The profile row for a country (remote override first), or undefined. */
export function countryProfile(country: string | null | undefined): PrayerProfile | undefined {
  const c = normalizeCountry(country);
  if (!c) return undefined;
  const p = remoteOverrides[c] ?? COUNTRY_PROFILES[c];
  return p ? { ...p } : undefined;
}

/**
 * Method + Asr school + authority for a place.
 * Country row when the country is known and listed; otherwise the REGIONS match.
 */
export function profileFor(coords: LatLng, country?: string | null): PrayerProfile {
  const region = regionFor(coords);
  const row = countryProfile(country);
  if (row && !SHAFII_POCKETS.has(region.name)) return row;
  return { method: region.method, asr: region.asr, authority: authorityKeyFor(region.method) };
}
