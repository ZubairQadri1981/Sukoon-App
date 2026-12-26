/**
 * PrayerHeader — the Salah family's header, for Prayer Times.
 *
 * Mirrors the Salah Tracker header exactly (flat gradient, 36 pt rounded-square
 * buttons, 18/700 title, gold ornament), so moving between Prayer Times, the
 * Tracker and Tracker Settings feels like one product. The buttons draw at
 * 36 pt but take touches across 44 pt via hitSlop.
 */

import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, I18nManager } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/contexts/ThemeContext';
import { MIN_TOUCH, RADIUS } from '@/constants/theme';
import { t, useLocale } from '@/lib/i18n';

const BTN = 36;
const SLOP = (MIN_TOUCH - BTN) / 2;
const HIT_SLOP = { top: SLOP, bottom: SLOP, left: SLOP, right: SLOP };

/** Gold hairline · diamond · hairline — the Salah screens' ornament. */
export function Ornament() {
  const { theme } = useTheme();
  return (
    <View style={s.ornRow} importantForAccessibility="no-hide-descendants">
      <View style={[s.ornLine, { backgroundColor: `${theme.onHeroWarm}4D` }]} />
      <View style={[s.ornDiamond, { backgroundColor: `${theme.onHeroWarm}80` }]} />
      <View style={[s.ornLine, { backgroundColor: `${theme.onHeroWarm}4D` }]} />
    </View>
  );
}

/**
 * Which authority the times follow, under the date line.
 *   • plain tertiary text (no `onPress`) — the normal case;
 *   • a tappable pill with a chevron (`onPress`) — above ±48°, where the high-latitude
 *     rule can be changed. `rule.label` is appended to the visible text only when
 *     `rule.inText` (a non-Auto rule is saved); `rule.fullLabel` always reaches the
 *     screen-reader label. Never both a pill and a plain line.
 * Colours are the header's own white-alpha literals (same as the date line above it).
 */
export function AuthorityLine({
  name,
  fullName,
  rule,
  onPress,
}: {
  /** On-screen authority name. */
  name: string;
  /** Full authority name — accessibility label only. */
  fullName: string;
  rule?: { label: string; fullLabel: string; inText: boolean };
  onPress?: () => void;
}) {
  const ur = useLocale() === 'ur';

  if (!onPress) {
    return (
      <Text
        testID="authority-line"
        accessible
        accessibilityRole="text"
        accessibilityLabel={t('prayer.authority.a11y', { name: fullName })}
        style={[s.authLine, ur && s.authUr]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.8}
        ellipsizeMode="tail"
        maxFontSizeMultiplier={1.3}
      >
        {t('prayer.authority.line', { name })}
      </Text>
    );
  }

  const text = rule?.inText
    ? t('prayer.authority.lineRule', { name, rule: rule.label })
    : t('prayer.authority.line', { name });
  return (
    <TouchableOpacity
      testID="authority-pill"
      onPress={onPress}
      activeOpacity={0.7}
      style={s.pillHit}
      accessibilityRole="button"
      accessibilityLabel={
        rule
          ? t('prayer.authority.a11yRule', { name: fullName, rule: rule.fullLabel })
          : t('prayer.authority.a11y', { name: fullName })
      }
      accessibilityHint={t('prayer.authority.hint')}
    >
      <View style={s.pillBody}>
        <Text style={[s.pillText, ur && s.authUr]} numberOfLines={2} ellipsizeMode="tail" maxFontSizeMultiplier={1.3}>
          {text}
        </Text>
        <Ionicons
          name={I18nManager.isRTL ? 'chevron-back' : 'chevron-forward'}
          size={13}
          color="rgba(255,255,255,0.85)"
          style={s.pillChevron}
          importantForAccessibility="no-hide-descendants"
        />
      </View>
    </TouchableOpacity>
  );
}

function HeaderButton({
  icon,
  label,
  onPress,
  size = 20,
  color = '#FFFFFF',
}: {
  icon: string;
  label: string;
  onPress: () => void;
  size?: number;
  color?: string;
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.7}
      hitSlop={HIT_SLOP}
      style={s.btn}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Ionicons name={icon as any} size={size} color={color} />
    </TouchableOpacity>
  );
}

export default function PrayerHeader({
  title,
  onBack,
  right,
  children,
}: {
  title: string;
  onBack: () => void;
  right?: { icon: string; label: string; onPress: () => void };
  children?: React.ReactNode;
}) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <LinearGradient
      colors={theme.headerGradient}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[s.header, { paddingTop: insets.top + 6 }]}
    >
      <View style={s.bar}>
        <HeaderButton
          icon={I18nManager.isRTL ? 'chevron-forward' : 'chevron-back'}
          label={t('common.back')}
          onPress={onBack}
        />
        <Text style={s.title} accessibilityRole="header" numberOfLines={1}>
          {title}
        </Text>
        {right ? (
          <HeaderButton icon={right.icon} label={right.label} onPress={right.onPress} size={18} color="rgba(255,255,255,0.85)" />
        ) : (
          <View style={s.btnSpacer} />
        )}
      </View>
      <Ornament />
      {children}
    </LinearGradient>
  );
}

const s = StyleSheet.create({
  header: { paddingHorizontal: 20, paddingBottom: 22, overflow: 'hidden' },
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  btn: {
    width: BTN,
    height: BTN,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnSpacer: { width: BTN },
  title: { flex: 1, marginHorizontal: 12, textAlign: 'center', fontSize: 18, fontWeight: '700', color: '#FFFFFF', letterSpacing: -0.3 },

  // Authority line (plain) — same white-alpha as the date line above it.
  authLine: {
    alignSelf: 'center', maxWidth: '92%', marginTop: 4,
    textAlign: 'center', fontSize: 11, fontWeight: '500', letterSpacing: 0, color: 'rgba(255,255,255,0.62)',
  },
  authUr: { lineHeight: 20 },
  // Authority pill: a real 44 pt hit box around a ~28 pt visual (no hitSlop trick). No negative
  // margins: they pulled the box over its neighbours and overlapped their hit areas by ~8 pt (QA-10),
  // so the header simply takes the extra ~12 pt of height (pill only, above 48°; the plain line is untouched).
  pillHit: { minHeight: MIN_TOUCH, alignSelf: 'center', maxWidth: '92%', justifyContent: 'center' },
  pillBody: {
    flexDirection: 'row', alignItems: 'center', columnGap: 4,
    paddingVertical: 5, paddingStart: 12, paddingEnd: 8,
    borderRadius: RADIUS.lg, backgroundColor: 'rgba(255,255,255,0.12)',
  },
  pillText: { flexShrink: 1, fontSize: 11, fontWeight: '600', letterSpacing: 0, color: 'rgba(255,255,255,0.85)' },
  pillChevron: { flexShrink: 0 },

  ornRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginVertical: 4 },
  ornLine: { width: 28, height: 1 },
  ornDiamond: { width: 7, height: 7, borderRadius: 1, transform: [{ rotate: '45deg' }] },
});
