#!/bin/bash
M=/dev/shm/qa-mut-tools/mut.sh
$M m1-hemisphere lib/prayerEngine.ts "return Math.abs(c.latitude) > HIGH_LAT_THRESHOLD ? HighLatitudeRule.SeventhOfTheNight : HighLatitudeRule.recommended(c);" "return HighLatitudeRule.recommended(c);"
$M m2-iftar-safety lib/prayerEngine.ts "  params.polarCircleResolution = PolarCircleResolution.AqrabYaum;
" "  params.polarCircleResolution = PolarCircleResolution.AqrabYaum;
  if (rule === 'seventh_of_night') params.adjustments.maghrib = -5;
"
$M m3-pk-country lib/prayerProfiles.ts "  PK: { method: 'Karachi', asr: 'hanafi', authority: 'karachi' }," "  PK: { method: 'MuslimWorldLeague', asr: 'hanafi', authority: 'mwl' },"
$M m4-stale-prefs lib/prayerTimes.ts "const prefs = opts?.prefs ?? (await PrayerPrefsStore.load());" "const prefs = opts?.prefs ?? PrayerPrefsStore.get();"
$M m5-moved-user lib/prayerTimes.ts "const sameSpot = !!prev && distanceKm(prev, { lat, lng }) < SAME_SPOT_KM;" "const sameSpot = !!prev;"
$M m6-ramadan-gate app/tools/prayer.tsx "const isRamadan = times?.hijriDate?.monthNumber === 9;" "const isRamadan = (times?.hijriDate?.monthNumber ?? 0) >= 9;"
$M m7-picker-gate app/tools/salah-settings.tsx "loc && isHighLatitude(loc)" "loc"
echo ALLDONE
