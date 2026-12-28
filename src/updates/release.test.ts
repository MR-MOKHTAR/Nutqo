import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isNewer, parseRelease } from './release.ts';

const sha = 'ab'.repeat(32);
const asset = (kind: string, more = {}) => ({ name: `Scribely-0.4.0-${kind}.apk`, size: 35, digest: `sha256:${sha}`, browser_download_url: `https://example.org/${kind}`, ...more });

test('compares versions by their numbers', () => {
  assert.equal(isNewer('0.10.0', '0.9.1'), true);
  assert.equal(isNewer('1.0.0', '0.9.9'), true);
  assert.equal(isNewer('0.4.0', '0.4.0'), false);
  assert.equal(isNewer('0.3.9', '0.4.0'), false);
});

test('takes the file that suits the phone best', () => {
  const answer = { tag_name: 'v0.4.0', assets: [asset('arm32'), asset('arm64')] };
  assert.deepEqual(parseRelease(answer, ['arm64-v8a', 'armeabi-v7a']), { version: '0.4.0', url: 'https://example.org/arm64', size: 35, sha256: sha });
  assert.equal(parseRelease(answer, ['armeabi-v7a', 'armeabi'])?.url, 'https://example.org/arm32');
  assert.equal(parseRelease(answer, ['x86_64']), null);
});

test('leaves out what cannot be checked or read', () => {
  assert.equal(parseRelease({ tag_name: 'v0.4.0', assets: [asset('arm64', { digest: null })] }, ['arm64-v8a']), null);
  assert.equal(parseRelease({ tag_name: 'nightly', assets: [asset('arm64')] }, ['arm64-v8a']), null);
  assert.equal(parseRelease({ message: 'Not Found' }, ['arm64-v8a']), null);
  assert.equal(parseRelease(null, ['arm64-v8a']), null);
});
