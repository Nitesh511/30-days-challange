import { addDays, dayKey, daysBetween, isDayKey, type DayKey } from './dates.ts';

export const PLAN_DAYS = 30;
export const MAX_TASKS = 12;
export const MAX_TITLE = 60;
/** Undo can bring the list a little over the limit, so reading what was saved is more generous. */
const MAX_SAVED = 50;
/** The app did not exist before this day. A phone that says so has a wrong clock, for example after an empty battery. */
export const FIRST_DAY: DayKey = '2026-12-26';

export interface Task {
  id: string;
  title: string;
  /** First day the task counts. */
  from: DayKey;
  /** The day it was taken off the list. Older days keep it; that day itself only counts it when it was crossed. */
  until?: DayKey;
}

export interface Plan {
  version: 1;
  /** Day 1 of the current 30 days. null until the first task is written. */
  startDay: DayKey | null;
  tasks: Task[];
  /** The tasks crossed off on each day, by id. */
  done: Record<DayKey, string[]>;
  /** Rest days. Empty in part 1; the streak already steps over them. */
  rest: DayKey[];
  reminder: { on: boolean; hour: number; minute: number };
  sound: boolean;
}

/**
 * done: every task of that day is crossed off.   some: only a part.   missed: nothing.
 * open: today, not finished.   rest: a rest day.   none: before the plan, in the future, or a day without tasks.
 */
export type DayStatus = 'done' | 'some' | 'missed' | 'open' | 'rest' | 'none';

export const emptyPlan = (): Plan => ({
  version: 1, startDay: null, tasks: [], done: {}, rest: [], reminder: { on: false, hour: 20, minute: 0 }, sound: true,
});

export const tasksOn = (plan: Plan, day: DayKey): Task[] =>
  plan.tasks.filter(t => t.from <= day && (t.until === undefined || t.until > day || (t.until === day && isTaskDone(plan, day, t.id))));

/** The list on the screen: tasks that have not been taken off. Those added after today was finished start tomorrow. */
export const listedTasks = (plan: Plan): Task[] => plan.tasks.filter(t => t.until === undefined);

export const canAddTask = (plan: Plan) => listedTasks(plan).length < MAX_TASKS;

/** An older day can be opened when it had tasks, also when it belongs to an earlier 30 days. */
export const canOpenDay = (plan: Plan, day: DayKey, today: DayKey) => day < today && tasksOn(plan, day).length > 0;

export const isTaskDone = (plan: Plan, day: DayKey, id: string) => plan.done[day]?.includes(id) ?? false;

export function doneCount(plan: Plan, day: DayKey) {
  const tasks = tasksOn(plan, day);
  return { done: tasks.filter(t => isTaskDone(plan, day, t.id)).length, total: tasks.length };
}

export function statusOf(plan: Plan, day: DayKey, today: DayKey): DayStatus {
  if (day > today) return 'none';
  const { done, total } = doneCount(plan, day);
  if (total > 0 && done === total) return 'done';
  if (plan.rest.includes(day)) return 'rest';
  if (total === 0) return 'none';
  if (day === today) return 'open';
  return done > 0 ? 'some' : 'missed';
}

/** Days finished in a row, up to today. Today only counts when it is finished, and never breaks the streak while it is open. */
export function streak(plan: Plan, today: DayKey): number {
  let n = 0;
  for (let day = today; ; day = addDays(day, -1)) {
    const s = statusOf(plan, day, today);
    if (s === 'done') n++;
    else if (s !== 'rest' && !(day === today && (s === 'open' || s === 'none'))) return n;
  }
}

export interface Progress { day: number; finished: number; over: boolean; daysLeft: number }

/** Day 1 to 30 of the current plan. over is true from the day after day 30. */
export function progress(plan: Plan, today: DayKey): Progress | null {
  if (!plan.startDay) return null;
  const n = daysBetween(plan.startDay, today) + 1;
  let finished = 0;
  for (let i = 0; i < PLAN_DAYS; i++) if (statusOf(plan, addDays(plan.startDay, i), today) === 'done') finished++;
  return { day: Math.min(Math.max(n, 1), PLAN_DAYS), finished, over: n > PLAN_DAYS, daysLeft: Math.max(0, PLAN_DAYS - Math.max(n, 1)) };
}

// Characters that take no space on the screen. A title of only these would look empty.
const INVISIBLE = /[\s\u00AD\u034F\u061C\u115F\u1160\u17B4\u17B5\u180E\u200B-\u200F\u2028-\u202E\u2060-\u206F\u3164\uFE00-\uFE0F\uFEFF\uFFA0]/g;

/** True when this character belongs to the one before it: accents, Nepali vowel signs, emoji parts. */
function isAttached(ch: string) {
  const c = ch.codePointAt(0)!;
  return c === 0x200d || (c >= 0x300 && c <= 0x36f) || (c >= 0x900 && c <= 0x903) || (c >= 0x93a && c <= 0x957 && c !== 0x93d && c !== 0x950)
    || c === 0x962 || c === 0x963 || (c >= 0xfe00 && c <= 0xfe0f) || c === 0x20e3 || (c >= 0x1f3fb && c <= 0x1f3ff) || (c >= 0xe0020 && c <= 0xe007f);
}
const isFlagHalf = (ch: string) => { const c = ch.codePointAt(0)!; return c >= 0x1f1e6 && c <= 0x1f1ff; };

/** One line, no spaces around it, at most 60 characters, never ending in half an emoji. Empty when there is nothing to read. */
export function cleanTitle(title: string): string {
  if (!title.replace(INVISIBLE, '')) return '';
  const all = [...title.replace(/\s+/g, ' ').trim()];
  let n = Math.min(all.length, MAX_TITLE);
  if (n < all.length) {
    while (n > 0 && (isAttached(all[n]) || all[n - 1] === '\u200d' || all[n - 1] === '\u094d')) n--;
    let flags = 0;
    while (flags < n && isFlagHalf(all[n - 1 - flags])) flags++;
    if (flags % 2 === 1 && isFlagHalf(all[n])) n--;
  }
  return all.slice(0, n).join('').trim();
}

let counter = 0;
const newId = () => `t${Date.now().toString(36)}${(counter++).toString(36)}`;

/**
 * Adds a daily task. When today is already finished it starts tomorrow, so today keeps its cross.
 * When nothing was ever crossed and the list is empty, the 30 days begin with this task.
 */
export function addTask(plan: Plan, title: string, today: DayKey): Plan {
  const name = cleanTitle(title);
  if (!name || !canAddTask(plan)) return plan;
  const from = statusOf(plan, today, today) === 'done' ? addDays(today, 1) : today;
  const fresh = !plan.startDay || (plan.startDay > today && today >= FIRST_DAY)
    || (listedTasks(plan).length === 0 && !Object.values(plan.done).some(ids => ids.length > 0));
  return { ...plan, startDay: fresh ? today : plan.startDay, tasks: [...plan.tasks, { id: newId(), title: name, from }] };
}

export function renameTask(plan: Plan, id: string, title: string): Plan {
  const name = cleanTitle(title);
  return name ? { ...plan, tasks: plan.tasks.map(t => (t.id === id ? { ...t, title: name } : t)) } : plan;
}

/**
 * Takes a task off the list. Days before today keep it, so old crosses stay true.
 * If it was crossed today it still counts today: it was done.
 */
export function removeTask(plan: Plan, id: string, today: DayKey): Plan {
  const tasks = plan.tasks.flatMap(t => {
    if (t.id !== id || t.until !== undefined) return [t];
    return t.from >= today && !isTaskDone(plan, today, id) ? [] : [{ ...t, until: today }];
  });
  return { ...plan, tasks };
}

/** Undo for removeTask. Only this task comes back; crosses made since then stay. */
export function undoRemove(plan: Plan, before: Plan, id: string): Plan {
  const at = before.tasks.findIndex(t => t.id === id);
  if (at < 0) return plan;
  const task = before.tasks[at];
  if (plan.tasks.some(t => t.id === id)) return { ...plan, tasks: plan.tasks.map(t => (t.id === id ? task : t)) };
  return { ...plan, tasks: [...plan.tasks.slice(0, at), task, ...plan.tasks.slice(at)] };
}

/** Undo for setDayDone. Only this day goes back to how it was. */
export const undoDay = (plan: Plan, before: Plan, day: DayKey): Plan =>
  ({ ...plan, done: { ...plan.done, [day]: before.done[day] ?? [] } });

/**
 * The plan as it should be seen today when the phone's clock was ahead for a while: what lies in the future comes back to today.
 * The store shows this but only saves it with the next change, so a clock that is wrong now cannot spoil what was saved.
 */
export function settle(plan: Plan, today: DayKey): Plan {
  if (today < FIRST_DAY) return plan;
  const tomorrow = addDays(today, 1);
  const lateStart = plan.startDay !== null && plan.startDay > tomorrow;
  const lateDone = Object.keys(plan.done).some(day => day > tomorrow);
  const isLate = (t: Task) => t.from > tomorrow || (t.until !== undefined && t.until > today);
  if (!lateStart && !lateDone && !plan.tasks.some(isLate)) return plan;
  return {
    ...plan,
    startDay: lateStart ? today : plan.startDay,
    tasks: plan.tasks.map(t => (isLate(t)
      ? { ...t, from: t.from > tomorrow ? today : t.from, ...(t.until !== undefined ? { until: t.until > today ? today : t.until } : {}) }
      : t)),
    done: lateDone ? Object.fromEntries(Object.entries(plan.done).filter(([day]) => day <= tomorrow)) : plan.done,
  };
}

export function setTaskDone(plan: Plan, day: DayKey, id: string, value: boolean): Plan {
  const now = plan.done[day] ?? [];
  if (now.includes(id) === value) return plan;
  return { ...plan, done: { ...plan.done, [day]: value ? [...now, id] : now.filter(x => x !== id) } };
}

/** Crosses off the whole day at once, or takes every cross of that day away. */
export function setDayDone(plan: Plan, day: DayKey, value: boolean): Plan {
  return { ...plan, done: { ...plan.done, [day]: value ? tasksOn(plan, day).map(t => t.id) : [] } };
}

/** The next 30 days begin today. All old crosses stay on the calendar. */
export const startAgain = (plan: Plan, today: DayKey): Plan => ({ ...plan, startDay: today });

/** Reads what was saved on the phone. Anything broken is left out; the rest is kept. */
export function readPlan(text: string | null): Plan {
  const plan = emptyPlan();
  if (!text) return plan;
  let raw: any;
  try { raw = JSON.parse(text); } catch { return plan; }
  if (!raw || typeof raw !== 'object') return plan;
  const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter(x => typeof x === 'string') : []);
  if (raw.done && typeof raw.done === 'object')
    for (const [day, ids] of Object.entries(raw.done)) if (isDayKey(day)) plan.done[day] = strings(ids);
  const seen = new Set<string>();
  let listed = 0;
  for (const t of Array.isArray(raw.tasks) ? raw.tasks : []) {
    if (!t || typeof t.id !== 'string' || typeof t.title !== 'string' || !isDayKey(t.from) || seen.has(t.id)) continue;
    const title = cleanTitle(t.title);
    if (!title) continue;
    const task: Task = { id: t.id, title, from: t.from };
    if (isDayKey(t.until)) task.until = t.until;
    else if (t.until !== undefined && t.until !== null) {
      // The task was taken off the list, but the day is unreadable: it counts up to its last cross.
      const last = Object.keys(plan.done).filter(day => plan.done[day].includes(t.id)).sort().pop();
      task.until = last ? addDays(last, 1) : task.from;
    } else if (++listed > MAX_SAVED) continue;
    seen.add(t.id);
    plan.tasks.push(task);
  }
  plan.rest = strings(raw.rest).filter(isDayKey);
  const firstDay = plan.tasks.map(t => t.from).sort()[0] ?? null;
  plan.startDay = isDayKey(raw.startDay) ? raw.startDay : firstDay;
  const r = raw.reminder, whole = (v: unknown, max: number): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= max;
  if (r && whole(r.hour, 23) && whole(r.minute, 59)) plan.reminder = { on: r.on === true, hour: r.hour, minute: r.minute };
  plan.sound = raw.sound !== false;
  return plan;
}

export const todayKey = () => dayKey(new Date());
