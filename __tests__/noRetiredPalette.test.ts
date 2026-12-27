/**
 * Design guard 3/3 — no hard-coded theme colours in screens (docs/design/brand-theme-pass.md §7).
 *
 * The greens and golds below are the values of the light theme (the owner's live look) and its old
 * ancestors. They live in constants/theme.ts only; a screen takes them from the theme so light and
 * dark stay in step. This scans app/, components/ and lib/ so nothing creeps back in:
 *   - no theme.gold / goldLight / goldGradient / textOnGold, no COLORS.* scales
 *     (they are deleted from constants/theme.ts, so `tsc` catches the typed uses;
 *     this also catches `any`-typed ones such as `(t: any) => t.gold`),
 *   - none of these green or gold hex values (or their rgba() forms),
 * except the explicit allow-list below. Every allow-list entry carries a reason
 * and must still be needed (a stale entry fails the test).
 */

import * as fs from 'fs';
import * as path from 'path';

const root = path.join(__dirname, '..');
const SCAN_DIRS = ['app', 'components', 'lib', 'widgets'];

function walk(dir: string, out: string[] = []): string[] {
  for (const e of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
    const rel = path.posix.join(dir, e.name);
    if (e.isDirectory()) walk(rel, out);
    else if (/\.tsx?$/.test(e.name)) out.push(rel);
  }
  return out;
}

/** Source with block comments and ` // line comments` removed (URLs like https:// survive). */
function code(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');
}

/** Old greens and golds: the spec's list (§7) plus their close variants found in the audit. */
const RETIRED_HEX = [
  // spec §7
  '#143D2B', '#1B4332', '#2D6A4F', '#40916C', '#52B788', '#74C69D', '#3A7D5C',
  '#D4AF37', '#F6E27A', '#E8D44D', '#C9A227',
  // close variants (old darkest greens, gold ramp, tan accent, brown-on-gold ink, jamaah green)
  '#081C15', '#0D3B2E', '#B8941E', '#D4A373', '#E3C45A', '#3D2E00', '#1B6B3C',
];
/** rgba() forms of the same hues: [r, g, b]. */
const RETIRED_RGB: [number, number, number][] = [
  [212, 175, 55],  // #D4AF37 gold
  [212, 163, 115], // #D4A373 tan
  [20, 61, 43],    // #143D2B old forest
  [27, 67, 50],    // #1B4332
  [116, 198, 157], // #74C69D
  [45, 106, 79],   // #2D6A4F
  [64, 145, 108],  // #40916C
  [82, 183, 136],  // #52B788
];

const HEX_RE = new RegExp(`(${RETIRED_HEX.join('|')})(?:[0-9a-f]{2})?(?![0-9a-f])`, 'gi');
const RGBA_RE = new RegExp(
  `rgba?\\(\\s*(${RETIRED_RGB.map(([r, g, b]) => `${r}\\s*,\\s*${g}\\s*,\\s*${b}`).join('|')})\\s*(?:,[^)]*)?\\)`,
  'gi',
);
const THEME_RE = /\b(?:theme|t|th|colors)\s*\.\s*(?:goldLight|goldGradient|textOnGold|gold)\b|\bgoldLight\b|\bgoldGradient\b|\btextOnGold\b|\[\s*['"]gold['"]\s*\]/g;
// `\bCOLORS\.`: QURAN_COLORS has an underscore before COLORS, so it is not matched.
const COLORS_RE = /\bCOLORS\s*\./g;

interface Allow {
  file: string;
  value: string; // matched against the start of the offending token, case-insensitive
  reason: string;
}

/**
 * Allow-list (rule R8: designed artwork pinned by its own tests).
 * Colours that are NOT in the retired list (per-prayer gradients in
 * components/prayer/prayerStyle.ts and tools/prayer*, emotion colours,
 * mushaf/page colours in components/quran/index.ts, reciter colours, and pure
 * white/black icons on photos or coloured circles) need no entry: they are not
 * old-palette values.
 */
const ALLOW: Allow[] = [
  {
    file: 'lib/shareCard.ts',
    value: '#143D2B',
    reason: 'Share-card palette is designed artwork pinned by __tests__/shareCard.test.ts (R8); not part of the theme pass.',
  },
  {
    file: 'lib/shareCard.ts',
    value: 'rgba(20,61,43,',
    reason: 'Same share-card palette: divider/pill/brand tints derived from its #143D2B ink (pinned by shareCard.test.ts).',
  },
];

const isAllowed = (file: string, token: string) =>
  ALLOW.some((a) => a.file === file && token.toLowerCase().replace(/\s+/g, '').startsWith(a.value.toLowerCase()));

describe('retired palette', () => {
  const files = SCAN_DIRS.flatMap((d) => walk(d));
  const hits: { file: string; line: number; token: string; kind: string }[] = [];
  const used = new Set<Allow>();

  for (const file of files) {
    const stripped = code(fs.readFileSync(path.join(root, file), 'utf8'));
    const lineOf = (index: number) => stripped.slice(0, index).split('\n').length;
    const record = (re: RegExp, kind: string) => {
      for (const m of stripped.matchAll(re)) {
        const token = m[0];
        const allow = ALLOW.find(
          (a) => a.file === file && token.toLowerCase().replace(/\s+/g, '').startsWith(a.value.toLowerCase()),
        );
        if (allow) used.add(allow);
        else hits.push({ file, line: lineOf(m.index ?? 0), token, kind });
      }
    };
    record(HEX_RE, 'old hex');
    record(RGBA_RE, 'old rgba');
    record(THEME_RE, 'retired theme token');
    record(COLORS_RE, 'COLORS scale');
  }

  it('scans a real file set', () => {
    expect(files.length).toBeGreaterThan(50);
    expect(files).toContain('lib/shareCard.ts');
    expect(files).toContain('app/(tabs)/_layout.tsx');
  });

  it('no retired theme tokens, COLORS scales or old green/gold values outside the allow-list', () => {
    expect(hits.map((h) => `${h.file}:${h.line} ${h.kind} ${h.token}`)).toEqual([]);
  });

  it('every allow-list entry is still needed and has a reason', () => {
    for (const a of ALLOW) {
      expect(a.reason.length).toBeGreaterThan(20);
      expect(fs.existsSync(path.join(root, a.file))).toBe(true);
    }
    expect([...used].length).toBe(ALLOW.length);
    expect(ALLOW.every((a) => isAllowed(a.file, a.value))).toBe(true);
  });

  it('the theme file no longer defines gold or the COLORS scales', () => {
    const theme = code(fs.readFileSync(path.join(root, 'constants/theme.ts'), 'utf8'));
    expect(theme).not.toMatch(/\bgold\s*:/);
    expect(theme).not.toMatch(/\bgoldLight\s*:/);
    expect(theme).not.toMatch(/\bgoldGradient\s*:/);
    expect(theme).not.toMatch(/\btextOnGold\s*:/);
    expect(theme).not.toMatch(/export const COLORS\b/);
  });
});
