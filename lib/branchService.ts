/**
 * BranchService — wrapper around `react-native-branch` for invite deep links.
 *
 * Why Branch (per Phase 0 decision): Firebase Dynamic Links shut down in Aug 2025
 * and we don't own a domain for self-hosted App Links. Branch's free tier handles
 * deferred install attribution out of the box, which is exactly what the
 * "tap link → install → see Accept Invitation screen on first launch" flow needs.
 *
 * This module is GUARDED — if `react-native-branch` isn't installed (Expo Go /
 * dev), every method returns a graceful fallback so the rest of the app still works.
 *
 * To install for production:
 *   1. expo install react-native-branch
 *   2. Add to app.json plugins: ['react-native-branch', { apiKey: '<key>' }]
 *   3. Configure Branch dashboard with bundle IDs com.sukoon.app + iOS counterpart.
 *   4. Provide native Branch keys (Android manifest placeholders already exist).
 *   5. Set `EXPO_PUBLIC_BRANCH_ENABLED=true` at bundle time to turn Branch on.
 */

import { NativeModules } from 'react-native';
import { INVITE_CARD_IMAGE, INVITE_WEB_BASE, inviteWebUrl } from './inviteLink';

let cachedBranch: any = null;
let triedLoad = false;

function readEnvString(key: string): string {
  try {
    const v = (globalThis as any)?.process?.env?.[key];
    return typeof v === 'string' ? v : '';
  } catch {
    return '';
  }
}

/**
 * Branch can hard-crash at runtime if the native SDK is linked but the Branch
 * keys are missing/empty (common in local debug builds). We only enable Branch
 * if the build explicitly opts in via env.
 */
function shouldUseBranch(): boolean {
  if (!NativeModules?.RNBranch) return false;

  const enabledFlag = readEnvString('EXPO_PUBLIC_BRANCH_ENABLED').trim().toLowerCase();
  if (enabledFlag === 'true') return true;
  return false;
}

/**
 * Branch's JS entry calls into its native bridge at module-load time
 * (e.g. it reads RNBranch.STANDARD_EVENT_ADD_TO_CART). When the native module
 * isn't linked — Expo Go, or a custom dev client without `expo prebuild` —
 * `require('react-native-branch')` throws synchronously.
 *
 * We gate on the presence of `NativeModules.RNBranch` BEFORE requiring, so the
 * dev environment never even evaluates the package. Invite links still work
 * without it: the `sukoon://` scheme is routed by expo-router (app/+native-intent.tsx).
 */
function loadBranch(): any | null {
  if (cachedBranch) return cachedBranch;
  if (triedLoad) return null;
  triedLoad = true;
  try {
    if (!shouldUseBranch()) return null;
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const mod = require('react-native-branch');
    cachedBranch = mod?.default ?? mod;
    return cachedBranch;
  } catch {
    return null;
  }
}

export interface InviteLinkPayload {
  code: string;
  inviterDisplayName: string;
  inviterPhotoURL: string;
}

/** Result handed to a deep-link listener. */
export interface DeepLinkInvite {
  code: string;
  inviterDisplayName?: string;
  inviterPhotoURL?: string;
}

export type DeepLinkListener = (invite: DeepLinkInvite) => void;

const FALLBACK_HOST = INVITE_WEB_BASE; // public/invite/: opens the app or Google Play
const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.sukoon.app';

export const BranchService = {
  /**
   * Generate a shareable URL containing the invite code. Tries Branch first
   * for deferred install attribution; falls back to a hand-built URL with
   * Play Store fallback as a query param.
   */
  async createInviteLink(payload: InviteLinkPayload): Promise<string> {
    const branch = loadBranch();
    if (branch) {
      try {
        const buo = await branch.createBranchUniversalObject(`invite/${payload.code}`, {
          title: `${payload.inviterDisplayName} invited you to Sukoon`,
          contentDescription:
            'Pray your 5 daily Salah together and watch the streak grow.',
          // The same card the hosted invite page gives chats, so a Branch link looks no different.
          contentImageUrl: INVITE_CARD_IMAGE,
          contentMetadata: {
            customMetadata: {
              code: payload.code,
              inviterDisplayName: payload.inviterDisplayName,
              inviterPhotoURL: payload.inviterPhotoURL,
            },
          },
        });
        const linkProps = { feature: 'salah-buddy', channel: 'share' };
        const controlParams = {
          $fallback_url: PLAY_STORE_URL,
          $android_url: PLAY_STORE_URL,
          $desktop_url: FALLBACK_HOST,
          code: payload.code,
        };
        const { url } = await buo.generateShortUrl(linkProps, controlParams);
        return url;
      } catch {
        // Fall through to the static fallback below.
      }
    }
    // The hosted invite page (public/invite/, Firebase Hosting). WhatsApp only makes
    // https:// links tappable, and that page's Open Graph tags give the chat a card.
    return inviteWebUrl(payload.code);
  },

  /**
   * Subscribe to Branch's deferred-link callback (invites opened through a
   * Branch link, including on first launch after install). Returns teardown.
   *
   * Plain `sukoon://invite/...` links are not handled here: expo-router routes
   * them itself through app/+native-intent.tsx. Pushing them here as well opened
   * the Accept screen twice.
   */
  subscribe(listener: DeepLinkListener): () => void {
    const teardowns: (() => void)[] = [];
    const branch = loadBranch();

    if (branch) {
      try {
        const unsub = branch.subscribe(({ params }: any) => {
          if (!params) return;
          // Branch surfaces `+clicked_branch_link=true` on the first install/open.
          const code = params.code ?? params['code'];
          if (typeof code === 'string' && code.length === 6) {
            listener({
              code: code.toUpperCase(),
              inviterDisplayName: params.inviterDisplayName,
              inviterPhotoURL: params.inviterPhotoURL,
            });
          }
        });
        teardowns.push(() => { try { unsub?.(); } catch {} });
      } catch {
        // Branch failed to subscribe; plain sukoon:// links still route through expo-router.
      }
    }

    return () => teardowns.forEach(fn => fn());
  },
};

export default BranchService;
