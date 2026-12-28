/**
 * A month grid laid out as weeks: rows of seven equal cells (see
 * lib/calendarGrid.ts for why a wrapping row of 14.28% cells broke).
 *
 * Children are the cells in order, leading blanks included; give each cell
 * `flex: 1` (plus its own height or aspectRatio). Rows follow the layout
 * direction, so in Urdu the week reads right to left as before.
 */

import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { weeks } from '@/lib/calendarGrid';

export function WeekRows({ children, rowStyle }: { children: React.ReactNode; rowStyle?: StyleProp<ViewStyle> }) {
  const cells = React.Children.toArray(children);
  return (
    <>
      {weeks(cells).map((week, r) => (
        <View key={`week${r}`} style={[s.row, rowStyle]}>
          {week.map((cell, i) => cell ?? <View key={`pad${i}`} style={s.pad} />)}
        </View>
      ))}
    </>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row' },
  pad: { flex: 1 },
});
