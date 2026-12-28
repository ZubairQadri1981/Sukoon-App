/**
 * Screen transitions (constants/navigation): every stack slides, from the side the language reads
 * from. Never a fade: on Android it fades both screens at once, so the page background shows
 * through half-way and the screen blinks, opening and going back.
 */

import * as fs from 'fs';
import * as path from 'path';

const root = path.join(__dirname, '..');
const read = (rel: string) => fs.readFileSync(path.join(root, rel), 'utf8');

function layouts(dir = 'app', out: string[] = []): string[] {
  for (const e of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
    const rel = path.posix.join(dir, e.name);
    if (e.isDirectory()) layouts(rel, out);
    else if (e.name === '_layout.tsx') out.push(rel);
  }
  return out.sort();
}

describe('screen transitions', () => {
  const files = layouts();
  const stacks = files.filter((f) => /<Stack\b/.test(read(f)));

  it('finds the app, tools, quran, listen, friends and invite stacks', () => {
    expect(stacks).toEqual(expect.arrayContaining([
      'app/_layout.tsx', 'app/tools/_layout.tsx', 'app/quran/_layout.tsx',
      'app/listen/_layout.tsx', 'app/friends/_layout.tsx', 'app/invite/_layout.tsx',
    ]));
  });

  it.each(files)('%s never fades a screen and names no slide direction itself', (f) => {
    const src = read(f);
    expect(src).not.toMatch(/animation:\s*['"]fade['"]/);
    expect(src).not.toMatch(/animation:\s*['"]slide_from_(right|left|bottom)['"]/);
  });

  it.each(stacks)('%s takes its transition from constants/navigation', (f) => {
    expect(read(f)).toMatch(/animation:\s*(PUSH_ANIMATION|MODAL_ANIMATION)/);
  });

  it('pushes from the right in English and from the left in Urdu (mirrored)', () => {
    for (const [isRTL, want] of [[false, 'slide_from_right'], [true, 'slide_from_left']] as const) {
      jest.isolateModules(() => {
        jest.doMock('react-native', () => ({ I18nManager: { isRTL } }));
        expect(require('../constants/navigation').PUSH_ANIMATION).toBe(want);
      });
    }
    // react-native-web has no I18nManager.isRTL: left to right.
    jest.isolateModules(() => {
      jest.doMock('react-native', () => ({}));
      expect(require('../constants/navigation').PUSH_ANIMATION).toBe('slide_from_right');
    });
  });

  it('going back to the tabs, or to the Salah Tracker, by a replace slides like Back', () => {
    expect(read('app/_layout.tsx')).toMatch(/name="\(tabs\)"[^>]*animationTypeForReplace: 'pop'/);
    expect(read('app/tools/_layout.tsx')).toMatch(/name="salah-tracker"[^>]*animationTypeForReplace: 'pop'/);
  });

  it('the Salah top tabs slide the way their order goes: Invites → Friends slides like Back', () => {
    const tabs = read('components/friends/SalahTopTabs.tsx');
    const order = [...tabs.matchAll(/route: '(\/tools\/salah-[a-z]+)'/g)].map((m) => m[1]);
    expect(order).toEqual(['/tools/salah-tracker', '/tools/salah-friends', '/tools/salah-invites']);
    expect(tabs).toMatch(/open\(route, 'replace', back \? \{ back: '1' \} : undefined\)/);
    expect(read('app/tools/_layout.tsx')).toMatch(
      /name="salah-friends"[\s\S]*?animationTypeForReplace: \(route\.params[^)]*\)\?\.back \? 'pop' : 'push'/,
    );
  });
});
