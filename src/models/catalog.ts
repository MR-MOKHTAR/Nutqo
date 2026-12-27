import type { Model } from 'tinyasr';

import catalog from './catalog.json';

const NAMES: Record<string, string> = {
  fa: 'فارسی',
  ar: 'عربی',
};

export type CatalogModel = Model & { name: string };

/** Every model the app offers. To add one, list it in catalog.json and name it above. */
export const MODELS: CatalogModel[] = catalog.models.map((m) => ({ ...m, name: NAMES[m.id] }));

export function modelById(id: string): CatalogModel {
  return MODELS.find((m) => m.id === id) ?? MODELS[0];
}

/** What a download brings over the network. */
export function downloadSize(model: Model): number {
  return model.sources[0].size;
}
