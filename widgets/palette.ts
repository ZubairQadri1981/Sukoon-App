/**
 * The widgets' colours, in the app's hero look: the emerald header gradient
 * with the warm accent, light and dark straight from the theme tokens (a
 * widget has no ThemeContext; the launcher picks light or dark).
 *
 * Plain hex values (`*Hex`) are what the SVG art takes, with its opacity given
 * separately (widgets/art.ts); the rest are ready for the widget styles.
 */

import type { ColorProp, HexColor } from 'react-native-android-widget';
import { darkTheme, lightTheme } from '@/constants/theme';

export interface Palette {
  /** The frame's diagonal gradient (the hero's first and last stops). */
  from: HexColor;
  to: HexColor;
  text: HexColor;
  soft: ColorProp;
  muted: ColorProp;
  /** Passed prayers, quiet captions. */
  faint: ColorProp;
  /** Gold text on the gradient (the hero's warm ink). */
  accent: HexColor;
  /** The countdown pill's fill. */
  pill: ColorProp;
  /** The quiet fill of a prayer's tile. */
  tile: ColorProp;
  /** The next prayer's tile: solid gold, with `onGold` ink on it. */
  gold: HexColor;
  onGold: HexColor;
  /** For the SVG art: gold strokes, the light ink and the soft glow behind it all. */
  goldHex: string;
  inkHex: string;
  glowHex: string;
  glowOpacity: number;
}

/** The frame's corner radius (dp), as the launcher's own widgets. */
export const WIDGET_RADIUS = 24;

export function rgba(hex: string, a: number): ColorProp {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return `rgba(${r}, ${g}, ${b}, ${a})` as ColorProp;
}

function palette(theme: typeof lightTheme | typeof darkTheme, glow: { hex: string; opacity: number }): Palette {
  return {
    from: theme.headerGradient[0] as HexColor,
    to: theme.headerGradient[2] as HexColor,
    text: theme.textOnDark as HexColor,
    soft: rgba(theme.textOnDark, 0.88),
    muted: rgba(theme.textOnDark, 0.72),
    faint: rgba(theme.textOnDark, 0.5),
    accent: theme.onHeroWarm as HexColor,
    pill: rgba(theme.accentWarm, 0.18),
    tile: rgba(theme.textOnDark, 0.08),
    gold: theme.accentWarm as HexColor,
    onGold: theme.headerGradient[0] as HexColor,
    goldHex: theme.accentWarm,
    inkHex: theme.textOnDark,
    glowHex: glow.hex,
    glowOpacity: glow.opacity,
  };
}

/** Light: a white sheen on the forest gradient. Dark: an emerald bloom in the near-black green. */
export const LIGHT = palette(lightTheme, { hex: lightTheme.textOnDark, opacity: 0.12 });
export const DARK = palette(darkTheme, { hex: darkTheme.primary, opacity: 0.22 });
