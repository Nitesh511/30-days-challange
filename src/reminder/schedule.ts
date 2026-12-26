import { addDays, parts, type DayKey } from '../logic/dates.ts';
import { PLAN_DAYS, doneCount, listedTasks, statusOf, type Plan } from '../logic/plan.ts';

export interface Reminder { id: string; at: Date; title: string; body: string }

const things = (n: number) => (n === 1 ? '1 thing' : `${n} things`);

/** One reminder for each evening left in the 30 days. A finished day, a rest day and a time that has passed get none. */
export function remindersFor(plan: Plan, today: DayKey, now: Date): Reminder[] {
  const { on, hour, minute } = plan.reminder;
  if (!on || !plan.startDay) return [];
  const list: Reminder[] = [];
  for (let n = 0; n < PLAN_DAYS; n++) {
    const day = addDays(plan.startDay, n);
    if (day < today || plan.rest.includes(day)) continue;
    const { done, total } = doneCount(plan, day);
    if (total === 0 || statusOf(plan, day, today) === 'done') continue;
    const p = parts(day), at = new Date(p.year, p.month, p.day, hour, minute);
    if (at <= now) continue;
    const left = total - done;
    list.push({
      id: `day-${day}`, at, title: `Day ${n + 1} of ${PLAN_DAYS}`,
      body: done > 0 ? `${things(left)} left. Then today gets its cross.` : `${things(left)} to cross off today.`,
    });
  }
  // The evening after day 30, once: otherwise nobody would say that the next 30 days can start.
  const p = parts(addDays(plan.startDay, PLAN_DAYS)), at = new Date(p.year, p.month, p.day, hour, minute);
  if (at > now && listedTasks(plan).length > 0)
    list.push({ id: 'after', at, title: '30 days are over', body: 'See your crosses, and start the next 30 days.' });
  return list;
}
