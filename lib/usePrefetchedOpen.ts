/**
 * usePrefetchedOpen — open a screen after reading what it draws first (lib/prefetch).
 *
 *   const { prepare, open } = usePrefetchedOpen();
 *   <TouchableOpacity onPressIn={() => prepare(route)} onPress={() => open(route)} />
 *
 * `prepare` starts the read as the finger goes down; `open` waits for it (at most `OPEN_WAIT_MS`,
 * so a slow read never holds the screen back) and then navigates. A tap from a screen reader has
 * no press-in: `open` starts the read itself. One open per tap: a second tap while one is under way
 * is ignored, so a quick double tap no longer stacks the screen twice.
 */

import { useCallback, useRef } from 'react';
import { useRouter } from 'expo-router';
import { within } from './prefetch';
import { prefetchFor } from './toolPrefetch';

/** The longest a tap waits for its screen's data before opening anyway. */
export const OPEN_WAIT_MS = 300;
/** How long after a tap further taps are ignored. */
const TAP_LOCK_MS = 450;

export function usePrefetchedOpen(): {
  prepare: (route: string) => void;
  open: (route: string, how?: 'push' | 'replace', params?: Record<string, string>) => Promise<void>;
} {
  const router = useRouter();
  const pending = useRef<{ route: string; read: Promise<unknown> } | null>(null);
  const locked = useRef(false);

  const prepare = useCallback((route: string) => {
    const read = prefetchFor(route);
    pending.current = read ? { route, read } : null;
  }, []);

  const open = useCallback(
    async (route: string, how: 'push' | 'replace' = 'push', params?: Record<string, string>) => {
      if (locked.current) return;
      locked.current = true;
      setTimeout(() => { locked.current = false; }, TAP_LOCK_MS);
      const read = pending.current?.route === route ? pending.current.read : prefetchFor(route);
      pending.current = null;
      if (read) await within(read, OPEN_WAIT_MS);
      const href = (params ? { pathname: route, params } : route) as any;
      if (how === 'replace') router.replace(href);
      else router.push(href);
    },
    [router],
  );

  return { prepare, open };
}
