/**
 * Design guard 2/3 — brand constants (docs/design/brand-theme-pass.md §3).
 *
 * BRAND is the logo's own palette. These assertions keep it honest:
 *   - the four values are the ones the owner signed off,
 *   - they are really in the logo artwork (sampled from the PNG's pixels),
 *   - the light theme's primary IS the logo green,
 *   - the splash takes its colours from BRAND instead of pasting hex.
 */

import * as fs from 'fs';
import * as path from 'path';
import { BRAND, lightTheme, darkTheme } from '../constants/theme';

const root = path.join(__dirname, '..');
const read = (rel: string) => fs.readFileSync(path.join(root, rel), 'utf8');

describe('BRAND constants', () => {
  it('are the four logo colours', () => {
    expect(BRAND).toEqual({
      forest: '#1F3621',
      cream: '#EFD7B3',
      terracotta: '#B87848',
      sage: '#909870',
    });
  });

  it('the light theme primary is the logo green, and the heroes start from it in both modes', () => {
    expect(lightTheme.primary).toBe(BRAND.forest);
    expect(lightTheme.tabBarActive).toBe(BRAND.forest);
    expect(lightTheme.headerGradient[0]).toBe(BRAND.forest);
    expect(darkTheme.headerGradient[0]).toBe(BRAND.forest);
  });

  it('cream is the warm highlight on forest, in both themes', () => {
    expect(lightTheme.onHeroWarm).toBe(BRAND.cream);
    expect(darkTheme.onHeroWarm).toBe(BRAND.cream);
    expect(darkTheme.tabBarActive).toBe(BRAND.cream);
  });
});

describe('SukoonSplash', () => {
  const src = read('components/SukoonSplash.tsx');

  it('reads its colours from BRAND', () => {
    expect(src).toMatch(/from '@\/constants\/theme'/);
    expect(src).toMatch(/BRAND\.forest/);
    expect(src).toMatch(/BRAND\.cream/);
  });

  it('does not paste the brand hex values', () => {
    // Comments may mention a colour; code must not.
    const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    expect(code).not.toMatch(/#1F3621/i);
    expect(code).not.toMatch(/#EFD7B3/i);
    expect(code).not.toMatch(/rgba\(\s*239\s*,\s*215\s*,\s*179/);
  });
});

describe('logo artwork (assets/brand/sukoon-logo.png)', () => {
  // pngjs ships as a transitive dependency; skip (not fail) if it ever disappears.
  let PNG: { sync: { read: (b: Buffer) => { width: number; height: number; data: Buffer } } } | null = null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    PNG = require('pngjs').PNG;
  } catch {
    PNG = null;
  }
  const maybe = PNG ? it : it.skip;

  /**
   * Count opaque pixels within a Euclidean RGB distance of `rgb`.
   * Tolerance 6 is deliberately generous: the PNG is anti-aliased and its flat
   * green carries a little noise (e.g. #1F3721 / #203822 around #1F3621). A
   * one-digit change to a BRAND value would still fall outside it; a re-export
   * with a slightly different encoder would not trip it.
   */
  const near = (img: { data: Buffer }, rgb: number[], tol = 6) => {
    let n = 0;
    for (let i = 0; i < img.data.length; i += 4) {
      if (img.data[i + 3] < 250) continue;
      const d = Math.hypot(img.data[i] - rgb[0], img.data[i + 1] - rgb[1], img.data[i + 2] - rgb[2]);
      if (d <= tol) n++;
    }
    return n;
  };
  const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

  maybe('contains all four BRAND colours as real artwork pixels', () => {
    const img = PNG!.sync.read(fs.readFileSync(path.join(root, 'assets/brand/sukoon-logo.png')));
    const total = img.width * img.height;

    // Measured on the shipped logo (tolerance 6): forest ~1.2M of 1.57M px, cream ~150k,
    // terracotta ~25k, sage ~20k. The floors below are a fraction of that.
    expect(near(img, rgb(BRAND.forest))).toBeGreaterThan(total * 0.4);
    expect(near(img, rgb(BRAND.cream))).toBeGreaterThan(20000);
    expect(near(img, rgb(BRAND.terracotta))).toBeGreaterThan(5000);
    expect(near(img, rgb(BRAND.sage))).toBeGreaterThan(5000);
  });
});
