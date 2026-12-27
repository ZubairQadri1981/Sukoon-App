/**
 * The EAS upload must contain the whole app.
 *
 * `eas build` deletes every file `.easignore` matches before uploading the
 * project. `.easignore` uses gitignore rules: a pattern without a leading "/"
 * matches at ANY depth. v1.4.0 shipped with `tools/` (meant for the repo-root
 * scripts folder), which also deleted `app/tools/`. Every Salah Tracker, Prayer
 * Times, Qibla and Tasbeeh screen was missing from the store build and opened
 * expo-router's "Unmatched Route" page. Local tsc / jest / expo export could not
 * see it: they read the working tree, not the upload.
 *
 * This test runs the same matcher eas-cli uses against the real `.easignore`.
 */

import * as fs from 'fs';
import * as path from 'path';

const root = path.join(__dirname, '..');

// Use eas-cli's own copy of `ignore` so the rules are evaluated exactly as the
// upload evaluates them; fall back to the hoisted copy.
function loadIgnore(): (options?: object) => { add(rules: string): any; ignores(p: string): boolean } {
  const easCopy = path.join(root, 'node_modules', 'eas-cli', 'node_modules', 'ignore');
  return require(fs.existsSync(easCopy) ? easCopy : 'ignore');
}

const matcher = loadIgnore()().add(fs.readFileSync(path.join(root, '.easignore'), 'utf8'));
const isIgnored = (rel: string) => matcher.ignores(rel);

/** Repo-relative file paths under `dir`, skipping native build output. */
function files(dir: string, out: string[] = []): string[] {
  const abs = path.join(root, dir);
  if (!fs.existsSync(abs)) return out;
  for (const e of fs.readdirSync(abs, { withFileTypes: true })) {
    const rel = path.posix.join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name === 'node_modules' || e.name === 'build' || e.name === '.gradle' || e.name === '.cxx') continue;
      files(rel, out);
    } else {
      out.push(rel);
    }
  }
  return out;
}

// Everything Metro bundles or Gradle builds from.
const SHIPPED_DIRS = ['app', 'components', 'contexts', 'constants', 'lib', 'assets', 'plugins', 'android', 'widgets', 'modules'];
const SHIPPED_ROOT_FILES = [
  'package.json',
  'package-lock.json',
  'app.json',
  'eas.json',
  'babel.config.js',
  'metro.config.js',
  'tsconfig.json',
  'google-services.json',
];

// Deliberately not uploaded: docs (nothing imports them) and signing keys (EAS
// signs with its managed credentials).
const isIntentionallyExcluded = (rel: string) => /\.(md|keystore|jks)$/.test(rel);

describe('.easignore keeps the app in the EAS upload', () => {
  it('uploads every route file under app/', () => {
    const routes = files('app');
    expect(routes.length).toBeGreaterThan(30);
    expect(routes.filter(isIgnored)).toEqual([]);
  });

  it('uploads every file the bundle or the native build reads', () => {
    const shipped = [
      ...SHIPPED_DIRS.flatMap((d) => files(d)).filter((f) => !isIntentionallyExcluded(f)),
      ...SHIPPED_ROOT_FILES.filter((f) => fs.existsSync(path.join(root, f))),
    ];
    expect(shipped.length).toBeGreaterThan(100);
    expect(shipped.filter(isIgnored)).toEqual([]);
  });

  it('anchors directory patterns to the repo root', () => {
    // A bare `name/` pattern also matches app/name/, lib/name/, ... — the v1.4.0 bug.
    const SAFE_ANYWHERE = new Set(['node_modules/', '.expo/', '.git/', '.vscode/', '.idea/']);
    const unanchored = fs
      .readFileSync(path.join(root, '.easignore'), 'utf8')
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('#') && !l.startsWith('!'))
      .filter((l) => /^[^/*]+\/$/.test(l) && !SAFE_ANYWHERE.has(l));
    expect(unanchored).toEqual([]);
  });
});

describe('.easignore still keeps the upload small', () => {
  // The 408 upload timeout (Aug 2026) came from shipping these; .cxx alone was
  // ~250 MB of stale native objects in every upload up to v1.4.0.
  it.each([
    'tools/brand-assets.py',
    'functions/package.json',
    'tests/rules/package.json',
    '__tests__/easignore.test.ts',
    'dist/index.html',
    'web-build/index.html',
    'emulator-data/firebase-export-metadata.json',
    '.env',
    'node_modules/react/package.json',
    'android/app/build/outputs/app.aab',
    'android/app/.cxx/RelWithDebInfo/abc/arm64-v8a/CMakeFiles/autolinking.cpp.o',
    'Sukoon-v1.2.4-vc17-release.apk',
  ])('excludes %s', (rel) => {
    expect(isIgnored(rel)).toBe(true);
  });
});
