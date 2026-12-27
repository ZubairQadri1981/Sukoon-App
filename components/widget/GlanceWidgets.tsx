/**
 * Sukoon's home-screen widgets (Android, react-native-android-widget).
 *
 *   NextPrayer   (small, 2×2)  the next prayer and its time, and the place
 *   PrayerTimes  (medium, 4×2) the next prayer, then the day's five times with
 *                              the next one highlighted
 *
 * Drawn in the app's hero look: the emerald header gradient with the warm
 * accent, light and dark from the theme tokens. Tapping anywhere opens Prayer
 * Times. The words come from lib/widgetView (pure, tested); this file only lays
 * them out.
 *
 * Loaded lazily, only on Android builds that have the widget library (see
 * lib/widgetTask.tsx and lib/glance.ts): importing the library elsewhere would
 * look for its native module.
 */

import React from 'react';
import { FlexWidget, TextWidget } from 'react-native-android-widget';
import type { ColorProp, HexColor } from 'react-native-android-widget';
import { darkTheme, lightTheme } from '@/constants/theme';
import { PRAYER_URI } from '@/lib/glance';
import type { WidgetName } from '@/lib/glance';
import type { WidgetData } from '@/lib/widgetBridge';
import { widgetView } from '@/lib/widgetView';
import type { WidgetView } from '@/lib/widgetView';

interface Palette {
  from: HexColor;
  to: HexColor;
  text: HexColor;
  muted: ColorProp;
  accent: HexColor;
  pill: ColorProp;
}

function rgba(hex: string, a: number): ColorProp {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return `rgba(${r}, ${g}, ${b}, ${a})` as ColorProp;
}

function palette(theme: typeof lightTheme | typeof darkTheme): Palette {
  return {
    from: theme.headerGradient[0] as HexColor,
    to: theme.headerGradient[2] as HexColor,
    text: theme.textOnDark as HexColor,
    muted: rgba(theme.textOnDark, 0.74),
    accent: theme.onHeroWarm as HexColor,
    pill: rgba(theme.onHeroWarm, 0.2),
  };
}

const LIGHT = palette(lightTheme);
const DARK = palette(darkTheme);

const OPEN = { clickAction: 'OPEN_URI', clickActionData: { uri: PRAYER_URI } } as const;

function Frame({ c, v, padding, children }: { c: Palette; v: WidgetView; padding: number; children: React.ReactNode }) {
  return (
    <FlexWidget
      {...OPEN}
      accessibilityLabel={v.a11y}
      style={{
        height: 'match_parent',
        width: 'match_parent',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding,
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
    <Frame c={c} v={v} padding={14}>
      <TextWidget text={v.heading} maxLines={2} style={{ fontSize: 15, fontWeight: '600', color: c.text, textAlign: align }} />
      <TextWidget text={v.hint} maxLines={1} truncate="END" style={{ fontSize: 12, color: c.accent, textAlign: align }} />
    </Frame>
  );
}

function NextPrayer({ c, v, height }: { c: Palette; v: WidgetView; height: number }) {
  if (v.state === 'empty') return <Empty c={c} v={v} />;
  const align = v.rtl ? 'right' : 'left';
  return (
    <Frame c={c} v={v} padding={14}>
      <TextWidget text={v.heading} maxLines={1} style={{ fontSize: 12, color: c.muted, textAlign: align }} />
      <FlexWidget style={{ flexDirection: 'column', width: 'match_parent' }}>
        <TextWidget
          text={v.name}
          maxLines={1}
          truncate="END"
          style={{ fontSize: 26, fontWeight: '700', color: c.text, textAlign: align, width: 'match_parent' }}
        />
        <TextWidget text={v.time} maxLines={1} style={{ fontSize: 18, fontWeight: '600', color: c.accent, textAlign: align, width: 'match_parent' }} />
      </FlexWidget>
      {height >= 120 && v.place ? (
        <TextWidget text={v.place} maxLines={1} truncate="END" style={{ fontSize: 11, color: c.muted, textAlign: align, width: 'match_parent' }} />
      ) : (
        <TextWidget text=" " style={{ fontSize: 2 }} />
      )}
    </Frame>
  );
}

function PrayerTimes({ c, v, height }: { c: Palette; v: WidgetView; height: number }) {
  if (v.state === 'empty') return <Empty c={c} v={v} />;
  const align = v.rtl ? 'right' : 'left';
  const roomy = height >= 130;
  const header = (
    <FlexWidget style={{ flexDirection: 'column', flex: 1 }}>
      {roomy ? <TextWidget text={v.heading} maxLines={1} style={{ fontSize: 12, color: c.muted, textAlign: align, width: 'match_parent' }} /> : null}
      <TextWidget
        text={`${v.name} · ${v.time}`}
        maxLines={1}
        truncate="END"
        style={{ fontSize: 20, fontWeight: '700', color: c.text, textAlign: align, width: 'match_parent' }}
      />
    </FlexWidget>
  );
  const place = v.place ? (
    <TextWidget text={v.place} maxLines={1} truncate="END" style={{ fontSize: 11, color: c.muted, marginHorizontal: 8 }} />
  ) : null;
  return (
    <Frame c={c} v={v} padding={14}>
      <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', width: 'match_parent' }}>
        {v.rtl ? place : header}
        {v.rtl ? header : place}
      </FlexWidget>
      <FlexWidget style={{ flexDirection: 'row', width: 'match_parent', marginTop: 8 }}>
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

/** The widget named `name`, light and dark, from the snapshot at `now`. */
export function renderGlanceWidget(
  name: WidgetName | string,
  data: WidgetData | null,
  now: number,
  info: { width: number; height: number },
) {
  const v = widgetView(data, now);
  const Body = name === 'PrayerTimes' ? PrayerTimes : NextPrayer;
  return {
    light: <Body c={LIGHT} v={v} height={info.height} />,
    dark: <Body c={DARK} v={v} height={info.height} />,
  };
}
