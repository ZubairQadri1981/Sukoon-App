/**
 * The home-screen widgets' background task. react-native-android-widget runs it
 * headless when a widget is added, resized or asked to redraw, including at
 * each prayer boundary and midnight (the glance module's alarm) and every few
 * minutes while the phone is awake (the Prayer widget's countdown).
 *
 * It draws from the stored snapshot (lib/widgetBridge). When that is missing,
 * old, from another day or language, or about to run out, it is rebuilt first
 * from the saved location through the same engine as the app, and the native
 * side gets the new payload, so the widgets keep going even if the app is not
 * opened for days. Offline throughout: no network, no analytics.
 */

import { i18n } from '@/lib/i18n';
import { syncGlanceNative } from '@/lib/glance';
import { buildWidgetData, needsRebuild, readWidgetData, writeWidgetData } from '@/lib/widgetBridge';

export interface WidgetTaskProps {
  widgetInfo: { widgetName: string; width: number; height: number };
  widgetAction: 'WIDGET_ADDED' | 'WIDGET_UPDATE' | 'WIDGET_RESIZED' | 'WIDGET_DELETED' | 'WIDGET_CLICK';
  renderWidget: (widget: any) => void;
}

export async function widgetTaskHandler({ widgetInfo, widgetAction, renderWidget }: WidgetTaskProps): Promise<void> {
  if (widgetAction === 'WIDGET_CLICK') return; // taps open the app natively (OPEN_URI)
  const now = Date.now();
  await i18n.load(); // the payload's titles and the widget's words are in the user's language
  let data = await readWidgetData();
  if (needsRebuild(data, now, i18n.getLocale())) {
    const fresh = await buildWidgetData(now).catch(() => null);
    if (fresh) {
      data = fresh;
      await writeWidgetData(fresh);
    }
  }
  // Hand the native side the payload: it re-arms the next redraw, so a lost alarm
  // (an OEM battery manager, a restore) heals at the next widget update. After a
  // delete it drops the alarms if no widget needs them any more.
  await syncGlanceNative(data, now);
  if (widgetAction === 'WIDGET_DELETED') return;
  const { renderWidgetFor } = require('./render') as typeof import('./render');
  renderWidget(renderWidgetFor(widgetInfo.widgetName, data, now, widgetInfo));
}

/** Registers the task. Android builds with the widget library only (see index.ts). */
export function registerWidgetTask(): void {
  const { registerWidgetTaskHandler } = require('react-native-android-widget');
  registerWidgetTaskHandler(widgetTaskHandler);
}
