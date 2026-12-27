/**
 * The shared Quran text clean-up (lib/quranText.ts): one copy for the reader,
 * the bundled daily-ayah list and the widget, so a verse reads the same
 * everywhere.
 */

import {
  cleanQuranEncTranslation,
  cleanUthmaniText,
  stripHtmlFromTranslation,
} from '../lib/quranText';

describe('stripHtmlFromTranslation', () => {
  it('drops tags and decodes entities', () => {
    expect(stripHtmlFromTranslation('<span class="h">Allah</span> &amp; His &quot;Messenger&quot;&#39;s'))
      .toBe('Allah & His "Messenger"\'s');
  });

  it('collapses runs of spaces and trims', () => {
    expect(stripHtmlFromTranslation('  a <sup foot_note="1">1</sup>  b  ')).toBe('a 1 b');
  });

  it('is empty-safe', () => {
    expect(stripHtmlFromTranslation('')).toBe('');
  });
});

describe('cleanQuranEncTranslation', () => {
  it('removes QuranEnc footnote markers', () => {
    expect(cleanQuranEncTranslation('Allah - there is no deity except Him,[1] the Ever-Living.[2]'))
      .toBe('Allah - there is no deity except Him, the Ever-Living.');
  });

  it('treats null and undefined as empty', () => {
    expect(cleanQuranEncTranslation(null)).toBe('');
    expect(cleanQuranEncTranslation(undefined)).toBe('');
  });
});

describe('cleanUthmaniText', () => {
  it('keeps ordinary tashkeel', () => {
    const text = 'بِسْمِ ٱللَّهِ';
    expect(cleanUthmaniText(text)).toBe(text.normalize('NFC'));
  });

  it('strips the annotation marks that render as stray dots', () => {
    // U+06E1 small high dotless head of khah, U+06D6 small high ligature (stop sign)
    expect(cleanUthmaniText('قُلْ\u06E1 هُوَ\u06D6')).toBe('قُلْ هُوَ');
  });

  it('maps presentation forms back to standard letters', () => {
    expect(cleanUthmaniText('\uFB50')).toBe('\u0671');
  });
});
