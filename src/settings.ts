import { reloadAppAsync, requireNativeModule } from 'expo';
import { File, Paths } from 'expo-file-system';

import type { Release } from '@/updates/release';

export type AppLanguage = 'fa' | 'ar' | 'en';

type Settings = {
  /** Null until the user has chosen, on the first start. */
  language: AppLanguage | null;
  model: string | null;
  /** The language chosen for each model that has several. */
  langs: Record<string, string>;
  /** Downloads that a change of language broke off, to go on with after it. */
  resume: string[];
  /** The conversation on screen, to come back to. */
  conversation: number | null;
  /** A newer version of the app, when one was last looked for, and the version whose notice was closed. */
  update: { release: Release | null; checked: number; dismissed: string | null };
};

const LayoutDirection = requireNativeModule<{ set(rtl: boolean): Promise<void> }>('LayoutDirection');

const DEFAULTS: Settings = { language: null, model: null, langs: {}, resume: [], conversation: null, update: { release: null, checked: 0, dismissed: null } };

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

/** Changes the language of the app, and reloads it: texts and layout are fixed for a run. */
export async function setAppLanguage(language: AppLanguage, resume: string[] = []) {
  settings.set({ language, resume });
  await LayoutDirection.set(language !== 'en');
  await reloadAppAsync();
}
