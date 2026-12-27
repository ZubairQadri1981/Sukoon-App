/**
 * SunArc — the day as a sun path, in the Prayer Times header.
 *
 *   ┌────────────────────────────────────────┐
 *   │           ·  ·  ●  ·  ·                │   sky wash: dawn · day · dusk · night
 *   │       ·               ◉ ☀              │   ◉ the time we are in, ☀/☾ the token
 *   │ ─ ─ ● ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ● ─ ─ ─ ─  │   horizon (sunrise … Maghrib)
 *   │ ● ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ●    │   Fajr … Isha on the night track
 *   └────────────────────────────────────────┘
 *
 * Geometry is lib/sunArc.ts (pure, tested). The times are the engine's (`PrayerTimesData.ts`) and
 * the day rolls at midnight in the location's zone (`tz`). The token glides on the UI thread
 * (Reanimated) once a minute; with Reduce Motion on it simply moves. Colours are the header's own
 * white-alpha and the hero's warm accent (theme.onHeroWarm), so it sits on the green header in light and dark alike. In RTL
 * the drawing is mirrored so time runs with the reading direction.
 *
 * Default export: the live card (measures itself, ticks each minute). `SunArc` is the pure view.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, StyleSheet, I18nManager, LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTheme } from '@/contexts/ThemeContext';
import { t, useLocale } from '@/lib/i18n';
import { PrayerTimesService } from '@/lib/prayerTimes';
import type { PrayerTimesData } from '@/lib/prayerTimes';
import type { NextPrayerInfo, PrayerKey } from '@/lib/prayerEngine';
import { prayerNameKey } from '@/lib/prayerFormat';
import { arcPaths, arcPositions, currentArcKey, SkyPhase, tokenPosition } from '@/lib/sunArc';

export const SUN_ARC_HEIGHT = 104;
const PAD = 14;
const TOKEN = 24;
const GLIDE = { duration: 900, easing: Easing.out(Easing.cubic) };

type Theme = ReturnType<typeof useTheme>['theme'];

/** Top → bottom wash for each part of the day; translucent so the header's green shows through. */
function skyWash(phase: SkyPhase, theme: Theme): [string, string] {
  switch (phase) {
    case 'dawn':
      return ['rgba(255,255,255,0.03)', `${theme.onHeroWarm}33`];
    case 'day':
      return ['rgba(255,255,255,0.15)', 'rgba(255,255,255,0.05)'];
    case 'dusk':
      return ['rgba(255,255,255,0.03)', `${theme.onHeroWarm}40`];
    default:
      return ['rgba(0,0,0,0.24)', 'rgba(0,0,0,0.08)'];
  }
}

export interface SunArcProps {
  times: Pick<PrayerTimesData, 'ts'>;
  /** IANA zone of the location (usePrayerTimes().tz); device zone when omitted. */
  tz?: string;
  now: number;
  width: number;
  height?: number;
  /** For the screen-reader sentence only. */
  next?: NextPrayerInfo | null;
}

export const SunArc = React.memo(function SunArc({ times, tz, now, width, height = SUN_ARC_HEIGHT, next }: SunArcProps) {
  const { theme } = useTheme();
  useLocale();
  const reduceMotion = useReducedMotion();

  const box = useMemo(() => ({ width, height, pad: PAD }), [width, height]);
  const paths = useMemo(() => arcPaths(times, tz, box), [times, tz, box]);
  const dots = useMemo(() => arcPositions(times, tz, box), [times, tz, box]);
  const tok = tokenPosition(times, tz, now, box);
  const current = currentArcKey(times, now);

  // ── Token: glide to the new spot each minute; jump on first layout / resize / Reduce Motion ──
  const tx = useSharedValue(tok.x);
  const ty = useSharedValue(tok.y);
  const lastWidth = useRef(width);
  useEffect(() => {
    const jump = reduceMotion || lastWidth.current !== width;
    lastWidth.current = width;
    if (jump) {
      tx.value = tok.x;
      ty.value = tok.y;
    } else {
      tx.value = withTiming(tok.x, GLIDE);
      ty.value = withTiming(tok.y, GLIDE);
    }
  }, [tok.x, tok.y, width, reduceMotion, tx, ty]);
  // The token layer centres its child, so the offset is from the box centre: no left/right inset,
  // nothing for RTL to swap.
  const tokenStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: tx.value - width / 2 }, { translateY: ty.value - height / 2 }],
  }));

  const nameOf = (key: PrayerKey, at: number) => t(prayerNameKey(key, new Date(at)));
  const currentName = current ? nameOf(current, times.ts[current]) : t('prayer.arc.night');
  const a11y = next
    ? t('prayer.arc.a11y', {
        current: currentName,
        next: nameOf(next.key, next.time.getTime()),
        time: PrayerTimesService.formatInstant(next.time.getTime(), tz),
      })
    : t('prayer.arc.a11yNow', { current: currentName });

  const [skyTop, skyBottom] = skyWash(tok.phase, theme);

  return (
    <View
      style={{ width, height }}
      accessible
      accessibilityRole="image"
      accessibilityLabel={a11y}
    >
      <LinearGradient colors={[skyTop, skyBottom]} style={StyleSheet.absoluteFill} />
      {/* Drawing layer: physical left-to-right, mirrored as a whole in RTL. */}
      <View style={[StyleSheet.absoluteFill, I18nManager.isRTL && s.mirror]} importantForAccessibility="no-hide-descendants">
        <Svg width={width} height={height}>
          <Line x1={PAD} y1={paths.horizonY} x2={width - PAD} y2={paths.horizonY} stroke="rgba(255,255,255,0.18)" strokeWidth={1} />
          <Path d={paths.full} stroke="rgba(255,255,255,0.24)" strokeWidth={1.5} strokeDasharray="3 4" fill="none" />
          <Path d={paths.daylight} stroke={theme.onHeroWarm} strokeOpacity={0.6} strokeWidth={2} strokeLinecap="round" fill="none" />
          {dots.map((d) => {
            const isCurrent = d.key === current;
            const passed = d.t <= now;
            return (
              <React.Fragment key={d.key}>
                {isCurrent && <Circle cx={d.x} cy={d.y} r={7.5} stroke={theme.onHeroWarm} strokeWidth={1.5} fill="none" />}
                <Circle
                  cx={d.x}
                  cy={d.y}
                  r={isCurrent ? 4 : 3.5}
                  fill={isCurrent ? theme.onHeroWarm : passed ? 'rgba(255,255,255,0.8)' : 'rgba(255,255,255,0.38)'}
                />
              </React.Fragment>
            );
          })}
        </Svg>
        <View style={[StyleSheet.absoluteFill, s.center]} pointerEvents="none">
          <Animated.View style={[s.token, tokenStyle]}>
            {tok.isSun ? (
              <View style={[s.sunHalo, { backgroundColor: `${theme.onHeroWarm}40` }]}>
                <View style={[s.sun, { backgroundColor: theme.onHeroWarm }]} />
              </View>
            ) : (
              <View style={s.moonHalo}>
                <Ionicons name="moon" size={13} color="rgba(255,255,255,0.92)" />
              </View>
            )}
          </Animated.View>
        </View>
      </View>
    </View>
  );
});

/** The live card: measures its width and moves the token once a minute (on the minute). */
export default function LiveSunArc({ times, tz, next }: { times: Pick<PrayerTimesData, 'ts'>; tz?: string; next?: NextPrayerInfo | null }) {
  const [width, setWidth] = useState(0);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let every: ReturnType<typeof setInterval> | undefined;
    const first = setTimeout(() => {
      setNow(Date.now());
      every = setInterval(() => setNow(Date.now()), 60_000);
    }, 60_000 - (Date.now() % 60_000) + 50);
    return () => {
      clearTimeout(first);
      if (every) clearInterval(every);
    };
  }, []);

  // New times (a new day, a new place, back from background): place the token right away.
  useEffect(() => {
    setNow(Date.now());
  }, [times]);

  const onLayout = (e: LayoutChangeEvent) => {
    const w = Math.round(e.nativeEvent.layout.width);
    if (w !== width) setWidth(w);
  };

  return (
    <View style={s.card} onLayout={onLayout}>
      {width > 0 && <SunArc times={times} tz={tz} now={now} width={width} next={next} />}
    </View>
  );
}

/** Same footprint, for the first paint while times load. */
export function SunArcSkeleton() {
  return <View style={[s.card, s.skeleton]} />;
}

const s = StyleSheet.create({
  // Same panel language as NextPrayerPanel (radius, hairline, white-alpha fill).
  card: {
    marginTop: 14,
    height: SUN_ARC_HEIGHT,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    overflow: 'hidden',
  },
  skeleton: { backgroundColor: 'rgba(255,255,255,0.08)' },
  mirror: { transform: [{ scaleX: -1 }] },
  center: { alignItems: 'center', justifyContent: 'center' },
  token: { width: TOKEN, height: TOKEN, alignItems: 'center', justifyContent: 'center' },
  sunHalo: { width: TOKEN, height: TOKEN, borderRadius: TOKEN / 2, alignItems: 'center', justifyContent: 'center' },
  sun: { width: 13, height: 13, borderRadius: 6.5 },
  moonHalo: {
    width: TOKEN,
    height: TOKEN,
    borderRadius: TOKEN / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
});
