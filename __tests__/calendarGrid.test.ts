/**
 * Month grids are real weeks (rows of seven), never one wrapping row of
 * 14.28% cells: Android's pixel rounding made the seventh cell wrap on some
 * phones, so Saturday stayed empty and dates sat under the wrong weekday.
 */

import * as fs from 'fs';
import * as path from 'path';
import { weeks, DAYS_PER_WEEK } from '../lib/calendarGrid';

describe('weeks()', () => {
  it('December 2026: Tuesday the 1st, Monday the 28th', () => {
    const first = new Date(2026, 11, 1).getDay(); // 2 = Tuesday
    const cells = [...Array(first).fill(null), ...Array.from({ length: 31 }, (_, i) => i + 1)];
    const rows = weeks(cells);
    expect(rows.every((r) => r.length === DAYS_PER_WEEK)).toBe(true);
    expect(rows[0]).toEqual([null, null, 1, 2, 3, 4, 5]); // the 5th is a Saturday
    const r = rows.findIndex((w) => w.includes(28));
    expect(rows[r].indexOf(28)).toBe(1); // Monday column
    expect(rows[rows.length - 1]).toEqual([27, 28, 29, 30, 31, null, null]);
  });

  it('a 30-day Ramadan starting on a Wednesday', () => {
    const cells = [...Array(3).fill(null), ...Array.from({ length: 30 }, (_, i) => i + 1)];
    const rows = weeks(cells);
    expect(rows).toHaveLength(5);
    expect(rows[0]).toEqual([null, null, null, 1, 2, 3, 4]); // day 4 on Saturday
    expect(rows[1][0]).toBe(5);
  });

  it('exact weeks get no padding row; empty input gives no rows', () => {
    expect(weeks(Array.from({ length: 14 }, (_, i) => i))).toHaveLength(2);
    expect(weeks([])).toEqual([]);
  });
});

describe('no percentage-width calendar cells', () => {
  const ROOT = path.join(__dirname, '..');
  const files = (dir: string): string[] =>
    fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
      const p = path.join(dir, e.name);
      return e.isDirectory() ? files(p) : /\.tsx?$/.test(e.name) ? [p] : [];
    });

  it('app/ and components/ lay out weeks with WeekRows, not 100/7 % widths', () => {
    const bad = [...files(path.join(ROOT, 'app')), ...files(path.join(ROOT, 'components'))].filter((f) =>
      /width:\s*[`'"]\$?\{?\s*100\s*\/\s*7|width:\s*['"]14\.28/.test(fs.readFileSync(f, 'utf8')),
    );
    expect(bad.map((f) => path.relative(ROOT, f))).toEqual([]);
  });
});
