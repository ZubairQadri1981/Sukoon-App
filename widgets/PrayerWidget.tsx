/**
 * "Sukoon · Prayer Times", one widget that adapts to its size:
 *
 *   small  (2×2)   the next prayer, its time, the countdown and the place
 *   medium (4×2+)  the same in one line, then the day's five times with the
 *                  next one highlighted
 *
 * Words come from lib/widgetView (pure, tested); this file only lays them out.
 * Tapping anywhere opens Prayer Times. With no location yet it says so.
 *
 * Loaded lazily, only on Android builds that have the widget library (see
 * widgets/widgetTaskHandler.ts and lib/glance.ts).
 */

import React from 'react';
import { FlexWidget, TextWidget } from 'react-native-android-widget';
import { PRAYER_URI } from '@/lib/glance';
import type { WidgetData } from '@/lib/widgetBridge';
import { widgetView } from '@/lib/widgetView';
import type { WidgetView } from '@/lib/widgetView';
import { DARK, LIGHT } from './palette';
import type { Palette } from './palette';

/** Narrower than this (dp) is the small layout. */
export const MEDIUM_MIN_WIDTH = 200;

const OPEN = { clickAction: 'OPEN_URI', clickActionData: { uri: PRAYER_URI } } as const;

function Frame({ c, v, children }: { c: Palette; v: WidgetView; children: React.ReactNode }) {
  return (
    <FlexWidget
      {...OPEN}
      accessibilityLabel={v.a11y}
      style={{
        height: 'match_parent',
        width: 'match_parent',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: 14,
        borderRadius: 22,
        backgroundGradient: { from: c.from, to: c.to, orientation: 'TL_BR' },
      }}
    >
      {children}
    </FlexWidget>
  );
}

function Empty({ c, v }: { c: Palette; v: Extract<WidgetView, { state: 'empty' }> }) {
  const align = v.rtl ? 'right' : 'left';
  return (
    <Frame c={c} v={v}>
      <TextWidget text={v.heading} maxLines={3} truncate="END" style={{ fontSize: 15, fontWeight: '600', color: c.text, textAlign: align, width: 'match_parent' }} />
      <TextWidget text={v.hint} maxLines={1} truncate="END" style={{ fontSize: 12, color: c.accent, textAlign: align, width: 'match_parent' }} />
    </Frame>
  );
}

function Small({ c, v, height }: { c: Palette; v: Extract<WidgetView, { state: 'ok' }>; height: number }) {
  const align = v.rtl ? 'right' : 'left';
  const line = { textAlign: align, width: 'match_parent' } as const;
  return (
    <Frame c={c} v={v}>
      <TextWidget text={v.heading} maxLines={1} truncate="END" style={{ fontSize: 12, color: c.muted, ...line }} />
      <FlexWidget style={{ flexDirection: 'column', width: 'match_parent' }}>
        <TextWidget text={v.name} maxLines={1} truncate="END" style={{ fontSize: 24, fontWeight: '700', color: c.text, ...line }} />
        <TextWidget text={v.time} maxLines={1} style={{ fontSize: 16, fontWeight: '600', color: c.accent, ...line }} />
      </FlexWidget>
      <FlexWidget style={{ flexDirection: 'column', width: 'match_parent' }}>
        <TextWidget text={v.countdown} maxLines={1} truncate="END" style={{ fontSize: 12, color: c.soft, ...line }} />
        {height >= 130 && v.place ? (
          <TextWidget text={v.place} maxLines={1} truncate="END" style={{ fontSize: 11, color: c.muted, ...line }} />
        ) : null}
      </FlexWidget>
    </Frame>
  );
}

function Medium({ c, v, height }: { c: Palette; v: Extract<WidgetView, { state: 'ok' }>; height: number }) {
  const align = v.rtl ? 'right' : 'left';
  const roomy = height >= 130;
  const lead = (
    <FlexWidget style={{ flexDirection: 'column', flex: 1 }}>
      {roomy ? (
        <TextWidget
          text={v.place ? `${v.heading} · ${v.place}` : v.heading}
          maxLines={1}
          truncate="END"
          style={{ fontSize: 12, color: c.muted, textAlign: align, width: 'match_parent' }}
        />
      ) : null}
      <TextWidget
        text={`${v.name} · ${v.time}`}
        maxLines={1}
        truncate="END"
        style={{ fontSize: 19, fontWeight: '700', color: c.text, textAlign: align, width: 'match_parent' }}
      />
    </FlexWidget>
  );
  const countdown = (
    <TextWidget text={v.countdown} maxLines={1} style={{ fontSize: 12, fontWeight: '600', color: c.accent, marginHorizontal: 8 }} />
  );
  return (
    <Frame c={c} v={v}>
      <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', width: 'match_parent' }}>
        {v.rtl ? countdown : lead}
        {v.rtl ? lead : countdown}
      </FlexWidget>
      <FlexWidget style={{ flexDirection: 'row', width: 'match_parent', marginTop: 6 }}>
        {v.cells.map((cell) => (
          <FlexWidget
            key={cell.key}
            style={{
              flex: 1,
              flexDirection: 'column',
              alignItems: 'center',
              paddingVertical: 6,
              marginHorizontal: 2,
              borderRadius: 12,
              backgroundColor: cell.isNext ? c.pill : 'rgba(0, 0, 0, 0)',
            }}
          >
            <TextWidget text={cell.name} maxLines={1} truncate="END" style={{ fontSize: 11, color: cell.isNext ? c.accent : c.muted }} />
            <TextWidget
              text={cell.time}
              maxLines={1}
              style={{ fontSize: 14, fontWeight: cell.isNext ? '700' : '500', color: cell.isNext ? c.accent : c.text, marginTop: 2 }}
            />
          </FlexWidget>
        ))}
      </FlexWidget>
    </Frame>
  );
}

export function PrayerWidget({ c, v, width, height }: { c: Palette; v: WidgetView; width: number; height: number }) {
  if (v.state === 'empty') return <Empty c={c} v={v} />;
  return width >= MEDIUM_MIN_WIDTH ? <Medium c={c} v={v} height={height} /> : <Small c={c} v={v} height={height} />;
}

/** The Prayer widget at `now` for a widget of `info`'s size (dp), light and dark. */
export function renderPrayerWidget(data: WidgetData | null, now: number, info: { width: number; height: number }) {
  const v = widgetView(data, now);
  return {
    light: <PrayerWidget c={LIGHT} v={v} width={info.width} height={info.height} />,
    dark: <PrayerWidget c={DARK} v={v} width={info.width} height={info.height} />,
  };
}
