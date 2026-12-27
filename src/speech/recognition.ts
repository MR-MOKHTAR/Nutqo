import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { PermissionsAndroid } from 'react-native';
import TinyAsr, { type ErrorCode } from 'tinyasr';

import { join } from './transcript';

import { modelById } from '@/models/catalog';
import { settings } from '@/settings';
import { errorCode } from '@/utils/errors';
import { createStore } from '@/utils/store';

export type RecognitionState = {
  mode: 'idle' | 'starting' | 'live' | 'finishing' | 'file';
  /** Final text of earlier recordings, and of the one that runs. */
  before: string;
  text: string;
  /** Words that may still change. */
  partial: string;
  startedAt: number;
  file: { name: string; position: number; duration: number } | null;
  error: ErrorCode | 'permission' | 'permission-blocked' | null;
};

const IDLE = { mode: 'idle', partial: '', startedAt: 0, file: null } as const;

export const recognition = createStore<RecognitionState>({ ...IDLE, before: settings.get().text, text: '', error: null });

/** The last loudness values of the microphone, from 0 to 1; apart from the rest because they change all the time. */
export const microphone = createStore<{ levels: number[] }>({ levels: [] });

/** As many as the widest screen shows. */
const KEPT_LEVELS = 128;

/** Everything recognized so far, as it is copied and shared. */
export function fullText(s: RecognitionState): string {
  return join(s.before, s.text);
}

/** Called once, when the app opens. */
export function startRecognition() {
  if (settings.get().text) settings.set({ text: '' });
  TinyAsr.addListener('onLive', (e) => {
    const s = recognition.get();
    if (e.started && s.mode === 'starting') recognition.set({ mode: 'live', startedAt: Date.now() });
    if (e.append === undefined) return;
    recognition.set({ text: (e.replace ?? s.text) + e.append, partial: e.partial ?? s.partial });
  });
  TinyAsr.addListener('onLevels', ({ levels }) => microphone.set({ levels: [...microphone.get().levels, ...levels].slice(-KEPT_LEVELS) }));
  TinyAsr.addListener('onFile', ({ append, position, duration }) => {
    const s = recognition.get();
    if (s.file) recognition.set({ text: s.text + append, file: { ...s.file, position, duration } });
  });
}

/** Runs one recognition from start to end; its text stays whatever ends it. */
async function run(start: Partial<RecognitionState>, work: () => Promise<void>) {
  recognition.set({ ...IDLE, error: null, before: fullText(recognition.get()), text: '', ...start });
  void activateKeepAwakeAsync('recognition').catch(() => {});
  let error: RecognitionState['error'] = null;
  try {
    await work();
  } catch (e) {
    const code = errorCode(e);
    if (code !== 'cancelled') error = code;
  } finally {
    void deactivateKeepAwake('recognition').catch(() => {});
    const s = recognition.get();
    // after an error, words that were not final yet are better than none
    recognition.set({ ...IDLE, text: error && s.partial ? `${s.text} ${s.partial}` : s.text, error });
    microphone.set({ levels: [] });
  }
}

export async function startLive(modelId: string, lang: string) {
  if (recognition.get().mode !== 'idle') return;
  const { RECORD_AUDIO } = PermissionsAndroid.PERMISSIONS;
  const answer = await PermissionsAndroid.request(RECORD_AUDIO);
  if (answer !== PermissionsAndroid.RESULTS.GRANTED) {
    recognition.set({ error: answer === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN ? 'permission-blocked' : 'permission' });
    return;
  }
  if (recognition.get().mode !== 'idle') return;
  await run({ mode: 'starting' }, () => TinyAsr.live(modelById(modelId), lang));
}

export async function transcribeFile(modelId: string, lang: string, uri: string, name: string) {
  if (recognition.get().mode !== 'idle') return;
  await run({ mode: 'file', file: { name, position: 0, duration: 0 } }, () => TinyAsr.transcribeFile(modelById(modelId), lang, uri));
}

export function stopRecognition() {
  if (recognition.get().mode === 'live') recognition.set({ mode: 'finishing' });
  TinyAsr.stop();
}

/** Clears the text and gives it back, for undoing. */
export function clearText(): string {
  const text = fullText(recognition.get());
  recognition.set({ before: '', text: '', partial: '', error: null });
  return text;
}

export function restoreText(text: string) {
  const s = recognition.get();
  recognition.set({ before: join(text, s.before) });
}

export function dismissError() {
  recognition.set({ error: null });
}
