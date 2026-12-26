import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyPlan, progress, setDayDone, startAgain, statusOf, streak, PLAN_DAYS } from '../src/logic/plan.ts';
import { D26, calendar, planOf, plus, task, upTo } from './kit.ts';

const T = D26, ago = (n: number) => plus(T, -n);

test('no plan and no tasks', () => {
  assert.equal(streak(emptyPlan(), T), 0);
  assert.equal(progress(emptyPlan(), T), null);
  assert.equal(statusOf(emptyPlan(), T, T), 'none');
});
test('first day: 0 while open, 1 when crossed', () => {
  assert.equal(streak(planOf(T, []), T), 0);
  assert.equal(streak(planOf(T, [0]), T), 1);
});
test('today open does not break the row; today crossed adds one', () => {
  assert.equal(streak(planOf(ago(5), upTo(5)), T), 5);
  assert.equal(streak(planOf(ago(5), upTo(6)), T), 6);
});
test('yesterday missed: the row starts again, and comes back when the day is crossed later', () => {
  const p = planOf(ago(5), [0, 1, 2, 3]);
  assert.equal(statusOf(p, ago(1), T), 'missed');
  assert.equal(streak(p, T), 0);
  assert.equal(streak(setDayDone(p, ago(1), true), T), 5);
});
test('a day with only a part crossed breaks the row', () => {
  const s = ago(3), p = planOf(s, [0, 1, 2], [task('a', s), task('b', s)]);
  p.done[ago(1)] = ['a'];
  assert.equal(statusOf(p, ago(1), T), 'some');
  assert.equal(streak(p, T), 0);
});
test('rest days are stepped over, not counted; a rest day that was done counts', () => {
  assert.equal(streak(planOf(ago(4), [0, 1, 3], undefined, { rest: [ago(2)] }), T), 3);
  assert.equal(streak(planOf(ago(4), upTo(4), undefined, { rest: [ago(2)] }), T), 4);
  assert.equal(streak(planOf(ago(2), [0, 1], undefined, { rest: [T] }), T), 2);
  assert.equal(statusOf(planOf(ago(2), [], undefined, { rest: [ago(1)] }), ago(1), T), 'rest');
});
test('the row stops at the start of the plan', () => {
  const p = planOf(ago(2), upTo(3), undefined, { rest: [ago(3), ago(4)] });
  assert.equal(streak(p, T), 3);
  assert.equal(statusOf(p, ago(9), T), 'none');
});
test('future days show nothing, even with crosses saved for them', () => {
  const p = planOf(T, [0, 1, 2]);
  assert.equal(statusOf(p, plus(T, 1), T), 'none');
  assert.equal(streak(p, T), 1);
});
test('the row goes on across month and year ends and across "Start the next 30 days"', () => {
  const s = '2026-12-10', day = plus(s, 34);
  assert.equal(day, '2027-01-13');
  const p = planOf(s, upTo(35));
  assert.equal(streak(p, day), 35);
  assert.equal(streak(startAgain(p, day), day), 35);
});
test('day 1, day 30, day 31', () => {
  const s = '2026-12-26';
  assert.deepEqual(progress(planOf(s, []), s), { day: 1, finished: 0, over: false, daysLeft: 29 });
  assert.deepEqual(progress(planOf(s, upTo(30)), plus(s, 29)), { day: 30, finished: 30, over: false, daysLeft: 0 });
  assert.equal(plus(s, 29), '2027-01-24');
  assert.deepEqual(progress(planOf(s, [0, 5, 29, 30]), plus(s, 30)), { day: 30, finished: 3, over: true, daysLeft: 0 }, 'day 31 is not counted in the 30');
});
test('after "Start the next 30 days": day 1 again, old crosses stay', () => {
  const s = ago(30), p = startAgain(planOf(s, upTo(30)), T);
  assert.deepEqual(progress(p, T), { day: 1, finished: 0, over: false, daysLeft: 29 });
  for (const n of upTo(PLAN_DAYS)) assert.equal(statusOf(p, plus(s, n), T), 'done');
  assert.equal(statusOf(p, T, T), 'open');
});
test('clock moved back: no crash, no negative days, and all is back when the clock is right', () => {
  const p = planOf(ago(10), upTo(11));
  for (const n of [1, 5, 11, 400]) {
    const g = progress(p, ago(n))!;
    assert.ok(g.day >= 1 && g.day <= 30 && g.daysLeft >= 0 && g.daysLeft <= 29 && !g.over, String(n));
  }
  assert.equal(streak(p, ago(5)), 6);
  assert.equal(streak(p, ago(40)), 0);
  assert.equal(streak(p, T), 11);
});
test('20 years of crosses: right, and quick enough to run on every draw', () => {
  const days = calendar(2006, 2026).filter(k => k <= T), p = { ...emptyPlan(), startDay: days[0], tasks: [task('a', days[0]), task('b', days[0])] };
  for (const d of days) p.done[d] = ['a', 'b'];
  assert.equal(streak(p, T), days.length);
  // Alone it takes a few ms. The wide limit is so that other work on the laptop does not decide the result.
  const best = Math.min(...upTo(10).map(() => { const t0 = performance.now(); streak(p, T); return performance.now() - t0; }));
  assert.ok(best < 400, best.toFixed(1) + ' ms');
});
