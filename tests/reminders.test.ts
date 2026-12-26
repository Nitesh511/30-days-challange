import test from 'node:test';
import assert from 'node:assert/strict';
import { remindersFor } from '../src/reminder/schedule.ts';
import { startAgain } from '../src/logic/plan.ts';
import { D26, planOf, plus, task, upTo } from './kit.ts';

const T = D26, on = { reminder: { on: true, hour: 20, minute: 0 } }, at = (h: number, m = 0) => new Date(2026, 11, 26, h, m);

test('off means none; on means one for each evening left, at the chosen wall-clock time', () => {
  assert.deepEqual(remindersFor(planOf(T, []), T, at(9)), []);
  const l = remindersFor(planOf(T, [], undefined, on), T, at(9));
  assert.equal(l.length, 31, '30 evenings and one after');
  assert.equal(l[30].id, 'after');
  assert.equal(new Set(l.map(r => r.id)).size, 31);
  l.forEach((r, i) => assert.deepEqual([r.at.getFullYear(), r.at.getMonth(), r.at.getDate(), r.at.getHours(), r.at.getMinutes()], [...plus(T, i).split('-').map((v, k) => Number(v) - (k === 1 ? 1 : 0)), 20, 0]));
});
test('no reminder today when the time has passed or the day is finished', () => {
  assert.equal(remindersFor(planOf(T, [], undefined, on), T, at(20)).length, 30);
  assert.equal(remindersFor(planOf(T, [0], undefined, on), T, at(9)).length, 30);
});
test('partly done today: the number left is right, tomorrow starts full', () => {
  const p = planOf(T, [], [task('a', T), task('b', T)], on); p.done[T] = ['a'];
  const [now, next] = remindersFor(p, T, at(9));
  assert.match(now.body, /^1 thing left/); assert.match(next.body, /^2 things/);
});
test('K: on day 31 only the "after" reminder, once; the full set again after starting again', () => {
  const p = planOf(plus(T, -30), upTo(30), undefined, on), ids = (h: number) => remindersFor(p, T, at(h)).map(r => r.id);
  assert.deepEqual(ids(9), ['after']);
  assert.deepEqual(ids(20), []);
  assert.equal(remindersFor(startAgain(p, T), T, at(9)).length, 31);
  assert.deepEqual(remindersFor(planOf(T, [], [task('a', T, T)], on), T, at(9)), [], 'an empty list: no reminders');
});
