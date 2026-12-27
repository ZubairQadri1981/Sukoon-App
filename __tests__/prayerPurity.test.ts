/**
 * Structural guards for the prayer layer:
 *  • the engine, profiles, regions and zone modules stay PURE — no storage, network or
 *    React Native / Expo imports (so they run in plain Node and in any JS context);
 *  • prayerPrefs may use AsyncStorage but must not import notificationService / prayerTimes
 *    (both of them read the prefs, so that would be an import cycle).
 */

import * as fs from 'fs';
import * as path from 'path';

const LIB = path.join(__dirname, '..', 'lib');

function importsOf(file: string): string[] {
  const src = fs.readFileSync(path.join(LIB, file), 'utf8');
  const out: string[] = [];
  const re = /(?:^|\n)\s*(?:import|export)\s[^;]*?from\s+['"]([^'"]+)['"]|(?:^|\n)\s*import\s+['"]([^'"]+)['"]|require\(\s*['"]([^'"]+)['"]\s*\)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) out.push(m[1] ?? m[2] ?? m[3]);
  return out;
}

const PURE = ['prayerEngine.ts', 'prayerProfiles.ts', 'prayerRegions.ts', 'prayerZone.ts'];
const FORBIDDEN = /^(react-native|react|@react-native-async-storage\/async-storage|expo(-.*)?|@expo\/.*|firebase.*|@react-native-firebase\/.*)$/;

describe('pure modules', () => {
  it.each(PURE)('%s imports no storage / network / React Native / Expo module', (file) => {
    const bad = importsOf(file).filter((i) => FORBIDDEN.test(i));
    expect(bad).toEqual([]);
  });

  it.each(PURE)('%s only imports adhan or sibling pure modules', (file) => {
    const allowed = new Set(['adhan', './hijri', './prayerEngine', './prayerProfiles', './prayerRegions', './prayerZone']);
    for (const i of importsOf(file)) expect(allowed.has(i)).toBe(true);
  });

  it('hijri.ts (used by the engine) is itself pure', () => {
    expect(importsOf('hijri.ts').filter((i) => FORBIDDEN.test(i))).toEqual([]);
  });

  it('no pure module uses fetch or AsyncStorage by name', () => {
    for (const f of PURE) {
      const src = fs.readFileSync(path.join(LIB, f), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
      expect(src).not.toMatch(/\bfetch\s*\(/);
      expect(src).not.toMatch(/AsyncStorage/);
    }
  });
});

describe('import graph has no cycle through the prefs / profiles / zone modules', () => {
  it('prayerPrefs does not import notificationService or prayerTimes', () => {
    const imps = importsOf('prayerPrefs.ts');
    expect(imps).not.toContain('./notificationService');
    expect(imps).not.toContain('./prayerTimes');
    expect(imps).not.toContain('./usePrayerTimes');
  });

  it('nothing below prayerTimes imports prayerTimes, notificationService or the hook', () => {
    for (const f of [...PURE, 'prayerPrefs.ts', 'locationName.ts', 'prayerSchedule.ts']) {
      const imps = importsOf(f);
      expect(imps).not.toContain('./prayerTimes');
      expect(imps).not.toContain('./notificationService');
      expect(imps).not.toContain('./usePrayerTimes');
    }
  });

  it('the region table is a leaf: profiles → regions, engine → profiles, never the reverse', () => {
    expect(importsOf('prayerRegions.ts')).toEqual(['adhan']);
    expect(importsOf('prayerProfiles.ts')).toEqual(['./prayerRegions']);
    expect(importsOf('prayerEngine.ts')).not.toContain('./prayerPrefs');
  });
});
