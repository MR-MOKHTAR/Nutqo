import { NativeModule, requireNativeModule } from 'expo';

/** A model as the catalog lists it. `size` and `sha256` are those of the unpacked file. */
export type Model = {
  id: string;
  /** The languages it recognizes, by the codes the engine knows. */
  langs: string[];
  size: number;
  sha256: string;
  /** Where to download it (gzip), best first. */
  sources: Source[];
};

export type ModelStatus = { id: string; installed: boolean; partialBytes: number; downloading: boolean };

export type DownloadEvent = {
  id: string;
  phase: 'downloading' | 'waiting' | 'installing';
  bytes: number;
  total: number;
};

export type LiveEvent = {
  /** The microphone is open. */
  started?: boolean;
  /** Goes right after the final text so far. */
  append?: string;
  /** The whole final text, in place of what came before. */
  replace?: string | null;
  /** Text that may still change, in place of the last one. Missing: as before. */
  partial?: string | null;
};

export type FileEvent = {
  append: string;
  /** Seconds recognized so far, and the length of the recording (0: unknown). */
  position: number;
  duration: number;
  /** Loudness from 0 to 1 of each further 0.1 s of the file; it runs ahead of `position`. */
  levels: number[];
};

/** A file to download, with the size and SHA-256 it must have. */
export type Source = { url: string; size: number; sha256: string };

/** The codes errors of this module carry. */
export type ErrorCode =
  | 'network'
  | 'no-space'
  | 'storage'
  | 'corrupt'
  | 'cancelled'
  | 'busy'
  | 'not-installed'
  | 'microphone'
  | 'no-audio'
  | 'unreadable'
  | 'wrong-app'
  | 'engine';

declare class TinyAsrModule extends NativeModule<{
  onDownload: (event: DownloadEvent) => void;
  onLive: (event: LiveEvent) => void;
  /** Loudness from 0 to 1, one number for each 0.05 s. */
  onLevels: (event: { levels: number[] }) => void;
  onFile: (event: FileEvent) => void;
}> {
  getStatus(models: Model[]): Promise<ModelStatus[]>;
  /** Downloads and installs a model, going on from an earlier unfinished download. */
  download(model: Model): Promise<void>;
  /** Stops a download (it rejects with `cancelled`); what has arrived is kept. */
  pauseDownload(id: string): void;
  remove(model: Model): Promise<void>;
  /** Listens in one of the model's languages until `stop()` or until the app leaves the screen. */
  live(model: Model, lang: string): Promise<void>;
  /** Recognizes a sound or video file; `stop()` makes it reject with `cancelled`. */
  transcribeFile(model: Model, lang: string, uri: string): Promise<void>;
  stop(): void;
}

export default requireNativeModule<TinyAsrModule>('TinyAsr');

declare class AppUpdateModule extends NativeModule<{ onProgress: (event: Omit<DownloadEvent, 'id'>) => void }> {
  getVersion(): string;
  /** The kinds of processor code this phone runs, best first. */
  getAbis(): string[];
  /** What is there of an update; the files of all others are dropped. */
  getStatus(source: Source | null): Promise<{ ready: boolean; partialBytes: number }>;
  /** Downloads and checks a newer version, going on from an earlier unfinished download. */
  download(source: Source): Promise<void>;
  pause(): void;
  /** Whether the user lets this app offer something to install. */
  canInstall(): boolean;
  openInstallSettings(): void;
  /** Opens Android's own question whether to install. */
  install(source: Source): Promise<void>;
}

export const AppUpdate = requireNativeModule<AppUpdateModule>('AppUpdate');
