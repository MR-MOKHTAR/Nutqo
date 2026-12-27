import { Pressable, View } from 'react-native';

import { Text } from '@/components/text';
import { MODELS } from '@/models/catalog';
import { models, selectModel } from '@/models/models';
import { useTheme } from '@/theme';
import { useStore } from '@/utils/store';

export function LanguagePicker({ disabled }: { disabled: boolean }) {
  const theme = useTheme();
  const { selected } = useStore(models);
  return (
    <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', padding: 4, borderRadius: 16, backgroundColor: theme.sunken, opacity: disabled ? 0.6 : 1 }}>
      {MODELS.map((m) => {
        const on = m.id === selected;
        return (
          <Pressable
            key={m.id}
            accessibilityRole="radio"
            accessibilityState={{ checked: on, disabled }}
            disabled={disabled}
            onPress={() => selectModel(m.id)}
            style={{ flex: 1, minHeight: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? theme.surface : 'transparent' }}>
            <Text kind="label" color={on ? 'text' : 'muted'}>
              {m.name}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
