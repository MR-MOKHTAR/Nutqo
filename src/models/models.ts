import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { AppState } from 'react-native';
import TinyAsr, { type DownloadEvent, type ErrorCode } from 'tinyasr';

import { downloadSize, modelById, MODELS } from './catalog';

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

type State = { models: Record<string, ModelState>; selected: string };

export const models = createStore<State>({
  selected: MODELS[0].id,
  models: Object.fromEntries(
    MODELS.map((m) => [m.id, { status: 'unknown', phase: 'downloading', bytes: 0, total: downloadSize(m), error: null } satisfies ModelState])
  ),
});

function change(id: string, part: Partial<ModelState>) {
  const all = models.get().models;
  models.set({ models: { ...all, [id]: { ...all[id], ...part } } });
}

export function selectModel(id: string) {
  models.set({ selected: id });
}

async function refresh(id: string) {
  const [s] = await TinyAsr.getStatus([modelById(id)]);
  change(id, { status: s.installed ? 'installed' : 'absent', bytes: s.partialBytes });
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
  await Promise.all(MODELS.map((m) => refresh(m.id)));
  const { models: all, selected } = models.get();
  if (all[selected].status !== 'installed') {
    const ready = MODELS.find((m) => all[m.id].status === 'installed');
    if (ready) selectModel(ready.id);
  }
}

export async function downloadModel(id: string) {
  if (models.get().models[id].status !== 'absent') return;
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
