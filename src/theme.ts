import { useColorScheme } from 'react-native';

const light = {
  background: '#F5F7F4',
  surface: '#FFFFFF',
  sunken: '#E8EDE8',
  text: '#13211E',
  muted: '#5B6A66',
  line: '#D5DDD8',
  accent: '#0C6B5C',
  onAccent: '#FFFFFF',
  soft: '#D9EBE5',
  onSoft: '#0A4B41',
  recording: '#B93A2B',
  warning: '#FBE9E3',
  onWarning: '#7A2115',
};

const dark: typeof light = {
  background: '#0E1614',
  surface: '#17211E',
  sunken: '#1F2B27',
  text: '#E9F0EC',
  muted: '#9DADA7',
  line: '#2B3934',
  accent: '#5FC9B3',
  onAccent: '#04231D',
  soft: '#1C3B34',
  onSoft: '#A9E5D7',
  recording: '#F0816F',
  warning: '#3D211B',
  onWarning: '#FFC9BD',
};

export type Theme = typeof light;

export function useTheme(): Theme {
  return useColorScheme() === 'dark' ? dark : light;
}

export const FONT = 'Vazirmatn';
export const ICON_FONT = 'MaterialSymbols_400Regular';
