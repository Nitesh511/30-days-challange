import test from 'node:test';
import assert from 'node:assert/strict';
import { addDays, addMonths, dayKey, daysBetween, daysInMonth, isDayKey, keyOf, parts, weekday } from '../src/logic/dates.ts';
import { calendar } from './kit.ts';

test('day by day from 1999 to 2101, forward and back, with the right weekday', () => {
  const all = calendar(1999, 2101);
  assert.equal(all[0], '1999-01-01'); // a Friday
  all.forEach((k, i) => {
    assert.equal(weekday(k), (5 + i) % 7, k);
    assert.ok(isDayKey(k), k);
    if (i) { assert.equal(addDays(all[i - 1], 1), k); assert.equal(addDays(k, -1), all[i - 1]); }
    assert.equal(daysBetween(all[0], k), i);
  });
});
test('30 days across months, a year end and a leap February', () => {
  assert.equal(addDays('2026-12-26', 29), '2027-01-24');
  assert.equal(addDays('2028-02-10', 29), '2028-03-10');
  assert.equal(addDays('2027-02-10', 29), '2027-03-11');
  assert.equal(daysBetween('2027-01-24', '2026-12-26'), -29);
});
test('month lengths', () => {
  assert.deepEqual([...Array(12).keys()].map(m => daysInMonth(2026, m)), [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]);
  for (const [y, n] of [[2024, 29], [2028, 29], [2100, 28], [2000, 29]]) assert.equal(daysInMonth(y, 1), n, String(y));
});
test('weekdays known from real life', () => {
  assert.equal(weekday('2026-12-26'), 6);
  assert.equal(weekday('2024-02-29'), 4);
  assert.equal(weekday('1969-12-31'), 3);
});
test('turning months over a year end', () => {
  assert.deepEqual(addMonths(2026, 11, 1), { year: 2027, month: 0 });
  assert.deepEqual(addMonths(2026, 0, -1), { year: 2025, month: 11 });
  assert.deepEqual(addMonths(2026, 5, -30), { year: 2023, month: 11 });
});
test('keys: made and taken apart', () => {
  assert.equal(keyOf(2027, 0, 5), '2027-01-05');
  assert.deepEqual(parts('2027-01-05'), { year: 2027, month: 0, day: 5 });
  assert.equal(dayKey(new Date(2026, 11, 26, 23, 59, 59, 999)), '2026-12-26');
  assert.equal(dayKey(new Date(2026, 11, 27, 0, 0, 0, 0)), '2026-12-27');
});
test('what is not a day', () => {
  for (const v of ['2026-02-29', '2026-13-01', '2026-00-10', '2026-04-31', '2026-01-00', '2026-1-1', '26-12-26', ' 2026-12-26', '2026-12-26\n', '2026-12-26T10:00', '', null, undefined, 20261226, {}, ['2026-12-26'], '__proto__'])
    assert.equal(isDayKey(v), false, JSON.stringify(v));
});
