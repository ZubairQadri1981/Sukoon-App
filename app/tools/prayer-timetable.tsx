/**
 * PrayerTimetableScreen — the whole month's times, in the Salah family's look.
 *
 *   header   back · title · share (image), where the times are for, which authority
 *   card     ‹ December 2026 ›  ·  Jumada al-Thani – Rajab 1448 AH
 *            Date | Fajr | Sunrise | Dhuhr | Asr | Maghrib | Isha, one row a day, today
 *            highlighted, a thin label where a new Hijri month begins; a source line at the foot
 *
 * The rows come from PrayerTimesService.getUpcomingDays (the same engine, prefs, country and zone
 * as Prayer Times; nothing recomputed here) and read in the LOCATION's zone. The Hijri days follow
 * the user's sighting adjustment. Share is an image of the card only (lib/shareImage), never text;
 * the month arrows are hidden while it is captured. Pure logic: lib/timetable.ts.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, LayoutChangeEvent } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/contexts/ThemeContext';
import { t, useLocale } from '@/lib/i18n';
import { useSafeBack } from '@/lib/useSafeBack';
import { usePrayerTimes } from '@/lib/usePrayerTimes';
import { useHijriOffset } from '@/lib/hijriOffset';
import { PrayerTimesService, UpcomingDay } from '@/lib/prayerTimes';
import { PrayerKey } from '@/lib/prayerEngine';
import { dayKeyIn } from '@/lib/prayerZone';
import { formatCoords } from '@/lib/locationName';
import { authorityKeyOf } from '@/lib/highLatOptions';
import { hijriSpan, MAX_MONTHS_AHEAD, monthWindow, splitAmPm, TIMETABLE_KEYS, timetableRows } from '@/lib/timetable';
import { canShareImage, shareViewAsImage } from '@/lib/shareImage';
import { MIN_TOUCH } from '@/constants/theme';
import Hero, { HeroIconButton } from '@/components/Hero';
import { AuthorityLine } from '@/components/prayer/AuthorityLine';
import ToolStateCard from '@/components/ToolStateCard';
import DirChevron from '@/components/DirChevron';

const SHARE_WIDTH = 1080;
const DATE_COL = 48;

function tryT(key: string): string | null {
  const v = t(key);
  return v === key ? null : v;
}

const colLabel = (k: PrayerKey) => t(k === 'sunrise' ? 'timetable.sunrise' : `prayer.name.${k}`);

export default function PrayerTimetableScreen() {
  const { theme } = useTheme();
  const goBack = useSafeBack('/tools/prayer');
  const insets = useSafeAreaInsets();
  const ur = useLocale() === 'ur';

  const p = usePrayerTimes({ askPermission: 'never' });
  const hijriOffset = useHijriOffset();
  const [monthOffset, setMonthOffset] = useState(0);
  const [days, setDays] = useState<UpcomingDay[] | null>(null);
  const [canShare, setCanShare] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const shotRef = useRef<View>(null);
  const shotSize = useRef({ w: 0, h: 0 });

  useEffect(() => {
    let live = true;
    canShareImage().then((ok) => live && setCanShare(ok)).catch(() => {});
    return () => { live = false; };
  }, []);

  // `p.times` changes at midnight and after a settings change: recompute the window and the rows.
  const win = useMemo(() => monthWindow(p.tz, Date.now(), monthOffset), [p.tz, monthOffset, p.times]);
  const coords = p.coords;
  useEffect(() => {
    if (!coords) return;
    let live = true;
    PrayerTimesService.getUpcomingDays(coords.lat, coords.lng, win.days, win.start)
      .then((d) => { if (live) setDays(d); })
      .catch(() => { if (live) setDays([]); });
    return () => { live = false; };
  }, [coords, win.days, win.start, p.times]);

  const rows = useMemo(
    () => (days ? timetableRows(days, p.tz, dayKeyIn(p.tz, Date.now()), hijriOffset) : null),
    [days, p.tz, hijriOffset],
  );
  const span = useMemo(() => (days ? hijriSpan(days, hijriOffset) : ''), [days, hijriOffset]);

  const authName = p.status === 'ready' && p.authorityKey ? tryT(authorityKeyOf(p.authorityKey)) : null;
  const authFull = authName && p.authorityKey ? tryT(authorityKeyOf(p.authorityKey, true)) : null;
  const locationText = p.locationName || (coords ? formatCoords(coords.lat, coords.lng) : t('prayer.locating'));

  const stepMonth = (delta: number) => {
    const next = Math.max(0, Math.min(MAX_MONTHS_AHEAD, monthOffset + delta));
    if (next === monthOffset) return;
    Haptics.selectionAsync().catch(() => {});
    setDays(null);
    setMonthOffset(next);
  };

  const onShotLayout = (e: LayoutChangeEvent) => {
    shotSize.current = { w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height };
  };

  const share = useCallback(async () => {
    const { w, h } = shotSize.current;
    if (!w || !h || capturing) return;
    setMessage(null);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    setCapturing(true); // hides the month arrows in the image
    try {
      await new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
      await shareViewAsImage(shotRef.current, {
        width: SHARE_WIDTH,
        height: Math.round((SHARE_WIDTH * h) / w),
        fileName: `sukoon-timetable-${win.year}-${String(win.month).padStart(2, '0')}`,
        dialogTitle: t('timetable.share'),
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch (e) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      setMessage(String((e as Error)?.message) === 'image-share-unavailable' ? t('share.needsUpdate') : t('share.failed'));
    } finally {
      setCapturing(false);
    }
  }, [capturing, win.year, win.month]);

  const noPlace = !coords && (p.status === 'denied' || p.status === 'unavailable');

  return (
    <View style={[s.root, { backgroundColor: theme.surface }]}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: insets.bottom + 28 }}>
        <Hero
          variant="bar"
          compact
          ornament
          title={t('timetable.title')}
          onBack={goBack}
          right={canShare && rows && rows.length ? <HeroIconButton icon="share-outline" label={t('timetable.share')} onPress={share} /> : undefined}
        >
          <View style={s.location} accessible accessibilityLabel={locationText}>
            <Ionicons name="location" size={13} color={theme.onHeroWarm} />
            <Text style={s.locationText} numberOfLines={1}>{locationText}</Text>
          </View>
          {!!authName && !!authFull && <AuthorityLine name={authName} fullName={authFull} />}
        </Hero>

        <View style={s.body}>
          {noPlace ? (
            <ToolStateCard
              icon={p.status === 'denied' ? 'location-outline' : 'cloud-offline-outline'}
              title={t(p.status === 'denied' ? 'prayer.denied.title' : 'prayer.unavailable.title')}
              body={t(p.status === 'denied' ? 'prayer.denied.body' : 'prayer.unavailable.body')}
              primaryLabel={t(p.status === 'denied' ? 'prayer.denied.allow' : 'prayer.tryAgain')}
              onPrimary={() => { p.refresh(); }}
            />
          ) : (
            <View
              ref={shotRef}
              collapsable={false}
              onLayout={onShotLayout}
              style={[s.card, { backgroundColor: theme.surfaceElevated, borderColor: theme.border }]}
            >
              {/* Month stepper (arrows hidden while the image is captured) */}
              <View style={s.monthRow}>
                <TouchableOpacity
                  onPress={() => stepMonth(-1)}
                  disabled={monthOffset === 0}
                  style={[s.arrow, (monthOffset === 0 || capturing) && s.hidden]}
                  accessibilityRole="button"
                  accessibilityLabel={t('timetable.prev')}
                  accessibilityState={{ disabled: monthOffset === 0 }}
                >
                  <DirChevron dir="back" size={20} color={theme.primary} />
                </TouchableOpacity>
                <View style={s.monthText}>
                  <Text style={[s.month, { color: theme.text }]} accessibilityRole="header">{win.label}</Text>
                  {!!span && <Text style={[s.hijri, { color: theme.textSecondary }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{span}</Text>}
                </View>
                <TouchableOpacity
                  onPress={() => stepMonth(1)}
                  disabled={monthOffset === MAX_MONTHS_AHEAD}
                  style={[s.arrow, (monthOffset === MAX_MONTHS_AHEAD || capturing) && s.hidden]}
                  accessibilityRole="button"
                  accessibilityLabel={t('timetable.next')}
                  accessibilityState={{ disabled: monthOffset === MAX_MONTHS_AHEAD }}
                >
                  <DirChevron dir="forward" size={20} color={theme.primary} />
                </TouchableOpacity>
              </View>

              {/* Column heads */}
              <View style={[s.row, s.headRow, { borderColor: theme.border }]} importantForAccessibility="no-hide-descendants">
                <Text style={[s.dateCell, s.head, { color: theme.textTertiary }, ur && s.headUr]} numberOfLines={1}>{t('timetable.date')}</Text>
                {TIMETABLE_KEYS.map((k) => (
                  <Text key={k} style={[s.cell, s.head, { color: theme.textTertiary }, ur && s.headUr]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
                    {colLabel(k)}
                  </Text>
                ))}
              </View>

              {!rows && Array.from({ length: 10 }, (_, i) => (
                <View key={i} style={[s.skeleton, { backgroundColor: theme.surfaceMuted }]} />
              ))}

              {rows?.map((r, i) => {
                const spoken = TIMETABLE_KEYS.map((k) => `${colLabel(k)} ${r.timesFull[k]}`).join(', ');
                const date = `${r.weekdayLong} ${r.dateLong}`;
                return (
                  <React.Fragment key={r.dateKey}>
                    {i > 0 && r.hijriMonthStart && (
                      <View style={s.hijriBreak} importantForAccessibility="no-hide-descendants">
                        <View style={[s.hijriLine, { backgroundColor: theme.border }]} />
                        <Text style={[s.hijriBreakText, { color: theme.textTertiary }]}>{r.hijriMonthStart}</Text>
                        <View style={[s.hijriLine, { backgroundColor: theme.border }]} />
                      </View>
                    )}
                    <View
                      style={[s.row, r.isToday && { backgroundColor: `${theme.primary}14` }]}
                      accessible
                      accessibilityLabel={t(r.isToday ? 'timetable.a11yToday' : 'timetable.a11yRow', { date, times: spoken })}
                    >
                      <View style={s.dateCell}>
                        <Text style={[s.day, { color: theme.text }]}>
                          {r.day}
                          <Text style={[s.weekday, { color: r.isFriday ? theme.primary : theme.textTertiary }]}> {r.weekday}</Text>
                        </Text>
                        <Text style={[s.hijriDay, { color: theme.textTertiary }]}>{r.hijriDay}</Text>
                      </View>
                      {TIMETABLE_KEYS.map((k) => {
                        // An off-half time (a Maghrib after midnight) keeps its AM/PM, set small under it.
                        const [clock, half] = splitAmPm(r.times[k]);
                        const color = k === 'sunrise' ? theme.textSecondary : theme.text;
                        return (
                          <View key={k} style={s.cell}>
                            <Text style={[s.time, { color }, r.isToday && s.today]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
                              {clock}
                            </Text>
                            {half && <Text style={[s.half, { color }]}>{half}</Text>}
                          </View>
                        );
                      })}
                    </View>
                  </React.Fragment>
                );
              })}

              {/* Source line: where, by whom, which clock — so a shared image stands on its own */}
              <Text style={[s.foot, { color: theme.textTertiary }]}>
                {[locationText, authName ? t('prayer.authority.line', { name: authName }) : null, t('timetable.clock'), 'Sukoon']
                  .filter(Boolean)
                  .join('  ·  ')}
              </Text>
            </View>
          )}

          {!!message && <Text style={[s.message, { color: theme.error }]} accessibilityLiveRegion="polite">{message}</Text>}
        </View>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1 },
  location: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', alignSelf: 'center', maxWidth: '92%', marginTop: 6 },
  locationText: { marginStart: 5, fontSize: 13, fontWeight: '600', color: 'rgba(255,255,255,0.85)', flexShrink: 1 },

  body: { paddingHorizontal: 12, paddingTop: 18 },
  card: { borderRadius: 18, borderWidth: 1, paddingHorizontal: 8, paddingTop: 6, paddingBottom: 12 },

  monthRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  arrow: { width: MIN_TOUCH, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
  hidden: { opacity: 0 },
  monthText: { flex: 1, alignItems: 'center' },
  month: { fontSize: 17, fontWeight: '800', letterSpacing: -0.2 },
  hijri: { marginTop: 2, fontSize: 12, fontWeight: '500' },

  row: { flexDirection: 'row', alignItems: 'center', minHeight: 36, borderRadius: 10, paddingHorizontal: 2 },
  headRow: { minHeight: 28, borderBottomWidth: StyleSheet.hairlineWidth, borderRadius: 0, marginBottom: 2 },
  head: { fontSize: 10.5, fontWeight: '700', textAlign: 'center', letterSpacing: 0 },
  headUr: { lineHeight: 20 },
  dateCell: { width: DATE_COL, paddingStart: 4 },
  cell: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 1 },
  day: { fontSize: 13, fontWeight: '700', fontVariant: ['tabular-nums'] },
  weekday: { fontSize: 10, fontWeight: '600' },
  hijriDay: { fontSize: 10, fontWeight: '500', marginTop: -1, fontVariant: ['tabular-nums'] },
  time: { fontSize: 12.5, fontWeight: '500', textAlign: 'center', fontVariant: ['tabular-nums'] },
  half: { fontSize: 8.5, fontWeight: '700', lineHeight: 10, letterSpacing: 0.3, textAlign: 'center' },
  today: { fontWeight: '800' },

  hijriBreak: { flexDirection: 'row', alignItems: 'center', gap: 8, marginVertical: 4, paddingHorizontal: 6 },
  hijriLine: { flex: 1, height: StyleSheet.hairlineWidth },
  hijriBreakText: { fontSize: 10, fontWeight: '700', letterSpacing: 0.4 },

  skeleton: { height: 30, borderRadius: 8, marginVertical: 3 },
  foot: { marginTop: 10, paddingHorizontal: 6, fontSize: 10.5, lineHeight: 15, textAlign: 'center' },
  message: { marginTop: 12, fontSize: 13, textAlign: 'center' },
});
