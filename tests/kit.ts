// Small helpers for the rule tests. Dates here are made with a table, on purpose not with the code under test.
import { emptyPlan, type Plan, type Task } from '../src/logic/plan.ts';

export const D26 = '2026-12-26';

/** Every date from 1 January of year a to 31 December of year b, by the school rule for leap years. */
export function calendar(a: number, b: number): string[] {
  const out: string[] = [], p = (n: number, w = 2) => String(n).padStart(w, '0');
  for (let y = a; y <= b; y++) {
    const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
    [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31].forEach((n, m) => {
      for (let d = 1; d <= n; d++) out.push(`${p(y, 4)}-${p(m + 1)}-${p(d)}`);
    });
  }
  return out;
}

const all = calendar(2000, 2040), at = new Map(all.map((k, i) => [k, i]));
/** The day n days after key. */
export const plus = (key: string, n: number) => all[at.get(key)! + n];

export const task = (id: string, from: string, until?: string): Task => ({ id, title: 'Task ' + id, from, ...(until ? { until } : {}) });

/** A plan where the days listed (as "days after start") have every task crossed. */
export function planOf(start: string, crossed: number[], tasks: Task[] = [task('a', start)], more: Partial<Plan> = {}): Plan {
  const p: Plan = { ...emptyPlan(), startDay: start, tasks, ...more };
  for (const n of crossed) {
    const day = plus(start, n);
    p.done[day] = tasks.filter(t => t.from <= day && (!t.until || t.until > day)).map(t => t.id);
  }
  return p;
}
export const upTo = (n: number) => Array.from({ length: n }, (_, i) => i);
/** Freezes every level, so a rule that changes the plan it was given throws. */
export function freeze<T>(v: T): T {
  if (v && typeof v === 'object' && !Object.isFrozen(v)) { Object.freeze(v); Object.values(v).forEach(freeze); }
  return v;
}
