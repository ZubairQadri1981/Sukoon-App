/**
 * FastDaysSheet — "Add on another day": a month calendar where the user taps the days they fasted.
 *
 * One sheet for both kinds (make-up / voluntary). A tap adds the day, a second tap removes it, and
 * every tap is saved at once (no Save step to forget). Days that cannot take this fast are dimmed:
 * still to come, Ramadan, the Eids and Tashreeq. A day that already holds the other kind of fast
 * shows a small dot and is left alone (one fast a day). The maths is lib/fastingLog (dayPick,
 * toggleFast); this file only draws it.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Modal, Animated } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/contexts/ThemeContext';
import { t, useLocale } from '@/lib/i18n';
import { withAlpha } from '@/lib/color';
import { countInMonth, DayPick, dayPick, FastingLog, FastKind } from '@/lib/fastingLog';
import { MIN_TOUCH } from '@/constants/theme';
import DirChevron from '@/components/DirChevron';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** How far back the calendar goes, in months. Older fasts go in "From earlier years". */
const MONTHS_BACK = 36;

const keyOf = (y: number, m: number, d: number) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

export interface FastDaysSheetProps {
  visible: boolean;
  kind: FastKind;
  log: FastingLog;
  todayKey: string;
  offset: number;
  onToggle: (key: string) => void;
  onClose: () => void;
}

export default function FastDaysSheet({ visible, kind, log, todayKey, offset, onToggle, onClose }: FastDaysSheetProps) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const ur = useLocale() === 'ur';
  const [ty, tm] = todayKey.split('-').map(Number);
  const [back, setBack] = useState(0); // months before the current one
  const slide = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) return;
    setBack(0);
    slide.setValue(0);
    Animated.timing(slide, { toValue: 1, duration: 240, useNativeDriver: true }).start();
  }, [visible, slide]);

  const first = new Date(ty, tm - 1 - back, 1, 12);
  const year = first.getFullYear();
  const month = first.getMonth();
  const lead = first.getDay();
  const length = new Date(year, month + 1, 0).getDate();

  const cells = useMemo(
    () =>
      Array.from({ length }, (_, i) => {
        const key = keyOf(year, month, i + 1);
        return { key, day: i + 1, pick: dayPick(log, key, kind, todayKey, offset) as DayPick };
      }),
    [log, kind, todayKey, offset, year, month, length],
  );
  const count = countInMonth(log, kind, year, month + 1);

  const tap = (key: string, pick: DayPick) => {
    if (pick !== 'on' && pick !== 'off') return;
    Haptics.selectionAsync().catch(() => {});
    onToggle(key);
  };

  const step = (delta: number) => {
    const next = Math.max(0, Math.min(MONTHS_BACK, back + delta));
    if (next === back) return;
    Haptics.selectionAsync().catch(() => {});
    setBack(next);
  };

  if (!visible) return null;
  const title = t(kind === 'makeup' ? 'fasting.qada.title' : 'fasting.vol.title');

  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={s.overlay}>
        <TouchableOpacity style={s.backdrop} activeOpacity={1} onPress={onClose} accessibilityLabel={t('fasting.add.close')} />
        <Animated.View
          style={[
            s.sheet,
            { backgroundColor: theme.surfaceElevated, paddingBottom: insets.bottom + 16 },
            { transform: [{ translateY: slide.interpolate({ inputRange: [0, 1], outputRange: [480, 0] }) }] },
          ]}
          accessibilityViewIsModal
        >
          <View style={[s.handle, { backgroundColor: theme.border }]} />
          <View style={s.header}>
            <Text style={[s.title, { color: theme.text }, ur && s.ur]} accessibilityRole="header">{title}</Text>
            <TouchableOpacity onPress={onClose} style={s.close} accessibilityRole="button" accessibilityLabel={t('fasting.add.close')}>
              <Ionicons name="close" size={22} color={theme.textSecondary} />
            </TouchableOpacity>
          </View>
          <Text style={[s.hint, { color: theme.textSecondary }, ur && s.ur]}>{t('fasting.add.hint')}</Text>

          <View style={s.monthRow}>
            <TouchableOpacity
              onPress={() => step(1)}
              disabled={back >= MONTHS_BACK}
              style={[s.arrow, back >= MONTHS_BACK && s.hidden]}
              accessibilityRole="button"
              accessibilityLabel={t('fasting.add.prevMonth')}
            >
              <DirChevron dir="back" size={20} color={theme.primary} />
            </TouchableOpacity>
            <View style={s.monthText}>
              <Text style={[s.month, { color: theme.text }]}>{`${MONTHS[month]} ${year}`}</Text>
              <Text style={[s.count, { color: theme.textSecondary }, ur && s.ur]} accessibilityLiveRegion="polite">
                {t('fasting.add.count', { count })}
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => step(-1)}
              disabled={back === 0}
              style={[s.arrow, back === 0 && s.hidden]}
              accessibilityRole="button"
              accessibilityLabel={t('fasting.add.nextMonth')}
            >
              <DirChevron dir="forward" size={20} color={theme.primary} />
            </TouchableOpacity>
          </View>

          <View style={s.dowRow} importantForAccessibility="no-hide-descendants">
            {WEEKDAYS.map((w) => (
              <Text key={w} style={[s.dow, { color: theme.textTertiary }]}>{w}</Text>
            ))}
          </View>
          <View style={s.grid}>
            {Array.from({ length: lead }, (_, i) => <View key={`lead${i}`} style={s.cell} />)}
            {cells.map((c) => {
              const on = c.pick === 'on';
              const usable = on || c.pick === 'off';
              const date = `${WEEKDAYS[new Date(year, month, c.day).getDay()]} ${c.day} ${SHORT_MONTHS[month]} ${year}`;
              const label =
                c.pick === 'other' ? t('fasting.add.a11yOther', { date }) : c.pick === 'blocked' ? t('fasting.add.a11yBlocked', { date }) : date;
              return (
                <View key={c.key} style={s.cell}>
                  <TouchableOpacity
                    onPress={() => tap(c.key, c.pick)}
                    disabled={!usable}
                    activeOpacity={0.7}
                    style={[
                      s.cellInner,
                      on && { backgroundColor: theme.primary },
                      c.key === todayKey && !on && { borderWidth: 1.5, borderColor: theme.primary },
                    ]}
                    accessibilityRole="checkbox"
                    accessibilityLabel={label}
                    accessibilityState={{ checked: on, disabled: !usable }}
                  >
                    <Text
                      style={[
                        s.day,
                        { color: on ? theme.textOnPrimary : usable ? theme.text : theme.textTertiary },
                        c.pick === 'blocked' && s.blocked,
                      ]}
                    >
                      {c.day}
                    </Text>
                    {c.pick === 'other' && <View style={[s.dot, { backgroundColor: withAlpha(theme.textTertiary, 0.8) }]} />}
                  </TouchableOpacity>
                </View>
              );
            })}
          </View>

          <TouchableOpacity
            onPress={onClose}
            style={[s.done, { backgroundColor: theme.primary }]}
            accessibilityRole="button"
            accessibilityLabel={t('fasting.add.done')}
          >
            <Text style={[s.doneText, { color: theme.textOnPrimary }, ur && s.ur]}>{t('fasting.add.done')}</Text>
          </TouchableOpacity>
        </Animated.View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.5)' },
  backdrop: { ...StyleSheet.absoluteFillObject },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 16, paddingTop: 8 },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, marginBottom: 6 },
  header: { flexDirection: 'row', alignItems: 'center' },
  title: { flex: 1, fontSize: 18, fontWeight: '700', paddingStart: 4 },
  close: { width: MIN_TOUCH, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
  hint: { fontSize: 13, lineHeight: 18, paddingHorizontal: 4, marginBottom: 6 },
  ur: { lineHeight: 24, letterSpacing: 0 },

  monthRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 4 },
  arrow: { width: MIN_TOUCH, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
  hidden: { opacity: 0 },
  monthText: { flex: 1, alignItems: 'center' },
  month: { fontSize: 16, fontWeight: '700' },
  count: { fontSize: 12, fontWeight: '500', marginTop: 1 },

  dowRow: { flexDirection: 'row', marginBottom: 2 },
  dow: { flex: 1, textAlign: 'center', fontSize: 11, fontWeight: '600' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, height: MIN_TOUCH + 2, padding: 2 },
  cellInner: { flex: 1, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  day: { fontSize: 15, fontWeight: '600', fontVariant: ['tabular-nums'] },
  blocked: { opacity: 0.45 },
  dot: { position: 'absolute', bottom: 5, width: 4, height: 4, borderRadius: 2 },

  done: { minHeight: MIN_TOUCH + 4, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginTop: 14 },
  doneText: { fontSize: 15, fontWeight: '700' },
});
