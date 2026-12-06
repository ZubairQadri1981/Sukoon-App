/**
 * Design rule: no coloured side line on cards, anywhere in the app.
 *
 * A thin accent bar down one edge of a card reads as generic, template-made UI.
 * The product owner asked for it to be removed everywhere (Salah Tracker,
 * Notifications, verse cards) and never come back. This test catches both ways
 * of drawing one:
 *   1. a one-sided border: borderLeft/Right/Start/EndWidth without the
 *      matching top/bottom border (corner brackets have both and are fine);
 *   2. a thin bar view: a style with width ≤ 6 and no height, which a row
 *      layout stretches to full card height (or an absolute one pinned to
 *      top: 0 and bottom: 0). Dots, ticks and wave bars all have a height.
 */

import * as fs from 'fs';
import * as path from 'path';

const root = path.join(__dirname, '..');

function walk(dir: string, out: string[] = []): string[] {
  for (const e of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
    const rel = path.posix.join(dir, e.name);
    if (e.isDirectory()) walk(rel, out);
    else if (/\.tsx$/.test(e.name)) out.push(rel);
  }
  return out;
}

/** Every `{ ... }` object literal without nested braces, with its line number. */
function styleObjects(src: string): { line: number; body: string }[] {
  const out: { line: number; body: string }[] = [];
  for (const m of src.matchAll(/\{([^{}]*)\}/g)) {
    out.push({ line: src.slice(0, m.index).split('\n').length, body: m[1] });
  }
  return out;
}

const ONE_SIDED = /\bborder(Left|Right|Start|End)Width\s*:/;
const HAS_TOP_OR_BOTTOM = /\bborder(Top|Bottom)Width\s*:/;
const TRANSPARENT_SIDES = /border(Left|Right|Start|End)Color\s*:\s*['"]transparent['"]/; // CSS triangles
const THIN_WIDTH = /(^|[\s,{])width\s*:\s*([0-6](\.\d+)?)\s*(,|$)/;
const HAS_HEIGHT = /(^|[\s,{])(height|minHeight|aspectRatio)\s*:/;
// An absolutely positioned thin view (e.g. the Qibla needle, sized inline) is
// only an edge stripe when it is pinned to both the top and the bottom.
const FLOATING = (flat: string) =>
  /position\s*:\s*['"]absolute['"]/.test(flat) && !(/\btop\s*:\s*0\b/.test(flat) && /\bbottom\s*:\s*0\b/.test(flat));

describe('no side lines on cards', () => {
  const findings: string[] = [];

  for (const file of [...walk('app'), ...walk('components')]) {
    const src = fs.readFileSync(path.join(root, file), 'utf8');
    for (const { line, body } of styleObjects(src)) {
      const flat = body.replace(/\s+/g, ' ');
      if (ONE_SIDED.test(flat) && !HAS_TOP_OR_BOTTOM.test(flat) && !TRANSPARENT_SIDES.test(flat)) {
        findings.push(`${file}:${line} one-sided border  { ${flat.trim().slice(0, 90)} }`);
      }
      if (THIN_WIDTH.test(flat) && !HAS_HEIGHT.test(flat) && !FLOATING(flat) && !/\bborderWidth\b|shadowOffset|strokeWidth/.test(flat)) {
        findings.push(`${file}:${line} thin side bar  { ${flat.trim().slice(0, 90)} }`);
      }
    }
  }

  it('no card has a coloured edge stripe', () => {
    expect(findings).toEqual([]);
  });
});
