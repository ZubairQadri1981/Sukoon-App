/**
 * Month grids as real weeks.
 *
 * The calendars used to be one wrapping row of cells, each `width: 14.2857%`.
 * Android rounds those widths to whole pixels, and on some screens (a 360 dp
 * Galaxy A03, for one) seven of them add up to a hair more than the row, so
 * the seventh wrapped: Saturday stayed empty and every date sat under the
 * wrong weekday. Chunking into rows of seven, each cell `flex: 1`, cannot
 * wrap at any width.
 */

export const DAYS_PER_WEEK = 7;

/** `cells` (leading blanks included) as weeks of seven; the last is padded with null. */
export function weeks<T>(cells: readonly T[]): (T | null)[][] {
  const out: (T | null)[][] = [];
  for (let i = 0; i < cells.length; i += DAYS_PER_WEEK) {
    const week: (T | null)[] = cells.slice(i, i + DAYS_PER_WEEK);
    while (week.length < DAYS_PER_WEEK) week.push(null);
    out.push(week);
  }
  return out;
}
