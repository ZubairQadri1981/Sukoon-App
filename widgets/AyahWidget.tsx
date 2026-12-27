/**
 * "Sukoon · Daily Ayah": today's verse in Arabic (Uthmani script, the
 * UthmanicHafs font), its translation in the app language (Saheeh
 * International, or Junagarhi in Nastaliq, right to left), the surah:ayah
 * reference and a small Sukoon mark. The same verse as the Home card; it
 * turns over at local midnight and needs no location or network.
 *
 * Words and line budget come from lib/widgetView (pure, tested); this file
 * only lays them out. Text that does not fit ends in "…"; a tap opens the
 * reader at the verse.
 */

import React from 'react';
import { FlexWidget, TextWidget } from 'react-native-android-widget';
import type { WidgetData } from '@/lib/widgetBridge';
import { AYAH_ARABIC_FONT, ayahView } from '@/lib/widgetView';
import type { AyahView } from '@/lib/widgetView';
import { DARK, LIGHT } from './palette';
import type { Palette } from './palette';

export function AyahWidget({ c, v }: { c: Palette; v: AyahView | null }) {
  if (!v) {
    return (
      <FlexWidget
        clickAction="OPEN_APP"
        style={{
          height: 'match_parent',
          width: 'match_parent',
          borderRadius: 22,
          backgroundGradient: { from: c.from, to: c.to, orientation: 'TL_BR' },
        }}
      />
    );
  }
  const align = v.rtl ? 'right' : 'left';
  const reference = (
    <TextWidget text={v.reference} maxLines={1} truncate="END" style={{ fontSize: 11, color: c.accent }} />
  );
  const brand = (
    <TextWidget text={v.brand} maxLines={1} style={{ fontSize: 10, fontWeight: '600', color: c.muted, letterSpacing: 0.4 }} />
  );
  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: v.uri }}
      accessibilityLabel={v.a11y}
      style={{
        height: 'match_parent',
        width: 'match_parent',
        flexDirection: 'column',
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderRadius: 22,
        backgroundGradient: { from: c.from, to: c.to, orientation: 'TL_BR' },
      }}
    >
      <FlexWidget style={{ flex: 1, flexDirection: 'column', justifyContent: 'center', width: 'match_parent' }}>
        <TextWidget
          text={v.arabic}
          maxLines={v.lines.arabic}
          truncate="END"
          style={{ fontFamily: AYAH_ARABIC_FONT, fontSize: 18, color: c.text, textAlign: 'center', width: 'match_parent' }}
        />
        <TextWidget
          text={v.translation}
          maxLines={v.lines.translation}
          truncate="END"
          style={{
            ...(v.translationFont ? { fontFamily: v.translationFont } : {}),
            fontSize: v.translationFont ? 14 : 13,
            color: c.soft,
            textAlign: align,
            width: 'match_parent',
            marginTop: 6,
          }}
        />
      </FlexWidget>
      <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: 'match_parent', marginTop: 6 }}>
        {v.rtl ? brand : reference}
        {v.rtl ? reference : brand}
      </FlexWidget>
    </FlexWidget>
  );
}

/** The Daily Ayah widget at `now` for a widget of `info`'s size (dp), light and dark. */
export function renderAyahWidget(data: WidgetData | null, now: number, info: { width: number; height: number }) {
  const v = ayahView(data, now, info.height);
  return {
    light: <AyahWidget c={LIGHT} v={v} />,
    dark: <AyahWidget c={DARK} v={v} />,
  };
}
