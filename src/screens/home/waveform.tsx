import { useState } from 'react';
import { View } from 'react-native';

import { strings } from '@/i18n';
import { FILE_SLOTS, sound } from '@/speech/recognition';
import { useColors } from '@/theme';
import { useStore } from '@/utils/store';

const BAR = 3;
const PITCH = 6;
const HEIGHT = 32;

/**
 * The sound as bars. While recording: the last seconds, newest at the end. For a file: all of it, each
 * piece drawn as soon as it is read and bright as soon as it is text; a dot stands where nothing is yet.
 */
export function Waveform({ file }: { file: { position: number; duration: number } | null }) {
  const colors = useColors();
  const [width, setWidth] = useState(0);
  const { levels, file: whole } = useStore(sound);
  const count = Math.max(0, Math.floor((width + PITCH - BAR) / PITCH));
  const share = file && file.duration > 0 ? file.position / file.duration : 0;
  const recent = levels.slice(-count);

  const bar = (i: number): { level: number; bright: boolean } => {
    if (!file) {
      const level = recent[i - (count - recent.length)];
      return { level: level ?? 0, bright: level !== undefined };
    }
    return { level: loudest(whole, i, count), bright: (i + 0.5) / count <= share };
  };
  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      accessible={file !== null}
      accessibilityRole={file ? 'progressbar' : undefined}
      accessibilityLabel={file ? strings.studio.fileProgress : undefined}
      accessibilityValue={file ? { min: 0, max: 100, now: Math.round(share * 100) } : undefined}
      importantForAccessibility={file ? 'yes' : 'no-hide-descendants'}
      style={{ flex: 1, height: HEIGHT, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      {Array.from({ length: count }, (_, i) => {
        const { level, bright } = bar(i);
        return <View key={i} style={{ width: BAR, height: Math.max(BAR, level * HEIGHT), borderRadius: BAR / 2, backgroundColor: bright ? colors.consoleInk : colors.consoleMuted, opacity: bright ? 1 : 0.55 }} />;
      })}
    </View>
  );
}

/** Of the pieces of a file that fall on bar `i`. */
function loudest(pieces: number[], i: number, count: number): number {
  const from = Math.floor((i * FILE_SLOTS) / count);
  const to = Math.max(from + 1, Math.floor(((i + 1) * FILE_SLOTS) / count));
  return Math.max(0, ...pieces.slice(from, to));
}
