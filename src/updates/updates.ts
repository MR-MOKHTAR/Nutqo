import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { AppState } from 'react-native';
import { AppUpdate, type DownloadEvent } from 'tinyasr';

import { isNewer, parseRelease, REPOSITORY, type Release } from './release';

import { settings } from '@/settings';
import { recognition } from '@/speech/recognition';
import { errorCode } from '@/utils/errors';
import { createStore } from '@/utils/store';

export const VERSION = AppUpdate.getVersion();

/** Only the build that the emulator tests asks another address. */
const LATEST = process.env.EXPO_PUBLIC_RELEASES_URL ?? `https://api.github.com/repos/${REPOSITORY}/releases/latest`;
const DAY = 24 * 60 * 60 * 1000;

type State = {
  /** A newer version, or null when none is known. */
  release: Release | null;
  status: 'idle' | 'checking' | 'downloading' | 'pausing' | 'ready';
  phase: DownloadEvent['phase'];
  /** Downloaded so far; stays above 0 while a download is paused or broken off. */
  bytes: number;
  /** When GitHub last answered; 0: never. */
  checked: number;
  /** The version whose notice the user has closed. */
  dismissed: string | null;
  /** Whether Android lets this app offer something to install. */
  allowed: boolean;
  /** `check`: GitHub gave no answer. `wrong-app`: the file was not a sound update of this app. */
  error: 'check' | 'network' | 'no-space' | 'storage' | 'wrong-app' | null;
};

export const updates = createStore<State>({ ...settings.get().update, status: 'idle', phase: 'downloading', bytes: 0, allowed: false, error: null });

function save(change: Partial<Pick<State, 'release' | 'checked' | 'dismissed'>>) {
  updates.set(change);
  const { release, checked, dismissed } = updates.get();
  settings.set({ update: { release, checked, dismissed } });
}

/** Reads what is on the phone of the known release, and drops the files of others. */
async function refresh() {
  const { ready, partialBytes } = await AppUpdate.getStatus(updates.get().release);
  updates.set({ status: ready ? 'ready' : 'idle', bytes: partialBytes });
}

/** Called once, when the app opens. */
export async function startUpdates() {
  AppUpdate.addListener('onProgress', ({ phase, bytes }) => {
    if (updates.get().status === 'downloading') updates.set({ phase, bytes });
  });
  AppState.addEventListener('change', (state) => {
    if (state === 'active') void wake();
  });
  const { release } = updates.get();
  // the update has been installed
  if (release && !isNewer(release.version, VERSION)) save({ release: null, dismissed: null });
  await refresh();
  await wake();
}

/** Whether the user was sent to Android's settings to allow the installation. */
let asked = false;

/** When the user comes to the app. */
async function wake() {
  const allowed = AppUpdate.canInstall();
  updates.set({ allowed });
  const { status, error, checked } = updates.get();
  if (asked) {
    asked = false;
    if (allowed && status === 'ready') return installUpdate();
  }
  // the connection is often back when the user is
  if (error === 'network') return downloadUpdate();
  // nothing goes out before the user has begun to use the app
  const age = Date.now() - checked;
  if (status === 'idle' && settings.get().language !== null && (age > DAY || age < 0)) await look();
}

/** Asks GitHub for the latest version. False when no answer came. */
async function look(): Promise<boolean> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 15_000);
  try {
    const answer = await fetch(LATEST, { headers: { Accept: 'application/vnd.github+json' }, signal: stop.signal });
    // 404: nothing has been released yet
    if (!answer.ok && answer.status !== 404) return false;
    const found = answer.ok ? parseRelease(await answer.json(), AppUpdate.getAbis()) : null;
    const { status } = updates.get();
    if (status === 'downloading' || status === 'pausing') return true;
    save({ release: found && isNewer(found.version, VERSION) ? found : null, checked: Date.now() });
    await refresh();
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

/** The same when the user asks for it, who then also hears that it failed. */
export async function checkForUpdate() {
  if (updates.get().status !== 'idle') return;
  updates.set({ status: 'checking', error: null });
  const answered = await look();
  if (updates.get().status === 'checking') updates.set({ status: 'idle' });
  if (!answered) updates.set({ error: 'check' });
}

/** Downloads the known release and then opens Android's question whether to install it. */
export async function downloadUpdate() {
  const { release, status } = updates.get();
  if (!release || status !== 'idle') return;
  // Android may close the app when the user allows the installation; the notice then leads back here
  save({ dismissed: null });
  updates.set({ status: 'downloading', phase: 'downloading', error: null });
  void activateKeepAwakeAsync('update').catch(() => {});
  try {
    await AppUpdate.download(release);
  } catch (e) {
    const code = errorCode(e);
    if (code === 'network' || code === 'no-space' || code === 'storage') {
      updates.set({ error: code });
    } else if (code !== 'cancelled') {
      // a file that cannot be used: look again later, and do not press the user with the same version
      save({ release: null, checked: 0, dismissed: release.version });
      updates.set({ error: 'wrong-app' });
    }
  } finally {
    void deactivateKeepAwake('update').catch(() => {});
  }
  await refresh();
  if (updates.get().status === 'ready' && AppState.currentState === 'active') await installUpdate();
}

export function pauseUpdate() {
  if (updates.get().status !== 'downloading') return;
  updates.set({ status: 'pausing' });
  AppUpdate.pause();
}

/** Opens Android's question; without the permission for that, the settings screen explains it. */
export async function installUpdate() {
  const { release } = updates.get();
  const allowed = AppUpdate.canInstall();
  updates.set({ allowed });
  // Android closes the app to replace it
  if (!release || !allowed || recognition.get().mode !== 'idle') return;
  await AppUpdate.install(release);
}

export function allowInstall() {
  asked = true;
  AppUpdate.openInstallSettings();
}

export function dismissUpdate() {
  save({ dismissed: updates.get().release?.version ?? null });
}
