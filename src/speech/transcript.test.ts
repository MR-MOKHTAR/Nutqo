import assert from 'node:assert/strict';
import { test } from 'node:test';

import { blocks, countWords, isRtlText, join, titleOf } from './transcript.ts';

test('a new recording starts a new paragraph', () => {
  assert.equal(join('', ' سلام.'), 'سلام.');
  assert.equal(join('سلام. ', 'خوبی؟'), 'سلام.\n\nخوبی؟');
  assert.equal(join('سلام.', ''), 'سلام.');
});

test('blocks follow paragraphs', () => {
  assert.deepEqual(blocks('یک.\nدو.\n\nسه.'), ['یک.', 'دو.', 'سه.']);
  assert.deepEqual(blocks(''), []);
});

test('long text is cut at sentence ends and nothing is lost', () => {
  const sentence = 'این یک جملهٔ آزمایشی است که چند بار پشت سر هم می‌آید؟ ';
  const text = sentence.repeat(60).trim();
  const cut = blocks(text);
  assert.ok(cut.length > 3);
  assert.ok(cut.every((b) => b.endsWith('؟') && b.length < 700));
  assert.equal(cut.join(' '), text);
});

test('growing text keeps its earlier blocks', () => {
  const sentence = 'جمله‌ای که تکرار می‌شود. ';
  const a = blocks(sentence.repeat(50));
  const b = blocks(sentence.repeat(80));
  assert.deepEqual(b.slice(0, a.length - 1), a.slice(0, -1));
});

test('the direction of a text follows most of its letters', () => {
  assert.equal(isRtlText('React Native را نصب می‌کنم و بعد امتحانش می‌کنم.'), true);
  assert.equal(isRtlText('The word سلام means hello.'), false);
  assert.equal(isRtlText('12:30'), null);
});

test('words are counted between spaces', () => {
  assert.equal(countWords(' می‌روم  خانه.\n\nخداحافظ '), 3);
  assert.equal(countWords(''), 0);
});

test('a title is the beginning of the text, cut between words', () => {
  assert.equal(titleOf(' سلام دنیا. '), 'سلام دنیا');
  const long = titleOf('امروز دربارهٔ ساخت یک برنامهٔ ساده صحبت می‌کنیم که گفتار را به متن تبدیل می‌کند.');
  assert.equal(long, 'امروز دربارهٔ ساخت یک برنامهٔ ساده صحبت…');
  assert.equal(titleOf(''), '');
});
