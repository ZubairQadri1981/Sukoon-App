/**
 * ScreenStatusBar — picks the status-bar icon colour for one screen.
 *
 * The root layout mounts a global light-icon status bar, which is right
 * whenever the top edge of the screen is a forest hero and always right in dark
 * mode (the page is near-black). In light mode a screen with no hero at the top
 * (a page-coloured error branch, a search field, a modal) needs dark icons or
 * the clock and battery vanish on the cream page. Mount
 * `<ScreenStatusBar overHero={false} />` there.
 *
 * expo-status-bar keeps a stack: the most recently mounted instance wins and
 * the previous one comes back when it unmounts.
 */

import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { useTheme } from '@/contexts/ThemeContext';

export default function ScreenStatusBar({ overHero = true }: { overHero?: boolean }) {
  const { mode } = useTheme();
  return (
    <StatusBar
      style={overHero !== false || mode === 'dark' ? 'light' : 'dark'}
      backgroundColor="transparent"
      translucent
    />
  );
}
