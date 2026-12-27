import { Text as RNText, type TextProps } from 'react-native';

import { FONT, useTheme, type Theme } from '@/theme';

const KINDS = {
  title: { fontSize: 20, lineHeight: 34, fontWeight: '700' },
  body: { fontSize: 16, lineHeight: 28, fontWeight: '400' },
  label: { fontSize: 16, lineHeight: 26, fontWeight: '700' },
  small: { fontSize: 14, lineHeight: 24, fontWeight: '400' },
} as const;

export function Text({ kind = 'body', color = 'text', style, ...props }: TextProps & { kind?: keyof typeof KINDS; color?: keyof Theme }) {
  const theme = useTheme();
  return <RNText {...props} style={[{ fontFamily: FONT, color: theme[color] }, KINDS[kind], style]} />;
}
