import test from 'node:test';
import assert from 'node:assert/strict';
import { addTask, cleanTitle, doneCount, emptyPlan, isTaskDone, listedTasks, MAX_TASKS, MAX_TITLE, progress, removeTask, renameTask, setDayDone, setTaskDone, settle, statusOf, streak, tasksOn, type Plan } from '../src/logic/plan.ts';
import { D26, freeze, planOf, plus, task, upTo } from './kit.ts';

const T = D26, tomorrow = plus(T, 1), yesterday = plus(T, -1);
const names = (p: Plan, day: string) => tasksOn(p, day).map(t => t.title);

test('first task starts day 1 today', () => {
  const p = addTask(freeze(emptyPlan()), '  Morning   walk ', T);
  assert.equal(p.startDay, T);
  assert.deepEqual(names(p, T), ['Morning walk']);
  assert.deepEqual(names(p, yesterday), []);
  assert.equal(statusOf(p, T, T), 'open');
  assert.equal(statusOf(p, yesterday, T), 'none');
});
test('add, cross and uncross, all without changing the plan given', () => {
  let p = freeze(addTask(addTask(emptyPlan(), 'Walk', T), 'Water', T));
  const [a, b] = p.tasks.map(t => t.id);
  assert.notEqual(a, b);
  p = freeze(setTaskDone(p, T, a, true));
  assert.deepEqual(doneCount(p, T), { done: 1, total: 2 });
  assert.equal(statusOf(p, T, T), 'open');
  p = freeze(setTaskDone(p, T, b, true));
  assert.equal(statusOf(p, T, T), 'done');
  assert.equal(setTaskDone(p, T, b, true), p, 'crossing twice changes nothing');
  p = freeze(setTaskDone(p, T, a, false));
  assert.equal(isTaskDone(p, T, a), false);
  assert.equal(statusOf(p, T, T), 'open');
  p = freeze(setDayDone(p, T, true));
  assert.equal(statusOf(p, T, T), 'done');
  p = freeze(setDayDone(p, T, false));
  assert.deepEqual(doneCount(p, T), { done: 0, total: 2 });
});
test('a task added today does not touch older days', () => {
  const p = addTask(freeze(planOf(plus(T, -3), [0, 1, 2])), 'New', T);
  for (const n of [-3, -2, -1]) assert.equal(statusOf(p, plus(T, n), T), 'done');
  assert.equal(statusOf(p, T, T), 'open');
  assert.equal(streak(p, T), 3);
});
test('adding a task later does not move day 1', () => {
  const p = addTask(planOf(plus(T, -3), [0]), 'New', T);
  assert.equal(p.startDay, plus(T, -3));
  assert.equal(progress(p, T)!.day, 4);
});
test('deleting a task keeps older days and their crosses, and takes it off from today on', () => {
  const s = plus(T, -3), p = freeze(planOf(s, [0, 1, 2], [task('a', s), task('b', s)]));
  const q = removeTask(p, 'b', T);
  for (const n of [0, 1, 2]) { assert.equal(statusOf(q, plus(s, n), T), 'done'); assert.equal(doneCount(q, plus(s, n)).total, 2); }
  assert.deepEqual(names(q, T), ['Task a']);
  assert.deepEqual(names(q, tomorrow), ['Task a']);
  assert.equal(streak(q, T), 3);
});
test('delete then Undo (the plan from before) is exactly the same as never deleting', () => {
  const p = freeze(planOf(plus(T, -3), [0, 1, 2, 3])), before = JSON.stringify(p);
  removeTask(p, 'a', T);
  assert.equal(JSON.stringify(p), before);
});
test('added and deleted on the same day: no trace when open, still counts today when it was crossed (B)', () => {
  const p = addTask(planOf(plus(T, -2), [0, 1]), 'Oops', T), id = p.tasks[1].id;
  assert.deepEqual(removeTask(p, id, T).tasks, [p.tasks[0]]);
  const q = removeTask(setTaskDone(p, T, id, true), id, T);
  assert.deepEqual(doneCount(q, T), { done: 1, total: 2 });
  assert.equal(statusOf(setTaskDone(q, T, 'a', true), T, T), 'done');
  assert.deepEqual(names(q, tomorrow), ['Task a']);
});
test('rename keeps the crosses; an empty name changes nothing', () => {
  const p = freeze(planOf(plus(T, -1), [0, 1])), q = renameTask(p, 'a', 'Run');
  assert.deepEqual(names(q, T), ['Run']);
  assert.equal(statusOf(q, T, T), 'done');
  assert.equal(renameTask(p, 'a', '  \n '), p);
});
test('unknown ids do no harm', () => {
  const p = freeze(planOf(T, []));
  assert.deepEqual(removeTask(p, 'x', T).tasks, p.tasks);
  assert.deepEqual(renameTask(p, 'x', 'Hi').tasks, p.tasks);
  assert.deepEqual(doneCount(setTaskDone(p, T, 'x', true), T), { done: 0, total: 1 });
});
test('the list stops at the limit', () => {
  let p = emptyPlan();
  for (let i = 0; i < MAX_TASKS + 5; i++) p = addTask(p, 'T' + i, T);
  assert.equal(tasksOn(p, T).length, MAX_TASKS);
  assert.equal(new Set(p.tasks.map(t => t.id)).size, MAX_TASKS);
  p = addTask(removeTask(p, p.tasks[0].id, T), 'Again', T);
  assert.equal(tasksOn(p, T).length, MAX_TASKS);
});
test('titles: spaces, long text, emoji, Nepali', () => {
  for (const v of ['', '   ', '\n\t', '\u00a0\u3000']) { assert.equal(cleanTitle(v), ''); assert.equal(addTask(emptyPlan(), v, T).startDay, null); }
  assert.equal(cleanTitle('व्यायाम गर्ने'), 'व्यायाम गर्ने');
  assert.equal(cleanTitle('Push ups 💪🏽'), 'Push ups 💪🏽');
  assert.equal([...cleanTitle('x'.repeat(5000))].length, MAX_TITLE);
  assert.equal(cleanTitle('😀'.repeat(200)), '😀'.repeat(MAX_TITLE), 'an emoji is never cut in half');
  assert.equal(cleanTitle('<b>&amp;</b> "x"'), '<b>&amp;</b> "x"');
});

// ---- bugs found in stage 1, now mended ----
test('BUG 2: a title made only of invisible characters must not become a task', () => {
  for (const v of ['\u200b', '\u200b \u200d', '\u2060', '\u200e']) assert.equal(addTask(emptyPlan(), v, T).tasks.length, 0, JSON.stringify(v));
});
test('BUG 4: a task started while the clock was ahead: adding one after the clock is right must count days again', () => {
  const ahead = plus(T, 60);
  let p = addTask(emptyPlan(), 'Walk', ahead);      // phone says two months ahead
  p = addTask(p, 'Walk', T);                         // clock put right; the list was empty, so they write it again
  assert.equal(progress(p, plus(T, 1))!.day, 2);
});
test('BUG 5: deleting a task a second time must not bring it back to the days between', () => {
  const s = plus(T, -10), once = removeTask(planOf(s, [0]), 'a', plus(s, 2)), twice = removeTask(once, 'a', T);
  assert.deepEqual(names(twice, plus(s, 5)), []);
});
test('BUG 6: cutting a long title must not leave half an emoji', () => {
  assert.doesNotMatch(cleanTitle('👨‍👩‍👧‍👦'.repeat(20)), /\u200d$/);
});

// ---- the project manager's decisions A to E (F, H, I are in undo.test.ts) ----
test('A: a task added after today is crossed starts tomorrow; add, delete, add again keeps the X', () => {
  let p = addTask(planOf(plus(T, -4), upTo(5)), 'New idea', T);
  assert.equal(statusOf(p, T, T), 'done');
  assert.equal(streak(p, T), 5);
  assert.equal(p.tasks[1].from, tomorrow);
  p = removeTask(p, p.tasks[1].id, T);
  assert.equal(p.tasks.length, 1);
  p = addTask(p, 'Second idea', T);
  assert.equal(statusOf(p, T, T), 'done');
  assert.deepEqual(names(p, tomorrow), ['Task a', 'Second idea']);
  assert.equal(statusOf(p, tomorrow, tomorrow), 'open');
});
test('B: the only task, crossed and then deleted, keeps today crossed and leaves the list', () => {
  const p = removeTask(planOf(plus(T, -4), upTo(5)), 'a', T);
  assert.equal(statusOf(p, T, T), 'done');
  assert.equal(listedTasks(p).length, 0);
  assert.deepEqual(names(p, tomorrow), []);
  assert.equal(streak(addTask(p, 'Next', tomorrow), tomorrow), 5);
});
test('C: deleting the last open task may finish the day', () => {
  const p = setTaskDone(planOf(T, [], [task('a', T), task('b', T)]), T, 'a', true);
  assert.equal(statusOf(removeTask(p, 'b', T), T, T), 'done');
});
test('D: nothing ever crossed and an empty list: the next task is day 1; after any cross it is not', () => {
  const again = (p: Plan) => progress(addTask(removeTask(p, p.tasks[0].id, T), 'Exercise', plus(T, 5)), plus(T, 5))!.day;
  const p = addTask(emptyPlan(), 'Wrong', T), id = p.tasks[0].id;
  assert.equal(again(p), 1);
  assert.equal(again(setTaskDone(setTaskDone(p, T, id, true), T, id, false)), 1, 'crossed and uncrossed is not crossed');
  assert.equal(again(setTaskDone(p, T, id, true)), 6);
});
test('E: one day back (flew west): the tasks are still on the list', () => {
  assert.equal(listedTasks(settle(addTask(emptyPlan(), 'Walk', T), yesterday)).length, 1);
});
