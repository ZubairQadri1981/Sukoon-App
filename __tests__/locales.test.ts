/**
 * Translation integrity. The app ships English and Urdu; a missing or mismatched
 * string shows users a raw key like "prayer.title" or a broken "{name}".
 */

import * as fs from 'fs';
import * as path from 'path';
import { DHIKR_PRESETS, dhikrNameKey } from '../lib/dhikr';
import { ACTIVE_AUTHORITY_KEYS, AUTHORITY_KEYS } from '../lib/prayerProfiles';
import { HIGH_LAT_RULES } from '../lib/prayerEngine';
import { authorityKeyOf, highLatRuleKey, OFFERED_HIGH_LAT_RULES } from '../lib/highLatOptions';

const root = path.join(__dirname, '..');
const en: Record<string, string> = require('../lib/locales/en.json');
const ur: Record<string, string> = require('../lib/locales/ur.json');

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe('en / ur parity', () => {
  it('have exactly the same keys', () => {
    const missingInUr = Object.keys(en).filter((k) => !(k in ur));
    const missingInEn = Object.keys(ur).filter((k) => !(k in en));
    expect({ missingInUr, missingInEn }).toEqual({ missingInUr: [], missingInEn: [] });
  });

  it('have no empty strings', () => {
    const empty = [...Object.entries(en), ...Object.entries(ur)].filter(([, v]) => typeof v !== 'string' || v.trim() === '');
    expect(empty).toEqual([]);
  });

  it('use the same {placeholders} in both languages', () => {
    const mismatched = Object.keys(en)
      .filter((k) => k in ur && JSON.stringify(placeholders(en[k])) !== JSON.stringify(placeholders(ur[k])))
      .map((k) => ({ key: k, en: placeholders(en[k]), ur: placeholders(ur[k]) }));
    expect(mismatched).toEqual([]);
  });
});

describe('every string the code asks for exists', () => {
  function sourceFiles(dir: string, out: string[] = []): string[] {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.name === 'node_modules' || e.name === 'locales' || e.name.startsWith('.')) continue;
      const p = path.join(dir, e.name);
      if (e.isDirectory()) sourceFiles(p, out);
      else if (/\.(ts|tsx)$/.test(e.name) && e.name !== 'i18n.ts') out.push(p);
    }
    return out;
  }

  it("every literal t('…') key in app/, components/, lib/ and widgets/ is defined", () => {
    const referenced = new Map<string, string>();
    for (const dir of ['app', 'components', 'lib', 'widgets']) {
      for (const file of sourceFiles(path.join(root, dir))) {
        const src = fs.readFileSync(file, 'utf8');
        for (const m of src.matchAll(/\bt\(\s*['"]([a-zA-Z0-9_.-]+)['"]/g)) {
          if (!referenced.has(m[1])) referenced.set(m[1], path.relative(root, file));
        }
      }
    }
    const missing = [...referenced].filter(([k]) => !(k in en)).map(([k, f]) => `${k}  (${f})`);
    expect(missing).toEqual([]);
  });

  it('every dhikr preset has a display name in both languages', () => {
    for (const p of DHIKR_PRESETS) {
      expect(en[dhikrNameKey(p.id)]).toBeTruthy();
      expect(ur[dhikrNameKey(p.id)]).toBeTruthy();
    }
  });

  it('every prayer has a name in both languages (incl. Jumu’ah)', () => {
    for (const k of ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha', 'jumuah']) {
      expect(en[`prayer.name.${k}`]).toBeTruthy();
      expect(ur[`prayer.name.${k}`]).toBeTruthy();
    }
  });
});

/**
 * The authority and high-latitude strings are looked up with keys BUILT at run time
 * (`prayer.authority.${key}`, `prayer.highLat.opt.${rule}.name`), which the literal-`t('…')`
 * scan above cannot see — so a new authority or rule with no string would show users a raw
 * key. These tests walk the engine's own lists instead.
 */
describe('dynamic prayer strings (authority names, high-latitude rules)', () => {
  const ARABIC_SCRIPT = /[\u0600-\u06FF]/;
  const both = (key: string) => [
    { lang: 'en', value: en[key] },
    { lang: 'ur', value: ur[key] },
  ];

  it.each(ACTIVE_AUTHORITY_KEYS.flatMap((k) => [authorityKeyOf(k), authorityKeyOf(k, true)]))(
    'authority string %s exists in en and ur',
    (key) => {
      for (const { lang, value } of both(key)) {
        expect({ key, lang, ok: typeof value === 'string' && value.trim().length > 0 }).toEqual({ key, lang, ok: true });
      }
      expect(ARABIC_SCRIPT.test(ur[key])).toBe(true); // the Urdu text is Urdu, not pasted English
    },
  );

  it('moonsighting is reserved: no authority string until a profile first uses it', () => {
    expect(AUTHORITY_KEYS).toContain('moonsighting');
    expect(ACTIVE_AUTHORITY_KEYS).not.toContain('moonsighting');
    expect('prayer.authority.moonsighting' in en).toBe(false);
  });

  it.each(OFFERED_HIGH_LAT_RULES.flatMap((r) => (['name', 'short', 'desc'] as const).map((f) => highLatRuleKey(r, f))))(
    'high-latitude rule string %s exists in en and ur',
    (key) => {
      for (const { lang, value } of both(key)) {
        expect({ key, lang, ok: typeof value === 'string' && value.trim().length > 0 }).toEqual({ key, lang, ok: true });
      }
      expect(ARABIC_SCRIPT.test(ur[key])).toBe(true);
    },
  );

  it('the picker offers every engine rule except twilight_angle', () => {
    const missing = HIGH_LAT_RULES.filter((r) => r !== 'twilight_angle' && !(OFFERED_HIGH_LAT_RULES as readonly string[]).includes(r));
    expect(missing).toEqual([]);
    expect(OFFERED_HIGH_LAT_RULES as readonly string[]).not.toContain('twilight_angle');
  });

  // The components pass exactly these params; a string that lost one would show a literal "{name}".
  const PARAMS: Record<string, string[]> = {
    'prayer.authority.line': ['name'],
    'prayer.authority.lineRule': ['name', 'rule'],
    'prayer.authority.a11y': ['name'],
    'prayer.authority.a11yRule': ['name', 'rule'],
    'prayer.authority.hint': [],
    'prayer.highLat.title': [],
    'prayer.highLat.why': [],
    'prayer.highLat.timeCol': [],
    'prayer.highLat.hint': ['hours', 'nearest'],
    'prayer.highLat.a11yRow': ['desc', 'name', 'time'],
    'prayer.highLat.a11yRowNoTime': ['desc', 'name'],
    'prayer.highLat.a11yChanged': ['name'],
    'prayer.ramadan.sehriEnds': [],
    'prayer.ramadan.iftar': [],
    'prayer.ramadan.a11ySehri': ['name', 'time'],
    'prayer.ramadan.a11yIftar': ['name', 'time'],
  };

  it.each(Object.entries(PARAMS))('%s takes exactly the placeholders the UI passes', (key, expected) => {
    expect(placeholders(en[key])).toEqual(expected);
    expect(placeholders(ur[key])).toEqual(expected);
  });
});
