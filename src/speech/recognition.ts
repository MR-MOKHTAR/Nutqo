import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { PermissionsAndroid } from 'react-native';
import TinyAsr, { type ErrorCode } from 'tinyasr';

import { beginPart, endPart, savePart, type PartRef } from '@/conversations/conversations';
import { modelById } from '@/models/catalog';
import { errorCode } from '@/utils/errors';
import { createStore } from '@/utils/store';

export type RecognitionState = {
  mode: 'idle' | 'starting' | 'live' | 'finishing' | 'file';
  /** The part of a conversation that is being written. */
  part: PartRef | null;
  /** Its final text so far. */
  text: string;
  /** Words that may still change. */
  partial: string;
  /** When sound began to come in, or when the work on a file began. */
  startedAt: number;
  /** Seconds recognized, and the length of the file (0: unknown). */
  file: { position: number; duration: number } | null;
  error: ErrorCode | 'permission' | 'permission-blocked' | null;
};

const IDLE: RecognitionState = { mode: 'idle', part: null, text: '', partial: '', startedAt: 0, file: null, error: null };

export const recognition = createStore<RecognitionState>(IDLE);

/**
 * Loudness from 0 to 1, for the waveform; apart from the rest because it changes all the time.
 * `levels`: the last ones, newest at the end. `file`: a whole file in FILE_SLOTS pieces, as far as it is read.
 */
export const sound = createStore<{ levels: number[]; file: number[] }>({ levels: [], file: [] });

/** As many as the widest screen shows. */
const KEPT_LEVELS = 128;
export const FILE_SLOTS = 128;
/** The seconds that each loudness value of a file stands for. */
const FILE_STEP = 0.1;
/** Levels of the running file that have come in. */
let heard = 0;

/** How often running text is saved, so that a phone that dies loses a second at most. */
const SAVE_EVERY = 1000;

const textSoFar = (s: RecognitionState) => `${s.text} ${s.partial}`.trim();

/** The length of the sound so far, and for a file how long the work on it has taken. */
function timesSoFar(s: RecognitionState) {
  const passed = s.startedAt > 0 ? (Date.now() - s.startedAt) / 1000 : 0;
  return s.file ? { seconds: s.file.position, took: passed } : { seconds: passed, took: 0 };
}

/** Called once, when the app opens. */
export function startRecognition() {
  TinyAsr.addListener('onLive', (e) => {
    const s = recognition.get();
    if (e.started && s.mode === 'starting') recognition.set({ mode: 'live', startedAt: Date.now() });
    if (e.append === undefined) return;
    recognition.set({ text: (e.replace ?? s.text) + e.append, partial: e.partial ?? s.partial });
  });
  TinyAsr.addListener('onLevels', ({ levels }) => sound.set({ levels: [...sound.get().levels, ...levels].slice(-KEPT_LEVELS) }));
  TinyAsr.addListener('onFile', ({ append, position, duration, levels }) => {
    const s = recognition.get();
    if (!s.file) return;
    recognition.set({ text: s.text + append, file: { position, duration } });
    if (levels.length === 0 || duration === 0) return;
    const file = [...sound.get().file];
    for (const level of levels) {
      const slot = Math.min(FILE_SLOTS - 1, Math.floor(((heard++ * FILE_STEP) / duration) * FILE_SLOTS));
      // a short file has fewer values than pieces
      while (file.length <= slot) file.push(level);
      file[slot] = Math.max(file[slot], level);
    }
    sound.set({ file });
  });
}

/** Runs one recognition from start to end; its text stays whatever ends it. */
async function run(part: Parameters<typeof beginPart>[0], start: Partial<RecognitionState>, work: () => Promise<void>) {
  const ref = beginPart(part);
  heard = 0;
  sound.set({ levels: [], file: [] });
  recognition.set({ ...IDLE, part: ref, ...start });
  void activateKeepAwakeAsync('recognition').catch(() => {});
  let saved = '';
  const saving = setInterval(() => {
    const text = textSoFar(recognition.get());
    if (text !== saved) savePart(ref, { text, ...timesSoFar(recognition.get()) });
    saved = text;
  }, SAVE_EVERY);
  let error: RecognitionState['error'] = null;
  try {
    await work();
  } catch (e) {
    const code = errorCode(e);
    if (code !== 'cancelled') error = code;
  } finally {
    clearInterval(saving);
    void deactivateKeepAwake('recognition').catch(() => {});
    const s = recognition.get();
    // after an error, words that were not final yet are better than none
    endPart(ref, { text: error ? textSoFar(s) : s.text.trim(), ...timesSoFar(s) });
    recognition.set({ ...IDLE, error });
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
  await run({ kind: 'live', name: '', lang }, { mode: 'starting' }, () => TinyAsr.live(modelById(modelId), lang));
}

export async function transcribeFile(modelId: string, lang: string, uri: string, name: string) {
  if (recognition.get().mode !== 'idle') return;
  await run({ kind: 'file', name, lang }, { mode: 'file', startedAt: Date.now(), file: { position: 0, duration: 0 } }, () => TinyAsr.transcribeFile(modelById(modelId), lang, uri));
}

export function stopRecognition() {
  if (recognition.get().mode === 'live') recognition.set({ mode: 'finishing' });
  TinyAsr.stop();
}

export function dismissError() {
  recognition.set({ error: null });
}
