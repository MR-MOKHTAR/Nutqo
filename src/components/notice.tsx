import { View } from 'react-native';

import { Button, IconButton } from './button';
import { Text } from './text';

import { useTheme } from '@/theme';

/** Says what went wrong and, where there is one, offers the way out. */
export function Notice({ message, action, onAction, onClose }: { message: string; action?: string; onAction?: () => void; onClose?: () => void }) {
  const theme = useTheme();
  return (
    <View
      accessibilityLiveRegion="polite"
      style={{ flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 14, paddingStart: 16, paddingVertical: 8, backgroundColor: theme.warning }}>
      <View style={{ flex: 1, paddingEnd: onClose ? 0 : 16 }}>
        <Text kind="small" color="onWarning" selectable>
          {message}
        </Text>
        {action && (
          <View style={{ alignItems: 'flex-start' }}>
            <Button kind="plain" label={action} onPress={onAction} />
          </View>
        )}
      </View>
      {onClose && <IconButton icon="close" label="بستن پیام" onPress={onClose} />}
    </View>
  );
}
