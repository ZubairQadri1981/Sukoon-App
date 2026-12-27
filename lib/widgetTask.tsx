/**
 * The home-screen widgets' background task (react-native-android-widget runs it
 * headless: when a widget is added, resized, or asked to redraw, including at
 * each prayer boundary by the glance module's alarm).
 *
 * It draws from the stored snapshot (lib/widgetBridge). When that is missing,
 * old, or about to run out, it is rebuilt first from the saved location through
 * the same engine as the app, and the native side gets the new payload, so the
 * glances keep going even if the app is not opened for days.
 */

import { i18n } from './i18n';
import { syncGlanceNative } from './glance';
import { buildWidgetData, needsRebuild, readWidgetData, writeWidgetData } from './widgetBridge';

interface TaskProps {
  widgetInfo: { widgetName: string; width: number; height: number };
  widgetAction: 'WIDGET_ADDED' | 'WIDGET_UPDATE' | 'WIDGET_RESIZED' | 'WIDGET_DELETED' | 'WIDGET_CLICK';
  renderWidget: (widget: any) => void;
}

export async function widgetTaskHandler({ widgetInfo, widgetAction, renderWidget }: TaskProps): Promise<void> {
  if (widgetAction === 'WIDGET_CLICK') return; // taps open Prayer Times natively (OPEN_URI)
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
  if (widgetAction === 'WIDGET_DELETED') {
    // The last widget may be gone: the native side drops its alarm if nothing needs it.
    await syncGlanceNative(data, now);
    return;
  }
  // Hand the native side the payload: it re-arms the next redraw, so a lost alarm
  // (an OEM battery manager, a restore) heals at the next widget update.
  await syncGlanceNative(data, now);
  const { renderGlanceWidget } = require('../components/widget/GlanceWidgets');
  renderWidget(renderGlanceWidget(widgetInfo.widgetName, data, now, widgetInfo));
}

/** Registers the task. Android builds with the widget library only (see index.ts). */
export function registerWidgetTask(): void {
  const { registerWidgetTaskHandler } = require('react-native-android-widget');
  registerWidgetTaskHandler(widgetTaskHandler);
}
