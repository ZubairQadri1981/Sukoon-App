/**
 * The screens that draw local data on their first frame, and the read each one needs before it
 * opens (lib/prefetch). Everything here is a read of this device's storage: no network.
 */

import { FastingStore } from './fastingLog';
import { StreakPauseStore } from './streakPause';
import { warmSalahTracker } from './salah/trackerWarm';

const READS: Record<string, () => Promise<unknown>> = {
  '/tools/salah-tracker': () => warmSalahTracker(),
  '/tools/fasting': () => Promise.all([FastingStore.load(), StreakPauseStore.load()]),
};

/** Starts the read `route`'s screen draws first; null if it needs none. Never rejects. */
export function prefetchFor(route: string): Promise<unknown> | null {
  const read = READS[route];
  return read ? read().catch(() => undefined) : null;
}
