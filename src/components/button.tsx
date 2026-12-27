import { Pressable, type PressableProps } from 'react-native';

import { Icon, type IconName } from './icon';
import { Text } from './text';

import { radius, spacing, TOUCH, useColors, type ColorName } from '@/theme';

const KINDS = {
  filled: { fill: 'accent', ink: 'onAccent' },
  soft: { fill: 'accentSoft', ink: 'accent' },
  plain: { fill: null, ink: 'accent' },
} as const;

type Props = Omit<PressableProps, 'children' | 'style'> & { label: string };

export function Button({ label, kind = 'soft', ...props }: Props & { kind?: keyof typeof KINDS }) {
  const colors = useColors();
  const { fill, ink } = KINDS[kind];
  return (
    <Pressable
      accessibilityRole="button"
      android_ripple={{ color: colors.line }}
      {...props}
      style={{
        minHeight: TOUCH,
        paddingHorizontal: spacing.lg,
        borderRadius: radius.md,
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: fill ? colors[fill] : 'transparent',
      }}>
      <Text kind="heading" color={ink} style={{ textAlign: 'center' }}>
        {label}
      </Text>
    </Pressable>
  );
}

type IconButtonProps = Props & { icon: IconName; color?: ColorName; fill?: ColorName; size?: number };

/** A button that is only an icon; `label` is what a screen reader says. */
export function IconButton({ icon, label, color = 'ink', fill, size = TOUCH, disabled, ...props }: IconButtonProps) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      hitSlop={(TOUCH - size) / 2}
      android_ripple={{ color: colors.line, borderless: true, radius: size / 2 }}
      {...props}
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: disabled ? 0.4 : 1,
        backgroundColor: fill ? colors[fill] : 'transparent',
      }}>
      <Icon name={icon} color={color} />
    </Pressable>
  );
}
