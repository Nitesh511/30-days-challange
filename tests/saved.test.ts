import test from 'node:test';
import assert from 'node:assert/strict';
import { addTask, doneCount, emptyPlan, MAX_TASKS, MAX_TITLE, progress, readPlan, setDayDone, setTaskDone, statusOf, streak, tasksOn } from '../src/logic/plan.ts';
import { D26, planOf, plus, task, upTo } from './kit.ts';

const T = D26, read = (v: unknown) => readPlan(JSON.stringify(v));
const good = () => planOf(plus(T, -3), [0, 1, 2], [task('a', plus(T, -3)), task('b', plus(T, -3), plus(T, -1))], { rest: [plus(T, -9)], reminder: { on: true, hour: 6, minute: 5 }, sound: false });

test('save and read back gives the same plan', () => {
  assert.deepEqual(read(good()), good());
  const p = setDayDone(addTask(addTask(emptyPlan(), 'व्यायाम 💪🏽', T), 'Say "no" to \\ sugar', T), T, true);
  assert.deepEqual(read(p), p);
});
test('nothing saved, or text that is not a plan: an empty plan', () => {
  for (const v of [null, '', ' ', 'null', 'undefined', '1', '"x"', 'true', '[]', '{}', '[object Object]', '\0'])
    assert.deepEqual(readPlan(v), emptyPlan(), String(v));
});
test('text cut off at any place never crashes', () => {
  const text = JSON.stringify(good());
  for (let i = 0; i < text.length; i++) assert.ok(readPlan(text.slice(0, i)));
});
test('wrong types in every field: never a crash, always a usable plan', () => {
  const bad = [null, 0, -1, 1.5, '', 'x', true, [], [null], [[]], {}, { a: 1 }, { length: 3 }, '2026-12-26', ['2026-12-26'], 1e999];
  for (const k of ['version', 'startDay', 'tasks', 'done', 'rest', 'reminder', 'sound']) for (const v of bad) {
    const p = read({ ...good(), [k]: v });
    assert.equal(p.version, 1);
    statusOf(p, T, T); progress(p, T); doneCount(p, T);
    assert.ok(streak(p, T) >= 0);
    assert.ok(Number.isInteger(p.reminder.hour) && Number.isInteger(p.reminder.minute) && typeof p.reminder.on === 'boolean' && typeof p.sound === 'boolean', k);
    assert.equal(tasksOn(addTask(p, 'New', T), T).at(-1)?.title, 'New', `${k} = ${JSON.stringify(v)}: a task can still be added`);
  }
});
test('one broken task is left out, the good ones and their crosses stay', () => {
  const g = good(), p = read({ ...g, tasks: [null, 5, { id: 1, title: 'x', from: T }, { id: 'z', title: '  ', from: T }, { id: 'y', title: 'y', from: '2026-02-30' }, ...g.tasks] });
  assert.deepEqual(p.tasks, g.tasks);
  assert.equal(streak(p, T), 3);
});
test('start day lost: taken from the first task', () => {
  const { startDay, ...rest } = good();
  assert.equal(read(rest).startDay, startDay);
});
test('strange reminder times fall back to 8:00 in the evening, off', () => {
  for (const r of [{ on: true, hour: 24, minute: 0 }, { on: true, hour: 8, minute: 60 }, { on: true, hour: '8', minute: 0 }, { on: true, hour: 8.5, minute: 0 }, { on: true }])
    assert.deepEqual(read({ reminder: r }).reminder, { on: false, hour: 20, minute: 0 });
});
test('__proto__, constructor and friends are only words', () => {
  const p = readPlan(`{"__proto__":{"sound":false},"constructor":1,"tasks":[{"id":"__proto__","title":"P","from":"${T}","__proto__":{"until":"2020-01-01"}},{"id":"constructor","title":"C","from":"${T}"}],"done":{"__proto__":["constructor"],"toString":["x"],"${T}":["__proto__"]}}`);
  assert.equal(p.sound, true);
  assert.equal(({} as any).sound, undefined);
  assert.equal(Object.getPrototypeOf(p.done), Object.prototype);
  assert.deepEqual(Object.keys(p.done), [T]);
  assert.deepEqual(doneCount(p, T), { done: 1, total: 2 });
  assert.equal(statusOf(setTaskDone(p, T, 'constructor', true), T, T), 'done');
});
test('repeated and unknown ids in one day do no harm', () => {
  const p = read({ tasks: [task('a', T), task('b', T)], done: { [T]: ['a', 'a', 'gone', 7, null] } });
  assert.deepEqual(doneCount(p, T), { done: 1, total: 2 });
  assert.deepEqual(doneCount(setTaskDone(p, T, 'a', false), T), { done: 0, total: 2 });
});
test('long titles and huge texts are cut and read fast', () => {
  const t0 = performance.now();
  const p = read({ tasks: [{ id: 'a', title: 'ab '.repeat(200000), from: T }] });
  assert.ok([...p.tasks[0].title].length <= MAX_TITLE);
  assert.ok(performance.now() - t0 < 5000);
});
test('years below 100 do not crash or hang', () => {
  const p = read({ startDay: '0001-01-01', tasks: [task('a', '0001-01-01')], done: { '0000-01-01': ['a'] } });
  assert.equal(progress(p, T)!.over, true);
  assert.equal(streak(p, T), 0);
});

// ---- bugs found in stage 1, now mended ----
test('BUG 1: two saved tasks with the same id must not both stay (one tap crosses both, one delete removes both)', () => {
  const p = read({ tasks: [task('a', T), { ...task('a', T), title: 'Other' }] });
  assert.equal(new Set(p.tasks.map(t => t.id)).size, p.tasks.length);
});
test('BUG 3: a huge saved list is cut to 50 (more than 12, so a task brought back by Undo is never dropped)', () => {
  const p = read({ tasks: upTo(20000).map(i => task('t' + i, T)) });
  assert.equal(tasksOn(p, T).length, 50);
});
test('BUG 7: a broken "deleted on" date must not bring a deleted task back', () => {
  const p = read({ tasks: [task('a', plus(T, -5)), { ...task('b', plus(T, -5)), until: '2026-12-2' }] });
  assert.deepEqual(tasksOn(p, T).map(t => t.id), ['a']);
});
