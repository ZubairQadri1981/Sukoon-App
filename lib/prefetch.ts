/**
 * Read a screen's data before the screen opens, so its first frame is the finished page.
 *
 * A screen that loads after it mounts slides in blank (or with a spinner) and fills in a moment
 * later: a blink. Instead the tap that opens it reads the data first (starting on press-in, so the
 * read mostly overlaps the finger still being down), then navigates; the screen takes that read as
 * its initial state. Only a read made just now counts (`FRESH_MS`): anything older may predate a
 * change made elsewhere, or "Reset all data", so a screen opened any other way (a notification, a
 * deep link) loads as before.
 */

/** How long a read counts as just made: the tap that started it opens the screen well within this. */
export const FRESH_MS = 2000;

/** Waits for `p`, but never longer than `ms`: a slow read must not hold the screen back. Never throws. */
export function within(p: Promise<unknown>, ms: number): Promise<void> {
  return new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, ms);
    p.then(
      () => { clearTimeout(timer); resolve(); },
      () => { clearTimeout(timer); resolve(); },
    );
  });
}
