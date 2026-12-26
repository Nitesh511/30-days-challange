import * as Notifications from 'expo-notifications';
import type { Reminder } from './schedule.ts';

const CHANNEL = 'evening';

const makeChannel = () =>
  Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Evening reminder', importance: Notifications.AndroidImportance.DEFAULT });

export const isAllowed = async () => (await Notifications.getPermissionsAsync()).granted;

/** Shows the phone's own question when it can still be asked. The channel has to exist first, or Android does not ask. */
export async function askToRemind(): Promise<boolean> {
  await makeChannel();
  if (await isAllowed()) return true;
  return (await Notifications.requestPermissionsAsync()).granted;
}

let queue: Promise<unknown> = Promise.resolve();
let newest = 0;

/** Makes the phone's list of reminders the same as this one. Calls run one after another; only the newest list matters. */
export function setReminders(list: Reminder[]): Promise<unknown> {
  const mine = ++newest;
  queue = queue.then(async () => {
    if (mine !== newest) return;
    await Notifications.cancelAllScheduledNotificationsAsync();
    if (!list.length) return;
    await makeChannel();
    for (const r of list) {
      if (mine !== newest) return;
      await Notifications.scheduleNotificationAsync({
        identifier: r.id,
        content: { title: r.title, body: r.body },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.at, channelId: CHANNEL },
      });
    }
  }).catch(e => console.warn('Reminders were not set', e));
  return queue;
}

/** A reminder that is still in the notification drawer is old news once the day is finished. */
export const clearShown = () => Notifications.dismissAllNotificationsAsync().catch(() => {});
