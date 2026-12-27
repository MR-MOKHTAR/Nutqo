import { useState } from 'react';
import { View } from 'react-native';

import { Text } from '@/components/text';
import { strings } from '@/i18n';
import { microphone } from '@/speech/recognition';
import { spacing, useColors } from '@/theme';
import { useStore } from '@/utils/store';

const BAR = 3;
const PITCH = 7;
const HEIGHT = 56;

/** As many bars as fit, measured from the width there is. */
function useBars() {
  const [width, setWidth] = useState(0);
  return { count: Math.floor((width + PITCH - BAR) / PITCH), onLayout: (e: { nativeEvent: { layout: { width: number } } }) => setWidth(e.nativeEvent.layout.width) };
}

/** The loudness of the last seconds, the newest at the end; a row of dots while nothing is recorded. */
export function LiveMeter() {
  const colors = useColors();
  const { count, onLayout } = useBars();
  const { levels } = useStore(microphone);
  const shown = levels.slice(-count);
  return (
    <View onLayout={onLayout} importantForAccessibility="no-hide-descendants" style={{ height: HEIGHT, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      {Array.from({ length: count }, (_, i) => {
        const level = shown[i - (count - shown.length)];
        const on = level !== undefined;
        return <View key={i} style={{ width: BAR, height: on ? Math.max(BAR, level * HEIGHT) : BAR, borderRadius: BAR / 2, backgroundColor: on ? colors.consoleInk : colors.consoleMuted, opacity: on ? 1 : 0.5 }} />;
      })}
    </View>
  );
}

/** How far into a file the text has come, on the same row of bars. */
export function FileMeter({ name, share }: { name: string; share: number }) {
  const colors = useColors();
  const { count, onLayout } = useBars();
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`${strings.studio.fileProgress}: ${name}`}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(share * 100) }}
      style={{ gap: spacing.sm }}>
      <Text kind="small" color="consoleMuted" numberOfLines={1} ellipsizeMode="middle" style={{ textAlign: 'center' }}>
        {name}
      </Text>
      <View onLayout={onLayout} style={{ height: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        {Array.from({ length: count }, (_, i) => {
          const done = (i + 0.5) / count <= share;
          return <View key={i} style={{ width: BAR, height: done ? 20 : 8, borderRadius: BAR / 2, backgroundColor: done ? colors.consoleInk : colors.consoleMuted, opacity: done ? 1 : 0.5 }} />;
        })}
      </View>
    </View>
  );
}
