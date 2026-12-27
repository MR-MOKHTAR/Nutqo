import { Pressable, View } from 'react-native';

import { IconButton } from '@/components/button';
import { Icon } from '@/components/icon';
import { Text } from '@/components/text';
import { strings } from '@/i18n';
import { modelById, speechName } from '@/models/catalog';
import { langOf, models } from '@/models/models';
import { spacing, TOUCH, useColors } from '@/theme';
import { useStore } from '@/utils/store';

export function Header({ disabled, onModel, onSettings }: { disabled: boolean; onModel: () => void; onSettings: () => void }) {
  const colors = useColors();
  const { selected, langs } = useStore(models);
  const name = selected ? speechName(langOf(modelById(selected), langs)) : strings.studio.noModel;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${strings.studio.chooseModel}: ${name}`}
        disabled={disabled}
        onPress={onModel}
        android_ripple={{ color: colors.line }}
        style={{
          flexShrink: 1,
          minHeight: TOUCH,
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.sm,
          paddingStart: spacing.lg,
          paddingEnd: spacing.md,
          borderRadius: TOUCH / 2,
          overflow: 'hidden',
          borderWidth: 1,
          borderColor: colors.line,
          backgroundColor: colors.card,
          opacity: disabled ? 0.5 : 1,
        }}>
        <Text color="muted">TinyASR</Text>
        <Text kind="heading" numberOfLines={1} style={{ flexShrink: 1 }}>
          {name}
        </Text>
        <Icon name="open" size={20} color="muted" />
      </Pressable>
      <IconButton icon="settings" label={strings.studio.settings} disabled={disabled} onPress={onSettings} />
    </View>
  );
}
