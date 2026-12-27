# Android widgets and the next-prayer notification

Sukoon's Android "glance" surfaces:
- **Next prayer**: a 2×2 home-screen widget showing the next prayer, its time and the place.
- **Prayer times**: a 4×2 home-screen widget. It shows the next prayer, then the day's five times with the next one highlighted.
- **Next prayer in notifications**: optional and off by default. It is a quiet, ongoing line with a live countdown. The switch is in Salah Settings, under Home screen & notifications.
- **Quick Settings tile**: shows the next prayer. Tapping it opens Prayer Times.

Every surface opens Prayer Times when tapped. Android only; iOS and web are untouched.

## How it works

| Part | Role |
| --- | --- |
| `lib/widgetBridge.ts` | The only data the glances read: a week of the prayer engine's own instants for the saved location (`sukoon_widget_v1`). "Next" is worked out when the widget is drawn, so a stored value can never go stale. No prayer time is calculated here. |
| `lib/widgetView.ts` | What a widget says, as plain strings: EN/UR, RTL order, Jumu'ah on Fridays. |
| `lib/glance.ts` | Rebuilds the snapshot, hands the native side its payload, and redraws the widgets. Runs after every `NotificationService.syncSchedule()`, so it fires on the same triggers: app start, every foreground, a location or settings change, and the background task. |
| `lib/widgetTask.tsx` + `index.ts` | The widget library's headless task. It is registered by the new app entry, only on builds that have the native module. |
| `components/widget/GlanceWidgets.tsx` | The two widget layouts, in light and dark, built from theme tokens. |
| `modules/sukoon-glance` (Kotlin) | Holds one exact alarm, set for the next instant a glance changes: each prayer and each midnight, so about six a day. It redraws the widgets and then re-arms itself. It also posts the ongoing notification (system chronometer, so there are no wakeups for the countdown) and runs the Quick Settings tile. It is re-armed after a reboot, an update or a clock change. When there is no widget and the notification is off, it keeps no alarm. |

The widgets show the next prayer's clock time rather than a ticking countdown. A widget is a picture that only changes when it is redrawn, and redrawing every minute would drain the battery. The live countdown is in the optional notification.

## Building

This branch adds native code, which has two consequences.

**Runtime version 1.2.0.** Over-the-air updates made from this branch reach only binaries that have the native code. The live 1.1.0 binaries never get it.

**android/ is gitignored, and it is what EAS builds.** The widget plugin's native files therefore have to be in it before a build:

1. Back up `android/` (sources only).
2. Run `npx expo prebuild --platform android --no-install`.
3. Prebuild makes two unwanted changes; restore both from the backup:
   - It mangles the comment above `versionCode` in `android/app/build.gradle`.
   - It reorders the `<meta-data>` entries in `AndroidManifest.xml`.
4. Keep only these additions:
   - the `RNWidgetCollectionService` service and the two `.widget.*` receivers in the manifest;
   - `app/src/main/java/com/sukoon/app/widget/{NextPrayer,PrayerTimes}.java`;
   - `res/xml/widgetprovider_*.xml`;
   - the two widget description strings and `expo_runtime_version` 1.2.0 in `strings.xml`.

Do not leave these files in `android/` when building a branch without this work: the provider classes need `react-native-android-widget`.

## Checking on a phone

- **Adding the widgets:** add both from the launcher's widget list, and also with Salah Settings → "Add prayer widget". Each should show the right next prayer and today's five times.
- **No location:** with no location set, the widget says "Set your location in Sukoon". Tapping it opens the app.
- **Prayer boundary:** wait past a prayer time with the screen off. When you look again, the widget has moved on. Expect it within about a minute, or as soon as the screen wakes under Doze.
- **After Isha:** the widget says "Tomorrow" with Fajr. After midnight it goes back to "Next prayer".
- **Reboot:** after restarting the phone, the widget and the notification come back without opening the app.
- **Notification switch:**
  - Turning it on asks for notification permission if needed.
  - The line shows "Asr · 3:45 PM" with a countdown, makes no sound or vibration, and moves to the next prayer at each boundary.
  - It does not appear in the app's own Notifications screen.
- **Urdu:** Urdu words, and the five times right to left.
- **Dark mode:** the dark palette follows the phone's theme.
- **Quick Settings tile:** add it from the edit panel. It shows the next prayer, and tapping it opens Prayer Times.
- **Battery:** after a day, Settings → Battery shows no notable use by Sukoon.
