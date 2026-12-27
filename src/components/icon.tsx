import { Text } from 'react-native';

import { ICON_FONT, useTheme, type Theme } from '@/theme';

/** Code points in the Material Symbols font. */
const ICONS = {
  mic: '\ue31d',
  stop: '\ue047',
  file: '\ueb82',
  copy: '\ue14d',
  share: '\ue80d',
  delete: '\ue92e',
  download: '\uf090',
  pause: '\ue034',
  language: '\ue8e2',
  close: '\ue5cd',
  check: '\ue668',
} as const;

export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 24, color = 'text' }: { name: IconName; size?: number; color?: keyof Theme }) {
  const theme = useTheme();
  return (
    <Text
      allowFontScaling={false}
      importantForAccessibility="no"
      style={{ fontFamily: ICON_FONT, fontSize: size, lineHeight: size, width: size, height: size, textAlign: 'center', color: theme[color] }}>
      {ICONS[name]}
    </Text>
  );
}
