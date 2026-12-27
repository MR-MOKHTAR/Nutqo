import { View } from 'react-native';

import { Button, IconButton } from './button';
import { Text } from './text';

import { strings } from '@/i18n';
import { MAX_WIDTH, radius, spacing, useColors } from '@/theme';

type Props = {
  message: string;
  /** `news` is something good to know, and not something that went wrong. */
  tone?: 'warning' | 'news';
  action?: { label: string; onPress: () => void };
  onClose: () => void;
};

/** A message above the bar at the bottom. */
export function Banner({ message, tone = 'warning', action, onClose }: Props) {
  const colors = useColors();
  const [fill, ink] = tone === 'warning' ? (['warning', 'onWarning'] as const) : (['accentSoft', 'ink'] as const);
  return (
    <View accessibilityLiveRegion="polite" style={{ width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', paddingHorizontal: spacing.lg, paddingBottom: spacing.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingStart: spacing.lg, paddingVertical: spacing.xs, borderRadius: radius.md, backgroundColor: colors[fill] }}>
        <View style={{ flex: 1, paddingVertical: spacing.sm }}>
          <Text color={ink}>{message}</Text>
          {action && (
            <View style={{ alignSelf: 'flex-start', marginStart: -spacing.lg }}>
              <Button kind="plain" label={action.label} onPress={action.onPress} />
            </View>
          )}
        </View>
        <IconButton icon="close" label={strings.close} color={ink} onPress={onClose} />
      </View>
    </View>
  );
}
