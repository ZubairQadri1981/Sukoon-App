/**
 * App entry. expo-router's own entry, plus the home-screen widgets' background
 * task, which Android runs without the app's UI (react-native-android-widget).
 * The task is registered only on Android builds that include the widget's
 * native module, so the web build and older binaries are untouched.
 */
import 'expo-router/entry';
import { Platform } from 'react-native';

if (Platform.OS === 'android') {
  try {
    const { glanceNative } = require('./modules/sukoon-glance');
    if (glanceNative()) require('./widgets/widgetTaskHandler').registerWidgetTask();
  } catch {
    // No widget support in this build: the app runs as before.
  }
}
