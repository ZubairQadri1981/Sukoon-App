/**
 * Urdu on the Home screen: the dynamic keys, the surah names, the Hijri date and
 * the closing verse (which must be the published translation, not our own words).
 */
import * as fs from 'fs';
import * as path from 'path';
import { i18n } from '../lib/i18n';
import { formatHijriParts, HIJRI_MONTHS_UR } from '../lib/hijri';
import { SURAH_NAMES_UR, surahDisplayName } from '../lib/surahNames';
import { VOICE_ERROR_CODES } from '../lib/speechRecognitionService';
import { getStaticEmotionData } from '../lib/staticVerses';

const en: Record<string, string> = require('../lib/locales/en.json');
const ur: Record<string, string> = require('../lib/locales/ur.json');
const daily = require('../assets/content/daily-ayahs.json');
const URDU = /[\u0600-\u06FF]/;
const home = fs.readFileSync(path.join(__dirname, '../app/(tabs)/index.tsx'), 'utf8');

afterEach(() => i18n.setLocale('en'));

it('every Home and voice string is really Urdu in ur.json', () => {
  const notUrdu = Object.keys(en).filter((k) => /^(home|voice)\./.test(k) && !URDU.test(ur[k] ?? ''));
  expect(notUrdu).toEqual([]);
});

it('every microphone error code has a message', () => {
  expect(VOICE_ERROR_CODES.has('unknown')).toBe(true);
  for (const code of VOICE_ERROR_CODES) expect({ code, ok: `voice.error.${code}` in en }).toEqual({ code, ok: true });
});

it('names all 114 surahs once, in Urdu letters', () => {
  expect(SURAH_NAMES_UR).toHaveLength(114);
  expect(new Set(SURAH_NAMES_UR).size).toBe(114);
  // Arabic ي ك ه ة and vowel marks would mean a name was not converted.
  expect(SURAH_NAMES_UR.filter((n) => !URDU.test(n) || /[\u064A\u0643\u0647\u0629\u064B-\u0652\u0670]/.test(n))).toEqual([]);
  expect(surahDisplayName(1, 'Al-Faatiha', 'ur')).toBe('الفاتحۃ');
  expect(surahDisplayName(114, 'An-Naas', 'ur')).toBe('الناس');
  expect(surahDisplayName(1, 'Al-Faatiha', 'en')).toBe('Al-Faatiha');
  expect(surahDisplayName(0, 'Unknown', 'ur')).toBe('Unknown');
});

it('writes the Hijri date in Urdu, and leaves English alone', () => {
  expect(HIJRI_MONTHS_UR).toHaveLength(12);
  expect(formatHijriParts({ day: 18, month: 7, year: 1448 }, 'ur')).toBe('18 رجب 1448 ہجری');
  expect(formatHijriParts({ day: 18, month: 7, year: 1448 }, 'en')).toBe('18 Rajab 1448 AH');
});

it('the closing verse is word for word the bundled Junagarhi translation of 13:28', () => {
  const ayah = daily.ayahs.find((a: any) => a.surah === 13 && a.ayah === 28);
  expect(ayah.ur).toContain(ur['home.closing.verse']);
});

it('feelings still look guidance up by their English name', async () => {
  await i18n.setLocale('ur');
  const names = [...home.matchAll(/\{ name: '(\w+)', label: t\('home\.feeling\.(\w+)'\)/g)];
  expect(names).toHaveLength(6);
  for (const [, name, key] of names) {
    expect(key).toBe(name.toLowerCase());
    expect(getStaticEmotionData(name)).toBeTruthy();
  }
  expect(home).toContain('handleEmotionQuick(em.name)');
});
