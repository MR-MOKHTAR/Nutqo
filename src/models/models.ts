import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import TinyAsr, { type DownloadEvent, type ErrorCode, type Model } from 'tinyasr';

import { defaultLang, downloadSize, modelById, MODELS } from './catalog';

import { language } from '@/i18n';
import { settings } from '@/settings';
import { errorCode } from '@/utils/errors';
import { createStore } from '@/utils/store';

export type ModelState = {
  /** `unknown` only until the phone's storage has been read. */
  status: 'unknown' | 'absent' | 'downloading' | 'pausing' | 'installed';
  phase: DownloadEvent['phase'];
  /** Downloaded so far; stays above 0 while a download is paused or broken off. */
  bytes: number;
  total: number;
  error: ErrorCode | null;
};

type State = {
  models: Record<string, ModelState>;
  /** An installed model, or null while there is none. */
  selected: string | null;
  /** The language picked for a model that has several. */
  langs: Record<string, string>;
};

export const models = createStore<State>({
  selected: null,
  langs: settings.get().langs,
  models: Object.fromEntries(
    MODELS.map((m) => [m.id, { status: 'unknown', phase: 'downloading', bytes: 0, total: downloadSize(m), error: null } satisfies ModelState])
  ),
});

function change(id: string, part: Partial<ModelState>) {
  const all = models.get().models;
  models.set({ models: { ...all, [id]: { ...all[id], ...part } } });
}

/** The state of one model; a screen that uses it is drawn again only when that model changes. */
export function useModel(id: string): ModelState {
  return useSyncExternalStore(models.subscribe, () => models.get().models[id]);
}

export function selectModel(id: string) {
  models.set({ selected: id });
  settings.set({ model: id });
}

export function selectLang(id: string, lang: string) {
  const langs = { ...models.get().langs, [id]: lang };
  models.set({ langs });
  settings.set({ langs });
}

export function langOf(model: Model, langs: State['langs']): string {
  const lang = langs[model.id];
  return model.langs.includes(lang) ? lang : defaultLang(model);
}

/** Keeps the selection on a model that is there. */
function settleSelection() {
  const { models: all, selected } = models.get();
  const there = (id: string | null) => id !== null && all[id]?.status === 'installed';
  if (there(selected)) return;
  const saved = settings.get().model;
  const ready = MODELS.filter((m) => there(m.id));
  const next = there(saved) ? saved : ((ready.find((m) => m.langs.includes(language)) ?? ready[0])?.id ?? null);
  models.set({ selected: next });
}

async function refresh(id: string) {
  const [s] = await TinyAsr.getStatus([modelById(id)]);
  change(id, { status: s.installed ? 'installed' : 'absent', bytes: s.partialBytes });
  settleSelection();
}

/** Reads what is on the phone and starts to follow downloads. Called once, when the app opens. */
export async function startModels() {
  TinyAsr.addListener('onDownload', ({ id, phase, bytes, total }) => {
    if (models.get().models[id]?.status === 'downloading') change(id, { phase, bytes, total });
  });
  // the connection is often back when the user is
  AppState.addEventListener('change', (state) => {
    if (state !== 'active') return;
    for (const m of MODELS) if (models.get().models[m.id].error === 'network') void downloadModel(m.id);
  });
  const found = await TinyAsr.getStatus(MODELS);
  const all = { ...models.get().models };
  for (const f of found) all[f.id] = { ...all[f.id], status: f.installed ? 'installed' : 'absent', bytes: f.partialBytes };
  models.set({ models: all });
  settleSelection();
  const { resume } = settings.get();
  if (resume.length > 0) {
    settings.set({ resume: [] });
    for (const id of resume) void downloadModel(id);
  }
}

/** Downloads that run now. */
export function runningDownloads(): string[] {
  const { models: all } = models.get();
  return MODELS.map((m) => m.id).filter((id) => all[id].status === 'downloading');
}

export async function downloadModel(id: string) {
  if (models.get().models[id]?.status !== 'absent') return;
  change(id, { status: 'downloading', phase: 'downloading', error: null });
  const awake = `download-${id}`;
  void activateKeepAwakeAsync(awake).catch(() => {});
  try {
    await TinyAsr.download(modelById(id));
  } catch (e) {
    const code = errorCode(e);
    if (code !== 'cancelled') change(id, { error: code });
  } finally {
    void deactivateKeepAwake(awake).catch(() => {});
    await refresh(id);
  }
}

export function pauseDownload(id: string) {
  if (models.get().models[id].status !== 'downloading') return;
  change(id, { status: 'pausing' });
  TinyAsr.pauseDownload(id);
}

/** Deletes an installed model, or what an unfinished download has left. */
export async function removeModel(id: string) {
  change(id, { error: null });
  try {
    await TinyAsr.remove(modelById(id));
  } catch (e) {
    change(id, { error: errorCode(e) });
  }
  await refresh(id);
}
