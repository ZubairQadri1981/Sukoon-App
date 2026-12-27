/**
 * hijriOffset — the user's "by sighting" adjustment of the Hijri date: −1, 0 or +1 day.
 *
 * The app computes the Hijri date (Umm al-Qura, lib/hijri.ts); where the month is begun by local
 * moon sighting it can be a day apart. This one setting moves every Hijri date the app SHOWS (Home,
 * Prayer Times, the Ramadan captions, the fasting tracker) by a day. It never touches prayer-time
 * calculation (the engine's Umm al-Qura Ramadan rule follows the official calendar).
 *
 * Stored on this device only, under AsyncStorage `sukoon_hijri_offset` ("-1" | "0" | "1").
 * Reads never throw: anything else reads as 0.
 */

import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type HijriOffset = -1 | 0 | 1;
export const HIJRI_OFFSETS: readonly HijriOffset[] = [-1, 0, 1];
export const HIJRI_OFFSET_KEY = 'sukoon_hijri_offset';

export function normalizeHijriOffset(x: unknown): HijriOffset {
  const n = typeof x === 'string' ? Number(x.trim()) : x;
  return n === -1 || n === 1 ? n : 0;
}

let cache: HijriOffset = 0;
let generation = 0;
const listeners = new Set<(o: HijriOffset) => void>();

function emit(): void {
  for (const fn of Array.from(listeners)) {
    try { fn(cache); } catch {}
  }
}

export const HijriOffsetStore = {
  /** Read from storage into the cache. Never throws. */
  async load(): Promise<HijriOffset> {
    const startedAt = generation;
    let fresh: HijriOffset = 0;
    try {
      fresh = normalizeHijriOffset(await AsyncStorage.getItem(HIJRI_OFFSET_KEY));
    } catch {}
    // A save that happened while we were reading wins.
    if (startedAt === generation && fresh !== cache) {
      cache = fresh;
      emit();
    }
    return cache;
  },

  get(): HijriOffset {
    return cache;
  },

  /** Optimistic: the cache and subscribers update at once; a failed write rolls back and rethrows. */
  async save(offset: HijriOffset): Promise<HijriOffset> {
    const previous = cache;
    const next = normalizeHijriOffset(offset);
    generation++;
    cache = next;
    emit();
    try {
      await AsyncStorage.setItem(HIJRI_OFFSET_KEY, String(next));
    } catch (e) {
      if (cache === next) {
        generation++;
        cache = previous;
        emit();
      }
      throw e;
    }
    return next;
  },

  subscribe(fn: (o: HijriOffset) => void): () => void {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },

  /** Test helper. */
  _resetForTests(): void {
    cache = 0;
    generation = 0;
    listeners.clear();
  },
};

/** The current offset; re-renders when it changes anywhere in the app. */
export function useHijriOffset(): HijriOffset {
  const [offset, setOffset] = useState<HijriOffset>(() => HijriOffsetStore.get());
  useEffect(() => {
    const off = HijriOffsetStore.subscribe(setOffset);
    HijriOffsetStore.load().then(setOffset).catch(() => {});
    return off;
  }, []);
  return offset;
}
