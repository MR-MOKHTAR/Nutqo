import { Text as RNText, type TextProps } from 'react-native';

import { FONT, type, useColors, type ColorName } from '@/theme';

export function Text({ kind = 'body', color = 'ink', style, ...props }: TextProps & { kind?: keyof typeof type; color?: ColorName }) {
  const colors = useColors();
  return <RNText {...props} style={[{ fontFamily: FONT, color: colors[color] }, type[kind], style]} />;
}
