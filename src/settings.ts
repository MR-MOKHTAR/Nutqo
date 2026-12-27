import { reloadAppAsync } from 'expo';
import { File, Paths } from 'expo-file-system';
import { I18nManager } from 'react-native';

export type AppLanguage = 'fa' | 'ar' | 'en';

type Settings = {
  /** Null until the user has chosen, on the first start. */
  language: AppLanguage | null;
  model: string | null;
  /** The language chosen for each model that has several. */
  langs: Record<string, string>;
  /** Downloads that a change of language broke off, to go on with after it. */
  resume: string[];
  /** Text that was on screen at a change of language, to show again after it. */
  text: string;
};

const DEFAULTS: Settings = { language: null, model: null, langs: {}, resume: [], text: '' };

const file = new File(Paths.document, 'settings.json');

function read(): Settings {
  try {
    if (file.exists) return { ...DEFAULTS, ...JSON.parse(file.textSync()) };
  } catch {
    // a damaged file is no reason not to start
  }
  return DEFAULTS;
}

let current = read();

export const settings = {
  get: () => current,
  set(change: Partial<Settings>) {
    current = { ...current, ...change };
    file.writeSync(JSON.stringify(current));
  },
};

/** Changes the language of the app. The layout can only turn around in a fresh start, so it reloads. */
export async function setAppLanguage(language: AppLanguage, keep: Partial<Pick<Settings, 'resume' | 'text'>> = {}) {
  settings.set({ ...keep, language });
  const rtl = language !== 'en';
  I18nManager.allowRTL(rtl);
  I18nManager.forceRTL(rtl);
  await reloadAppAsync();
}
