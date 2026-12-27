import assert from 'node:assert/strict';
import { test } from 'node:test';

import { clock, dayOf, percent } from './format.ts';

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

test('days are told apart at midnight', () => {
  const now = new Date(2026, 11, 28, 0, 30).getTime();
  assert.equal(dayOf(new Date(2026, 11, 28, 0, 1).getTime(), now), 'today');
  assert.equal(dayOf(new Date(2026, 11, 27, 23, 59).getTime(), now), 'yesterday');
  assert.equal(dayOf(new Date(2026, 11, 22).getTime(), now), 'week');
  assert.equal(dayOf(new Date(2026, 11, 1).getTime(), now), 'older');
});
