/**
 * Builds assets/content/daily-ayahs.json from tools/daily-ayah-refs.txt.
 *
 *   npx sucrase-node tools/build-daily-ayahs.ts
 *
 * Quran text is never typed by hand: every verse is fetched verbatim from the
 * same sources the in-app reader shows (lib/quranService.ts), and cleaned with
 * the same helpers (lib/quranText.ts):
 *   Arabic   quran.com v4 text_uthmani        → cleanUthmaniText
 *   English  QuranEnc english_saheeh (Saheeh International) → cleanQuranEncTranslation
 *   Urdu     QuranEnc urdu_junagarhi (Muhammad Junagarhi)   → cleanQuranEncTranslation
 *   Names    alquran.cloud /surah englishName (the reader's surah list)
 *
 * The scholar review recorded in the JSON is kept only while the verses are
 * unchanged; any change to the list or the text resets it to null, and the
 * release checklist (docs/android-widget.md) blocks shipping until it is
 * filled in again.
 *
 * Also compares the verses that lib/staticVerses.ts carries (by consonant
 * skeleton, so harakat don't count) and reports any that are excerpts or
 * spelled differently. It never "fixes" them.
 */

import * as fs from 'fs';
import * as path from 'path';
import { cleanQuranEncTranslation, cleanUthmaniText } from '../lib/quranText';
import { getStaticEmotionData, getStaticEmotionKeys } from '../lib/staticVerses';
import type { DailyAyah, DailyAyahFile } from '../lib/dailyAyah';

const ROOT = path.resolve(__dirname, '..');
const REFS = path.join(ROOT, 'tools/daily-ayah-refs.txt');
const OUT = path.join(ROOT, 'assets/content/daily-ayahs.json');

const QURANCOM = 'https://api.quran.com/api/v4';
const QURANENC = 'https://quranenc.com/api/v1';
const ALQURAN = 'https://api.alquran.cloud/v1';

interface Ref { surah: number; ayah: number; line: number }

function readRefs(): Ref[] {
  const refs: Ref[] = [];
  fs.readFileSync(REFS, 'utf8').split('\n').forEach((raw, i) => {
    const line = raw.replace(/#.*/, '').trim();
    if (!line) return;
    const m = /^(\d{1,3}):(\d{1,3})$/.exec(line);
    if (!m) throw new Error(`daily-ayah-refs.txt:${i + 1}: expected "surah:ayah", got "${line}"`);
    refs.push({ surah: Number(m[1]), ayah: Number(m[2]), line: i + 1 });
  });
  return refs;
}

async function getJson(url: string): Promise<any> {
  let last: unknown;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await fetch(url, { headers: { Accept: 'application/json' } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (e) {
      last = e;
      await new Promise(r => setTimeout(r, 800 * 2 ** attempt));
    }
  }
  throw new Error(`${url}: ${String(last)}`);
}

async function surahMeta(): Promise<Map<number, { name: string; count: number }>> {
  const json = await getJson(`${ALQURAN}/surah`);
  const map = new Map<number, { name: string; count: number }>();
  for (const s of json.data) map.set(s.number, { name: s.englishName, count: s.numberOfAyahs });
  if (map.size !== 114) throw new Error(`surah list has ${map.size} entries`);
  return map;
}

async function fetchAyah(ref: Ref, name: string): Promise<DailyAyah> {
  const key = `${ref.surah}:${ref.ayah}`;
  const [ar, en, ur] = await Promise.all([
    getJson(`${QURANCOM}/quran/verses/uthmani?verse_key=${key}`),
    getJson(`${QURANENC}/translation/aya/english_saheeh/${ref.surah}/${ref.ayah}`),
    getJson(`${QURANENC}/translation/aya/urdu_junagarhi/${ref.surah}/${ref.ayah}`),
  ]);
  const verse = ar?.verses?.[0];
  if (!verse || verse.verse_key !== key) throw new Error(`${key}: quran.com returned ${verse?.verse_key}`);
  for (const [label, r] of [['en', en], ['ur', ur]] as const) {
    if (String(r?.result?.sura) !== String(ref.surah) || String(r?.result?.aya) !== String(ref.ayah)) {
      throw new Error(`${key}: QuranEnc ${label} returned ${r?.result?.sura}:${r?.result?.aya}`);
    }
  }
  const out: DailyAyah = {
    surah: ref.surah,
    ayah: ref.ayah,
    surahName: name,
    // The stop signs cleanUthmaniText removes leave their spaces behind; one
    // space between words is all that changes (no letter or mark is touched).
    arabic: cleanUthmaniText(verse.text_uthmani || '').replace(/\s+/g, ' '),
    en: cleanQuranEncTranslation(en.result.translation),
    ur: cleanQuranEncTranslation(ur.result.translation),
  };
  if (!out.arabic || !out.en || !out.ur) throw new Error(`${key}: missing text`);
  return out;
}

/** Consonant skeleton: no harakat/marks, one alef, no tatweel or spaces. */
function skeleton(s: string): string {
  return s
    .normalize('NFC')
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u08D3-\u08FF\u0640]/g, '')
    .replace(/[\u0622\u0623\u0625\u0671]/g, '\u0627')
    .replace(/\u0649/g, '\u064A')
    .replace(/\s+/g, '');
}

function compareStatic(ayahs: DailyAyah[]): string[] {
  const byKey = new Map(ayahs.map(a => [`${a.surah}:${a.ayah}`, a]));
  const notes: string[] = [];
  for (const emotion of getStaticEmotionKeys()) {
    for (const v of getStaticEmotionData(emotion)?.verses ?? []) {
      const a = byKey.get(`${v.surah}:${v.ayah}`);
      if (!a) continue;
      if (skeleton(v.arabic) === skeleton(a.arabic)) continue;
      const words = (s: string) => s.trim().split(/\s+/).length;
      notes.push(`${emotion} ${v.surah}:${v.ayah}: ${words(v.arabic) < words(a.arabic)
        ? 'an excerpt of the verse'
        : 'spelled differently (not Uthmani script)'}`);
    }
  }
  return notes;
}

async function main() {
  const refs = readRefs();
  const seen = new Set<string>();
  for (const r of refs) {
    const k = `${r.surah}:${r.ayah}`;
    if (seen.has(k)) throw new Error(`daily-ayah-refs.txt:${r.line}: ${k} is listed twice`);
    seen.add(k);
  }

  const meta = await surahMeta();
  for (const r of refs) {
    const m = meta.get(r.surah);
    if (!m || r.ayah < 1 || r.ayah > m.count) {
      throw new Error(`daily-ayah-refs.txt:${r.line}: ${r.surah}:${r.ayah} does not exist`);
    }
  }

  const ayahs: DailyAyah[] = new Array(refs.length);
  let next = 0;
  const worker = async () => {
    while (next < refs.length) {
      const i = next++;
      ayahs[i] = await fetchAyah(refs[i], meta.get(refs[i].surah)!.name);
      process.stdout.write('.');
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  process.stdout.write('\n');

  let review: DailyAyahFile['review'] = { by: null, at: null };
  if (fs.existsSync(OUT)) {
    const old: DailyAyahFile = JSON.parse(fs.readFileSync(OUT, 'utf8'));
    if (JSON.stringify(old.ayahs) === JSON.stringify(ayahs)) review = old.review;
    else if (old.review?.by) console.warn('Verses changed: the scholar review is reset and must be redone.');
  }

  const file: DailyAyahFile = {
    source: {
      arabic: 'quran.com v4 text_uthmani',
      english: 'QuranEnc english_saheeh (Saheeh International)',
      urdu: 'QuranEnc urdu_junagarhi (Muhammad Junagarhi)',
      names: 'alquran.cloud surah list',
    },
    review,
    ayahs,
  };
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(file, null, 2) + '\n');
  console.log(`Wrote ${ayahs.length} verses to ${path.relative(ROOT, OUT)}`);

  const notes = compareStatic(ayahs);
  console.log(notes.length
    ? `staticVerses check (emotion screen; for your review, left as is):\n  ${notes.join('\n  ')}`
    : 'staticVerses check: every shared verse matches the reader text.');
  const longest = [...ayahs].sort((a, b) => b.arabic.length - a.arabic.length).slice(0, 5);
  console.log('Longest (trimmed with … on small widgets):',
    longest.map(a => `${a.surah}:${a.ayah} (${a.arabic.length})`).join(', '));
}

main().catch(e => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
