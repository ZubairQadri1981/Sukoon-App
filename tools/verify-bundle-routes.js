#!/usr/bin/env node
/**
 * verify-bundle-routes — prove a build actually contains every screen.
 *
 *   node tools/verify-bundle-routes.js <app.apk | app.aab | export-dir>
 *   npm run verify:bundle -- <app.apk | app.aab | export-dir>
 *
 * expo-router registers each file under app/ in the bundle as a require.context
 * key such as "./tools/prayer.tsx" (Hermes keeps it verbatim in its string
 * table). If a screen is missing from the bundle, that route opens
 * "Unmatched Route" on the phone. v1.4.0 shipped exactly like that, because
 * .easignore stripped app/tools/ from the EAS upload, and no local check could
 * see it.
 *
 * Run it on every artifact before release: the APK/AAB downloaded from EAS, and
 * the `expo export` / `eas update` output (dist/) before publishing an OTA.
 * Exit code: 0 = every screen present, 1 = screens missing, 2 = usage/IO error.
 */

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const projectRoot = path.join(__dirname, '..');
const appDir = path.join(projectRoot, 'app');

function fail(msg) {
  console.error(`verify-bundle-routes: ${msg}`);
  process.exit(2);
}

/** "./tools/prayer.tsx", "./(tabs)/_layout.tsx", ... for every file under app/. */
function routeKeys(dir = appDir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, e.name);
    if (e.isDirectory()) routeKeys(abs, out);
    else if (/\.[jt]sx?$/.test(e.name)) out.push('./' + path.relative(appDir, abs).split(path.sep).join('/'));
  }
  return out;
}

function unzipEntry(archive, entry) {
  try {
    return execFileSync('unzip', ['-p', archive, entry], { maxBuffer: 512 * 1024 * 1024 });
  } catch (e) {
    fail(`could not read ${entry} from ${archive} (is \`unzip\` installed?): ${e.message.split('\n')[0]}`);
  }
}

/** Every JS / Hermes bundle under an `expo export` or `eas update` output dir. */
function bundlesInDir(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, e.name);
    if (e.isDirectory()) bundlesInDir(abs, out);
    else if (/\.(hbc|bundle)$/.test(e.name) || (/\.js$/.test(e.name) && abs.includes(`${path.sep}android${path.sep}`))) out.push(abs);
  }
  return out;
}

function loadBundles(target) {
  if (!fs.existsSync(target)) fail(`not found: ${target}`);
  if (fs.statSync(target).isDirectory()) {
    const files = bundlesInDir(target);
    if (!files.length) fail(`no Android bundle (*.hbc / *.bundle) under ${target}`);
    return files.map((f) => ({ name: path.relative(target, f), data: fs.readFileSync(f) }));
  }
  if (/\.aab$/i.test(target)) return [{ name: 'base/assets/index.android.bundle', data: unzipEntry(target, 'base/assets/index.android.bundle') }];
  if (/\.apk$/i.test(target)) return [{ name: 'assets/index.android.bundle', data: unzipEntry(target, 'assets/index.android.bundle') }];
  fail(`expected an .apk, an .aab or an export directory, got ${target}`);
}

const target = process.argv[2];
if (!target || target === '-h' || target === '--help') {
  console.log('usage: node tools/verify-bundle-routes.js <app.apk | app.aab | export-dir>');
  process.exit(target ? 0 : 2);
}

const keys = routeKeys();
if (keys.length === 0) fail(`no route files found under ${appDir}`);

for (const { name, data } of loadBundles(path.resolve(target))) {
  if (data.length < 1024 * 1024) fail(`${name} is only ${data.length} bytes — not a real app bundle`);
  const missing = keys.filter((k) => !data.includes(Buffer.from(k, 'utf8')));
  if (missing.length) {
    console.error(`✗ ${name}: ${missing.length} of ${keys.length} screens are MISSING from the bundle:`);
    for (const k of missing) console.error(`    app/${k.slice(2)}`);
    console.error('  These routes will open "Unmatched Route". Check .easignore and the Metro blockList.');
    process.exit(1);
  }
  console.log(`✓ ${name}: all ${keys.length} screens under app/ are in the bundle (${(data.length / 1048576).toFixed(1)} MB)`);
}
