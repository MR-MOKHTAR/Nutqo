import type { Source } from 'tinyasr';

/** Where the code and the releases are. */
export const REPOSITORY = 'MR-MOKHTAR/scribely-android';

/** A version of the app that can be downloaded, with its file for this phone. */
export type Release = Source & { version: string };

/** What the files of a release are called after, for each kind of processor. */
const FILES: Record<string, string> = { 'arm64-v8a': 'arm64', 'armeabi-v7a': 'arm32', x86_64: 'x86_64' };

/** 0.10.0 is newer than 0.9.1. */
export function isNewer(version: string, than: string): boolean {
  const [a, b] = [version, than].map((v) => v.split('.').map(Number));
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] > b[i];
  return false;
}

/** Reads GitHub's answer about the latest release. Null when it holds nothing for this phone. */
export function parseRelease(answer: unknown, abis: string[]): Release | null {
  const { tag_name, assets } = (answer ?? {}) as { tag_name?: unknown; assets?: unknown };
  const version = /^v?(\d+\.\d+\.\d+)$/.exec(String(tag_name))?.[1];
  if (!version || !Array.isArray(assets)) return null;
  for (const abi of abis) {
    const file = assets.find((a) => a?.name === `Scribely-${version}-${FILES[abi]}.apk`);
    const sha256 = /^sha256:([0-9a-f]{64})$/.exec(file?.digest)?.[1];
    if (sha256 && file.size > 0 && typeof file.browser_download_url === 'string') return { version, url: file.browser_download_url, size: file.size, sha256 };
  }
  return null;
}
