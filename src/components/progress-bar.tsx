import { View } from 'react-native';

import { useTheme } from '@/theme';

export function ProgressBar({ share, label }: { share: number; label: string }) {
  const theme = useTheme();
  const percent = Math.round(Math.min(1, Math.max(0, share)) * 100);
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: percent }}
      style={{ height: 8, borderRadius: 4, overflow: 'hidden', backgroundColor: theme.sunken }}>
      <View style={{ height: 8, width: `${percent}%`, borderRadius: 4, backgroundColor: theme.accent }} />
    </View>
  );
}
