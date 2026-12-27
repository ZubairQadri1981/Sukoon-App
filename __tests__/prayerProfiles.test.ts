/**
 * prayerProfiles — the country → authority table, its fallback to REGIONS, and the
 * (unwired) Remote Config merge.
 */

import { CalculationMethod } from 'adhan';
import { MethodKey, regionFor, resolveSettings } from '../lib/prayerEngine';
import {
  ACTIVE_AUTHORITY_KEYS,
  applyRemoteProfiles,
  AUTHORITY_KEYS,
  AuthorityKey,
  authorityEnglishName,
  authorityKeyFor,
  COUNTRY_PROFILES,
  countryProfile,
  METHOD_KEYS,
  normalizeCountry,
  profileFor,
  resetRemoteProfiles,
} from '../lib/prayerProfiles';

afterEach(() => resetRemoteProfiles());

const ADHAN_METHODS = (Object.keys(CalculationMethod) as string[]).filter((m) => m !== 'Other') as MethodKey[];

describe('authority keys', () => {
  it('has one stable key per adhan method, none shared, none missing', () => {
    expect([...METHOD_KEYS].sort()).toEqual([...ADHAN_METHODS].sort());
    const keys = ADHAN_METHODS.map((m) => authorityKeyFor(m));
    expect(new Set(keys).size).toBe(ADHAN_METHODS.length);
  });

  it('covers exactly the keys the UI spec asks for (plus the reserved moonsighting key)', () => {
    const required: AuthorityKey[] = ['mwl', 'egyptian', 'karachi', 'umm_al_qura', 'dubai', 'qatar', 'kuwait', 'singapore', 'diyanet', 'tehran', 'isna'];
    expect([...ACTIVE_AUTHORITY_KEYS].sort()).toEqual([...required].sort());
    expect(AUTHORITY_KEYS).toContain('moonsighting');
    expect(ACTIVE_AUTHORITY_KEYS).not.toContain('moonsighting');
  });

  it.each([
    ['UmmAlQura', 'umm_al_qura'],
    ['Turkey', 'diyanet'],
    ['MuslimWorldLeague', 'mwl'],
    ['NorthAmerica', 'isna'],
    ['Egyptian', 'egyptian'],
    ['Karachi', 'karachi'],
    ['Tehran', 'tehran'],
    ['Kuwait', 'kuwait'],
    ['Qatar', 'qatar'],
    ['Dubai', 'dubai'],
    ['Singapore', 'singapore'],
  ] as const)('%s → %s', (method, key) => {
    expect(authorityKeyFor(method)).toBe(key);
  });

  it('every key has a fallback English name within the 26-character design budget', () => {
    for (const k of AUTHORITY_KEYS) {
      const n = authorityEnglishName(k);
      expect(n.length).toBeGreaterThan(0);
      expect(n.length).toBeLessThanOrEqual(26);
    }
    expect(authorityEnglishName('umm_al_qura')).toBe('Umm al-Qura, Makkah');
    expect(authorityEnglishName('mwl')).toBe('Muslim World League');
  });

  it('an unknown key degrades to the MWL text instead of undefined', () => {
    expect(authorityEnglishName('nope' as any)).toBe(authorityEnglishName('mwl'));
    expect(authorityKeyFor('nope' as any)).toBe('mwl');
  });

  it('REGIONS and the table can only ever resolve to a key the UI has been asked to localise', () => {
    const seen = new Set<AuthorityKey>();
    for (let lat = -60; lat <= 70; lat += 2.5) {
      for (let lng = -170; lng <= 175; lng += 2.5) seen.add(profileFor({ lat, lng }).authority);
    }
    for (const p of Object.values(COUNTRY_PROFILES)) seen.add(p.authority);
    for (const k of seen) expect(ACTIVE_AUTHORITY_KEYS).toContain(k);
    expect(seen.size).toBe(ACTIVE_AUTHORITY_KEYS.length); // and every one of them is actually reachable
  });
});

describe('COUNTRY_PROFILES shape', () => {
  const rows = Object.entries(COUNTRY_PROFILES);

  it('is a plain table of ISO-3166 alpha-2 → {method, asr, authority}', () => {
    expect(rows.length).toBeGreaterThanOrEqual(40);
    for (const [code, p] of rows) {
      expect(code).toMatch(/^[A-Z]{2}$/);
      expect(Object.keys(p).sort()).toEqual(['asr', 'authority', 'method']);
      expect(METHOD_KEYS).toContain(p.method);
      expect(['standard', 'hanafi']).toContain(p.asr);
      expect(AUTHORITY_KEYS).toContain(p.authority);
      // The authority is always the one for the method (never a stray label).
      expect(p.authority).toBe(authorityKeyFor(p.method));
    }
  });

  it('is JSON-serialisable and round-trips unchanged (same shape as the Remote Config JSON)', () => {
    expect(JSON.parse(JSON.stringify(COUNTRY_PROFILES))).toEqual(COUNTRY_PROFILES);
  });

  it("contains the ~20 largest Muslim markets plus the GCC and the diaspora markets", () => {
    const wanted = 'ID PK IN BD NG EG IR TR DZ SD IQ AF MA SA UZ ET YE MY TZ AE QA KW OM BH JO SY LB LY TN SG GB US CA DE FR ZA'.split(' ');
    for (const c of wanted) expect(COUNTRY_PROFILES[c]).toBeDefined();
  });

  it("CN is deliberately absent (Xinjiang is Hanafi via REGIONS; one row would move Beijing or Urumqi)", () => {
    expect(COUNTRY_PROFILES.CN).toBeUndefined();
    expect(profileFor({ lat: 43.8256, lng: 87.6168 }, 'CN')).toMatchObject({ method: 'MuslimWorldLeague', asr: 'hanafi' }); // Urumqi
    expect(profileFor({ lat: 39.9042, lng: 116.4074 }, 'CN')).toMatchObject({ method: 'MuslimWorldLeague', asr: 'standard' }); // Beijing
  });

  it("NG keeps the CURRENT behaviour (Egyptian) — the owner's addendum says MWL; see TODO(owner) in the table", () => {
    expect(COUNTRY_PROFILES.NG).toEqual({ method: 'Egyptian', asr: 'standard', authority: 'egyptian' });
    for (const [lat, lng] of [[6.5244, 3.3792], [12.0022, 8.5919], [9.0765, 7.3986]]) {
      // Lagos, Kano, Abuja: exactly what the engine returned before the table existed.
      expect(profileFor({ lat, lng }, 'NG')).toEqual(profileFor({ lat, lng }));
      expect(resolveSettings({ lat, lng }, undefined, 'NG')).toEqual({ method: 'Egyptian', asr: 'standard' });
    }
  });
});

describe('the owner addendum mapping', () => {
  const at = { lat: 0, lng: 0 }; // coordinates are irrelevant when the country row decides
  it.each([
    ['PK', 'Karachi', 'hanafi', 'karachi'],
    ['ID', 'Singapore', 'standard', 'singapore'], // Kemenag: Fajr 20° / Isha 18°
    ['TR', 'Turkey', 'standard', 'diyanet'],
    ['MY', 'Singapore', 'standard', 'singapore'], // JAKIM
    ['SG', 'Singapore', 'standard', 'singapore'], // MUIS
    ['EG', 'Egyptian', 'standard', 'egyptian'],
    ['IR', 'Tehran', 'standard', 'tehran'],
    ['SA', 'UmmAlQura', 'standard', 'umm_al_qura'],
    ['OM', 'UmmAlQura', 'standard', 'umm_al_qura'],
    ['BH', 'UmmAlQura', 'standard', 'umm_al_qura'],
    ['YE', 'UmmAlQura', 'standard', 'umm_al_qura'],
    ['AE', 'Dubai', 'standard', 'dubai'],
    ['KW', 'Kuwait', 'standard', 'kuwait'],
    ['QA', 'Qatar', 'standard', 'qatar'],
    ['US', 'NorthAmerica', 'standard', 'isna'],
    ['CA', 'NorthAmerica', 'standard', 'isna'],
    ['GB', 'MuslimWorldLeague', 'standard', 'mwl'],
  ] as const)('%s → %s / %s / %s', (country, method, asr, authority) => {
    expect(profileFor(at, country)).toEqual({ method, asr, authority });
  });
});

describe('profileFor: country row, else REGIONS', () => {
  const lahore = { lat: 31.5204, lng: 74.3587 };
  const lagos = { lat: 6.5244, lng: 3.3792 };

  it('without a country it is exactly regionFor()', () => {
    for (const c of [lahore, lagos, { lat: 51.5, lng: -0.12 }, { lat: 25.2, lng: 55.27 }]) {
      const r = regionFor(c);
      expect(profileFor(c)).toEqual({ method: r.method, asr: r.asr, authority: authorityKeyFor(r.method) });
      expect(profileFor(c, null)).toEqual(profileFor(c));
      expect(profileFor(c, undefined)).toEqual(profileFor(c));
    }
  });

  it('a listed country wins over the region box', () => {
    expect(profileFor(lagos, 'GB')).toEqual({ method: 'MuslimWorldLeague', asr: 'standard', authority: 'mwl' });
  });

  it.each([[''], ['  '], ['XX'], ['ZZ'], ['GBR'], ['G'], [123 as any], [{} as any], ['p k']])(
    'an unlisted or malformed country (%p) falls back to REGIONS',
    (country) => {
      expect(profileFor(lahore, country as any)).toEqual(profileFor(lahore));
    },
  );

  it('is case- and whitespace-tolerant', () => {
    expect(profileFor({ lat: 0, lng: 0 }, ' gb ')).toEqual(profileFor({ lat: 0, lng: 0 }, 'GB'));
    expect(normalizeCountry('pk')).toBe('PK');
    expect(normalizeCountry(' Pk ')).toBe('PK');
    expect(normalizeCountry('PAK')).toBeUndefined();
    expect(normalizeCountry(null)).toBeUndefined();
    expect(normalizeCountry(undefined)).toBeUndefined();
  });

  it('still answers for junk coordinates', () => {
    expect(profileFor({ lat: NaN, lng: NaN }, 'PK')).toEqual(COUNTRY_PROFILES.PK);
    expect(profileFor({ lat: NaN, lng: NaN })).toMatchObject({ method: 'MuslimWorldLeague', asr: 'standard', authority: 'mwl' });
  });

  it('countryProfile returns a copy (mutating it cannot corrupt the table)', () => {
    const p = countryProfile('PK')!;
    p.method = 'Egyptian';
    expect(COUNTRY_PROFILES.PK.method).toBe('Karachi');
    expect(countryProfile('XX')).toBeUndefined();
  });

  it("Kerala and Sri Lanka keep the Shafi'i Asr even though India's row is Hanafi", () => {
    const kochi = { lat: 9.9312, lng: 76.2673 };
    const kozhikode = { lat: 11.2588, lng: 75.7804 };
    const trivandrum = { lat: 8.5241, lng: 76.9366 };
    for (const c of [kochi, kozhikode, trivandrum]) {
      expect(profileFor(c, 'IN')).toMatchObject({ method: 'Karachi', asr: 'standard' });
    }
    expect(profileFor({ lat: 28.6139, lng: 77.209 }, 'IN')).toMatchObject({ method: 'Karachi', asr: 'hanafi' }); // Delhi
    expect(profileFor({ lat: 6.9271, lng: 79.8612 }, 'LK')).toMatchObject({ method: 'Karachi', asr: 'standard' }); // Colombo
  });

  it('resolveSettings(coords, prefs, country) uses the profile and drops the authority', () => {
    expect(resolveSettings({ lat: 6.5244, lng: 3.3792 }, undefined, 'GB')).toEqual({ method: 'MuslimWorldLeague', asr: 'standard' });
    expect(resolveSettings({ lat: 24.8607, lng: 67.0011 }, { highLatRule: 'nearest_latitude' }, 'PK')).toEqual({ method: 'Karachi', asr: 'hanafi' });
  });
});

// ──────────────────────────────────────────────────────────────────────────
// 20+ capitals → expected authority. One row each, with what the authority IS.
// ──────────────────────────────────────────────────────────────────────────
type Capital = [country: string, city: string, lat: number, lng: number, method: MethodKey, asr: 'standard' | 'hanafi', authority: AuthorityKey, comment: string];

const CAPITALS: Capital[] = [
  ['ID', 'Jakarta', -6.2088, 106.8456, 'Singapore', 'standard', 'singapore', 'Kemenag (Indonesian Ministry of Religious Affairs): Fajr 20° / Isha 18° — adhan\'s "Singapore" angle set'],
  ['PK', 'Islamabad', 33.6844, 73.0479, 'Karachi', 'hanafi', 'karachi', 'University of Islamic Sciences, Karachi angles (18°/18°) with the Hanafi Asr used in Pakistani timetables'],
  ['IN', 'New Delhi', 28.6139, 77.209, 'Karachi', 'hanafi', 'karachi', 'Karachi angles + Hanafi Asr (northern India); Kerala/Malabar is carved out to the standard Asr'],
  ['BD', 'Dhaka', 23.8103, 90.4125, 'Karachi', 'hanafi', 'karachi', 'Karachi angles + Hanafi Asr — the golden reference for Dhaka is Aladhan method 1, Hanafi'],
  ['NG', 'Abuja', 9.0765, 7.3986, 'Egyptian', 'standard', 'egyptian', 'CURRENT behaviour (Egyptian General Authority of Survey, golden-pinned for Lagos). TODO(owner): addendum says MWL'],
  ['EG', 'Cairo', 30.0444, 31.2357, 'Egyptian', 'standard', 'egyptian', 'Egyptian General Authority of Survey: Fajr 19.5° / Isha 17.5°'],
  ['IR', 'Tehran', 35.6892, 51.389, 'Tehran', 'standard', 'tehran', 'Institute of Geophysics, University of Tehran (Fajr 17.7°, Isha 14°, Maghrib 4.5°)'],
  ['TR', 'Ankara', 39.9334, 32.8597, 'Turkey', 'standard', 'diyanet', 'Diyanet (Presidency of Religious Affairs): single-shadow Asr, per-method minute offsets'],
  ['DZ', 'Algiers', 36.7538, 3.0588, 'MuslimWorldLeague', 'standard', 'mwl', 'Muslim World League angles (18°/17°), the closest adhan set to the Maghreb timetables'],
  ['SD', 'Khartoum', 15.5007, 32.5599, 'Egyptian', 'standard', 'egyptian', 'Egyptian General Authority of Survey (Nile valley default)'],
  ['IQ', 'Baghdad', 33.3152, 44.3661, 'Egyptian', 'standard', 'egyptian', 'Egyptian General Authority of Survey — what REGIONS already gave Baghdad (TODO(owner): Iraqi endowments publish their own)'],
  ['AF', 'Kabul', 34.5553, 69.2075, 'Karachi', 'hanafi', 'karachi', 'Karachi angles + Hanafi Asr (Hanafi-majority South/Central Asia)'],
  ['MA', 'Rabat', 34.0209, -6.8416, 'MuslimWorldLeague', 'standard', 'mwl', 'Muslim World League angles (Morocco\'s Habous uses 19°/17°; adhan has no dedicated set)'],
  ['SA', 'Riyadh', 24.7136, 46.6753, 'UmmAlQura', 'standard', 'umm_al_qura', 'Umm al-Qura University, Makkah: Fajr 18.5°, Isha 90 min after Maghrib (120 in Ramadan)'],
  ['UZ', 'Tashkent', 41.2995, 69.2401, 'MuslimWorldLeague', 'hanafi', 'mwl', 'Muslim World League angles + Hanafi Asr (Central Asia)'],
  ['ET', 'Addis Ababa', 9.03, 38.74, 'Egyptian', 'standard', 'egyptian', 'Egyptian General Authority of Survey (East Africa default)'],
  ['YE', 'Sanaa', 15.3694, 44.191, 'UmmAlQura', 'standard', 'umm_al_qura', 'Umm al-Qura (Arabian Peninsula default)'],
  ['MY', 'Kuala Lumpur', 3.139, 101.6869, 'Singapore', 'standard', 'singapore', 'JAKIM (Malaysia): Fajr 20° / Isha 18° — the same angle set as MUIS and Kemenag'],
  ['TZ', 'Dodoma', -6.163, 35.7516, 'Egyptian', 'standard', 'egyptian', 'Egyptian General Authority of Survey; standard (Shafi\'i) Asr on the Swahili coast'],
  ['AE', 'Abu Dhabi', 24.4539, 54.3773, 'Dubai', 'standard', 'dubai', 'UAE General Authority of Islamic Affairs: Fajr/Isha 18.2° with per-prayer minute offsets'],
  ['QA', 'Doha', 25.2854, 51.531, 'Qatar', 'standard', 'qatar', 'Qatar Ministry of Awqaf: Fajr 18°, Isha 90 min after Maghrib'],
  ['KW', 'Kuwait City', 29.3759, 47.9774, 'Kuwait', 'standard', 'kuwait', 'Kuwait Ministry of Awqaf: Fajr 18° / Isha 17.5°'],
  ['OM', 'Muscat', 23.588, 58.3829, 'UmmAlQura', 'standard', 'umm_al_qura', "Umm al-Qura per the owner's addendum"],
  ['BH', 'Manama', 26.2285, 50.586, 'UmmAlQura', 'standard', 'umm_al_qura', "Umm al-Qura per the owner's addendum"],
  ['JO', 'Amman', 31.9454, 35.9284, 'Egyptian', 'standard', 'egyptian', 'Egyptian General Authority of Survey (Levant default; golden-pinned for Amman)'],
  ['SY', 'Damascus', 33.5138, 36.2765, 'Egyptian', 'standard', 'egyptian', 'Egyptian General Authority of Survey (Levant default)'],
  ['LB', 'Beirut', 33.8938, 35.5018, 'Egyptian', 'standard', 'egyptian', 'Egyptian General Authority of Survey (Levant default)'],
  ['PS', 'Ramallah', 31.9038, 35.2034, 'Egyptian', 'standard', 'egyptian', 'Egyptian General Authority of Survey (Levant default)'],
  ['LY', 'Tripoli', 32.8872, 13.1913, 'Egyptian', 'standard', 'egyptian', 'Egyptian General Authority of Survey (North Africa east of Tunisia)'],
  ['TN', 'Tunis', 36.8065, 10.1815, 'MuslimWorldLeague', 'standard', 'mwl', 'Muslim World League angles (Maghreb)'],
  ['SG', 'Singapore', 1.3521, 103.8198, 'Singapore', 'standard', 'singapore', 'MUIS (Majlis Ugama Islam Singapura): Fajr 20° / Isha 18°'],
  ['BN', 'Bandar Seri Begawan', 4.9031, 114.9398, 'Singapore', 'standard', 'singapore', 'Same Fajr 20° / Isha 18° set as the rest of Malay-world South-East Asia'],
  ['GB', 'London', 51.5072, -0.1276, 'MuslimWorldLeague', 'standard', 'mwl', 'Muslim World League angles (golden-pinned against Aladhan method 3)'],
  ['US', 'Washington', 38.9072, -77.0369, 'NorthAmerica', 'standard', 'isna', 'ISNA: Fajr 15° / Isha 15°'],
  ['CA', 'Ottawa', 45.4215, -75.6972, 'NorthAmerica', 'standard', 'isna', 'ISNA: Fajr 15° / Isha 15°'],
  ['DE', 'Berlin', 52.52, 13.405, 'MuslimWorldLeague', 'standard', 'mwl', 'Muslim World League angles'],
  ['FR', 'Paris', 48.8566, 2.3522, 'MuslimWorldLeague', 'standard', 'mwl', 'Muslim World League angles (UOIF publishes 12°; adhan has no such set)'],
  ['ZA', 'Pretoria', -25.7479, 28.2293, 'MuslimWorldLeague', 'standard', 'mwl', 'Muslim World League angles (golden-pinned for Johannesburg)'],
  ['KZ', 'Astana', 51.1694, 71.4491, 'MuslimWorldLeague', 'hanafi', 'mwl', 'Muslim World League angles + Hanafi Asr (Central Asia)'],
];

describe('capitals → expected authority', () => {
  it.each(CAPITALS.map((c) => [`${c[0]} ${c[1]}`, c] as const))('%s', (_n, [country, , lat, lng, method, asr, authority]) => {
    expect(profileFor({ lat, lng }, country)).toEqual({ method, asr, authority });
  });

  it('there are at least 20 capitals in the table', () => {
    expect(CAPITALS.length).toBeGreaterThanOrEqual(20);
  });

  it('every row of the table is exercised by a capital', () => {
    const covered = new Set(CAPITALS.map((c) => c[0]));
    // LK (Colombo) and the rest are covered by the city matrix below.
    for (const code of Object.keys(COUNTRY_PROFILES)) {
      if (!covered.has(code)) expect(['LK', 'NL', 'ES', 'AU', 'NZ', 'SO', 'KE', 'SN', 'KG', 'TJ', 'TM']).toContain(code);
    }
  });
});

// ──────────────────────────────────────────────────────────────────────────
// A country row moves a user's times only where it is declared here. For the main
// cities of every listed country the row equals the REGIONS answer — except for
// the cities in INTENTIONAL_DIFFERENCES below (12), where the coarse REGIONS box
// is wrong or silent about the city and the row is the correction. Every entry
// carries the reason, verified by running regionFor() on the exact coordinates.
// __tests__/qaMainParity.test.ts pins the same 12 against the pristine `main`
// engine, so a 13th city moving fails there.
// ──────────────────────────────────────────────────────────────────────────
type City = [country: string, name: string, lat: number, lng: number];
const MAIN_CITIES: City[] = [
  ['PK', 'Lahore', 31.5204, 74.3587], ['PK', 'Karachi', 24.8607, 67.0011], ['PK', 'Peshawar', 34.0151, 71.5249],
  ['PK', 'Quetta', 30.1798, 66.975], ['PK', 'Gilgit', 35.9208, 74.308], ['PK', 'Gwadar', 25.1216, 62.3254],
  ['IN', 'Delhi', 28.6139, 77.209], ['IN', 'Mumbai', 19.076, 72.8777], ['IN', 'Kolkata', 22.5726, 88.3639],
  ['IN', 'Hyderabad', 17.385, 78.4867], ['IN', 'Bengaluru', 12.9716, 77.5946], ['IN', 'Srinagar', 34.0837, 74.7973],
  ['IN', 'Kochi', 9.9312, 76.2673], ['IN', 'Kozhikode', 11.2588, 75.7804], ['IN', 'Thiruvananthapuram', 8.5241, 76.9366],
  ['BD', 'Dhaka', 23.8103, 90.4125], ['BD', 'Chittagong', 22.3569, 91.7832],
  ['AF', 'Kabul', 34.5553, 69.2075], ['AF', 'Kandahar', 31.6289, 65.7372], ['AF', 'Herat', 34.3529, 62.204],
  ['LK', 'Colombo', 6.9271, 79.8612],
  ['ID', 'Jakarta', -6.2088, 106.8456], ['ID', 'Surabaya', -7.2575, 112.7521], ['ID', 'Medan', 3.5952, 98.6722],
  ['MY', 'Kuala Lumpur', 3.139, 101.6869], ['SG', 'Singapore', 1.3521, 103.8198], ['BN', 'Bandar Seri Begawan', 4.9031, 114.9398],
  ['TR', 'Istanbul', 41.0082, 28.9784], ['TR', 'Ankara', 39.9334, 32.8597], ['TR', 'Izmir', 38.4237, 27.1428],
  ['IR', 'Tehran', 35.6892, 51.389], ['IR', 'Mashhad', 36.2605, 59.6168], ['IR', 'Shiraz', 29.5918, 52.5836],
  ['IR', 'Isfahan', 32.6546, 51.668], ['IR', 'Zahedan', 29.4963, 60.8629],
  ['SA', 'Makkah', 21.4225, 39.8262], ['SA', 'Madinah', 24.4672, 39.6111], ['SA', 'Jeddah', 21.4858, 39.1925],
  ['SA', 'Riyadh', 24.7136, 46.6753], ['SA', 'Dammam', 26.4207, 50.0888], ['SA', 'Tabuk', 28.3838, 36.5662],
  ['OM', 'Muscat', 23.588, 58.3829], ['YE', 'Sanaa', 15.3694, 44.191], ['BH', 'Manama', 26.2285, 50.586],
  ['AE', 'Dubai', 25.2048, 55.2708], ['AE', 'Abu Dhabi', 24.4539, 54.3773], ['QA', 'Doha', 25.2854, 51.531],
  ['KW', 'Kuwait City', 29.3759, 47.9774],
  ['EG', 'Cairo', 30.0444, 31.2357], ['EG', 'Alexandria', 31.2001, 29.9187],
  ['JO', 'Amman', 31.9454, 35.9284], ['SY', 'Damascus', 33.5138, 36.2765], ['LB', 'Beirut', 33.8938, 35.5018],
  ['PS', 'Gaza', 31.5, 34.47], ['PS', 'Ramallah', 31.9038, 35.2034],
  ['LY', 'Tripoli', 32.8872, 13.1913], ['LY', 'Benghazi', 32.1167, 20.0667],
  ['SD', 'Khartoum', 15.5007, 32.5599], ['ET', 'Addis Ababa', 9.03, 38.74], ['SO', 'Mogadishu', 2.0469, 45.3182],
  ['KE', 'Nairobi', -1.2921, 36.8219], ['TZ', 'Dar es Salaam', -6.7924, 39.2083], ['SN', 'Dakar', 14.7167, -17.4677],
  ['NG', 'Lagos', 6.5244, 3.3792], ['NG', 'Kano', 12.0022, 8.5919], ['NG', 'Abuja', 9.0765, 7.3986],
  ['DZ', 'Algiers', 36.7538, 3.0588], ['MA', 'Casablanca', 33.5731, -7.5898], ['MA', 'Rabat', 34.0209, -6.8416],
  ['TN', 'Tunis', 36.8065, 10.1815], ['IQ', 'Baghdad', 33.3152, 44.3661],
  ['UZ', 'Tashkent', 41.2995, 69.2401], ['KZ', 'Almaty', 43.222, 76.8512], ['KG', 'Bishkek', 42.8746, 74.5698],
  ['TJ', 'Dushanbe', 38.5598, 68.787], ['TM', 'Ashgabat', 37.9601, 58.3261],
  ['US', 'New York', 40.7128, -74.006], ['US', 'Chicago', 41.8781, -87.6298], ['US', 'Los Angeles', 34.0522, -118.2437],
  ['CA', 'Toronto', 43.6532, -79.3832],
  ['GB', 'London', 51.5072, -0.1276], ['DE', 'Berlin', 52.52, 13.405], ['FR', 'Paris', 48.8566, 2.3522],
  ['NL', 'Amsterdam', 52.3676, 4.9041], ['ES', 'Madrid', 40.4168, -3.7038], ['ES', 'Seville', 37.3891, -5.9845],
  ['ZA', 'Johannesburg', -26.2041, 28.0473], ['ZA', 'Cape Town', -33.9249, 18.4241],
  ['AU', 'Sydney', -33.8688, 151.2093], ['NZ', 'Auckland', -36.8485, 174.7633],
];

/** Where the REGIONS box was coarser than the border and the country row corrects it. */
const INTENTIONAL_DIFFERENCES: { country: string; name: string; lat: number; lng: number; was: string; now: string; wasAsr?: string; nowAsr?: string; why: string }[] = [
  { country: 'IQ', name: 'Basra', lat: 30.5081, lng: 47.7835, was: 'UmmAlQura', now: 'Egyptian', why: "REGIONS' north-west-Arabia box (lat 27.5–32, lng 34.8–48.6) swallows south-eastern Iraq" },
  { country: 'IQ', name: 'Najaf', lat: 32.0, lng: 44.33, was: 'UmmAlQura', now: 'Egyptian', why: 'same box, Najaf sits at lat 32.0; Baghdad (the capital) is already Egyptian' },
  { country: 'IQ', name: 'Mosul', lat: 36.335, lng: 43.1189, was: 'Turkey', now: 'Egyptian', why: "REGIONS' Turkey box (lng ≤ 44.8) swallows northern Iraq — Mosul was getting Diyanet" },
  { country: 'JO', name: 'Aqaba', lat: 29.5319, lng: 35.0061, was: 'UmmAlQura', now: 'Egyptian', why: 'Aqaba is 0.03° north of the Arabian-Peninsula box and falls in the north-west-Arabia box; the rest of Jordan is Egyptian' },
  { country: 'DZ', name: 'Tamanrasset', lat: 22.785, lng: 5.5228, was: 'Egyptian', now: 'MuslimWorldLeague', why: 'southern Algeria is below the Maghreb box (lat 27–38) and fell into "North & East Africa"' },
  { country: 'MA', name: 'Dakhla', lat: 23.6848, lng: -15.9579, was: 'Egyptian', now: 'MuslimWorldLeague', why: 'southern Morocco is below the Maghreb box' },
  { country: 'LY', name: 'Ghadames', lat: 30.1337, lng: 9.5007, was: 'MuslimWorldLeague', now: 'Egyptian', why: "western Libya sits inside the Maghreb box (lng < 11.5); the rest of Libya is Egyptian" },
  // Declared after QA-01 (found by the main-parity grid; reasons verified with regionFor()).
  { country: 'ID', name: 'Banda Aceh', lat: 5.5483, lng: 95.3238, was: 'Karachi', now: 'Singapore', wasAsr: 'hanafi', nowAsr: 'standard', why: "REGIONS' South-Asia box (lat ≥ 5.5, lng ≤ 97.5) wrongly covers the northern tip of Sumatra, giving Aceh Karachi + Hanafi Asr (about 60 min later); the rest of Indonesia is Singapore/standard" },
  { country: 'ET', name: 'Mekelle', lat: 13.4967, lng: 39.4753, was: 'UmmAlQura', now: 'Egyptian', why: "REGIONS' Arabian-Peninsula box (lng ≥ 38.5, lat ≥ 12.5) wrongly covers northern Ethiopia; the rest of Ethiopia is Egyptian" },
  { country: 'PS', name: 'Hebron', lat: 31.5326, lng: 35.0998, was: 'UmmAlQura', now: 'Egyptian', why: "REGIONS' north-west-Arabia box (lat 27.5–32.0, lng 34.8–48.6) covers the southern West Bank; Hebron is south of the Levant box (lat ≥ 31.7) and east of the Egypt box (lng ≤ 34.9), and Gaza/Ramallah are already Egyptian" },
  { country: 'IQ', name: 'Erbil', lat: 36.1901, lng: 44.0092, was: 'MuslimWorldLeague', now: 'Egyptian', why: "no REGIONS box matches (Turkey starts at lat 36.3, the Iran polygon's western edge is at lng ≈ 45), so it fell to the Worldwide default; the Iraq row is Egyptian, like Baghdad" },
  { country: 'IQ', name: 'Kirkuk', lat: 35.4681, lng: 44.3922, was: 'MuslimWorldLeague', now: 'Egyptian', why: "same: no REGIONS box matches (Worldwide default); the Iraq row is Egyptian, like Baghdad" },
];

describe('the country table moves a main city only where declared (REGIONS parity)', () => {
  it.each(MAIN_CITIES.map((c) => [`${c[0]} ${c[1]}`, c] as const))('%s', (_n, [country, , lat, lng]) => {
    const region = regionFor({ lat, lng });
    const p = profileFor({ lat, lng }, country);
    expect({ method: p.method, asr: p.asr }).toEqual({ method: region.method, asr: region.asr });
  });

  it.each(INTENTIONAL_DIFFERENCES.map((d) => [`${d.country} ${d.name}`, d] as const))('intentional difference: %s', (_n, d) => {
    const region = regionFor({ lat: d.lat, lng: d.lng });
    expect(region.method).toBe(d.was); // the list stays honest: this really is what REGIONS said
    const p = profileFor({ lat: d.lat, lng: d.lng }, d.country);
    expect(p.method).toBe(d.now);
    expect(p.method).not.toBe(region.method);
    if (d.wasAsr) expect(region.asr).toBe(d.wasAsr);
    if (d.nowAsr) expect(p.asr).toBe(d.nowAsr);
  });

  it('declares 12 cities, each with a written reason', () => {
    expect(INTENTIONAL_DIFFERENCES).toHaveLength(12);
    for (const d of INTENTIONAL_DIFFERENCES) expect(d.why.length).toBeGreaterThan(20);
  });
});

// ──────────────────────────────────────────────────────────────────────────
describe('applyRemoteProfiles (unwired Remote Config merge)', () => {
  const origin = { lat: 0, lng: 0 };

  it('merges valid entries over the bundled table and adds new countries', () => {
    const r = applyRemoteProfiles({
      GB: { method: 'Karachi', asr: 'hanafi', authority: 'karachi' },
      JP: { method: 'MuslimWorldLeague', asr: 'standard', authority: 'mwl' },
    });
    expect(r).toEqual({ applied: ['GB', 'JP'], rejected: [] });
    expect(profileFor(origin, 'GB')).toEqual({ method: 'Karachi', asr: 'hanafi', authority: 'karachi' });
    expect(profileFor(origin, 'JP').method).toBe('MuslimWorldLeague');
    expect(profileFor(origin, 'PK')).toEqual(COUNTRY_PROFILES.PK); // untouched entries keep the bundled row
  });

  it('accepts a JSON string (what Remote Config hands back)', () => {
    const r = applyRemoteProfiles(JSON.stringify({ NG: { method: 'MuslimWorldLeague', asr: 'standard', authority: 'mwl' } }));
    expect(r.applied).toEqual(['NG']);
    expect(profileFor(origin, 'NG')).toEqual({ method: 'MuslimWorldLeague', asr: 'standard', authority: 'mwl' });
  });

  it('derives the authority from the method when it is omitted', () => {
    applyRemoteProfiles({ NG: { method: 'MuslimWorldLeague', asr: 'standard' } });
    expect(profileFor(origin, 'NG').authority).toBe('mwl');
  });

  it('ignores junk entries and still applies the valid ones in the same payload', () => {
    const r = applyRemoteProfiles({
      gb: { method: 'Karachi', asr: 'hanafi' }, // lower-case key
      GBR: { method: 'Karachi', asr: 'hanafi' }, // not alpha-2
      '': { method: 'Karachi', asr: 'hanafi' },
      DE: { method: 'Bogus', asr: 'standard' }, // unknown method
      FR: { method: 'Karachi', asr: 'maliki' }, // unknown asr
      ES: { method: 'Karachi', asr: 'hanafi', authority: 'made_up' }, // unknown authority
      NL: 'Karachi', // not an object
      AU: null,
      NZ: ['Karachi', 'hanafi'],
      ZA: {}, // empty
      CA: { method: 'Egyptian', asr: 'standard', authority: 'egyptian' }, // valid
    });
    expect(r.applied).toEqual(['CA']);
    expect(r.rejected.sort()).toEqual(['', 'AU', 'DE', 'ES', 'FR', 'GBR', 'NL', 'NZ', 'ZA', 'gb'].sort());
    expect(profileFor(origin, 'CA').method).toBe('Egyptian');
    for (const c of ['DE', 'FR', 'ES', 'NL', 'AU', 'NZ', 'ZA']) expect(profileFor(origin, c)).toEqual(COUNTRY_PROFILES[c]); // bundled rows survive
    expect(profileFor(origin, 'GB')).toEqual(COUNTRY_PROFILES.GB);
  });

  it.each([[null], [undefined], [42], [true], ['not json'], ['null'], ['[]'], [[]], ['"str"']])(
    'a whole payload of %p changes nothing and does not throw',
    (payload) => {
      expect(() => applyRemoteProfiles(payload as any)).not.toThrow();
      expect(applyRemoteProfiles(payload as any).applied).toEqual([]);
      expect(profileFor(origin, 'PK')).toEqual(COUNTRY_PROFILES.PK);
    },
  );

  it('cannot pollute the prototype or the bundled table', () => {
    const before = JSON.stringify(COUNTRY_PROFILES);
    applyRemoteProfiles('{"__proto__":{"method":"Karachi","asr":"hanafi"},"constructor":{"method":"Karachi","asr":"hanafi"}}');
    expect(({} as any).method).toBeUndefined();
    expect(JSON.stringify(COUNTRY_PROFILES)).toBe(before);
  });

  it('never mutates the bundled table, and resetRemoteProfiles restores it', () => {
    const before = JSON.stringify(COUNTRY_PROFILES);
    applyRemoteProfiles({ PK: { method: 'Egyptian', asr: 'standard' } });
    expect(profileFor(origin, 'PK').method).toBe('Egyptian');
    expect(JSON.stringify(COUNTRY_PROFILES)).toBe(before);
    resetRemoteProfiles();
    expect(profileFor(origin, 'PK')).toEqual(COUNTRY_PROFILES.PK);
  });

  it('a second call REPLACES the first (the latest remote value is the whole truth)', () => {
    applyRemoteProfiles({ PK: { method: 'Egyptian', asr: 'standard' } });
    applyRemoteProfiles({ BD: { method: 'Egyptian', asr: 'standard' } });
    expect(profileFor(origin, 'PK')).toEqual(COUNTRY_PROFILES.PK);
    expect(profileFor(origin, 'BD').method).toBe('Egyptian');
  });

  it('is not wired into the engine: nothing applies remote data unless it is called', () => {
    expect(profileFor(origin, 'PK')).toEqual(COUNTRY_PROFILES.PK);
    expect(resolveSettings({ lat: 24.8607, lng: 67.0011 }, undefined, 'PK')).toEqual({ method: 'Karachi', asr: 'hanafi' });
  });
});
