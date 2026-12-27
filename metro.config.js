const { getDefaultConfig } = require('expo/metro-config');

// Polyfill for toReversed if not available
if (!Array.prototype.toReversed) {
  Array.prototype.toReversed = function() {
    return this.slice().reverse();
  };
}

const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// Exclude heavy native build directories from Metro's file watcher
// to prevent ENOSPC (inotify limit) errors on Linux
config.watcher = {
  ...config.watcher,
  additionalExts: config.watcher?.additionalExts || [],
};

// Block patterns that Metro should never crawl (native build artifacts, .cxx, gradle caches)
config.resolver = {
  ...config.resolver,
  blockList: [
    ...(Array.isArray(config.resolver?.blockList)
      ? config.resolver.blockList
      : config.resolver?.blockList
        ? [config.resolver.blockList]
        : []),
    /android\/\.cxx\/.*/,
    /android\/build\/.*/,
    /android\/app\/build\/.*/,
    /android\/\.gradle\/.*/,
    /ios\/build\/.*/,
    /ios\/Pods\/.*/,
    /\.git\/.*/,
    // The Firebase backend lives inside this directory but is NOT part of the
    // app bundle. Crawling functions/node_modules would add thousands of files to
    // the watcher (ENOSPC risk on Linux, which this config already guards against)
    // and can produce duplicate-package collisions in Metro's haste map.
    // Anchored to THIS repo's folders: an unanchored /functions\/.*/ also blocked
    // every package's own functions/ folder (e.g. semver/functions/*, which
    // react-native-reanimated requires), so importing Reanimated failed to bundle.
    new RegExp(`^${escapeRegExp(__dirname)}/functions/.*`),
    new RegExp(`^${escapeRegExp(__dirname)}/tests/rules/.*`),
  ],
};

module.exports = config;
