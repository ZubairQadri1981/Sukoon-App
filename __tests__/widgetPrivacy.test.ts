/**
 * The home-screen widgets work offline and send nothing anywhere: no network
 * call, no analytics, no cloud sync on the widget path. A static guard over
 * the files the headless widget task loads.
 */

import * as fs from 'fs';
import * as path from 'path';

const root = path.join(__dirname, '..');

const WIDGET_PATH = [
  'widgets/widgetTaskHandler.ts',
  'widgets/render.ts',
  'widgets/PrayerWidget.tsx',
  'widgets/AyahWidget.tsx',
  'widgets/palette.ts',
  'lib/widgetBridge.ts',
  'lib/widgetView.ts',
  'lib/dailyAyah.ts',
  'lib/glance.ts',
];

const FORBIDDEN: [string, RegExp][] = [
  ['a network call', /\bfetch\s*\(|XMLHttpRequest|axios|WebSocket/],
  ['Firebase', /@react-native-firebase|firebase\//],
  ['analytics', /analytics/i],
  ['cloud sync', /dataSyncService|firestore/i],
  ['the online Quran service', /quranService/],
];

describe('the widget path is offline and private', () => {
  it.each(WIDGET_PATH)('%s', (file) => {
    const src = fs.readFileSync(path.join(root, file), 'utf8')
      // comments may name what is not used
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/(^|[^:])\/\/.*$/gm, '$1');
    const hits = FORBIDDEN.filter(([, re]) => re.test(src)).map(([what]) => what);
    expect(hits).toEqual([]);
  });

  it('the verses ship inside the app', () => {
    const src = fs.readFileSync(path.join(root, 'lib/dailyAyah.ts'), 'utf8');
    expect(src).toMatch(/require\('\.\.\/assets\/content\/daily-ayahs\.json'\)/);
  });
});
