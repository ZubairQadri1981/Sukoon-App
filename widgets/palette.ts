/**
 * The widgets' colours, in the app's hero look: the emerald header gradient
 * with the warm accent, light and dark straight from the theme tokens (a
 * widget has no ThemeContext; the launcher picks light or dark).
 */

import type { ColorProp, HexColor } from 'react-native-android-widget';
import { darkTheme, lightTheme } from '@/constants/theme';

export interface Palette {
  from: HexColor;
  to: HexColor;
  text: HexColor;
  soft: ColorProp;
  muted: ColorProp;
  accent: HexColor;
  pill: ColorProp;
}

export function rgba(hex: string, a: number): ColorProp {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return `rgba(${r}, ${g}, ${b}, ${a})` as ColorProp;
}

function palette(theme: typeof lightTheme | typeof darkTheme): Palette {
  return {
    from: theme.headerGradient[0] as HexColor,
    to: theme.headerGradient[2] as HexColor,
    text: theme.textOnDark as HexColor,
    soft: rgba(theme.textOnDark, 0.88),
    muted: rgba(theme.textOnDark, 0.74),
    accent: theme.onHeroWarm as HexColor,
    pill: rgba(theme.onHeroWarm, 0.2),
  };
}

export const LIGHT = palette(lightTheme);
export const DARK = palette(darkTheme);
