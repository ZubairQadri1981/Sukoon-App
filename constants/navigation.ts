/**
 * How screens move in and out. One place, so every stack agrees.
 *
 * A pushed screen slides in from the side the language reads from: the right in English, the left
 * in Urdu (the whole UI is mirrored there, so "forward" is to the left). Going back slides it out
 * the way it came. react-native-screens does not mirror `slide_from_right` for right-to-left
 * layouts itself, hence the choice here.
 *
 * Never `fade` for a pushed screen: on Android it fades the new screen in and the old one out at the
 * same time (150 ms each), so half-way through both are half transparent and the page background
 * shows through. It reads as a blink, on the way in and on the way back.
 *
 * `I18nManager.isRTL` is fixed for the life of the process (a language change that flips the
 * direction takes effect at the next start), so reading it once is right.
 */

import { I18nManager } from 'react-native';

export const PUSH_ANIMATION: 'slide_from_right' | 'slide_from_left' = I18nManager?.isRTL ? 'slide_from_left' : 'slide_from_right';

/** A screen that rises over the current one (an interstitial, a player). */
export const MODAL_ANIMATION = 'slide_from_bottom' as const;
