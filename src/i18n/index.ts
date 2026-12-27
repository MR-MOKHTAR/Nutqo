import { ar } from './ar';
import { en, type Strings } from './en';
import { fa } from './fa';
import names from './language-names.json';

import { settings, type AppLanguage } from '@/settings';

/** The language of this run of the app; changing it reloads the app. */
export const language: AppLanguage = settings.get().language ?? 'en';

const TABLES: Record<AppLanguage, Strings> = { fa, ar, en };

export const strings = TABLES[language];

/** The name of a language the engine knows, in the app's language. */
export function languageName(code: string): string {
  return (names[language] as Record<string, string>)[code] ?? code;
}

/** Its names in every language of the app, to search in. */
export function languageNames(code: string): string[] {
  return Object.values(names).map((table) => (table as Record<string, string>)[code] ?? code);
}

/** Puts names in a row, with the comma of the app's language. */
export function list(items: string[]): string {
  return items.join(language === 'en' ? ', ' : '، ');
}
