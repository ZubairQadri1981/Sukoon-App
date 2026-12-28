/**
 * Jest config for the widget picker previews (tools/widget-previews/run.js):
 * the main config's stubs and transforms, but only the preview builder.
 */
const base = require('../../jest.config');

module.exports = {
  ...base,
  rootDir: '../..',
  roots: ['<rootDir>/tools/widget-previews'],
  testMatch: ['**/*.preview.ts'],
};
