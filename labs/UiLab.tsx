import { useEffect, useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { addDays } from '../src/logic/dates';
import * as P from '../src/logic/plan';
import HomeScreen from '../src/screens/HomeScreen';

// /lab.html?e=ui&s=normal|done|first|over|many&scale=1.5&blocked=1&today=2026-12-26
const q = new URLSearchParams(location.search), today = q.get('today') ?? P.todayKey(), kind = q.get('s') ?? 'normal';
(globalThis as any).__textScale = Number(q.get('scale') ?? 1);

function seed(): P.Plan {
  const plan = P.emptyPlan();
  if (kind === 'first') return plan;
  const back = kind === 'over' ? 33 : Number(q.get('back') ?? 17), start = addDays(today, -back);
  const names = kind === 'many' ? ['Exercise for 20 minutes', 'Drink 8 glasses of water', 'Read 10 pages of my book before I go to bed', 'No sugar', 'Walk after dinner', 'Call home', 'व्यायाम गर्ने'] : ['Exercise', 'Walk for 30 minutes', 'No sugar today'];
  plan.startDay = start;
  plan.tasks = names.map((title, i) => ({ id: 'k' + i, title, from: start }));
  const all = plan.tasks.map(t => t.id);
  for (let i = 0; i < back; i++) plan.done[addDays(start, i)] = i % 9 === 3 ? [] : i % 11 === 6 ? all.slice(0, 1) : all;
  plan.done[today] = kind === 'done' ? all : kind === 'last' ? all.slice(1) : all.slice(0, 1);
  if (kind === 'later') { plan.done[today] = all; plan.tasks.push({ id: 'z', title: 'Stretch', from: addDays(today, 1) }); }
  plan.reminder.on = q.has('remind');
  return plan;
}

export default function UiLab() {
  const [plan, set] = useState(seed);
  useEffect(() => { (globalThis as any).__plan = plan; }, [plan]);
  return (
    <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: innerWidth, height: innerHeight }, insets: { top: 28, bottom: 24, left: 0, right: 0 } }}>
      <HomeScreen
        plan={plan} today={today}
        onAddTask={title => set(p => P.addTask(p, title, today))} onRenameTask={(id, title) => set(p => P.renameTask(p, id, title))} onRemoveTask={id => set(p => P.removeTask(p, id, today))}
        onSetTask={(d, id, v) => set(p => P.setTaskDone(p, d, id, v))} onSetDay={(d, v) => set(p => P.setDayDone(p, d, v))} onStartAgain={() => set(p => P.startAgain(p, today))} onSetSound={sound => set(p => ({ ...p, sound }))}
        onSetReminder={async r => { if (q.has('blocked') && r.on) return 'blocked'; set(p => ({ ...p, reminder: r })); return 'ok'; }} onOpenPhoneSettings={() => {}}
        onUndoRemove={(b, id) => set(p => P.undoRemove(p, b, id))} onUndoDay={(b, d) => set(p => P.undoDay(p, b, d))}
      />
    </SafeAreaProvider>
  );
}
