/**
 * highLatOptions — what the high-latitude picker OFFERS and the pure decisions the UI
 * makes from the engine's numbers (no React, no storage — runs in plain Node).
 *
 * The engine knows five rules (HIGH_LAT_RULES); the picker offers four. `twilight_angle`
 * exists in the type and the engine but is deliberately not a choice (docs/design/
 * sehri-iftar-gc.md, section C2), so it has no strings and a stored one is shown as Auto.
 *
 * i18n keys here are BUILT dynamically (`prayer.highLat.opt.<rule>.name`,
 * `prayer.authority.<key>`), which the literal-key scan in __tests__/locales.test.ts
 * cannot see — __tests__/highLatOptions.test.ts covers them from these lists.
 */

import { HighLatRule, isHighLatRule, LONG_FAST_MINUTES } from './prayerEngine';
import { ACTIVE_AUTHORITY_KEYS, AuthorityKey } from './prayerProfiles';

/** The rules the picker shows, in display order. */
export type OfferedHighLatRule = Exclude<HighLatRule, 'twilight_angle'>;
export const OFFERED_HIGH_LAT_RULES: readonly OfferedHighLatRule[] = [
  'auto',
  'middle_of_night',
  'seventh_of_night',
  'nearest_latitude',
];

/** Any stored rule → one the picker offers (`twilight_angle`, unknown, undefined → 'auto'). */
export function toOfferedRule(rule: unknown): OfferedHighLatRule {
  return isHighLatRule(rule) && (OFFERED_HIGH_LAT_RULES as readonly string[]).includes(rule)
    ? (rule as OfferedHighLatRule)
    : 'auto';
}

export type HighLatRuleField = 'name' | 'short' | 'desc';

/** i18n key of one rule's text: `prayer.highLat.opt.<rule>.<field>`. */
export function highLatRuleKey(rule: OfferedHighLatRule, field: HighLatRuleField): string {
  return `prayer.highLat.opt.${rule}.${field}`;
}

/** i18n key of an authority's on-screen name, or its accessibility-only full name. */
export function authorityKeyOf(key: AuthorityKey, full = false): string {
  return full ? `prayer.authority.${key}.full` : `prayer.authority.${key}`;
}

/** Every authority key the UI must have strings for (en + ur, name and `.full`). */
export const AUTHORITIES_WITH_STRINGS: readonly AuthorityKey[] = ACTIVE_AUTHORITY_KEYS;

/**
 * The long-fast hint: shown only when today's fast under the CURRENT rule is longer than
 * LONG_FAST_MINUTES AND Nearest latitude is genuinely shorter (never recommend something
 * that is not shorter). Both numbers must be finite. Returns the whole hours to print
 * (Math.round), or null for "no hint".
 */
export function longFastHint(
  currentMinutes: number | null | undefined,
  nearestMinutes: number | null | undefined,
): { hours: number; nearest: number } | null {
  if (typeof currentMinutes !== 'number' || typeof nearestMinutes !== 'number') return null;
  if (!Number.isFinite(currentMinutes) || !Number.isFinite(nearestMinutes)) return null;
  if (currentMinutes <= LONG_FAST_MINUTES) return null;
  if (nearestMinutes >= currentMinutes) return null;
  return { hours: Math.round(currentMinutes / 60), nearest: Math.round(nearestMinutes / 60) };
}

/** Maghrib − Fajr in minutes from two epoch-ms values; null unless both are finite. */
export function fastMinutesBetween(fajrMs: number | null | undefined, maghribMs: number | null | undefined): number | null {
  if (typeof fajrMs !== 'number' || typeof maghribMs !== 'number') return null;
  const m = (maghribMs - fajrMs) / 60_000;
  return Number.isFinite(m) ? m : null;
}
