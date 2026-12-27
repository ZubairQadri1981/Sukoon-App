/**
 * Guard: direction-aware chevrons and the one shared hero.
 *
 * Urdu mirrors the layout, so a back arrow or a row chevron has to flip with
 * I18nManager.isRTL. That logic lives in one place, components/DirChevron.tsx;
 * a screen that names the Ionicons `chevron-forward` / `chevron-back` glyph
 * itself points the wrong way in Urdu (the bug this guard exists to stop). Up
 * and down chevrons (expand / collapse) are not directional and are not matched.
 *
 * Also pins the header consolidation: ToolHero and PrayerHeader were replaced by
 * components/Hero.tsx and must not come back or be imported.
 */

import * as fs from 'fs';
import * as path from 'path';

const root = path.join(__dirname, '..');

function walk(dir: string, out: string[] = []): string[] {
  for (const e of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
    const rel = path.posix.join(dir, e.name);
    if (e.isDirectory()) walk(rel, out);
    else if (/\.(ts|tsx)$/.test(e.name)) out.push(rel);
  }
  return out;
}

const SOURCES = [...walk('app'), ...walk('components')];

/** file → reason it may name a directional chevron. Expected to stay at just DirChevron. */
const ALLOWED: Record<string, string> = {
  'components/DirChevron.tsx': 'the one place the two glyphs are chosen, by I18nManager.isRTL',
};

const DIRECTIONAL = /chevron-(forward|back)\b/;

describe('RTL chevrons', () => {
  it('scans a realistic number of source files', () => {
    expect(SOURCES.length).toBeGreaterThan(50);
    expect(SOURCES).toContain('components/DirChevron.tsx');
  });

  it('no source names chevron-forward / chevron-back outside the allow-list', () => {
    const findings: string[] = [];
    for (const file of SOURCES) {
      if (ALLOWED[file]) continue;
      const lines = fs.readFileSync(path.join(root, file), 'utf8').split('\n');
      lines.forEach((line, i) => {
        if (DIRECTIONAL.test(line)) findings.push(`${file}:${i + 1}  ${line.trim().slice(0, 100)}`);
      });
    }
    expect(findings).toEqual([]);
  });

  it('every allow-list entry exists and still needs its exception', () => {
    for (const file of Object.keys(ALLOWED)) {
      expect(fs.existsSync(path.join(root, file))).toBe(true);
      expect(DIRECTIONAL.test(fs.readFileSync(path.join(root, file), 'utf8'))).toBe(true);
    }
  });

  it('DirChevron decides the glyph from I18nManager.isRTL', () => {
    const src = fs.readFileSync(path.join(root, 'components/DirChevron.tsx'), 'utf8');
    expect(src).toMatch(/I18nManager\.isRTL/);
    expect(src).toMatch(/'chevron-forward'/);
    expect(src).toMatch(/'chevron-back'/);
  });
});

describe('one shared hero', () => {
  const REMOVED = ['components/ToolHero.tsx', 'components/prayer/PrayerHeader.tsx'];

  it('ToolHero and PrayerHeader are gone', () => {
    for (const file of REMOVED) expect(fs.existsSync(path.join(root, file))).toBe(false);
  });

  it('nothing imports them', () => {
    const findings: string[] = [];
    for (const file of SOURCES) {
      const src = fs.readFileSync(path.join(root, file), 'utf8');
      if (/from\s+['"][^'"]*\/(ToolHero|PrayerHeader)['"]/.test(src)) findings.push(file);
    }
    expect(findings).toEqual([]);
  });

  it('Hero, DirChevron and ScreenStatusBar exist and Hero uses the end/start corner props', () => {
    for (const f of ['components/Hero.tsx', 'components/DirChevron.tsx', 'components/ScreenStatusBar.tsx']) {
      expect(fs.existsSync(path.join(root, f))).toBe(true);
    }
    const hero = fs.readFileSync(path.join(root, 'components/Hero.tsx'), 'utf8');
    expect(hero).toMatch(/borderBottomStartRadius:\s*RADIUS\['2xl'\]/);
    expect(hero).toMatch(/borderBottomEndRadius:\s*RADIUS\['2xl'\]/);
    expect(hero).not.toMatch(/borderBottom(Left|Right)Radius/);
  });
});
