/**
 * prayerPrefs — the high-latitude preference store.
 * AsyncStorage is the jest mock mapped in jest.config.js.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  DEFAULT_PRAYER_PREFS,
  HIGH_LAT_RULES,
  normalizeHighLatRule,
  parsePrayerPrefs,
  PRAYER_PREFS_KEY,
  PrayerPrefsStore,
} from '../lib/prayerPrefs';

beforeEach(async () => {
  await AsyncStorage.clear();
  PrayerPrefsStore._resetForTests();
  jest.restoreAllMocks();
});

describe('constants', () => {
  it('uses the agreed storage key and defaults to auto', () => {
    expect(PRAYER_PREFS_KEY).toBe('sukoon_prayer_prefs');
    expect(DEFAULT_PRAYER_PREFS).toEqual({ highLatRule: 'auto' });
  });

  it('offers the five rules (twilight_angle stays in the type even though the UI does not offer it)', () => {
    expect([...HIGH_LAT_RULES]).toEqual(['auto', 'middle_of_night', 'seventh_of_night', 'twilight_angle', 'nearest_latitude']);
  });
});

describe('validation', () => {
  it.each(HIGH_LAT_RULES.map((r) => [r]))('keeps the valid rule %s', (rule) => {
    expect(normalizeHighLatRule(rule)).toBe(rule);
  });

  it.each([['bogus'], [''], ['AUTO'], ['Nearest_Latitude'], [null], [undefined], [5], [{}], [['auto']], [true]])(
    'rejects %p → auto',
    (v) => {
      expect(normalizeHighLatRule(v)).toBe('auto');
    },
  );
});

describe('parsePrayerPrefs (pure)', () => {
  it('reads what save() writes', () => {
    expect(parsePrayerPrefs(JSON.stringify({ v: 1, highLatRule: 'nearest_latitude' }))).toEqual({ highLatRule: 'nearest_latitude' });
  });

  it.each([
    ['null', null],
    ['empty string', ''],
    ['corrupt JSON', '{not json'],
    ['a bare string', '"nearest_latitude"'],
    ['an array', '["auto"]'],
    ['a number', '42'],
    ['JSON null', 'null'],
    ['an unknown rule', JSON.stringify({ v: 1, highLatRule: 'follow_makkah' })],
    ['a non-string rule', JSON.stringify({ v: 1, highLatRule: 3 })],
    ['no rule field', JSON.stringify({ v: 1 })],
  ])('tolerates %s', (_label, raw) => {
    expect(parsePrayerPrefs(raw as string | null)).toEqual({ highLatRule: 'auto' });
  });

  it('accepts a future/other version as long as the rule is valid (additive changes stay readable)', () => {
    expect(parsePrayerPrefs(JSON.stringify({ v: 2, highLatRule: 'middle_of_night', extra: 1 }))).toEqual({ highLatRule: 'middle_of_night' });
    expect(parsePrayerPrefs(JSON.stringify({ highLatRule: 'seventh_of_night' }))).toEqual({ highLatRule: 'seventh_of_night' });
  });

  it('returns a fresh object each time (no shared mutable default)', () => {
    const a = parsePrayerPrefs(null);
    a.highLatRule = 'nearest_latitude';
    expect(parsePrayerPrefs(null).highLatRule).toBe('auto');
    expect(DEFAULT_PRAYER_PREFS.highLatRule).toBe('auto');
  });
});

describe('PrayerPrefsStore', () => {
  it('get() is the default until loaded', () => {
    expect(PrayerPrefsStore.isLoaded()).toBe(false);
    expect(PrayerPrefsStore.get()).toEqual({ highLatRule: 'auto' });
  });

  it('load() with nothing stored resolves to the defaults and marks the cache loaded', async () => {
    expect(await PrayerPrefsStore.load()).toEqual({ highLatRule: 'auto' });
    expect(PrayerPrefsStore.isLoaded()).toBe(true);
  });

  it('save() persists {v:1, highLatRule}, updates get() at once, and a fresh load() reads it back', async () => {
    const saved = await PrayerPrefsStore.save({ highLatRule: 'nearest_latitude' });
    expect(saved).toEqual({ highLatRule: 'nearest_latitude' });
    expect(PrayerPrefsStore.get()).toEqual({ highLatRule: 'nearest_latitude' });
    expect(JSON.parse((await AsyncStorage.getItem('sukoon_prayer_prefs')) as string)).toEqual({ v: 1, highLatRule: 'nearest_latitude' });

    PrayerPrefsStore._resetForTests(); // simulate a cold start
    expect(PrayerPrefsStore.get().highLatRule).toBe('auto');
    expect(await PrayerPrefsStore.load()).toEqual({ highLatRule: 'nearest_latitude' });
    expect(PrayerPrefsStore.get().highLatRule).toBe('nearest_latitude');
  });

  it('save() normalises an unknown rule to auto instead of throwing or storing junk', async () => {
    await PrayerPrefsStore.save({ highLatRule: 'nearest_latitude' });
    const r = await PrayerPrefsStore.save({ highLatRule: 'bogus' as any });
    expect(r).toEqual({ highLatRule: 'auto' });
    expect(JSON.parse((await AsyncStorage.getItem(PRAYER_PREFS_KEY)) as string).highLatRule).toBe('auto');
  });

  it('save({}) keeps what is there', async () => {
    await PrayerPrefsStore.save({ highLatRule: 'middle_of_night' });
    expect(await PrayerPrefsStore.save({})).toEqual({ highLatRule: 'middle_of_night' });
  });

  it('load() survives corrupt JSON in storage', async () => {
    await AsyncStorage.setItem(PRAYER_PREFS_KEY, '{{{ garbage');
    await expect(PrayerPrefsStore.load()).resolves.toEqual({ highLatRule: 'auto' });
  });

  it('load() survives a storage failure', async () => {
    jest.spyOn(AsyncStorage, 'getItem').mockRejectedValueOnce(new Error('disk'));
    await expect(PrayerPrefsStore.load()).resolves.toEqual({ highLatRule: 'auto' });
  });

  it('get() returns a copy (mutating it cannot corrupt the cache)', async () => {
    await PrayerPrefsStore.save({ highLatRule: 'seventh_of_night' });
    const g = PrayerPrefsStore.get();
    g.highLatRule = 'auto';
    expect(PrayerPrefsStore.get().highLatRule).toBe('seventh_of_night');
  });

  it('a failed write rolls the cache back and rethrows, so the UI can revert the radio', async () => {
    await PrayerPrefsStore.save({ highLatRule: 'middle_of_night' });
    const seen: string[] = [];
    const off = PrayerPrefsStore.subscribe((p) => seen.push(p.highLatRule));
    jest.spyOn(AsyncStorage, 'setItem').mockRejectedValueOnce(new Error('disk full'));
    await expect(PrayerPrefsStore.save({ highLatRule: 'nearest_latitude' })).rejects.toThrow('disk full');
    expect(PrayerPrefsStore.get().highLatRule).toBe('middle_of_night');
    expect(seen).toEqual(['nearest_latitude', 'middle_of_night']); // optimistic, then reverted
    off();
  });

  it('subscribers hear about every change, can unsubscribe, and one throwing does not break the others', async () => {
    const a: string[] = [];
    const b: string[] = [];
    const offA = PrayerPrefsStore.subscribe((p) => a.push(p.highLatRule));
    PrayerPrefsStore.subscribe(() => {
      throw new Error('bad listener');
    });
    PrayerPrefsStore.subscribe((p) => b.push(p.highLatRule));
    await PrayerPrefsStore.save({ highLatRule: 'seventh_of_night' });
    offA();
    await PrayerPrefsStore.save({ highLatRule: 'nearest_latitude' });
    expect(a).toEqual(['seventh_of_night']);
    expect(b).toEqual(['seventh_of_night', 'nearest_latitude']);
  });

  it('a load() that finds a different stored value notifies subscribers; an identical one does not', async () => {
    const seen: string[] = [];
    PrayerPrefsStore.subscribe((p) => seen.push(p.highLatRule));
    await AsyncStorage.setItem(PRAYER_PREFS_KEY, JSON.stringify({ v: 1, highLatRule: 'middle_of_night' }));
    await PrayerPrefsStore.load();
    await PrayerPrefsStore.load();
    expect(seen).toEqual(['middle_of_night']);
  });

  it('a load() that started BEFORE a save cannot overwrite the newer value', async () => {
    await AsyncStorage.setItem(PRAYER_PREFS_KEY, JSON.stringify({ v: 1, highLatRule: 'middle_of_night' }));
    let release!: (v: string | null) => void;
    jest.spyOn(AsyncStorage, 'getItem').mockImplementationOnce(() => new Promise<string | null>((r) => (release = r)));
    const slowLoad = PrayerPrefsStore.load();
    await PrayerPrefsStore.save({ highLatRule: 'nearest_latitude' });
    release(JSON.stringify({ v: 1, highLatRule: 'middle_of_night' })); // the stale read finishes late
    await slowLoad;
    expect(PrayerPrefsStore.get().highLatRule).toBe('nearest_latitude');
  });

  it('a load() issued while a save is still writing does not apply the old stored value', async () => {
    await PrayerPrefsStore.save({ highLatRule: 'middle_of_night' });
    let finishWrite!: () => void;
    jest.spyOn(AsyncStorage, 'setItem').mockImplementationOnce(() => new Promise<void>((r) => (finishWrite = r)));
    const saving = PrayerPrefsStore.save({ highLatRule: 'nearest_latitude' });
    // storage still holds 'middle_of_night' here:
    const during = await PrayerPrefsStore.load();
    expect(during.highLatRule).toBe('nearest_latitude');
    expect(PrayerPrefsStore.get().highLatRule).toBe('nearest_latitude');
    finishWrite();
    await saving;
  });
});
