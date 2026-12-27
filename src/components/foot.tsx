import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useColors } from '@/theme';

/**
 * The ground under the phone's own buttons. It has the console's color on every screen, so that
 * the buttons can stay white and are always seen.
 */
export function Foot() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  return <View style={{ height: insets.bottom, backgroundColor: colors.console }} />;
}
