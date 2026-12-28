/** The Salah Tracker's day records (lib/salah/trackerDays), moved out of the screen unchanged. */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { EMPTY_DAY, dk, parseSalahMonth, readSalahMonth, sk } from '../lib/salah/trackerDays';

describe('Salah Tracker day records', () => {
  it('keys a day as YYYY-MM-DD under sukoon_salah_ (0-based month)', () => {
    expect(dk(2026, 0, 5)).toBe('2026-01-05');
    expect(sk(dk(2026, 11, 28))).toBe('sukoon_salah_2026-12-28');
  });

  it('parses flat and wrapped records; skips empty and corrupt ones; unknown statuses count as none', () => {
    const month = parseSalahMonth([
      [sk('2026-12-01'), JSON.stringify({ fajr: 'prayed', zuhr: 'jamaah', asr: 'qasr', maghrib: 'missed', isha: 'none' })],
      [sk('2026-12-02'), JSON.stringify({ data: { fajr: 'jamaah' }, updatedAt: 1 })],
      [sk('2026-12-03'), null],
      [sk('2026-12-04'), '{not json'],
      [sk('2026-12-05'), JSON.stringify({ fajr: 'flying', isha: 'prayed' })],
    ]);
    expect(Object.keys(month)).toEqual(['2026-12-01', '2026-12-02', '2026-12-05']);
    expect(month['2026-12-01']).toEqual({ fajr: 'prayed', zuhr: 'jamaah', asr: 'qasr', maghrib: 'missed', isha: 'none' });
    expect(month['2026-12-02']).toEqual({ ...EMPTY_DAY, fajr: 'jamaah' });
    expect(month['2026-12-05']).toEqual({ ...EMPTY_DAY, isha: 'prayed' });
  });

  it('readSalahMonth reads every day of the month and nothing around it', async () => {
    await AsyncStorage.clear();
    const day = JSON.stringify({ fajr: 'prayed' });
    await AsyncStorage.multiSet([[sk('2026-01-31'), day], [sk('2026-02-01'), day], [sk('2026-02-28'), day], [sk('2026-03-01'), day]]);
    expect(Object.keys(await readSalahMonth(2026, 1))).toEqual(['2026-02-01', '2026-02-28']);
    expect(EMPTY_DAY).toEqual({ fajr: 'none', zuhr: 'none', asr: 'none', maghrib: 'none', isha: 'none' }); // never mutated
  });
});
