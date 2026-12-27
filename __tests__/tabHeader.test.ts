/**
 * Design guard — the five tabs share one header (docs/design-system.md, "Headers").
 *
 * Home owns its own hero (greeting and search card). Library, Saved, More and Settings must use TabHero,
 * which carries Home's paddings, title and subtitle, and must not bring back the decorative pattern
 * circles Home does not have.
 */

import * as fs from 'fs';
import * as path from 'path';

const root = path.join(__dirname, '..');
const read = (rel: string) => fs.readFileSync(path.join(root, rel), 'utf8');

const TABS = ['app/(tabs)/quran.tsx', 'app/(tabs)/saved.tsx', 'app/(tabs)/others.tsx', 'app/(tabs)/settings.tsx'];

describe.each(TABS)('%s', (file) => {
  const src = read(file);
  it('opens with TabHero, not a hand-rolled hero', () => {
    expect(src).toMatch(/from '@\/components\/TabHero'/);
    expect(src).toMatch(/<TabHero\b/);
    expect(src).not.toMatch(/<Hero\b/);
  });
  it('has no decorative pattern circles', () => {
    expect(src).not.toMatch(/patternCircle|headerPattern/);
  });
});

describe('Home', () => {
  it('has no decorative pattern circles either', () => {
    expect(read('app/(tabs)/index.tsx')).not.toMatch(/patternCircle|headerPattern/);
  });
});

describe('TabHero', () => {
  const src = read('components/TabHero.tsx');
  it('is built on Hero and keeps Home\'s numbers', () => {
    expect(src).toMatch(/from '@\/components\/Hero'/);
    expect(src).toMatch(/paddingHorizontal: 22/);
    expect(src).toMatch(/paddingBottom: 30/);
    expect(src).toMatch(/insets\.top \+ 16/);
    expect(src).toMatch(/fontSize: 28, fontWeight: '700'/);
    expect(src).toMatch(/fontSize: 14\.5/);
  });
});
