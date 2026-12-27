/**
 * Hero — the one forest header every screen shares.
 *
 * One header for every screen (it replaced two shared headers and about twenty
 * hand-rolled copies). The three things that must never drift live here:
 *
 *   • the container: `theme.headerGradient` (forest in both modes), diagonal,
 *     bottom corners `RADIUS['2xl']` (24, via Start/End so RTL mirrors it),
 *     clipped;
 *   • the icon button (`HeroIconButton`, `HeroBackButton`): 36 × 36, radius 12,
 *     12 % white fill, 20 pt icon, `hitSlop` 4 on every side so the touch
 *     target is 44 pt. Same shape on every hero;
 *   • the ornament (`HeroOrnament`): hairline · diamond · hairline.
 *
 * Two variants:
 *
 *   `variant="bar"`        back button (start) · centred title · optional end
 *                          action (a 36 pt spacer keeps the title centred) ·
 *                          optional ornament · children. For heroes that are
 *                          just a bar plus a block of content (Prayer Times,
 *                          Qibla, Tasbeeh, Tracker Settings, Invites).
 *   `variant="container"`  (default) the gradient, radius and clipping only.
 *                          Heroes that keep their own content, title scale or
 *                          paddings (the five tabs, Tracker, Insights, Surah
 *                          list, ...) pass their paddings in `style` and place
 *                          `HeroBackButton` / `HeroIconButton` / `HeroOrnament`
 *                          themselves.
 *
 * `compact` (bar only) keeps the Salah family's original metrics — 6 pt above
 * the bar, a 36 pt row — so Prayer Times stays exactly as tall as the Salah
 * Tracker it links into. Without it the bar is `insets.top + 8` with a 44 pt row.
 */

import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/contexts/ThemeContext';
import { MIN_TOUCH, RADIUS } from '@/constants/theme';
import { t } from '@/lib/i18n';
import DirChevron from '@/components/DirChevron';

const BTN = 36;
const SLOP = (MIN_TOUCH - BTN) / 2; // 4 → 36 + 8 = 44 pt target
const HIT_SLOP = { top: SLOP, bottom: SLOP, left: SLOP, right: SLOP };
const FILL_ON_HERO = 'rgba(255,255,255,0.12)';

// ───────────────────────── buttons ─────────────────────────

type ButtonBase = {
  /** Accessibility label. */
  label?: string;
  onPress: () => void;
  disabled?: boolean;
  /**
   * `true` (default): drawn on the forest hero. `false`: drawn on a page-coloured
   * screen (an error branch with no hero): `surfaceMuted` fill, `text` icon.
   */
  overHero?: boolean;
  /** Placement only (margins); never size or colour. */
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

/** The shared 36 pt tile. `children` receives the icon colour for the surface it sits on. */
function ButtonShell({
  label,
  onPress,
  disabled,
  overHero = true,
  style,
  testID,
  children,
}: ButtonBase & { children: (ink: string) => React.ReactNode }) {
  const { theme } = useTheme();
  const ink = overHero ? theme.textOnDark : theme.text;
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.7}
      hitSlop={HIT_SLOP}
      style={[
        s.btn,
        { backgroundColor: overHero ? FILL_ON_HERO : theme.surfaceMuted },
        disabled && s.btnDisabled,
        style,
      ]}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      testID={testID}
    >
      {children(ink)}
    </TouchableOpacity>
  );
}

/** Round-cornered translucent icon button for the hero (`icon` is an Ionicons name). */
export function HeroIconButton({ icon, ...base }: ButtonBase & { icon: string }) {
  return <ButtonShell {...base}>{(ink) => <Ionicons name={icon as any} size={20} color={ink} />}</ButtonShell>;
}

/** The back button: a direction-aware chevron in the shared tile. */
export function HeroBackButton({ label, ...base }: ButtonBase) {
  return (
    <ButtonShell label={label ?? t('common.back')} {...base}>
      {(ink) => <DirChevron dir="back" size={20} color={ink} />}
    </ButtonShell>
  );
}

// ───────────────────────── ornament ─────────────────────────

/**
 * Hairline · diamond · hairline. `onSurface` draws it on a page or card instead
 * of the hero (terracotta ink instead of cream). `variant="dot"` swaps the
 * diamond for a small dot (the Surah reader's closing mark).
 */
export function HeroOrnament({
  onSurface = false,
  variant = 'diamond',
  style,
}: {
  onSurface?: boolean;
  variant?: 'diamond' | 'dot';
  style?: StyleProp<ViewStyle>;
}) {
  const { theme } = useTheme();
  const ink = onSurface ? theme.accentWarm : theme.onHeroWarm;
  return (
    <View style={[s.ornRow, style]} importantForAccessibility="no-hide-descendants">
      <View style={[s.ornLine, { backgroundColor: `${ink}4D` }]} />
      {variant === 'dot' ? (
        <View style={[s.ornDot, { backgroundColor: `${ink}66` }]} />
      ) : (
        <View style={[s.ornDiamond, { backgroundColor: `${ink}80` }]} />
      )}
      <View style={[s.ornLine, { backgroundColor: `${ink}4D` }]} />
    </View>
  );
}

// ───────────────────────── hero ─────────────────────────

type BarProps = {
  variant: 'bar';
  title: string;
  onBack: () => void;
  /** Back button label; defaults to `t('common.back')`. */
  backLabel?: string;
  /** End-aligned action, usually a `<HeroIconButton/>`. Omit to keep the title centred. */
  right?: React.ReactNode;
  /** Draw the ornament under the bar. */
  ornament?: boolean;
  /** Salah-family metrics (see file header). */
  compact?: boolean;
};

export type HeroProps = (BarProps | { variant?: 'container' }) & {
  /** Paddings and other per-screen layout; applied last, so it can override the defaults. */
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
};

export default function Hero(props: HeroProps) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { style, children } = props;

  const gradient = theme.headerGradient as unknown as [string, string, ...string[]];

  let barStyle: StyleProp<ViewStyle> = null;
  let bar: React.ReactNode = null;
  let ornament: React.ReactNode = null;

  if (props.variant === 'bar') {
    const { title, onBack, backLabel, right, compact } = props;
    barStyle = [s.barContainer, { paddingTop: insets.top + (compact ? 6 : 8) }];
    const hasBelow = !!props.ornament || !!children;
    bar = (
      <View style={[s.bar, compact ? (hasBelow ? s.barCompactGap : null) : s.barMin]}>
        <HeroBackButton label={backLabel} onPress={onBack} />
        <Text style={[s.title, { color: theme.textOnDark }]} accessibilityRole="header" numberOfLines={1}>
          {title}
        </Text>
        {right ?? <View style={s.spacer} />}
      </View>
    );
    ornament = props.ornament ? <HeroOrnament /> : null;
  }

  return (
    <LinearGradient colors={gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[s.container, barStyle, style]}>
      {bar}
      {ornament}
      {children}
    </LinearGradient>
  );
}

const s = StyleSheet.create({
  container: {
    borderBottomStartRadius: RADIUS['2xl'],
    borderBottomEndRadius: RADIUS['2xl'],
    overflow: 'hidden',
  },
  barContainer: { paddingHorizontal: 20, paddingBottom: 22 },
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  barMin: { minHeight: MIN_TOUCH },
  barCompactGap: { marginBottom: 8 },
  title: { flex: 1, marginHorizontal: 12, textAlign: 'center', fontSize: 18, fontWeight: '700' },
  spacer: { width: BTN },

  btn: { width: BTN, height: BTN, borderRadius: RADIUS.md, alignItems: 'center', justifyContent: 'center' },
  btnDisabled: { opacity: 0.45 },

  ornRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginVertical: 4 },
  ornLine: { width: 28, height: 1 },
  ornDiamond: { width: 7, height: 7, borderRadius: 1, transform: [{ rotate: '45deg' }] },
  ornDot: { width: 4, height: 4, borderRadius: 2 },
});
