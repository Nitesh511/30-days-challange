import type { Reminder } from './schedule.ts';

// Stand-in for looking at the app on the computer. ?blocked in the address acts like a phone that refuses notifications.
const refused = () => new URLSearchParams(location.search).has('blocked');
export const isAllowed = async () => !refused();
export const askToRemind = async () => !refused();
export const setReminders = async (list: Reminder[]) => { (globalThis as any).__reminders = list; };
export const clearShown = async () => {};
