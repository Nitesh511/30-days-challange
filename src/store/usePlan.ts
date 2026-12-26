import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import type { DayKey } from '../logic/dates.ts';
import { emptyPlan, readPlan, settle, statusOf, todayKey, type Plan } from '../logic/plan.ts';
import { clearShown, isAllowed, setReminders } from '../reminder';
import { remindersFor } from '../reminder/schedule.ts';

const KEY = 'plan';

const isJson = (text: string) => { try { return !!JSON.parse(text); } catch { return false; } };

async function load(): Promise<Plan> {
  const text = await AsyncStorage.getItem(KEY);
  // Text that cannot be read is kept aside before anything is written over it.
  if (text && !isJson(text)) await AsyncStorage.setItem(`${KEY}-broken`, text);
  return readPlan(text);
}

/** Today on this phone. Changes at midnight, and when the app comes back to the front. */
function useToday(): DayKey {
  const [today, setToday] = useState(todayKey);
  useEffect(() => {
    const look = () => setToday(todayKey());
    const timer = setInterval(look, 15000);
    const sub = AppState.addEventListener('change', s => { if (s === 'active') look(); });
    return () => { clearInterval(timer); sub.remove(); };
  }, []);
  return today;
}

export function usePlan() {
  const [kept, setKept] = useState<Plan>(emptyPlan);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const today = useToday();
  // What was saved is only put right in the next change the person makes, never by opening the app.
  const plan = useMemo(() => settle(kept, today), [kept, today]);
  const setPlan = useCallback((change: (p: Plan) => Plan) => setKept(p => {
    const seen = settle(p, today), next = change(seen);
    return next === seen ? p : next;
  }), [today]);
  const saved = useRef<Plan | null>(null);

  const read = useCallback(() => {
    setState('loading');
    load().then(p => { saved.current = p; setKept(p); setState('ready'); }, () => setState('failed'));
  }, []);
  useEffect(read, [read]);

  useEffect(() => {
    if (state !== 'ready' || saved.current === kept) return;
    saved.current = kept;
    AsyncStorage.setItem(KEY, JSON.stringify(kept)).catch(e => console.warn('The plan was not saved', e));
  }, [kept, state]);

  // The phone's reminders follow the plan. They are only set again when the list is really different.
  const lastList = useRef('');
  useEffect(() => {
    if (state !== 'ready') return;
    const list = remindersFor(plan, today, new Date());
    const same = JSON.stringify(list);
    if (same !== lastList.current) { lastList.current = same; setReminders(list); }
    if (statusOf(plan, today, today) === 'done') clearShown();
  }, [plan, today, state]);

  // If notifications were switched off in the phone's settings, the switch in the app must say so.
  useEffect(() => {
    if (state !== 'ready') return;
    const look = () => isAllowed().then(ok => {
      if (!ok) setPlan(p => (p.reminder.on ? { ...p, reminder: { ...p.reminder, on: false } } : p));
    }, () => {});
    look();
    const sub = AppState.addEventListener('change', s => { if (s === 'active') look(); });
    return () => sub.remove();
  }, [state, setPlan]);

  return { plan, setPlan, today, state, retry: read };
}
