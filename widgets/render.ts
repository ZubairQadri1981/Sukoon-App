/**
 * One entry point for drawing any Sukoon widget by its name (the names in
 * app.json's react-native-android-widget plugin, lib/glance WIDGET_NAMES).
 */

import type { WidgetData } from '@/lib/widgetBridge';
import { renderAyahWidget } from './AyahWidget';
import { renderPrayerWidget } from './PrayerWidget';

export interface WidgetSize {
  /** dp */
  width: number;
  /** dp */
  height: number;
}

/** The widget named `name`, light and dark, from the snapshot at `now`. */
export function renderWidgetFor(name: string, data: WidgetData | null, now: number, size: WidgetSize) {
  return name === 'DailyAyah' ? renderAyahWidget(data, now, size) : renderPrayerWidget(data, now, size);
}
