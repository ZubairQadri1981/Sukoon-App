/**
 * Privacy guard for the fasting & qada log and the streak pause.
 *
 * Fasting, menstruation and qada are personal. They stay on this device: never synced, never backed
 * up, never sent to analytics. This test pins that statically:
 *   1. the private storage keys appear only in their own modules (no sync domain, no backup list);
 *   2. no `startsWith('…')` key sweep anywhere in the app matches them, except the `sukoon_` one used
 *      by "Reset all data" (which is meant to clear them);
 *   3. the private modules, and everything they import, reach no Firebase, sync or analytics code.
 */

import * as fs from 'fs';
import * as path from 'path';
import { FASTING_LOG_KEY } from '../lib/fastingLog';
import { STREAK_PAUSE_KEY } from '../lib/streakPause';

const root = path.join(__dirname, '..');
const PRIVATE_KEYS = [FASTING_LOG_KEY, STREAK_PAUSE_KEY];

/** Modules that hold or show private fasting data. Their whole import tree is checked. */
const PRIVATE_MODULES = [
  'lib/fastingLog.ts',
  'lib/streakPause.ts',
  'lib/salah/personalStreak.ts',
  'lib/fastingReminder.ts',
  'app/tools/fasting.tsx',
];

/** Where a `sukoon_` sweep is allowed: the two "Reset all data" paths. */
const RESET_SWEEPS = new Set(['lib/readingProgress.ts', 'app/tools/salah-settings.tsx']);

const FORBIDDEN = /firebase|firestore|dataSync|analytics|crashlytics|sentry|socialService|buddyService/i;

function walk(dir: string, out: string[] = []): string[] {
  for (const e of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name.startsWith('.')) continue;
    const rel = path.posix.join(dir, e.name);
    if (e.isDirectory()) walk(rel, out);
    else if (/\.tsx?$/.test(e.name) && !/\.d\.ts$/.test(e.name)) out.push(rel);
  }
  return out;
}

const SOURCES = ['app', 'components', 'constants', 'contexts', 'lib'].filter((d) => fs.existsSync(path.join(root, d))).flatMap((d) => walk(d));
const read = (rel: string) => fs.readFileSync(path.join(root, rel), 'utf8');

function resolveImport(from: string, spec: string): string | null {
  let base: string;
  if (spec.startsWith('@/')) base = spec.slice(2);
  else if (spec.startsWith('.')) base = path.posix.normalize(path.posix.join(path.posix.dirname(from), spec));
  else return null; // a package: judged by its name alone
  for (const ext of ['', '.ts', '.tsx', '/index.ts', '/index.tsx']) {
    if (fs.existsSync(path.join(root, base + ext)) && fs.statSync(path.join(root, base + ext)).isFile()) return base + ext;
  }
  return null;
}

function importsOf(rel: string): string[] {
  const src = read(rel);
  const specs = new Set<string>();
  for (const m of src.matchAll(/(?:import|export)[^'"]*?from\s*['"]([^'"]+)['"]/g)) specs.add(m[1]);
  for (const m of src.matchAll(/(?:require|import)\(\s*['"]([^'"]+)['"]\s*\)/g)) specs.add(m[1]);
  return [...specs];
}

/** Every module and package reachable from `entry`, with the chain that reached it. */
function importTree(entry: string): Map<string, string[]> {
  const seen = new Map<string, string[]>([[entry, [entry]]]);
  const queue = [entry];
  while (queue.length) {
    const cur = queue.shift()!;
    for (const spec of importsOf(cur)) {
      const file = resolveImport(cur, spec);
      const id = file ?? spec;
      if (seen.has(id)) continue;
      seen.set(id, [...seen.get(cur)!, id]);
      if (file) queue.push(file);
    }
  }
  return seen;
}

describe('fasting privacy', () => {
  it('the private keys are under no synced prefix', () => {
    for (const k of PRIVATE_KEYS) {
      expect(k.startsWith('sukoon_private_')).toBe(true);
      expect(k.startsWith('sukoon_salah_')).toBe(false); // the cloud backup sweep
    }
  });

  it('the private keys are named only in their own modules', () => {
    const offenders = SOURCES.filter((f) => !PRIVATE_MODULES.includes(f)).filter((f) => {
      const src = read(f);
      return PRIVATE_KEYS.some((k) => src.includes(k)) || /sukoon_private_/.test(src);
    });
    expect(offenders).toEqual([]);
  });

  it('dataSyncService has no fasting or pause domain', () => {
    const src = read('lib/dataSyncService.ts');
    expect(src).not.toMatch(/fasting|qada|menstru|streakPause|sukoon_private/i);
  });

  it('no key sweep matches the private keys, except the reset-all `sukoon_` sweep', () => {
    const hits: string[] = [];
    for (const f of SOURCES) {
      for (const m of read(f).matchAll(/startsWith\(\s*(['"`])([^'"`]*)\1\s*\)/g)) {
        const prefix = m[2];
        if (!PRIVATE_KEYS.some((k) => k.startsWith(prefix))) continue;
        if (prefix === 'sukoon_' && RESET_SWEEPS.has(f)) continue;
        hits.push(`${f}: startsWith('${prefix}')`);
      }
    }
    expect(hits).toEqual([]);
  });

  it('the reset sweeps are still reset sweeps (they remove keys, they do not upload them)', () => {
    for (const f of RESET_SWEEPS) expect(read(f)).toMatch(/multiRemove/);
  });

  it.each(PRIVATE_MODULES)('%s reaches no Firebase, sync or analytics code', (entry) => {
    const bad = [...importTree(entry).entries()].filter(([id]) => FORBIDDEN.test(id)).map(([, chain]) => chain.join(' → '));
    expect(bad).toEqual([]);
  });

  it('the guard itself can see a forbidden import', () => {
    // dataSyncService is the sync engine: its tree must trip the check, or the check is blind.
    const tree = importTree('lib/dataSyncService.ts');
    expect([...tree.keys()].some((id) => FORBIDDEN.test(id))).toBe(true);
  });
});
