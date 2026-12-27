import type { Model } from 'tinyasr';

import catalog from './catalog.json';

import { language, languageName, languageNames, list, strings } from '@/i18n';
import { digits } from '@/utils/format';

/** Every model the app offers. scripts/make-catalog.py writes the list. */
export const MODELS: Model[] = catalog.models;

/** What to offer first, by the language of the app. */
const FIRST = { fa: ['fa', 'ar', 'en-fa'], ar: ['ar', 'en-fa', 'fa'], en: ['en-es-it-pt', 'ar', 'fa'] };
export const SUGGESTED = FIRST[language].map(modelById);

export function modelById(id: string): Model {
  const model = MODELS.find((m) => m.id === id);
  if (!model) throw new Error(`no model ${id}`);
  return model;
}

/** What a download brings over the network. */
export function downloadSize(model: Model): number {
  return model.sources[0].size;
}

export function sizeText(bytes: number): string {
  return strings.models.size(digits(Math.round(bytes / 1e6), language));
}

const isDialect = (lang: string) => lang.startsWith('ar-');

export function hasDialects(model: Model): boolean {
  return model.langs.some(isDialect);
}

/** Its languages, without the dialects and scripts of one that is there already. */
export function modelName(model: Model): string {
  const own = model.langs.filter((l) => !/[-_]/.test(l) || !model.langs.includes(l.split(/[-_]/)[0]));
  return list(own.map(languageName));
}

/** What sets it apart, below its name. */
export function modelDetail(model: Model, bytes: number): string {
  const size = sizeText(bytes);
  if (!hasDialects(model)) return size;
  return list([size, strings.models.dialects(digits(model.langs.filter(isDialect).length, language))]);
}

/** A language of a model, as one says it by itself. */
export function speechName(lang: string): string {
  return isDialect(lang) ? strings.models.dialectOf(languageName('ar'), languageName(lang)) : languageName(lang);
}

/** The same, next to the other languages of its model. */
export function optionName(model: Model, lang: string): string {
  return lang === 'ar' && hasDialects(model) ? strings.models.standardArabic : languageName(lang);
}

/** The language a model listens in until the user picks another. */
export function defaultLang(model: Model): string {
  if (model.langs.includes(language)) return language;
  const first = model.id.split('-')[0];
  return model.langs.find((l) => l === first) ?? model.langs.find((l) => l.startsWith(first)) ?? model.langs[0];
}

const plain = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}|\u200c/gu, '').replace(/ي/g, 'ی').replace(/ك/g, 'ک').trim();

const HAYSTACK = new Map(MODELS.map((m) => [m.id, plain(m.langs.flatMap(languageNames).join('\n'))]));

/** Finds models by a language's Persian, Arabic or English name. */
export function searchModels(words: string): Model[] {
  const wanted = plain(words);
  return wanted ? MODELS.filter((m) => HAYSTACK.get(m.id)!.includes(wanted)) : MODELS;
}
