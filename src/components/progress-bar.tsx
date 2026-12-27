import { View } from 'react-native';

import { useColors } from '@/theme';

export function ProgressBar({ share, label }: { share: number; label: string }) {
  const colors = useColors();
  const percent = Math.round(Math.min(1, Math.max(0, share)) * 100);
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: percent }}
      style={{ height: 4, borderRadius: 2, overflow: 'hidden', backgroundColor: colors.line }}>
      <View style={{ height: 4, width: `${percent}%`, borderRadius: 2, backgroundColor: colors.accent }} />
    </View>
  );
}
