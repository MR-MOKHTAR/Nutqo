import assert from 'node:assert/strict';
import { test } from 'node:test';

import { clock, megabytes, percent } from './format.ts';

test('sizes and shares', () => {
  assert.equal(megabytes(35_815_690), '۳۶ مگابایت');
  assert.equal(percent(0.999), '۹۹٪');
  assert.equal(percent(1.2), '۱۰۰٪');
});

test('times', () => {
  assert.equal(clock(75.9), '۱:۱۵');
  assert.equal(clock(3675), '۱:۰۱:۱۵');
  assert.equal(clock(-1), '۰:۰۰');
});
