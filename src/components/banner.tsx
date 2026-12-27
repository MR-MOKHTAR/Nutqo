import { View } from 'react-native';

import { Button, IconButton } from './button';
import { Text } from './text';

import { strings } from '@/i18n';
import { radius, spacing, useColors } from '@/theme';

type Props = {
  message: string;
  kind?: 'warning' | 'info';
  action?: { label: string; onPress: () => void };
  onClose: () => void;
};

/** One line of news above the console: what went wrong, or what can be undone. */
export function Banner({ message, kind = 'warning', action, onClose }: Props) {
  const colors = useColors();
  const warning = kind === 'warning';
  return (
    <View
      accessibilityLiveRegion="polite"
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        paddingStart: spacing.lg,
        paddingVertical: spacing.xs,
        borderRadius: radius.md,
        backgroundColor: warning ? colors.warning : colors.accentSoft,
      }}>
      <View style={{ flex: 1, paddingVertical: spacing.sm }}>
        <Text color={warning ? 'onWarning' : 'ink'}>{message}</Text>
        {action && warning && (
          <View style={{ alignSelf: 'flex-start', marginStart: -spacing.lg }}>
            <Button kind="plain" label={action.label} onPress={action.onPress} />
          </View>
        )}
      </View>
      {action && !warning && <Button kind="plain" label={action.label} onPress={action.onPress} />}
      <IconButton icon="close" label={strings.close} color={warning ? 'onWarning' : 'muted'} onPress={onClose} />
    </View>
  );
}
