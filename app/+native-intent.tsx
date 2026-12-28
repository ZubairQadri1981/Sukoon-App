/**
 * Rewrites a link that opens the app before expo-router matches it to a screen.
 *
 * An invite can arrive as `sukoon://invite/K7M2QX` or in the older
 * `sukoon://invite?code=K7M2QX` form; both go to the Accept screen, once. Every
 * other link (widgets, notifications, sukoon:///tools/...) passes through as is.
 */
import { invitePathFromUrl } from '@/lib/inviteLink';

export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  try {
    return invitePathFromUrl(path) ?? path;
  } catch {
    return path;
  }
}
