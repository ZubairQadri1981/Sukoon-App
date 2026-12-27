/**
 * fastingReminder — the one opt-in reminder for the six fasts of Shawwal. ON THIS DEVICE ONLY.
 *
 * It fires at 09:00 local on 2 Shawwal, the day after Eid (Eid itself is never a fast), as the user
 * keeps the calendar (the sighting offset). The words are generic — no counts, nothing from the
 * log — so a lock screen tells no one anything.
 *
 * Identifier `fasting-shawwal-six` is outside the prayer scheduler's ids (lib/prayerSchedule
 * isOurId), so its re-syncs never cancel it. It goes on the `daily` channel, which
 * NotificationService.init creates at app start. The fasting screen re-schedules it each time it
 * opens and on every change, so a new offset or a passed Eid is always picked up.
 */

import { Platform } from 'react-native';
import { CHANNEL_ID } from './prayerSchedule';
import { nextHijriDate } from './fastingLog';
import { shiftDays } from './hijri';
import { t } from './i18n';

export const SHAWWAL_REMINDER_ID = 'fasting-shawwal-six';
export const REMINDER_HOUR = 9;

/** The next 09:00 on 2 Shawwal that is still ahead of `now`; null if none within a year. */
export function shawwalReminderAt(now: Date, offset = 0): Date | null {
  let day = nextHijriDate(now, 10, 2, offset);
  for (let i = 0; day && i < 2; i++) {
    const at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), REMINDER_HOUR, 0, 0, 0);
    if (at.getTime() > now.getTime()) return at;
    day = nextHijriDate(shiftDays(day, 1), 10, 2, offset); // today is 2 Shawwal, after 09:00: next year
  }
  return null;
}

export type ReminderResult = 'scheduled' | 'off' | 'denied' | 'unavailable';

function notifications(): any | null {
  try {
    // Lazy: expo-notifications is absent from Expo Go and inert on web.
    return require('expo-notifications');
  } catch {
    return null;
  }
}

/**
 * Make the scheduled reminder match `enabled`. `ask` requests permission if it is not granted yet
 * (only when the user has just switched it on). Never throws.
 */
export async function syncShawwalReminder(
  enabled: boolean,
  offset: number,
  opts: { ask?: boolean; now?: Date } = {},
): Promise<ReminderResult> {
  const N = notifications();
  if (!N) return enabled ? 'unavailable' : 'off';
  try {
    await N.cancelScheduledNotificationAsync(SHAWWAL_REMINDER_ID).catch(() => {});
    if (!enabled) return 'off';
    let perm = await N.getPermissionsAsync();
    if (perm?.status !== 'granted' && opts.ask) perm = await N.requestPermissionsAsync();
    if (perm?.status !== 'granted') return 'denied';
    const at = shawwalReminderAt(opts.now ?? new Date(), offset);
    if (!at) return 'unavailable';
    await N.scheduleNotificationAsync({
      identifier: SHAWWAL_REMINDER_ID,
      content: { title: t('fasting.remind.title'), body: t('fasting.remind.body'), data: { action: 'open-fasting' } },
      trigger: {
        type: N.SchedulableTriggerInputTypes.DATE,
        date: at,
        ...(Platform.OS === 'android' && { channelId: CHANNEL_ID.daily }),
      },
    });
    return 'scheduled';
  } catch {
    return 'unavailable';
  }
}
