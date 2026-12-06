/**
 * Every in-app link must land on a real screen.
 *
 * Most navigation calls cast their href (`as any`), which switches off
 * typed-routes checking. A renamed or moved screen would then only show up as
 * expo-router's "Unmatched Route" page on a phone. This test rebuilds the route
 * table from app/ (expo-router's file conventions) and checks every literal
 * href in the code against it.
 */

import * as fs from 'fs';
import * as path from 'path';

const root = path.join(__dirname, '..');

function walk(dir: string, out: string[] = []): string[] {
  for (const e of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
    const rel = path.posix.join(dir, e.name);
    if (e.isDirectory()) walk(rel, out);
    else if (/\.tsx?$/.test(e.name)) out.push(rel);
  }
  return out;
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** app/tools/prayer.tsx -> /^\/tools\/prayer$/ ; app/(tabs)/index.tsx -> /^\/$/ */
function routePattern(file: string): RegExp {
  const segs = file
    .replace(/^app\//, '')
    .replace(/\.tsx?$/, '')
    .split('/')
    .filter((s) => !/^\(.*\)$/.test(s)); // (groups) are not part of the URL
  if (segs[segs.length - 1] === 'index') segs.pop();
  const body = segs
    .map((s) => (/^\[\.\.\./.test(s) ? '.+' : /^\[/.test(s) ? '[^/]+' : escapeRe(s)))
    .join('/');
  return new RegExp(`^/${body}$`);
}

const routeFiles = walk('app').filter((f) => !/(^|\/)_layout\.tsx?$/.test(f) && !/\/\+/.test(f));
const routes = routeFiles.map(routePattern);

/** Literal hrefs in navigation calls, normalised to a URL path. */
function collectHrefs(): Map<string, Set<string>> {
  const found = new Map<string, Set<string>>();
  const CALL =
    /(?:router\.(?:push|replace|navigate)\(\s*|useSafeBack\(\s*|\broute:\s*|\bpathname:\s*|\bhref=\{?\s*)['"`](\/[^'"`]*)['"`]/g;
  for (const file of ['app', 'components', 'lib', 'contexts'].flatMap((d) => walk(d))) {
    const src = fs.readFileSync(path.join(root, file), 'utf8');
    for (const m of src.matchAll(CALL)) {
      const href =
        m[1]
          .split(/[?#]/)[0]
          .replace(/\$\{[^}]+\}/g, 'X') // template value = one segment
          .replace(/\/\([^)]+\)/g, '') || '/'; // drop (groups)
      if (!found.has(href)) found.set(href, new Set());
      found.get(href)!.add(file);
    }
  }
  return found;
}

describe('in-app navigation', () => {
  const hrefs = collectHrefs();

  it('finds the app’s links (guards against a broken scanner)', () => {
    expect(hrefs.size).toBeGreaterThanOrEqual(25);
    expect([...hrefs.keys()]).toEqual(
      expect.arrayContaining(['/tools/salah-tracker', '/tools/prayer', '/tools/qiblah', '/tools/tasbeeh']),
    );
  });

  it('every link resolves to a screen in app/', () => {
    const unresolved = [...hrefs]
      .filter(([href]) => !routes.some((re) => re.test(href)))
      .map(([href, files]) => `${href}  <- ${[...files].join(', ')}`);
    expect(unresolved).toEqual([]);
  });

  it('the tool screens exist', () => {
    for (const name of ['prayer', 'qiblah', 'tasbeeh', 'salah-tracker', 'salah-friends', 'salah-invites', 'salah-settings']) {
      expect(routeFiles).toContain(`app/tools/${name}.tsx`);
    }
  });
});
