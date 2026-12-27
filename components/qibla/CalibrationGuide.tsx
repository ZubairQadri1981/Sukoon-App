/**
 * CalibrationGuide — the figure-8 card shown over the Qibla dial.
 *
 * Opens when the compass reports low accuracy (once a visit) or on "Recalibrate". A phone glides
 * along a figure-8 (a lemniscate, on the UI thread with Reanimated; still with Reduce Motion on).
 * The screen keeps reading the sensors underneath and closes the card itself once accuracy is
 * high: `done` swaps the animation for a check mark first, so the user sees it worked.
 */

import React, { useEffect, useMemo } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTheme } from '@/contexts/ThemeContext';
import { MIN_TOUCH, SHADOWS } from '@/constants/theme';
import { t, useLocale } from '@/lib/i18n';

const ART_W = 210;
const ART_H = 104;
/** Lemniscate half-width and the vertical stretch that makes it read as an "8" on its side. */
const A = 86;
const STRETCH = 1.45;
const LAP_MS = 3200;

/** Lemniscate of Bernoulli at angle t, centred on 0,0. */
function lemniscate(t: number): { x: number; y: number } {
  'worklet';
  const d = 1 + Math.sin(t) * Math.sin(t);
  return { x: (A * Math.cos(t)) / d, y: (STRETCH * A * Math.sin(t) * Math.cos(t)) / d };
}

export default function CalibrationGuide({ done, onClose }: { done: boolean; onClose: () => void }) {
  const { theme } = useTheme();
  useLocale();
  const reduceMotion = useReducedMotion();

  const path = useMemo(() => {
    const pts: string[] = [];
    for (let i = 0; i <= 96; i++) {
      const { x, y } = lemniscate((i / 96) * 2 * Math.PI);
      pts.push(`${(ART_W / 2 + x).toFixed(1)},${(ART_H / 2 + y).toFixed(1)}`);
    }
    return `M${pts.join(' L')}Z`;
  }, []);

  const progress = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion || done) {
      cancelAnimation(progress);
      return;
    }
    progress.value = 0;
    progress.value = withRepeat(withTiming(1, { duration: LAP_MS, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(progress);
  }, [reduceMotion, done, progress]);

  // Centred child, so the offsets are from the art's centre (nothing for RTL to swap).
  const phoneStyle = useAnimatedStyle(() => {
    const p = lemniscate(progress.value * 2 * Math.PI);
    return { transform: [{ translateX: p.x }, { translateY: p.y }, { rotate: `${(p.x / A) * 18}deg` }] };
  });

  return (
    <View style={[StyleSheet.absoluteFill, s.scrim, { backgroundColor: `${theme.surface}E6` }]}>
      <View
        style={[s.card, { backgroundColor: theme.surfaceElevated, borderColor: theme.border }, SHADOWS.lg]}
        accessibilityViewIsModal
      >
        <View style={s.art} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          {done ? (
            <View style={[s.doneBadge, { backgroundColor: `${theme.success}22` }]}>
              <Ionicons name="checkmark" size={40} color={theme.success} />
            </View>
          ) : (
            <>
              <Svg width={ART_W} height={ART_H} style={StyleSheet.absoluteFill}>
                <Path d={path} stroke={theme.primary} strokeOpacity={0.35} strokeWidth={2} strokeDasharray="5 6" fill="none" />
              </Svg>
              <View style={[StyleSheet.absoluteFill, s.center]} pointerEvents="none">
                <Animated.View style={[s.phone, { backgroundColor: theme.primary }, phoneStyle]}>
                  <Ionicons name="phone-portrait-outline" size={18} color={theme.textOnPrimary} />
                </Animated.View>
              </View>
            </>
          )}
        </View>

        <Text style={[s.title, { color: theme.text }]} accessibilityRole="header" accessibilityLiveRegion="polite">
          {done ? t('qibla.calib.good') : t('qibla.calib.title')}
        </Text>
        {!done && (
          <>
            <Text style={[s.body, { color: theme.textSecondary }]}>{t('qibla.calibrating')}</Text>
            <Text style={[s.body, { color: theme.textSecondary }]}>{t('qibla.calib.away')}</Text>
            <TouchableOpacity
              onPress={onClose}
              activeOpacity={0.8}
              style={[s.button, { backgroundColor: theme.primary }]}
              accessibilityRole="button"
              accessibilityLabel={t('qibla.calib.done')}
            >
              <Text style={[s.buttonText, { color: theme.textOnPrimary }]}>{t('qibla.calib.done')}</Text>
            </TouchableOpacity>
          </>
        )}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  scrim: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  card: {
    width: '100%',
    maxWidth: 360,
    alignItems: 'center',
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    paddingTop: 20,
    paddingBottom: 18,
    paddingHorizontal: 20,
  },
  art: { width: ART_W, height: ART_H, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  center: { alignItems: 'center', justifyContent: 'center' },
  phone: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  doneBadge: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 18, fontWeight: '700', textAlign: 'center' },
  body: { marginTop: 6, fontSize: 14, lineHeight: 20, textAlign: 'center' },
  button: {
    marginTop: 16,
    minHeight: MIN_TOUCH,
    alignSelf: 'stretch',
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: { fontSize: 16, fontWeight: '700' },
});
