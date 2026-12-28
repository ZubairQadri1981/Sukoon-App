/**
 * FastingScreen — a private record of Ramadan, make-up (qada) and voluntary fasts.
 *
 *   header   back · title, the ornament, and a stats panel in the Salah Tracker's style:
 *            to make up · made up · voluntary this (Hijri) year
 *   privacy  "This stays on your phone. It is never backed up or shared."
 *   ramadan  ‹ Ramadan 1447 AH ›, the month as a week grid. Every day counts as fasted unless the
 *            user marks it; tapping a past day opens the reasons inline (Fasted, Travel, Illness,
 *            Menstruation, Pregnancy or nursing, Other). Missed days are tinted warm, never red.
 *   qada     what is still owed, "{missed} missed · {madeUp} made up", "I made up a fast today"
 *   voluntary  six of Shawwal (n/6), Mondays & Thursdays, Ashura; "I'm fasting today"; one
 *            opt-in reminder on 2 Shawwal
 *   pause    a switch that pauses the PERSONAL prayer streak (lib/streakPause), off by itself
 *            after 40 days; Ramadan days marked Menstruation pause it too
 *
 * Everything here is on this device only: lib/fastingLog + lib/streakPause, keys outside every
 * backup and sync path, no Firebase or analytics import anywhere in this screen's tree
 * (__tests__/fastingPrivacy.test.ts). No guilt: no red, no "you failed", no comparisons.
 * Hijri dates follow the user's sighting adjustment (Settings → Hijri date).
 */

import React, { useCallback, useMemo, useRef, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, Switch, Platform, TextInput } from 'react-native';
import { useFocusEffect } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/contexts/ThemeContext';
import { t, useLocale } from '@/lib/i18n';
import { useSafeBack } from '@/lib/useSafeBack';
import { useHijriOffset } from '@/lib/hijriOffset';
import { gregorianToHijriAdjusted } from '@/lib/hijri';
import { withAlpha } from '@/lib/color';
import {
  canLogExtraFast,
  dateOfKey,
  dayKey,
  defaultRamadanYear,
  FAST_REASONS,
  FastingLog,
  FastingStore,
  FastKind,
  FastReason,
  getDay,
  isRamadanDay,
  madeUpCount,
  missedCount,
  nextHijriDate,
  nextMonThuFast,
  qadaOutstanding,
  RamadanCell,
  ramadanCells,
  setDay,
  setOwedBefore,
  MAX_OWED_BEFORE,
  shawwalCount,
  toggleFast,
  voluntaryCount,
  voluntaryKindOf,
} from '@/lib/fastingLog';
import { activePause, endPause, PauseRange, startPause, StreakPauseStore } from '@/lib/streakPause';
import { ReminderResult, syncShawwalReminder } from '@/lib/fastingReminder';
import { MIN_TOUCH } from '@/constants/theme';
import Hero from '@/components/Hero';
import DirChevron from '@/components/DirChevron';
import { WeekRows } from '@/components/WeekRows';
import FastDaysSheet from '@/components/fasting/FastDaysSheet';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** How many Ramadans back the stepper goes. */
const YEARS_BACK = 15;

const shortDate = (d: Date) => `${WEEKDAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
const dayMonth = (d: Date) => `${d.getDate()} ${MONTHS[d.getMonth()]}`;
const reasonLabel = (r: FastReason) => t(`fasting.reason.${r}`);

export default function FastingScreen() {
  const { theme } = useTheme();
  const goBack = useSafeBack('/(tabs)/others');
  const insets = useSafeAreaInsets();
  const ur = useLocale() === 'ur';
  const offset = useHijriOffset();

  // Opened from its tile, the log and the pause were read just before this mount (lib/prefetch), so
  // the first frame is the finished page. Opened any other way they are null here and load first.
  const [log, setLog] = useState<FastingLog | null>(() => FastingStore.fresh());
  const [pauses, setPauses] = useState<PauseRange[]>(() => StreakPauseStore.fresh() ?? []);
  const [now, setNow] = useState(() => new Date());
  const [yearPick, setYearPick] = useState<number | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [remind, setRemind] = useState<ReminderResult | null>(null);
  /** Which "add on another day" calendar is open, if any. */
  const [sheet, setSheet] = useState<FastKind | null>(null);
  // The latest log, so quick taps in a row (the day calendar, the − / + buttons) never save a stale copy.
  const logRef = useRef<FastingLog | null>(log);
  // Counts the user's changes: a read that began before one must not undo it.
  const edits = useRef(0);

  // Load on every visit: the day may have changed, and the reminder is re-aimed at the next 2 Shawwal.
  // Only a difference re-renders: usually the page already shows exactly what this reads.
  useFocusEffect(
    useCallback(() => {
      let live = true;
      const today = new Date();
      setNow((prev) => (dayKey(prev) === dayKey(today) ? prev : today));
      const before = edits.current;
      Promise.all([FastingStore.load(), StreakPauseStore.load()]).then(([l, p]) => {
        if (!live) return;
        if (edits.current === before) {
          if (JSON.stringify(l) !== JSON.stringify(logRef.current)) {
            logRef.current = l;
            setLog(l);
          }
          setPauses((cur) => (JSON.stringify(cur) === JSON.stringify(p) ? cur : p));
        }
        if (l.shawwalReminder) syncShawwalReminder(true, offset).then((r) => live && setRemind(r));
      });
      return () => { live = false; };
    }, [offset]),
  );

  const todayKey = dayKey(now);
  // What today is in the calendar: worked out once a visit (and when the offset changes), not on
  // every tap. The next 2 Shawwal and 9 Muharram can be months away.
  const cal = useMemo(() => {
    const hijriToday = gregorianToHijriAdjusted(now, offset);
    const kindToday = voluntaryKindOf(now, offset);
    const inShawwal = hijriToday.month === 10;
    return {
      hijriToday,
      latestYear: defaultRamadanYear(now, offset),
      canExtra: canLogExtraFast(now, offset),
      ramadanNow: isRamadanDay(now, offset),
      kindToday,
      inShawwal,
      shawwalStart: inShawwal ? null : nextHijriDate(now, 10, 2, offset),
      monThu: nextMonThuFast(now, offset),
      ashura: kindToday === 'ashura' ? now : nextHijriDate(now, 1, 9, offset),
    };
  }, [now, offset]);
  const { hijriToday, latestYear, canExtra, ramadanNow, kindToday, inShawwal, shawwalStart, monThu, ashura } = cal;
  const year = yearPick ?? latestYear;

  const cells = useMemo(() => (log ? ramadanCells(log, year, todayKey, offset) : []), [log, year, todayKey, offset]);
  const lead = cells.length ? cells[0].date.getDay() : 0; // empty cells before day 1 (weeks start Sunday)
  const sel = selected ? cells.find((c) => c.key === selected) ?? null : null;

  const update = useCallback((change: (l: FastingLog) => FastingLog) => {
    const cur = logRef.current;
    if (!cur) return;
    const next = change(cur);
    if (next === cur) return;
    edits.current++;
    logRef.current = next;
    setLog(next);
    FastingStore.save(next).catch(() => {});
  }, []);

  const savePauses = useCallback((next: PauseRange[]) => {
    edits.current++;
    setPauses(next);
    StreakPauseStore.save(next).catch(() => {});
  }, []);

  const stepYear = (delta: number) => {
    const next = Math.max(latestYear - YEARS_BACK, Math.min(latestYear, year + delta));
    if (next === year) return;
    Haptics.selectionAsync().catch(() => {});
    setSelected(null);
    setYearPick(next);
  };

  const pickCell = (c: RamadanCell) => {
    if (c.when === 'future') return;
    Haptics.selectionAsync().catch(() => {});
    setSelected((k) => (k === c.key ? null : c.key));
  };

  const markDay = (key: string, reason: FastReason | null) => {
    update((l) => setDay(l, key, reason ? { kind: 'missed', reason } : null));
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setSelected(null);
  };

  const today = log ? getDay(log, todayKey) : null;
  // One fast a day: logging today as one kind replaces the other; a second tap (Undo) clears it.
  const logToday = (kind: FastKind) => {
    update((l) => setDay(l, todayKey, getDay(l, todayKey)?.kind === kind ? null : { kind }));
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  };

  const toggleDay = (key: string) => {
    if (sheet) update((l) => toggleFast(l, key, sheet, todayKey, offset));
  };

  const changeOwed = (n: number) => {
    update((l) => setOwedBefore(l, n));
  };

  const toggleReminder = async (on: boolean) => {
    update((l) => ({ ...l, shawwalReminder: on }));
    Haptics.selectionAsync().catch(() => {});
    setRemind(await syncShawwalReminder(on, offset, { ask: on }));
  };

  const pause = activePause(pauses, todayKey);
  const togglePause = (on: boolean) => {
    Haptics.selectionAsync().catch(() => {});
    savePauses(on ? startPause(pauses, todayKey) : endPause(pauses, todayKey));
  };

  if (!log) return <View style={[s.root, { backgroundColor: theme.background }]} />;

  // ── Figures ──
  const owed = qadaOutstanding(log);
  const missed = missedCount(log);
  const madeUp = madeUpCount(log);
  const voluntary = voluntaryCount(log, hijriToday.year, offset);
  const qadaLine = log.owedBefore
    ? t('fasting.qada.lineBefore', { before: log.owedBefore, missed, madeUp })
    : t('fasting.qada.line', { missed, madeUp });

  const shawwal = inShawwal ? shawwalCount(log, hijriToday.year, offset) : 0;

  const tint = withAlpha(theme.primary, 0.1);
  const warm = withAlpha(theme.accentWarm, theme.mode === 'dark' ? 0.28 : 0.24);
  const textStyleUr = ur ? s.ur : null;

  return (
    <View style={[s.root, { backgroundColor: theme.background }]}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: insets.bottom + 28 }}>
        <Hero variant="bar" compact ornament title={t('fasting.title')} onBack={goBack}>
          <View
            style={s.stats}
            accessible
            accessibilityLabel={t('fasting.stat.a11y', { owed, madeUp, voluntary })}
          >
            <Stat value={owed} label={t('fasting.stat.owed')} ur={ur} />
            <View style={s.statDivider} />
            <Stat value={madeUp} label={t('fasting.stat.madeUp')} ur={ur} />
            <View style={s.statDivider} />
            <Stat value={voluntary} label={t('fasting.stat.voluntary')} ur={ur} />
          </View>
        </Hero>

        <View style={s.privacy} accessible accessibilityLabel={t('fasting.private')}>
          <Ionicons name="lock-closed" size={13} color={theme.textSecondary} />
          <Text style={[s.privacyText, { color: theme.textSecondary }, textStyleUr]}>{t('fasting.private')}</Text>
        </View>

        {/* ═══ RAMADAN ═══ */}
        <View style={[s.card, { backgroundColor: theme.surfaceElevated, borderColor: theme.border, shadowColor: theme.shadowColor }]}>
          <View style={s.yearRow}>
            <TouchableOpacity
              onPress={() => stepYear(-1)}
              disabled={year <= latestYear - YEARS_BACK}
              style={[s.arrow, year <= latestYear - YEARS_BACK && s.hidden]}
              accessibilityRole="button"
              accessibilityLabel={t('fasting.ramadan.prev')}
            >
              <DirChevron dir="back" size={20} color={theme.primary} />
            </TouchableOpacity>
            <View style={s.yearText}>
              <Text style={[s.cardTitle, { color: theme.text }, textStyleUr]} accessibilityRole="header">
                {t('fasting.ramadan.title', { year })}
              </Text>
              {cells.length > 0 && (
                <Text style={[s.cardSub, { color: theme.textSecondary }]}>
                  {`${dayMonth(cells[0].date)} – ${dayMonth(cells[cells.length - 1].date)} ${cells[cells.length - 1].date.getFullYear()}`}
                </Text>
              )}
            </View>
            <TouchableOpacity
              onPress={() => stepYear(1)}
              disabled={year >= latestYear}
              style={[s.arrow, year >= latestYear && s.hidden]}
              accessibilityRole="button"
              accessibilityLabel={t('fasting.ramadan.next')}
            >
              <DirChevron dir="forward" size={20} color={theme.primary} />
            </TouchableOpacity>
          </View>

          <View style={s.dowRow} importantForAccessibility="no-hide-descendants">
            {WEEKDAYS.map((w) => (
              <Text key={w} style={[s.dow, { color: theme.textTertiary }]}>{w}</Text>
            ))}
          </View>
          <WeekRows>
            {Array.from({ length: lead }, (_, i) => <View key={`lead${i}`} style={s.cell} />)}
            {cells.map((c) => {
              const isSel = c.key === selected;
              const future = c.when === 'future';
              const label = t(future ? 'fasting.cell.a11yFuture' : c.missed ? 'fasting.cell.a11yMissed' : 'fasting.cell.a11yFasted', {
                day: c.hijriDay,
                date: shortDate(c.date),
                reason: c.missed ? reasonLabel(c.missed) : '',
              });
              return (
                <View key={c.key} style={s.cell}>
                  <TouchableOpacity
                    onPress={() => pickCell(c)}
                    disabled={future}
                    activeOpacity={0.7}
                    style={[
                      s.cellInner,
                      { backgroundColor: future ? 'transparent' : c.missed ? warm : tint },
                      c.when === 'today' && { borderWidth: 1.5, borderColor: theme.primary },
                      isSel && { borderWidth: 2, borderColor: theme.text },
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={label}
                    accessibilityHint={future ? undefined : t('fasting.cell.hint')}
                    accessibilityState={{ disabled: future, selected: isSel }}
                  >
                    <Text style={[s.cellDay, { color: future ? theme.textTertiary : c.missed ? theme.text : theme.primary }]}>{c.hijriDay}</Text>
                    <Text style={[s.cellDate, { color: theme.textTertiary }]}>{c.date.getDate()}</Text>
                  </TouchableOpacity>
                </View>
              );
            })}
          </WeekRows>

          {sel && (
            <View style={[s.panel, { backgroundColor: theme.surfaceMuted }]}>
              <Text style={[s.panelTitle, { color: theme.text }, textStyleUr]}>
                {t('fasting.ramadan.dayTitle', { day: sel.hijriDay, date: shortDate(sel.date) })}
              </Text>
              <View style={s.chips} accessibilityRole="radiogroup">
                {([null, ...FAST_REASONS] as (FastReason | null)[]).map((r) => {
                  const on = sel.missed === r;
                  return (
                    <TouchableOpacity
                      key={r ?? 'fasted'}
                      onPress={() => markDay(sel.key, r)}
                      style={[s.chip, { backgroundColor: on ? theme.primary : theme.surfaceElevated, borderColor: on ? theme.primary : theme.border }]}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: on, checked: on }}
                      accessibilityLabel={r ? reasonLabel(r) : t('fasting.ramadan.fasted')}
                    >
                      <Text style={[s.chipText, { color: on ? theme.textOnPrimary : theme.text }, textStyleUr]}>
                        {r ? reasonLabel(r) : t('fasting.ramadan.fasted')}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          )}

          <View style={s.legend} importantForAccessibility="no-hide-descendants">
            <View style={[s.swatch, { backgroundColor: tint }]} />
            <Text style={[s.legendText, { color: theme.textSecondary }, textStyleUr]}>{t('fasting.ramadan.fasted')}</Text>
            <View style={[s.swatch, { backgroundColor: warm, marginStart: 12 }]} />
            <Text style={[s.legendText, { color: theme.textSecondary }, textStyleUr]}>{t('fasting.ramadan.missed')}</Text>
          </View>
          <Text style={[s.note, { color: theme.textSecondary }, textStyleUr]}>{t('fasting.ramadan.legend')}</Text>
        </View>

        {/* ═══ MAKE-UP (QADA) ═══ */}
        <View style={[s.card, { backgroundColor: theme.surfaceElevated, borderColor: theme.border, shadowColor: theme.shadowColor }]}>
          <Text style={[s.cardTitle, { color: theme.text }, textStyleUr]} accessibilityRole="header">{t('fasting.qada.title')}</Text>
          <View style={s.qadaRow} accessible accessibilityLabel={`${owed} ${t('fasting.stat.owed')}. ${qadaLine}`}>
            <Text style={[s.bigNum, { color: theme.text }]}>{owed}</Text>
            <View style={s.flex}>
              <Text style={[s.rowLabel, { color: theme.text }, textStyleUr]}>{owed ? t('fasting.stat.owed') : t('fasting.qada.none')}</Text>
              <Text style={[s.rowSub, { color: theme.textSecondary }, textStyleUr]}>{qadaLine}</Text>
            </View>
          </View>
          <TodayButton
            show={canExtra}
            done={today?.kind === 'makeup'}
            label={t('fasting.qada.log')}
            doneLabel={t('fasting.qada.logged')}
            onPress={() => logToday('makeup')}
            ur={ur}
          />
          {!canExtra && <Text style={[s.note, { color: theme.textSecondary }, textStyleUr]}>{t(ramadanNow ? 'fasting.notToday.ramadan' : 'fasting.notToday.eid')}</Text>}
          <AddDaysButton onPress={() => setSheet('makeup')} ur={ur} />

          <View style={[s.divider, { backgroundColor: theme.border }]} />
          <View style={s.owedRow}>
            <View style={s.flex}>
              <Text style={[s.rowLabel, { color: theme.text }, textStyleUr]}>{t('fasting.before.label')}</Text>
              <Text style={[s.rowSub, { color: theme.textSecondary }, textStyleUr]}>{t('fasting.before.sub')}</Text>
            </View>
            <Stepper value={log.owedBefore} onChange={changeOwed} />
          </View>
        </View>

        {/* ═══ VOLUNTARY ═══ */}
        <View style={[s.card, { backgroundColor: theme.surfaceElevated, borderColor: theme.border, shadowColor: theme.shadowColor }]}>
          <Text style={[s.cardTitle, { color: theme.text }, textStyleUr]} accessibilityRole="header">{t('fasting.vol.title')}</Text>
          <InfoRow
            icon="moon-outline"
            label={t('fasting.vol.shawwal')}
            sub={inShawwal ? t('fasting.vol.shawwalNow', { count: Math.min(shawwal, 6) }) : shawwalStart ? t('fasting.vol.shawwalNext', { date: shortDate(shawwalStart) }) : ''}
            ur={ur}
          />
          <InfoRow
            icon="calendar-outline"
            label={t('fasting.vol.monThu')}
            sub={dayKey(monThu) === todayKey ? t('fasting.vol.today') : t('fasting.vol.next', { date: shortDate(monThu) })}
            ur={ur}
          />
          <InfoRow
            icon="star-outline"
            label={t('fasting.vol.ashura')}
            sub={kindToday === 'ashura' ? t('fasting.vol.today') : ashura ? t('fasting.vol.ashuraSub', { date: shortDate(ashura) }) : ''}
            ur={ur}
            last
          />
          <TodayButton
            show={canExtra}
            done={today?.kind === 'voluntary'}
            label={t('fasting.vol.log')}
            doneLabel={t('fasting.vol.logged')}
            onPress={() => logToday('voluntary')}
            ur={ur}
          />
          <AddDaysButton onPress={() => setSheet('voluntary')} ur={ur} />
          <View style={[s.divider, { backgroundColor: theme.border }]} />
          <View style={s.switchRow}>
            <View style={s.flex}>
              <Text style={[s.rowLabel, { color: theme.text }, textStyleUr]}>{t('fasting.remind.label')}</Text>
              <Text style={[s.rowSub, { color: theme.textSecondary }, textStyleUr]}>{t('fasting.remind.sub')}</Text>
            </View>
            <Switch
              value={log.shawwalReminder}
              onValueChange={toggleReminder}
              trackColor={{ false: withAlpha(theme.textTertiary, 0.19), true: withAlpha(theme.primary, 0.31) }}
              thumbColor={log.shawwalReminder ? theme.primary : theme.textTertiary}
              accessibilityLabel={t('fasting.remind.label')}
            />
          </View>
          {log.shawwalReminder && (remind === 'denied' || remind === 'unavailable') && (
            <Text style={[s.note, { color: theme.textSecondary }, textStyleUr]} accessibilityLiveRegion="polite">
              {t(remind === 'denied' ? 'fasting.remind.denied' : 'fasting.remind.unavailable')}
            </Text>
          )}
        </View>

        {/* ═══ STREAK PAUSE ═══ */}
        <View style={[s.card, { backgroundColor: theme.surfaceElevated, borderColor: theme.border, shadowColor: theme.shadowColor }]}>
          <View style={s.switchRow}>
            <View style={s.flex}>
              <Text style={[s.rowLabel, { color: theme.text }, textStyleUr]}>{t('fasting.pause.label')}</Text>
              <Text style={[s.rowSub, { color: theme.textSecondary }, textStyleUr]}>
                {pause ? t('fasting.pause.since', { date: shortDate(dateOfKey(pause.from)) }) : t('fasting.pause.sub')}
              </Text>
            </View>
            <Switch
              value={!!pause}
              onValueChange={togglePause}
              trackColor={{ false: withAlpha(theme.textTertiary, 0.19), true: withAlpha(theme.primary, 0.31) }}
              thumbColor={pause ? theme.primary : theme.textTertiary}
              accessibilityLabel={t('fasting.pause.label')}
              accessibilityHint={t('fasting.pause.sub')}
            />
          </View>
          <Text style={[s.note, { color: theme.textSecondary }, textStyleUr]}>{t('fasting.pause.note')}</Text>
        </View>
      </ScrollView>

      <FastDaysSheet
        visible={!!sheet}
        kind={sheet ?? 'makeup'}
        log={log}
        todayKey={todayKey}
        offset={offset}
        onToggle={toggleDay}
        onClose={() => setSheet(null)}
      />
    </View>
  );
}

/** "Add on another day": opens the day calendar. Always there, even when today can't take a fast. */
function AddDaysButton({ onPress, ur }: { onPress: () => void; ur: boolean }) {
  const { theme } = useTheme();
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.75}
      style={[s.addBtn, { borderColor: theme.border, backgroundColor: theme.surfaceElevated }]}
      accessibilityRole="button"
      accessibilityLabel={t('fasting.add.another')}
      accessibilityHint={t('fasting.add.hint')}
    >
      <Ionicons name="calendar-outline" size={18} color={theme.primary} />
      <Text style={[s.addText, { color: theme.primary }, ur && s.ur]}>{t('fasting.add.another')}</Text>
    </TouchableOpacity>
  );
}

/** − [n] +, with the number typeable for a big count (someone who owes 60 fasts shouldn't tap 60 times). */
function Stepper({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const { theme } = useTheme();
  const bump = (d: number) => {
    Haptics.selectionAsync().catch(() => {});
    onChange(value + d);
  };
  return (
    <View style={[s.stepper, { backgroundColor: theme.surfaceMuted }]}>
      <TouchableOpacity
        onPress={() => bump(-1)}
        disabled={value <= 0}
        style={[s.stepBtn, value <= 0 && s.dim]}
        accessibilityRole="button"
        accessibilityLabel={t('fasting.before.minus')}
      >
        <Ionicons name="remove" size={20} color={theme.primary} />
      </TouchableOpacity>
      <TextInput
        value={String(value)}
        onChangeText={(txt) => onChange(Number(txt.replace(/\D/g, '')) || 0)}
        keyboardType="number-pad"
        selectTextOnFocus
        maxLength={3}
        style={[s.stepValue, { color: theme.text }]}
        accessibilityLabel={t('fasting.before.input')}
      />
      <TouchableOpacity
        onPress={() => bump(1)}
        disabled={value >= MAX_OWED_BEFORE}
        style={[s.stepBtn, value >= MAX_OWED_BEFORE && s.dim]}
        accessibilityRole="button"
        accessibilityLabel={t('fasting.before.plus')}
      >
        <Ionicons name="add" size={20} color={theme.primary} />
      </TouchableOpacity>
    </View>
  );
}

function Stat({ value, label, ur }: { value: number; label: string; ur: boolean }) {
  const { theme } = useTheme();
  return (
    <View style={s.statBox}>
      <Text style={[s.statNum, { color: theme.textOnDark }]}>{value}</Text>
      <Text style={[s.statLabel, { color: theme.textOnDarkMuted }, ur && s.statLabelUr]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
        {label}
      </Text>
    </View>
  );
}

function InfoRow({ icon, label, sub, ur, last }: { icon: string; label: string; sub: string; ur: boolean; last?: boolean }) {
  const { theme } = useTheme();
  return (
    <>
      <View style={s.infoRow} accessible accessibilityLabel={sub ? `${label}. ${sub}` : label}>
        <View style={[s.infoIcon, { backgroundColor: withAlpha(theme.primary, 0.08) }]}>
          <Ionicons name={icon as any} size={18} color={theme.primary} />
        </View>
        <View style={s.flex}>
          <Text style={[s.rowLabel, { color: theme.text }, ur && s.ur]}>{label}</Text>
          {!!sub && <Text style={[s.rowSub, { color: theme.textSecondary }, ur && s.ur]}>{sub}</Text>}
        </View>
      </View>
      {!last && <View style={[s.infoDivider, { backgroundColor: theme.border }]} />}
    </>
  );
}

/** "I made up a fast today" → "✓ Made up today · Undo". Tapping again undoes it. */
function TodayButton({
  show, done, label, doneLabel, onPress, ur,
}: { show: boolean; done: boolean; label: string; doneLabel: string; onPress: () => void; ur: boolean }) {
  const { theme } = useTheme();
  if (!show && !done) return null;
  if (done) {
    return (
      <View style={[s.doneRow, { backgroundColor: withAlpha(theme.primary, 0.08) }]} accessibilityLiveRegion="polite">
        <Ionicons name="checkmark-circle" size={18} color={theme.primary} />
        <Text style={[s.doneText, { color: theme.text }, ur && s.ur]}>{doneLabel}</Text>
        <TouchableOpacity onPress={onPress} style={s.undo} accessibilityRole="button" accessibilityLabel={`${t('fasting.undo')}: ${doneLabel}`}>
          <Text style={[s.undoText, { color: theme.primary }, ur && s.ur]}>{t('fasting.undo')}</Text>
        </TouchableOpacity>
      </View>
    );
  }
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.8}
      style={[s.button, { backgroundColor: theme.primary }]}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Ionicons name="add-circle-outline" size={18} color={theme.textOnPrimary} />
      <Text style={[s.buttonText, { color: theme.textOnPrimary }, ur && s.ur]}>{label}</Text>
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  ur: { lineHeight: 24, letterSpacing: 0 },

  // Same panel as the Salah Tracker's stats row.
  stats: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around',
    backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 18, borderWidth: 1, borderColor: 'rgba(255,255,255,0.06)',
    paddingVertical: 16, paddingHorizontal: 8, marginTop: 6,
  },
  statBox: { alignItems: 'center', gap: 6, flex: 1, paddingHorizontal: 4 },
  statNum: { fontSize: 24, fontWeight: '800', fontVariant: ['tabular-nums'] },
  statLabel: { fontSize: 10, fontWeight: '600', letterSpacing: 0.2 },
  statLabelUr: { fontSize: 11, letterSpacing: 0, lineHeight: 18 },
  statDivider: { width: 1, height: 36, backgroundColor: 'rgba(255,255,255,0.1)' },

  privacy: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 14, marginHorizontal: 24 },
  privacyText: { fontSize: 12, fontWeight: '500', textAlign: 'center', flexShrink: 1 },

  card: {
    marginHorizontal: 16, marginTop: 14, borderRadius: 20, borderWidth: 1, padding: 16,
    ...Platform.select({
      ios: { shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 12 },
      android: { elevation: 2 },
    }),
  },
  cardTitle: { fontSize: 16, fontWeight: '700', textAlign: 'center' },
  cardSub: { marginTop: 2, fontSize: 12, fontWeight: '500', textAlign: 'center' },

  yearRow: { flexDirection: 'row', alignItems: 'center', marginTop: -6, marginHorizontal: -8, marginBottom: 8 },
  arrow: { width: MIN_TOUCH, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
  hidden: { opacity: 0 },
  yearText: { flex: 1, alignItems: 'center' },

  dowRow: { flexDirection: 'row', marginBottom: 4 },
  dow: { flex: 1, textAlign: 'center', fontSize: 11, fontWeight: '600' },
  cell: { flex: 1, aspectRatio: 1, padding: 2.5 },
  cellInner: { flex: 1, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  cellDay: { fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'] },
  cellDate: { fontSize: 9.5, fontWeight: '500', marginTop: -1, fontVariant: ['tabular-nums'] },

  panel: { marginTop: 10, borderRadius: 14, padding: 12 },
  panelTitle: { fontSize: 14, fontWeight: '700', marginBottom: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: MIN_TOUCH - 6, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1, justifyContent: 'center' },
  chipText: { fontSize: 13, fontWeight: '600' },

  legend: { flexDirection: 'row', alignItems: 'center', marginTop: 12 },
  swatch: { width: 12, height: 12, borderRadius: 4, marginEnd: 6 },
  legendText: { fontSize: 12, fontWeight: '500' },
  note: { marginTop: 8, fontSize: 12, lineHeight: 17 },

  qadaRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 10 },
  bigNum: { fontSize: 34, fontWeight: '800', minWidth: 44, textAlign: 'center', fontVariant: ['tabular-nums'] },
  rowLabel: { fontSize: 15, fontWeight: '600' },
  rowSub: { fontSize: 12, marginTop: 2 },

  button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: MIN_TOUCH + 4, borderRadius: 14, marginTop: 14, paddingHorizontal: 14 },
  buttonText: { fontSize: 15, fontWeight: '700' },
  doneRow: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: MIN_TOUCH + 4, borderRadius: 14, marginTop: 14, paddingStart: 14 },
  doneText: { flex: 1, fontSize: 14, fontWeight: '600' },
  undo: { minHeight: MIN_TOUCH, minWidth: MIN_TOUCH, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  undoText: { fontSize: 14, fontWeight: '700' },

  addBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    minHeight: MIN_TOUCH + 4, borderRadius: 14, borderWidth: 1, marginTop: 10, paddingHorizontal: 14,
  },
  addText: { fontSize: 15, fontWeight: '700' },
  owedRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 6 },
  stepper: { flexDirection: 'row', alignItems: 'center', flexShrink: 0, borderRadius: 14, paddingHorizontal: 2 },
  stepBtn: { width: MIN_TOUCH, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
  // A fixed width: a TextInput has no content width on web (it defaults to ~20 characters).
  stepValue: { width: 44, textAlign: 'center', fontSize: 17, fontWeight: '800', fontVariant: ['tabular-nums'], paddingVertical: 6, paddingHorizontal: 0 },
  dim: { opacity: 0.35 },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  infoIcon: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  infoDivider: { height: StyleSheet.hairlineWidth, marginStart: 48 },
  divider: { height: StyleSheet.hairlineWidth, marginTop: 16, marginBottom: 4 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: MIN_TOUCH, paddingVertical: 6 },
});
