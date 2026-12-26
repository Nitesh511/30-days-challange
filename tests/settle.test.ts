import test from 'node:test';
import assert from 'node:assert/strict';
import { addTask, emptyPlan, listedTasks, progress, readPlan, removeTask, setDayDone, setTaskDone, settle, statusOf, streak, tasksOn } from '../src/logic/plan.ts';
import { D26, freeze, planOf, plus, task, upTo } from './kit.ts';

const T = D26, load = (v: unknown, today = T) => settle(readPlan(JSON.stringify(v)), today);

test('a healthy plan is given back untouched, also one day back or with a task that starts tomorrow', () => {
  const p = freeze(planOf(plus(T, -3), upTo(4)));
  assert.equal(settle(p, T), p);
  const q = freeze(addTask(p, 'Tomorrow', T));
  assert.equal(settle(q, T), q);
  const first = freeze(addTask(emptyPlan(), 'Walk', T));
  assert.equal(settle(first, plus(T, -1)), first);
  assert.deepEqual(settle(emptyPlan(), T), emptyPlan());
});
for (const n of [1, 2, 60]) test(`first task written with the clock ${n} days ahead, then put right`, () => {
  const p = settle(freeze(addTask(emptyPlan(), 'Walk', plus(T, n))), T);
  assert.equal(listedTasks(p).length, 1);
  assert.equal(settle(p, T), p, 'a second time changes nothing');
  if (n > 1) { assert.equal(statusOf(p, T, T), 'open'); assert.equal(progress(p, plus(T, 1))!.day, 2); }
  else { assert.equal(tasksOn(p, plus(T, 1)).length, 1); assert.equal(progress(addTask(p, 'Now', T), T)!.day, 1); }
  const day = n > 1 ? T : plus(T, 1);
  assert.equal(streak(setDayDone(p, day, true), day), 1);
});
test('a running plan: a task added while the clock was ahead starts today, old crosses stay', () => {
  const p = settle(addTask(planOf(plus(T, -3), upTo(3)), 'New', plus(T, 20)), T);
  assert.equal(p.startDay, plus(T, -3));
  assert.equal(tasksOn(p, T).length, 2);
  assert.equal(streak(p, T), 3);
});
test('odd saved dates, read and settled: day 1 to 30, tasks can be used', () => {
  for (const startDay of ['9999-12-31', '2027-05-01', '0001-01-01', 'x', null]) for (const from of ['9999-12-31', '2027-05-01', T]) {
    const p = load({ startDay, tasks: [task('a', from)] }), g = progress(p, T)!;
    assert.ok(g.day >= 1 && g.day <= 30);
    assert.equal(statusOf(p, T, T), 'open', `${startDay} ${from}`);
    assert.equal(statusOf(setTaskDone(p, T, 'a', true), T, T), 'done');
  }
});

// ---- confirmed bugs ----
test('BUG 8: opened once with the clock far back (flat battery), then put right: day number must be as before', () => {
  const p = planOf(plus(T, -10), upTo(10));
  assert.equal(progress(settle(settle(p, '2020-01-01'), T), T)!.day, 11);
});
test('BUG 8b: the same must not take the X from days of a task deleted later', () => {
  const p = removeTask(planOf(plus(T, -10), upTo(10)), 'a', T);
  assert.equal(statusOf(settle(settle(p, '2020-01-01'), T), plus(T, -5), T), 'done');
});
test('BUG 9: a task deleted while the clock was ahead must not hide and block the X after it is put right', () => {
  const s = plus(T, -3);
  let p = settle(removeTask(planOf(s, upTo(3), [task('a', s), task('b', s)]), 'b', plus(T, 60)), T);
  for (const t of listedTasks(p)) p = setTaskDone(p, T, t.id, true);
  assert.equal(statusOf(p, T, T), 'done', 'everything on the list is crossed');
});
test('BUG 12: crosses made while the clock was ahead must not cross a day that has not come yet', () => {
  const p = settle(setDayDone(addTask(emptyPlan(), 'Walk', plus(T, 60)), plus(T, 60), true), T);
  assert.equal(statusOf(p, plus(T, 60), plus(T, 60)), 'open');
});
