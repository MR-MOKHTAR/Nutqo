import { I18nManager, Text } from 'react-native';

import { ICON_FONT, useColors, type ColorName } from '@/theme';

/** Code points in the Material Symbols font. */
const ICONS = {
  add: '\ue145',
  audio: '\ueb82',
  check: '\ue668',
  close: '\ue5cd',
  copy: '\ue14d',
  delete: '\ue92e',
  download: '\uf090',
  forward: I18nManager.isRTL ? '\ue5cb' : '\ue5cc',
  external: '\ue89e',
  info: '\ue88e',
  menu: '\ue5d2',
  mic: '\ue31d',
  more: '\ue5d4',
  new: '\uf88d',
  open: '\ue5cf',
  pause: '\ue034',
  rename: '\uf097',
  search: '\ue8b6',
  send: '\ue5d8',
  settings: '\ue8b8',
  share: '\ue80d',
} as const;

export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 24, color = 'ink' }: { name: IconName; size?: number; color?: ColorName }) {
  const colors = useColors();
  return (
    <Text
      allowFontScaling={false}
      importantForAccessibility="no"
      style={{ fontFamily: ICON_FONT, fontSize: size, lineHeight: size, width: size, height: size, textAlign: 'center', color: colors[color] }}>
      {ICONS[name]}
    </Text>
  );
}
