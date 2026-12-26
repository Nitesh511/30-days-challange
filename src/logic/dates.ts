/** A day on the phone's own calendar, written "2026-12-26". Never a moment in time, so clocks and time zones cannot move it. */
export type DayKey = string;

const pad = (n: number) => String(n).padStart(2, '0');

export const keyOf = (year: number, month: number, day: number): DayKey => `${year}-${pad(month + 1)}-${pad(day)}`;
export const dayKey = (d: Date): DayKey => keyOf(d.getFullYear(), d.getMonth(), d.getDate());

/** month is 0 to 11, like Date. */
export function parts(key: DayKey) {
  const [y, m, d] = key.split('-').map(Number);
  return { year: y, month: m - 1, day: d };
}

/** Days since 1 January 1970, counted on the calendar. */
const serial = (key: DayKey) => {
  const { year, month, day } = parts(key);
  return Math.round(Date.UTC(year, month, day) / 86400000);
};

export function addDays(key: DayKey, n: number): DayKey {
  const d = new Date((serial(key) + n) * 86400000);
  return keyOf(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

/** How many days from a to b. Negative when b is earlier. */
export const daysBetween = (a: DayKey, b: DayKey) => serial(b) - serial(a);

/** 0 is Sunday, 6 is Saturday. */
export const weekday = (key: DayKey) => (((serial(key) + 4) % 7) + 7) % 7;

export const daysInMonth = (year: number, month: number) => new Date(Date.UTC(year, month + 1, 0)).getUTCDate();

export function addMonths(year: number, month: number, n: number) {
  const m = year * 12 + month + n;
  return { year: Math.floor(m / 12), month: ((m % 12) + 12) % 12 };
}

export const isDayKey = (v: unknown): v is DayKey => {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const { year, month, day } = parts(v);
  return month >= 0 && month < 12 && day >= 1 && day <= daysInMonth(year, month);
};
