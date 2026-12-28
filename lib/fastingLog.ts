/**
 * fastingLog — the private fasting & qada record. ON THIS DEVICE ONLY.
 *
 * Privacy is the design, not a setting:
 *  • stored under `sukoon_private_fasting_v1`, a key no backup or sync path reads (cloud backup
 *    sweeps `sukoon_salah_*`; this is deliberately outside it), never a SYNC_DOMAINS entry;
 *  • this module imports no Firestore, sync or analytics code (guarded by
 *    __tests__/fastingPrivacy.test.ts);
 *  • "Reset all data" in Settings still clears it (it removes every `sukoon_*` key).
 *
 * Model: Ramadan days count as FASTED unless the user marks an exception, so the log only holds
 * exceptions and extras, one status per civil day (device-local `YYYY-MM-DD`, the same keys as the
 * Salah Tracker):
 *   missed    a Ramadan day not fasted, with a reason (travel, health, menstruation, pregnancy, other)
 *   makeup    a qada fast made up
 *   voluntary a voluntary fast (Shawwal six, Mondays and Thursdays, Ashura, any other)
 * Qada still owed = missed − made up (never below zero).
 *
 * Hijri dates follow the user's sighting adjustment (lib/hijriOffset), so "Ramadan" here is the
 * Ramadan they actually kept.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { gregorianToHijriAdjusted, shiftDays } from './hijri';
import { FRESH_MS } from './prefetch';

export type FastReason = 'travel' | 'health' | 'menstruation' | 'pregnancy' | 'other';
export const FAST_REASONS: readonly FastReason[] = ['travel', 'health', 'menstruation', 'pregnancy', 'other'];

export type DayStatus =
  | { kind: 'missed'; reason: FastReason }
  | { kind: 'makeup' }
  | { kind: 'voluntary' };

export interface FastingLog {
  v: 1;
  days: Record<string, DayStatus>;
  /** Make-up fasts owed from before the user started tracking here (earlier years), set by hand. */
  owedBefore: number;
  /** One local reminder on 2 Shawwal (after Eid) for the six fasts. */
  shawwalReminder: boolean;
}

/** The two kinds of fast the user logs on a day of their choosing. */
export type FastKind = 'makeup' | 'voluntary';

export const MAX_OWED_BEFORE = 999;

const clampOwed = (n: unknown) => {
  const v = Math.floor(Number(n));
  return Number.isFinite(v) ? Math.max(0, Math.min(MAX_OWED_BEFORE, v)) : 0;
};

export const FASTING_LOG_KEY = 'sukoon_private_fasting_v1';

export const emptyLog = (): FastingLog => ({ v: 1, days: {}, owedBefore: 0, shawwalReminder: false });

const KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

function validStatus(x: any): DayStatus | null {
  if (!x || typeof x !== 'object') return null;
  if (x.kind === 'missed') return FAST_REASONS.includes(x.reason) ? { kind: 'missed', reason: x.reason } : { kind: 'missed', reason: 'other' };
  if (x.kind === 'makeup') return { kind: 'makeup' };
  if (x.kind === 'voluntary') return { kind: 'voluntary' };
  return null;
}

/** Stored string → log. Missing, corrupt or unknown shapes give an empty log; bad entries are dropped. */
export function parseFastingLog(raw: string | null | undefined): FastingLog {
  if (!raw) return emptyLog();
  try {
    const o = JSON.parse(raw);
    if (!o || typeof o !== 'object' || Array.isArray(o)) return emptyLog();
    const days: Record<string, DayStatus> = {};
    if (o.days && typeof o.days === 'object') {
      for (const [k, v] of Object.entries(o.days)) {
        const st = KEY_RE.test(k) ? validStatus(v) : null;
        if (st) days[k] = st;
      }
    }
    return { v: 1, days, owedBefore: clampOwed(o.owedBefore), shawwalReminder: o.shawwalReminder === true };
  } catch {
    return emptyLog();
  }
}

/** `YYYY-MM-DD` of a device-local date (the Salah Tracker's keys). */
export function dayKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Local noon of a key: a safe instant for calendar maths (no DST edge). */
export function dateOfKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}

export function getDay(log: FastingLog, key: string): DayStatus | null {
  return log.days[key] ?? null;
}

/** Set a day's status; `null` returns it to the default (fasted in Ramadan, nothing otherwise). Pure. */
export function setDay(log: FastingLog, key: string, status: DayStatus | null): FastingLog {
  const days = { ...log.days };
  if (status) days[key] = status;
  else delete days[key];
  return { ...log, days };
}

/** Record a make-up (qada) fast on `key`. Pure. */
export function logMakeUp(log: FastingLog, key: string): FastingLog {
  return setDay(log, key, { kind: 'makeup' });
}

export function missedCount(log: FastingLog): number {
  return Object.values(log.days).filter((s) => s.kind === 'missed').length;
}

export function madeUpCount(log: FastingLog): number {
  return Object.values(log.days).filter((s) => s.kind === 'makeup').length;
}

/** Make-up fasts still owed: those from earlier years plus missed Ramadan days, minus those made up; never below zero. */
export function qadaOutstanding(log: FastingLog): number {
  return Math.max(0, log.owedBefore + missedCount(log) - madeUpCount(log));
}

/** Set the fasts owed from earlier years (a whole number, 0 … MAX_OWED_BEFORE). Pure. */
export function setOwedBefore(log: FastingLog, n: number): FastingLog {
  return { ...log, owedBefore: clampOwed(n) };
}

/** The days marked as missed for menstruation: excused, and they pause the Salah streak. */
export function menstruationKeys(log: FastingLog): Set<string> {
  const out = new Set<string>();
  for (const [k, s] of Object.entries(log.days)) if (s.kind === 'missed' && s.reason === 'menstruation') out.add(k);
  return out;
}

// ── Hijri calendar helpers (with the sighting offset) ──────────────────────────

export interface RamadanDay {
  key: string;
  date: Date;
  /** 1–30 */
  hijriDay: number;
}

/** Rough Gregorian instant for the start of Hijri month `month` of `year` (within ~2 days). */
function approxHijriStart(year: number, month: number): number {
  // 1 Muharram 1 AH ≈ 16 July 622 (Julian 19 July); mean month 29.530589 days.
  const months = (year - 1) * 12 + (month - 1);
  return Date.UTC(622, 6, 16) + months * 29.530589 * 86_400_000;
}

/** The civil days of Hijri month `month` of `year`, as kept with the user's offset. */
export function hijriMonthDays(year: number, month: number, offset = 0): RamadanDay[] {
  const approx = new Date(approxHijriStart(year, month));
  const from = new Date(approx.getUTCFullYear(), approx.getUTCMonth(), approx.getUTCDate() - 20, 12);
  const out: RamadanDay[] = [];
  for (let i = 0; i < 70; i++) {
    const d = shiftDays(from, i);
    const h = gregorianToHijriAdjusted(d, offset);
    if (h.year === year && h.month === month) out.push({ key: dayKey(d), date: d, hijriDay: h.day });
    else if (out.length) break;
  }
  return out;
}

export function ramadanDays(hijriYear: number, offset = 0): RamadanDay[] {
  return hijriMonthDays(hijriYear, 9, offset);
}

const MEAN_MONTH = 29.530589;
/** Days either side of the estimate: months are 29 or 30 days, so it is off by two at most. */
const NEAR = 5;

/** The first civil day on or after `from` whose (adjusted) Hijri date is `day` `month`; null if none within `maxDays`. */
export function nextHijriDate(from: Date, month: number, day: number, offset = 0, maxDays = 400): Date | null {
  const start = new Date(from.getFullYear(), from.getMonth(), from.getDate(), 12);
  const hits = (i: number) => {
    const h = gregorianToHijriAdjusted(shiftDays(start, i), offset);
    return h.month === month && h.day === day;
  };
  // Jump close to it rather than walk there day by day (up to a year of conversions): no day
  // before the window can match, since the estimate is within two days of the true date.
  const h0 = gregorianToHijriAdjusted(start, offset);
  let est = ((month - h0.month + 12) % 12) * MEAN_MONTH + (day - h0.day);
  if (est < 0) est += 12 * MEAN_MONTH; // this year's has passed: next year's
  const last = Math.min(maxDays, Math.ceil(est) + NEAR);
  for (let i = Math.max(0, Math.floor(est) - NEAR); i <= last; i++) if (hits(i)) return shiftDays(start, i);
  // Not near the estimate (a 30th in a 29-day month): the plain walk.
  for (let i = 0; i <= maxDays; i++) if (hits(i)) return shiftDays(start, i);
  return null;
}

/** The next Monday or Thursday on or after `from`. */
export function nextMonThu(from: Date): Date {
  const start = new Date(from.getFullYear(), from.getMonth(), from.getDate(), 12);
  for (let i = 0; i < 7; i++) {
    const d = shiftDays(start, i);
    if (d.getDay() === 1 || d.getDay() === 4) return d;
  }
  return start;
}

export type VoluntaryKind = 'shawwal' | 'ashura' | 'monthu';

/** The days no one fasts: Eid al-Fitr (1 Shawwal), Eid al-Adha and the days of Tashreeq (10–13 Dhul Hijjah). */
export function isNoFastDay(date: Date, offset = 0): boolean {
  const h = gregorianToHijriAdjusted(date, offset);
  return (h.month === 10 && h.day === 1) || (h.month === 12 && h.day >= 10 && h.day <= 13);
}

/** Whether `date` falls in Ramadan (as kept with the offset). */
export function isRamadanDay(date: Date, offset = 0): boolean {
  return gregorianToHijriAdjusted(date, offset).month === 9;
}

/**
 * Why `date` is a recommended voluntary fast, if it is. Never on a no-fast day (the Eids, Tashreeq),
 * and never in Ramadan, whose fasts are not voluntary.
 */
export function voluntaryKindOf(date: Date, offset = 0): VoluntaryKind | null {
  if (isNoFastDay(date, offset)) return null;
  const h = gregorianToHijriAdjusted(date, offset);
  if (h.month === 9) return null;
  if (h.month === 10 && h.day >= 2) return 'shawwal';
  if (h.month === 1 && (h.day === 9 || h.day === 10)) return 'ashura';
  if (date.getDay() === 1 || date.getDay() === 4) return 'monthu';
  return null;
}

/** Voluntary fasts logged in Shawwal of `hijriYear` (the six), capped display is the caller's choice. */
export function shawwalCount(log: FastingLog, hijriYear: number, offset = 0): number {
  let n = 0;
  for (const [k, s] of Object.entries(log.days)) {
    if (s.kind !== 'voluntary') continue;
    const h = gregorianToHijriAdjusted(dateOfKey(k), offset);
    if (h.year === hijriYear && h.month === 10) n++;
  }
  return n;
}

/** Whether a fast can be logged on `date` as a make-up or a voluntary one (not Ramadan, not a no-fast day). */
export function canLogExtraFast(date: Date, offset = 0): boolean {
  return !isRamadanDay(date, offset) && !isNoFastDay(date, offset);
}

/**
 * A day in the "add on another day" picker for `kind`:
 *   on       logged as this kind (tap removes it)
 *   off      free (tap adds it)
 *   other    already holds another fast or a missed Ramadan mark (one status a day; not tappable)
 *   blocked  not a day for it: still to come, in Ramadan, Eid or Tashreeq
 */
export type DayPick = 'on' | 'off' | 'other' | 'blocked';

export function dayPick(log: FastingLog, key: string, kind: FastKind, todayKey: string, offset = 0): DayPick {
  const st = log.days[key];
  if (st?.kind === kind) return 'on';
  if (key > todayKey || !canLogExtraFast(dateOfKey(key), offset)) return 'blocked';
  return st ? 'other' : 'off';
}

/** Tap a day in the picker: adds or removes `kind` there; anything else is left as it is. Pure. */
export function toggleFast(log: FastingLog, key: string, kind: FastKind, todayKey: string, offset = 0): FastingLog {
  const pick = dayPick(log, key, kind, todayKey, offset);
  if (pick === 'on') return setDay(log, key, null);
  if (pick === 'off') return setDay(log, key, { kind });
  return log;
}

/** How many `kind` fasts are logged in Gregorian month `month` (1–12) of `year`. */
export function countInMonth(log: FastingLog, kind: FastKind, year: number, month: number): number {
  const prefix = `${year}-${String(month).padStart(2, '0')}-`;
  return Object.entries(log.days).filter(([k, s]) => s.kind === kind && k.startsWith(prefix)).length;
}

/** The next Monday or Thursday on or after `from` that is a voluntary fasting day (skips Ramadan, the Eids, Tashreeq). */
export function nextMonThuFast(from: Date, offset = 0): Date {
  let d = nextMonThu(from);
  for (let i = 0; i < 60 && !canLogExtraFast(d, offset); i++) d = nextMonThu(shiftDays(d, 1));
  return d;
}

/** The Ramadan to show first: this year's once it has begun, otherwise last year's. */
export function defaultRamadanYear(today: Date, offset = 0): number {
  const h = gregorianToHijriAdjusted(today, offset);
  return h.month >= 9 ? h.year : h.year - 1;
}

export interface RamadanCell extends RamadanDay {
  /** past or today: can be marked; future: not yet */
  when: 'past' | 'today' | 'future';
  /** the reason it was missed, or null (counted as fasted, or still to come) */
  missed: FastReason | null;
}

/** The grid for one Ramadan: every day, when it falls relative to `todayKey`, and its mark. */
export function ramadanCells(log: FastingLog, hijriYear: number, todayKey: string, offset = 0): RamadanCell[] {
  return ramadanDays(hijriYear, offset).map((d) => {
    const st = log.days[d.key];
    return {
      ...d,
      when: d.key < todayKey ? 'past' : d.key === todayKey ? 'today' : 'future',
      missed: st?.kind === 'missed' ? st.reason : null,
    };
  });
}

/** Voluntary fasts logged in Hijri year `hijriYear`. */
export function voluntaryCount(log: FastingLog, hijriYear: number, offset = 0): number {
  let n = 0;
  for (const [k, s] of Object.entries(log.days)) {
    if (s.kind === 'voluntary' && gregorianToHijriAdjusted(dateOfKey(k), offset).year === hijriYear) n++;
  }
  return n;
}

// ── Storage (this device only) ───────────────────────────────────────────────

/** The last read or write, in memory only (see `fresh`). */
let lastSeen: { at: number; log: FastingLog } | null = null;

export const FastingStore = {
  async load(): Promise<FastingLog> {
    try {
      const log = parseFastingLog(await AsyncStorage.getItem(FASTING_LOG_KEY));
      lastSeen = { at: Date.now(), log };
      return log;
    } catch {
      return emptyLog();
    }
  },

  /**
   * The log as read or written in the last `FRESH_MS`, or null. The tap that opens the fasting
   * screen reads it first, so the screen draws it on its first frame (lib/prefetch). Never an
   * older copy: "Reset all data" deletes the key without telling this module.
   */
  fresh(now = Date.now()): FastingLog | null {
    return lastSeen && now - lastSeen.at < FRESH_MS ? lastSeen.log : null;
  },

  async save(log: FastingLog): Promise<void> {
    lastSeen = { at: Date.now(), log };
    await AsyncStorage.setItem(FASTING_LOG_KEY, JSON.stringify(log));
  },
};
