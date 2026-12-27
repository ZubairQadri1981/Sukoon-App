/** The Hijri "by sighting" setting (lib/hijriOffset.ts): parsing, persistence, rollback. */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { HIJRI_OFFSET_KEY, HijriOffsetStore, normalizeHijriOffset } from '../lib/hijriOffset';

beforeEach(async () => {
  await AsyncStorage.clear();
  HijriOffsetStore._resetForTests();
});

describe('normalizeHijriOffset', () => {
  it('keeps −1, 0, +1 and reads anything else as 0', () => {
    expect(normalizeHijriOffset('-1')).toBe(-1);
    expect(normalizeHijriOffset('1')).toBe(1);
    expect(normalizeHijriOffset(1)).toBe(1);
    for (const bad of ['2', '', 'x', null, undefined, NaN, 0.5, '-2', {}]) expect(normalizeHijriOffset(bad)).toBe(0);
  });
});

describe('HijriOffsetStore', () => {
  it('defaults to 0 and round-trips through storage', async () => {
    expect(await HijriOffsetStore.load()).toBe(0);
    await HijriOffsetStore.save(1);
    expect(await AsyncStorage.getItem(HIJRI_OFFSET_KEY)).toBe('1');
    HijriOffsetStore._resetForTests();
    expect(await HijriOffsetStore.load()).toBe(1);
  });

  it('notifies subscribers at once (optimistic)', async () => {
    const seen: number[] = [];
    HijriOffsetStore.subscribe((o) => seen.push(o));
    const p = HijriOffsetStore.save(-1);
    expect(HijriOffsetStore.get()).toBe(-1);
    await p;
    expect(seen).toEqual([-1]);
  });

  it('rolls back and rethrows when the write fails', async () => {
    const spy = jest.spyOn(AsyncStorage, 'setItem').mockRejectedValueOnce(new Error('disk full'));
    await expect(HijriOffsetStore.save(1)).rejects.toThrow('disk full');
    expect(HijriOffsetStore.get()).toBe(0);
    spy.mockRestore();
  });

  it('a corrupt stored value reads as 0', async () => {
    await AsyncStorage.setItem(HIJRI_OFFSET_KEY, 'banana');
    expect(await HijriOffsetStore.load()).toBe(0);
  });
});
