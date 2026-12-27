import { View } from 'react-native';

import { Button, IconButton } from './button';
import { Text } from './text';

import { strings } from '@/i18n';
import { radius, spacing, useColors } from '@/theme';

type Props = {
  message: string;
  action?: { label: string; onPress: () => void };
  onClose: () => void;
};

/** What went wrong, above the bar at the bottom. */
export function Banner({ message, action, onClose }: Props) {
  const colors = useColors();
  return (
    <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', alignItems: 'center', paddingStart: spacing.lg, paddingVertical: spacing.xs, borderRadius: radius.md, backgroundColor: colors.warning }}>
      <View style={{ flex: 1, paddingVertical: spacing.sm }}>
        <Text color="onWarning">{message}</Text>
        {action && (
          <View style={{ alignSelf: 'flex-start', marginStart: -spacing.lg }}>
            <Button kind="plain" label={action.label} onPress={action.onPress} />
          </View>
        )}
      </View>
      <IconButton icon="close" label={strings.close} color="onWarning" onPress={onClose} />
    </View>
  );
}
