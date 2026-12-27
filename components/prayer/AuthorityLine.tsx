/**
 * AuthorityLine — which authority the Prayer Times follow, under the date line
 * in the hero. (Lives in its own file now that the Prayer Times header is the shared
 * `components/Hero.tsx`.)
 */

import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useTheme } from '@/contexts/ThemeContext';
import { MIN_TOUCH, RADIUS } from '@/constants/theme';
import { t, useLocale } from '@/lib/i18n';
import DirChevron from '@/components/DirChevron';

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
  const { theme } = useTheme();

  if (!onPress) {
    return (
      <Text
        testID="authority-line"
        accessible
        accessibilityRole="text"
        accessibilityLabel={t('prayer.authority.a11y', { name: fullName })}
        style={[s.authLine, { color: theme.textOnDarkMuted }, ur && s.authUr]}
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
        <DirChevron
          dir="forward"
          size={13}
          color="rgba(255,255,255,0.85)"
          style={s.pillChevron}
          importantForAccessibility="no-hide-descendants"
        />
      </View>
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  // Authority line (plain). The colour is `theme.textOnDarkMuted`, set inline.
  authLine: {
    alignSelf: 'center', maxWidth: '92%', marginTop: 4,
    textAlign: 'center', fontSize: 11, fontWeight: '500', letterSpacing: 0,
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
});
