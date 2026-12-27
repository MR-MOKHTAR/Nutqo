import { useColorScheme } from 'react-native';

/**
 * The text lies on paper; the controls sit in a console of deep teal, like the desk of a studio.
 * Red is kept for recording alone.
 */
const light = {
  paper: '#F6F9F8',
  card: '#FFFFFF',
  ink: '#0E2420',
  muted: '#546863',
  line: '#D9E4E0',
  accent: '#0B6B5B',
  onAccent: '#FFFFFF',
  accentSoft: '#DCEFE9',
  warning: '#FCE9E2',
  onWarning: '#7C2414',
  console: '#0B3E36',
  consoleRaised: '#17554A',
  consoleInk: '#F1FBF8',
  consoleMuted: '#9DC7BD',
  consoleAccent: '#74D9C3',
  onConsoleAccent: '#05261F',
  record: '#EE4B36',
  scrim: 'rgba(5, 28, 24, 0.55)',
};

const dark: typeof light = {
  paper: '#0A1D1A',
  card: '#122B27',
  ink: '#E9F4F1',
  muted: '#95B0A9',
  line: '#21403A',
  accent: '#74D9C3',
  onAccent: '#05261F',
  accentSoft: '#17433B',
  warning: '#43231B',
  onWarning: '#FFC8BA',
  console: '#113D36',
  consoleRaised: '#1C564C',
  consoleInk: '#F1FBF8',
  consoleMuted: '#9DC7BD',
  consoleAccent: '#74D9C3',
  onConsoleAccent: '#05261F',
  record: '#FF5C46',
  scrim: 'rgba(0, 0, 0, 0.6)',
};

export type Colors = typeof light;
export type ColorName = keyof Colors;

export function useColors(): Colors {
  return useColorScheme() === 'dark' ? dark : light;
}

/** The first screen is all console, whatever the phone's theme. */
export const consoleColor = light.console;
