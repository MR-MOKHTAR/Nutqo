import { Pressable, type PressableProps } from 'react-native';

import { Icon, type IconName } from './icon';
import { Text } from './text';

import { useTheme, type Theme } from '@/theme';

const KINDS: Record<'filled' | 'soft' | 'plain', { fill: keyof Theme | null; ink: keyof Theme }> = {
  filled: { fill: 'accent', ink: 'onAccent' },
  soft: { fill: 'soft', ink: 'onSoft' },
  plain: { fill: null, ink: 'accent' },
};

type Props = Omit<PressableProps, 'children' | 'style'> & { label: string; icon?: IconName; kind?: keyof typeof KINDS };

export function Button({ label, icon, kind = 'soft', disabled, ...props }: Props) {
  const theme = useTheme();
  const { fill, ink } = KINDS[kind];
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      android_ripple={{ color: theme.line }}
      {...props}
      style={{
        minHeight: 48,
        paddingHorizontal: 16,
        borderRadius: 14,
        overflow: 'hidden',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        opacity: disabled ? 0.45 : 1,
        backgroundColor: fill ? theme[fill] : 'transparent',
      }}>
      {icon && <Icon name={icon} size={20} color={ink} />}
      <Text kind="label" color={ink}>
        {label}
      </Text>
    </Pressable>
  );
}

/** A button that is only an icon; `label` is what a screen reader says. */
export function IconButton({ icon, label, disabled, ...props }: Omit<Props, 'kind' | 'icon'> & { icon: IconName }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      android_ripple={{ color: theme.line, borderless: true, radius: 24 }}
      {...props}
      style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.45 : 1 }}>
      <Icon name={icon} />
    </Pressable>
  );
}
