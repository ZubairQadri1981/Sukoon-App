/**
 * DirChevron — the one place a left/right chevron is drawn.
 *
 * `dir` is the *logical* direction: "forward" points where reading continues
 * (right in English, left in Urdu), "back" points where you came from. The glyph
 * is swapped when `I18nManager.isRTL` is true, so a row chevron or a back arrow
 * always points the right way without each screen branching on it.
 *
 * No other file may name the two Ionicons chevrons directly; the guard test
 * (__tests__/rtlChevrons.test.ts) fails the build if one does. Up/down
 * chevrons (expand / collapse) are not directional in that sense and are fine.
 */

import React from 'react';
import { I18nManager, Platform } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

type IconProps = Omit<React.ComponentProps<typeof Ionicons>, 'name'>;

export type DirChevronProps = IconProps & {
  /** Logical direction: where reading continues ("forward") or where you came from ("back"). */
  dir: 'forward' | 'back';
};

function isRTL(): boolean {
  if (I18nManager.isRTL) return true;
  // react-native-web has no I18nManager.isRTL (it stays undefined); the direction
  // lives on <html dir>. Reading it keeps the web build and the QA harness mirrored.
  return Platform.OS === 'web' && typeof document !== 'undefined' && document.documentElement.dir === 'rtl';
}

export default function DirChevron({ dir, ...icon }: DirChevronProps) {
  const pointsRight = (dir === 'forward') !== isRTL();
  return <Ionicons name={pointsRight ? 'chevron-forward' : 'chevron-back'} {...icon} />;
}
