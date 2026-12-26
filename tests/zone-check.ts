// Run by zones.test.ts, once for each time zone (TZ is set from outside).
import assert from 'node:assert/strict';
import { mock } from 'node:test';
import { addDays, dayKey, daysBetween } from '../src/logic/dates.ts';
import { addTask, emptyPlan, progress, setDayDone, streak, todayKey } from '../src/logic/plan.ts';

const zone = process.env.TZ!;
if (zone === 'Asia/Kathmandu') assert.equal(new Date(2026, 11, 26).getTimezoneOffset(), -345); // the zone is really in use
const wall = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' });

// Every half hour for three years: the key is the date on the wall, and it never goes back or jumps.
let last = '', changes = 0;
const from = Date.UTC(2025, 11, 31), to = Date.UTC(2028, 11, 31);
for (let t = from; t < to; t += 1800e3) {
  const d = new Date(t), k = dayKey(d);
  if (k !== last) {
    assert.equal(k, wall.format(d), d.toISOString());
    if (last) { assert.equal(addDays(last, 1), k); assert.equal(daysBetween(last, k), 1); }
    last = k; changes++;
  }
}
assert.ok(changes > 1090, String(changes));

// 40 evenings in a row over the spring and the autumn clock change, once at 23:59 and once at 00:01.
for (const [m, d] of [[2, 1], [9, 1], [11, 26]] as const) for (const [h, min] of [[23, 59], [0, 1]] as const) {
  let p = emptyPlan();
  for (let i = 0; i < 40; i++) {
    mock.timers.enable({ apis: ['Date'], now: new Date(2026, m, d + i, h, min) });
    const today = todayKey();
    if (!i) p = addTask(p, 'Walk', today);
    p = setDayDone(p, today, true);
    assert.equal(streak(p, today), i + 1, today);
    assert.equal(progress(p, today)!.day, Math.min(i + 1, 30));
    mock.timers.reset();
  }
}
