/**
 * TabHero — the header of the Library, Saved, More and Settings tabs.
 *
 * It is the Home screen's header, so the five tabs open the same way:
 *
 *   • one `Hero` container (gradient and 24 pt bottom corners from the theme),
 *     22 pt side padding, `insets.top + 16` above, 30 pt below;
 *   • a top row (36 pt tile on the start side, an optional action such as the
 *     theme toggle on the end side) with 24 pt under it;
 *   • the title (28 / 700, -0.5 tracking) and the subtitle (14.5, 0.3 tracking,
 *     `textOnDarkMuted`);
 *   • no decorative circles.
 *
 * `children` render under the subtitle (Saved's counter pill). `contentStyle`
 * animates the content while the gradient stays put (every tab fades its header in).
 */

import React from 'react';
import { Animated, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/contexts/ThemeContext';
import { RADIUS } from '@/constants/theme';
import Hero from '@/components/Hero';

type Props = {
  title: string;
  subtitle: string;
  /** Ionicons name of the tile on the top row. */
  icon: string;
  /** Action on the end side of the top row, usually a `<HeroIconButton/>`. */
  right?: React.ReactNode;
  /** Placement of the whole header (a bottom margin); never colour or size. */
  style?: StyleProp<ViewStyle>;
  /** Animated style applied to the content (not the gradient). */
  contentStyle?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
};

export default function TabHero({ title, subtitle, icon, right, style, contentStyle, children }: Props) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Hero style={[s.hero, { paddingTop: insets.top + 16 }, style]}>
      <Animated.View style={contentStyle}>
        <View style={s.topRow}>
          <View style={s.tile} importantForAccessibility="no-hide-descendants">
            <Ionicons name={icon as any} size={20} color={theme.textOnDark} />
          </View>
          {right ?? null}
        </View>
        <Text style={[s.title, { color: theme.textOnDark }]} accessibilityRole="header">
          {title}
        </Text>
        <Text style={[s.subtitle, { color: theme.textOnDarkMuted }]}>{subtitle}</Text>
        {children}
      </Animated.View>
    </Hero>
  );
}

const s = StyleSheet.create({
  hero: { paddingHorizontal: 22, paddingBottom: 30 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
  tile: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.md,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 28, fontWeight: '700', letterSpacing: -0.5, marginBottom: 6 },
  subtitle: { fontSize: 14.5, fontWeight: '400', letterSpacing: 0.3 },
});
