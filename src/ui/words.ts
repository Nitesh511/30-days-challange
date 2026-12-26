import { MONTHS, WEEKDAYS } from '../calendar/layout.ts';
import { daysBetween, parts, weekday, type DayKey } from '../logic/dates.ts';
import { doneCount, PLAN_DAYS, statusOf, type Plan } from '../logic/plan.ts';

export const longDay = (key: DayKey) => `${WEEKDAYS[weekday(key)]} ${parts(key).day} ${MONTHS[parts(key).month]}`;
export const clock = (hour: number, minute: number) => `${hour % 12 || 12}:${String(minute).padStart(2, '0')} ${hour < 12 ? 'am' : 'pm'}`;
export const inRow = (n: number) => (n === 1 ? '1 day finished' : `${n} days in a row`);

/** 1 to 30, or null outside the current 30 days. */
export function planDay(plan: Plan, key: DayKey) {
  if (!plan.startDay) return null;
  const n = daysBetween(plan.startDay, key) + 1;
  return n >= 1 && n <= PLAN_DAYS ? n : null;
}

/** What a screen reader says for one square: "Friday 26 December, today, 2 of 3 done". */
export function squareLabel(plan: Plan, key: DayKey, today: DayKey) {
  const { done, total } = doneCount(plan, key), status = statusOf(plan, key, today), n = planDay(plan, key);
  return [
    longDay(key), key === today && 'today', n === PLAN_DAYS && 'day 30',
    status === 'done' ? 'finished' : status === 'rest' ? 'rest day' : status !== 'none' && `${done} of ${total} done`,
  ].filter(Boolean).join(', ');
}
