/**
 * The widgets as Android draws them: each one built into the library's widget
 * tree (the same buildWidgetTree the native renderer is fed) and snapshotted,
 * in English and Urdu, small and medium, a short and a long verse.
 *
 * A changed snapshot means the widget looks different: check it on a device
 * (docs/android-widget.md) before updating it with `npx jest -u`.
 */

import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { i18n } from '../lib/i18n';
import type { PrayerKey } from '../lib/prayerEngine';
import { dailyAyahs, dayNumber } from '../lib/dailyAyah';
import { prayerSnapshotFrom, widgetDataFrom } from '../lib/widgetBridge';
import type { WidgetData } from '../lib/widgetBridge';
import { AYAH_ARABIC_FONT, AYAH_URDU_FONT } from '../lib/widgetView';
import { renderWidgetFor } from '../widgets/render';

const { buildWidgetTree } = require('react-native-android-widget') as {
  buildWidgetTree: (el: React.JSX.Element) => Tree;
};

interface Tree {
  type: string;
  props: Record<string, any>;
  children?: Tree[];
}

const TZ = 'Asia/Karachi';
const pkt = (y: number, mo: number, d: number, h: number, m = 0) => Date.UTC(y, mo - 1, d, h - 5, m);

function day(y: number, mo: number, d: number) {
  const dateKey = `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const ts: Record<PrayerKey, number> = {
    fajr: pkt(y, mo, d, 5, 40),
    sunrise: pkt(y, mo, d, 7, 5),
    dhuhr: pkt(y, mo, d, 12, 25),
    asr: pkt(y, mo, d, 15, 35),
    maghrib: pkt(y, mo, d, 17, 50),
    isha: pkt(y, mo, d, 19, 15),
  };
  return { dateKey, times: { ts } };
}

// Monday 28 Dec 2026, 14:00 in Karachi: next is Asr at 15:35, "in 1 h 35 m".
const NOW = pkt(2026, 12, 28, 14, 0);
const PRAYER = prayerSnapshotFrom([day(2026, 12, 28), day(2026, 12, 29), day(2026, 12, 30)], 'Karachi', TZ);

function withVerse(surah: number, ayah: number, locale: 'en' | 'ur'): WidgetData {
  const verse = dailyAyahs().find((a) => a.surah === surah && a.ayah === ayah)!;
  return { ...widgetDataFrom(PRAYER, NOW, locale), ayah: verse, ayahDay: dayNumber(new Date(NOW)) };
}

const SMALL = { width: 110, height: 110 };
const MEDIUM = { width: 250, height: 110 };
const ROOMY = { width: 250, height: 180 };
const AYAH = { width: 250, height: 110 };
const AYAH_TALL = { width: 250, height: 250 };

function tree(name: string, data: WidgetData | null, size: { width: number; height: number }, theme: 'light' | 'dark' = 'light'): Tree {
  return buildWidgetTree(renderWidgetFor(name, data, NOW, size)[theme]);
}

/** Every TextWidget's props, in drawing order. */
function texts(t: Tree, out: Record<string, any>[] = []): Record<string, any>[] {
  if (t.type === 'TextWidget') out.push(t.props);
  for (const c of t.children ?? []) texts(c, out);
  return out;
}

beforeEach(async () => {
  await AsyncStorage.clear();
  await i18n.setLocale('en');
});

describe('Prayer widget', () => {
  it('small (2×2), English', () => {
    const t = tree('Prayer', widgetDataFrom(PRAYER, NOW, 'en'), SMALL);
    expect(t.props.clickAction).toBe('OPEN_URI');
    expect(t.props.clickActionData).toEqual({ uri: 'sukoon:///tools/prayer' });
    expect(texts(t).map((p) => p.text)).toEqual(['Next prayer', 'Asr', expect.stringMatching(/^3:35\sPM$/), 'in 1 h 35 m']);
    expect(t).toMatchSnapshot();
  });

  it('small, tall enough for the place', () => {
    const t = tree('Prayer', widgetDataFrom(PRAYER, NOW, 'en'), { width: 110, height: 150 });
    expect(texts(t).map((p) => p.text)).toContain('Karachi');
  });

  it('medium (4×2), English: one line, then the five with Asr highlighted', () => {
    const t = tree('Prayer', widgetDataFrom(PRAYER, NOW, 'en'), MEDIUM);
    const words = texts(t).map((p) => p.text);
    expect(words.slice(0, 2)).toEqual([expect.stringMatching(/^Asr · 3:35\sPM$/), 'in 1 h 35 m']);
    expect(words.filter((_, i) => i >= 2 && i % 2 === 0)).toEqual(['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha']);
    expect(t).toMatchSnapshot();
  });

  it('medium, roomy: the heading and the place come back', () => {
    const words = texts(tree('Prayer', widgetDataFrom(PRAYER, NOW, 'en'), ROOMY)).map((p) => p.text);
    expect(words[0]).toBe('Next prayer · Karachi');
  });

  it('medium, Urdu: right to left, the five reversed', async () => {
    await i18n.setLocale('ur');
    const t = tree('Prayer', widgetDataFrom(PRAYER, NOW, 'ur'), MEDIUM);
    const props = texts(t);
    expect(props[0].text).toBe('1 گھنٹے 35 منٹ میں'); // countdown leads in RTL
    expect(props[1].textAlign).toBe('right');
    expect(props.filter((_, i) => i >= 2 && i % 2 === 0).map((p) => p.text)[0]).toBe(i18n.t('prayer.name.isha'));
    expect(t).toMatchSnapshot();
  });

  it('no location yet: asks for one, in both languages', async () => {
    const en = tree('Prayer', widgetDataFrom(null, NOW, 'en'), SMALL);
    expect(texts(en).map((p) => p.text)).toEqual(['Open Sukoon to set your location', 'Tap to open']);
    expect(en).toMatchSnapshot();
    await i18n.setLocale('ur');
    const ur = tree('Prayer', null, MEDIUM);
    expect(texts(ur).every((p) => p.textAlign === 'right')).toBe(true);
    expect(ur).toMatchSnapshot();
  });

  it('dark uses the dark tokens', () => {
    const light = tree('Prayer', widgetDataFrom(PRAYER, NOW, 'en'), SMALL, 'light');
    const dark = tree('Prayer', widgetDataFrom(PRAYER, NOW, 'en'), SMALL, 'dark');
    expect(dark.props.backgroundGradient).not.toEqual(light.props.backgroundGradient);
    expect(dark).toMatchSnapshot();
  });
});

describe('Daily Ayah widget', () => {
  it('short verse (94:5), English', () => {
    const t = tree('DailyAyah', withVerse(94, 5, 'en'), AYAH);
    const [arabic, translation, reference, brand] = texts(t);
    expect([arabic.fontFamily, arabic.textAlign]).toEqual([AYAH_ARABIC_FONT, 'center']);
    expect([translation.fontFamily, translation.textAlign]).toEqual([undefined, 'left']);
    expect([reference.text, brand.text]).toEqual(['Ash-Sharh 94:5', 'Sukoon']);
    expect(t.props.clickActionData).toEqual({ uri: 'sukoon:///quran/94?startAyah=5' });
    expect(t).toMatchSnapshot();
  });

  it('long verse (Ayat al-Kursi), English: trimmed with … to the line budget', () => {
    const t = tree('DailyAyah', withVerse(2, 255, 'en'), AYAH);
    const [arabic, translation] = texts(t);
    expect([arabic.maxLines, arabic.truncate, translation.maxLines, translation.truncate]).toEqual([1, 'END', 2, 'END']);
    const tall = texts(tree('DailyAyah', withVerse(2, 255, 'en'), AYAH_TALL));
    expect(tall[0].maxLines).toBeGreaterThan(1);
    expect(tall[1].maxLines).toBeGreaterThan(2);
    expect(t).toMatchSnapshot();
  });

  it('short verse, Urdu: Junagarhi in Nastaliq, right to left, mark and reference mirrored', async () => {
    await i18n.setLocale('ur');
    const t = tree('DailyAyah', withVerse(94, 5, 'ur'), AYAH);
    const [arabic, translation, brand, reference] = texts(t);
    expect(arabic.fontFamily).toBe(AYAH_ARABIC_FONT);
    expect([translation.fontFamily, translation.textAlign]).toEqual([AYAH_URDU_FONT, 'right']);
    expect(translation.text).toBe(dailyAyahs().find((a) => a.surah === 94 && a.ayah === 5)!.ur);
    expect([brand.text, reference.text]).toEqual(['سکون', 'Ash-Sharh 94:5']);
    expect(t).toMatchSnapshot();
  });

  it('long verse, Urdu', async () => {
    await i18n.setLocale('ur');
    expect(tree('DailyAyah', withVerse(2, 255, 'ur'), AYAH_TALL)).toMatchSnapshot();
  });

  it('draws with no snapshot at all, and dark uses the dark tokens', () => {
    expect(texts(tree('DailyAyah', null, AYAH)).length).toBe(4);
    expect(tree('DailyAyah', withVerse(94, 5, 'en'), AYAH, 'dark')).toMatchSnapshot();
  });
});
