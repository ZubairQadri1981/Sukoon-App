/** The Shawwal-six reminder (lib/fastingReminder.ts): when it fires, and what it schedules. */

import { gregorianToHijri } from '../lib/hijri';
import { isOurId } from '../lib/prayerSchedule';

type Sched = { identifier: string; content: any; trigger: any };

function mockNotifications(status: 'granted' | 'denied', afterAsk: 'granted' | 'denied' = status) {
  const scheduled: Sched[] = [];
  const cancelled: string[] = [];
  const asked = { n: 0 };
  jest.doMock('expo-notifications', () => ({
    SchedulableTriggerInputTypes: { DATE: 'date' },
    getPermissionsAsync: async () => ({ status }),
    requestPermissionsAsync: async () => {
      asked.n++;
      return { status: afterAsk };
    },
    cancelScheduledNotificationAsync: async (id: string) => {
      cancelled.push(id);
    },
    scheduleNotificationAsync: async (req: Sched) => {
      scheduled.push(req);
      return req.identifier;
    },
  }));
  return { scheduled, cancelled, asked };
}

function load() {
  let mod!: typeof import('../lib/fastingReminder');
  jest.isolateModules(() => {
    mod = require('../lib/fastingReminder');
  });
  return mod;
}

afterEach(() => {
  jest.resetModules();
  jest.dontMock('expo-notifications');
});

describe('shawwalReminderAt', () => {
  const { shawwalReminderAt, REMINDER_HOUR } = load();

  it('is 09:00 on the next 2 Shawwal', () => {
    const at = shawwalReminderAt(new Date(2026, 11, 28, 10))!;
    expect(gregorianToHijri(at)).toMatchObject({ month: 10, day: 2, year: 1448 });
    expect([at.getHours(), at.getMinutes()]).toEqual([REMINDER_HOUR, 0]);
  });

  it('on 2 Shawwal itself: today before 09:00, next year after it', () => {
    const s2 = shawwalReminderAt(new Date(2026, 11, 28))!;
    const early = new Date(s2.getFullYear(), s2.getMonth(), s2.getDate(), 7);
    const late = new Date(s2.getFullYear(), s2.getMonth(), s2.getDate(), 11);
    expect(shawwalReminderAt(early)!.getTime()).toBe(s2.getTime());
    const next = shawwalReminderAt(late)!;
    expect(gregorianToHijri(next)).toMatchObject({ month: 10, day: 2, year: 1449 });
  });

  it('follows the sighting offset', () => {
    const now = new Date(2026, 11, 28);
    const base = shawwalReminderAt(now, 0)!;
    const ahead = shawwalReminderAt(now, 1)!; // the month began a day earlier locally
    expect(Math.round((base.getTime() - ahead.getTime()) / 86_400_000)).toBe(1);
  });
});

describe('syncShawwalReminder', () => {
  it('schedules one generic, on-channel reminder the prayer scheduler never touches', async () => {
    const m = mockNotifications('granted');
    const { syncShawwalReminder, SHAWWAL_REMINDER_ID, shawwalReminderAt } = load();
    const now = new Date(2026, 11, 28, 10);
    expect(await syncShawwalReminder(true, 0, { now })).toBe('scheduled');
    expect(m.cancelled).toEqual([SHAWWAL_REMINDER_ID]); // replaced, never doubled
    expect(m.scheduled).toHaveLength(1);
    const req = m.scheduled[0];
    expect(req.identifier).toBe('fasting-shawwal-six');
    expect(isOurId(req.identifier)).toBe(false);
    expect(req.trigger).toMatchObject({ type: 'date', channelId: 'daily-v2' });
    expect(req.trigger.date.getTime()).toBe(shawwalReminderAt(now)!.getTime());
    expect(req.content.data).toEqual({ action: 'open-fasting' });
    // Lock-screen privacy: no numbers from the log in the text.
    expect(`${req.content.title} ${req.content.body}`).not.toMatch(/\d/);
  });

  it('switching off only cancels', async () => {
    const m = mockNotifications('granted');
    const { syncShawwalReminder } = load();
    expect(await syncShawwalReminder(false, 0)).toBe('off');
    expect(m.scheduled).toHaveLength(0);
    expect(m.cancelled).toEqual(['fasting-shawwal-six']);
  });

  it('asks for permission only when told to, and reports a refusal', async () => {
    let m = mockNotifications('denied');
    let mod = load();
    expect(await mod.syncShawwalReminder(true, 0)).toBe('denied');
    expect(m.asked.n).toBe(0);
    jest.resetModules();
    m = mockNotifications('denied', 'granted');
    mod = load();
    expect(await mod.syncShawwalReminder(true, 0, { ask: true })).toBe('scheduled');
    expect(m.asked.n).toBe(1);
  });

  it('never throws when the module is broken', async () => {
    jest.doMock('expo-notifications', () => ({
      cancelScheduledNotificationAsync: async () => {},
      getPermissionsAsync: async () => {
        throw new Error('native module missing');
      },
    }));
    const { syncShawwalReminder } = load();
    await expect(syncShawwalReminder(true, 0)).resolves.toBe('unavailable');
  });
});
