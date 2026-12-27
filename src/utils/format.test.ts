import assert from 'node:assert/strict';
import { test } from 'node:test';

import { clock, percent } from './format.ts';

test('shares', () => {
  assert.equal(percent(0.999, 'fa'), '۹۹٪');
  assert.equal(percent(0.5, 'ar'), '٥٠٪');
  assert.equal(percent(1.2, 'en'), '100%');
});

test('times', () => {
  assert.equal(clock(75.9, 'fa'), '۰۱:۱۵');
  assert.equal(clock(3675, 'en'), '1:01:15');
  assert.equal(clock(-1, 'ar'), '٠٠:٠٠');
});
