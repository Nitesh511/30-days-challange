import test from 'node:test';
import assert from 'node:assert/strict';
import { addTask, canAddTask, canOpenDay, doneCount, isTaskDone, listedTasks, MAX_TASKS, readPlan, removeTask, renameTask, setDayDone, setTaskDone, startAgain, statusOf, streak, tasksOn, undoDay, undoRemove, type Plan } from '../src/logic/plan.ts';
import { D26, freeze, planOf, plus, task, upTo } from './kit.ts';

const T = D26, S = plus(T, -4), tomorrow = plus(T, 1);
const three = (crossed = upTo(4)) => freeze(planOf(S, crossed, [task('a', S), task('b', S), task('c', S)]));
const ids = (p: Plan) => listedTasks(p).map(t => t.id);

test('delete and Undo at once is the plan from before: open, crossed, new today, starts tomorrow', () => {
  const crossed = setTaskDone(three(), T, 'b', true), fresh = addTask(three(), 'New', T), later = addTask(setDayDone(three(), T, true), 'Later', T);
  for (const [p, id] of [[three(), 'b'], [crossed, 'b'], [fresh, fresh.tasks[3].id], [later, later.tasks[3].id]] as const)
    assert.deepEqual(undoRemove(removeTask(p, id, T), p, id), p);
});
test('F: what is done between delete and Undo stays', () => {
  const before = three();
  let p = removeTask(before, 'b', T);
  p = setTaskDone(p, T, 'a', true); p = renameTask(p, 'c', 'Renamed'); p = addTask(p, 'New', T); p = setDayDone(p, plus(T, -1), false);
  p = freeze({ ...p, sound: false });
  const q = undoRemove(p, before, 'b');
  assert.deepEqual(q.tasks.map(t => t.title), ['Task a', 'Task b', 'Renamed', 'New']);
  assert.ok(isTaskDone(q, T, 'a')); assert.ok(!isTaskDone(q, plus(T, -1), 'a')); assert.equal(q.sound, false);
});
test('two deletes, Undo in either order; Undo twice; Undo of an unknown task', () => {
  const b1 = three(), p1 = removeTask(b1, 'a', T), p2 = removeTask(p1, 'b', T);
  assert.deepEqual(undoRemove(undoRemove(p2, p1, 'b'), b1, 'a'), b1);
  assert.deepEqual(undoRemove(undoRemove(p2, b1, 'a'), p1, 'b'), b1);
  assert.deepEqual(ids(undoRemove(p2, p1, 'b')), ['b', 'c'], 'a stays deleted');
  assert.deepEqual(undoRemove(b1, b1, 'a'), b1);
  assert.equal(undoRemove(p1, b1, 'zz'), p1);
});
test('Undo after midnight: no hole in the days', () => {
  const p = setTaskDone(three(), T, 'b', true), q = undoRemove(removeTask(p, 'b', T), p, 'b');
  assert.ok(tasksOn(q, tomorrow).some(t => t.id === 'b'));
});
test('undoDay: only that day goes back, other days and tasks stay', () => {
  const before = setTaskDone(three([0, 1]), T, 'a', true);
  let p = setDayDone(before, T, true);
  p = setDayDone(renameTask(p, 'c', 'Renamed'), plus(T, -1), true);
  const q = undoDay(freeze(p), before, T);
  assert.deepEqual(doneCount(q, T), { done: 1, total: 3 });
  assert.equal(statusOf(q, plus(T, -1), T), 'done');
  assert.equal(q.tasks[2].title, 'Renamed');
  assert.deepEqual(doneCount(undoDay(setDayDone(three(), T, true), three(), T), T), { done: 0, total: 3 });
});
test('H: a day with tasks can be opened, also from the 30 days before; today, future and early days not', () => {
  const p = startAgain(planOf(plus(T, -30), upTo(29)), T), last = plus(T, -1);
  assert.ok(canOpenDay(p, last, T));
  for (const d of [T, tomorrow, plus(T, -31)]) assert.equal(canOpenDay(p, d, T), false, d);
  assert.equal(streak(setDayDone(p, last, true), T), 30);
});
test('I: the limit counts the list, not tasks already taken off', () => {
  let p = planOf(S, [], upTo(MAX_TASKS).map(i => task('t' + i, S)));
  assert.equal(canAddTask(p), false);
  assert.equal(addTask(p, 'More', T), p);
  p = removeTask(p, 't0', T);
  assert.ok(canAddTask(p));
});
test('3000 random evenings: older days never change, no id twice, Undo of a delete always brings the task back', () => {
  let r = 7; const rnd = (n: number) => (r = (r * 48271) % 2147483647) % n;
  for (let run = 0; run < 3000; run++) {
    let p: Plan = three([0, 1, 3]);
    const old = () => upTo(4).map(n => statusOf(p, plus(S, n), T) + doneCount(p, plus(S, n)).total).join();
    const start = old();
    for (let k = 0; k < 8; k++) {
      const list = ids(p), id = list[rnd(list.length || 1)] ?? 'none', was = p;
      switch (rnd(6)) {
        case 0: p = addTask(p, 'N' + k, T); break;
        case 1: p = removeTask(p, id, T); break;
        case 2: p = undoRemove(removeTask(p, id, T), was, id); assert.deepEqual(p, was); break;
        case 3: p = setDayDone(p, T, rnd(2) === 0); break;
        default: p = setTaskDone(p, T, id, rnd(3) > 0);
      }
      assert.equal(old(), start);
      assert.equal(new Set(p.tasks.map(t => t.id)).size, p.tasks.length);
    }
  }
});

// ---- confirmed bugs ----
test('BUG 10: a task crossed today, deleted, then uncrossed (day Undo, day sheet) must not hide and block the X', () => {
  const before = three();
  let p = undoDay(removeTask(setDayDone(before, T, true), 'b', T), before, T);
  for (const id of ids(p)) p = setTaskDone(p, T, id, true);
  assert.equal(statusOf(p, T, T), 'done', 'everything on the list is crossed');
});
test('BUG 11: full list, delete one, add one, Undo: no task may be lost when the app is opened again', () => {
  const before = planOf(S, upTo(4), upTo(MAX_TASKS).map(i => task('t' + i, S)));
  const p = undoRemove(addTask(removeTask(before, 't0', T), 'New', T), before, 't0');
  assert.deepEqual(ids(readPlan(JSON.stringify(p))), ids(p));
});
