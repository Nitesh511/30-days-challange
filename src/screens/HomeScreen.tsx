import { Canvas, Image } from '@shopify/react-native-skia';
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { AccessibilityInfo, Keyboard, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { drawPad, drawWall, PAD, PAD_SIDE, type Faces } from '../calendar/draw.ts';
import { pageLayout } from '../calendar/layout.ts';
import { calendarHeight, pageOf, WallCalendar } from '../calendar/WallCalendar.tsx';
import { Icon } from '../icons';
import type { DayKey } from '../logic/dates.ts';
import { canAddTask, doneCount, isTaskDone, listedTasks, MAX_TASKS, PLAN_DAYS, progress, setTaskDone, statusOf, streak, tasksOn, type Plan } from '../logic/plan.ts';
import { DoneToday, STRIKE_MS, useFeel } from '../motion';
import { radius, space, themes, TOUCH, type as scale, useTheme, type Theme } from '../theme.ts';
import { useFaces } from '../ui/fonts.ts';
import { Press } from '../ui/Press.tsx';
import { Settings } from '../ui/Settings.tsx';
import { Sheet } from '../ui/Sheet.tsx';
import { Slip, type SlipNote } from '../ui/Slip.tsx';
import { Tally } from '../ui/Tally.tsx';
import { ROW, TaskRow, WriteRow, type Input } from '../ui/TaskRow.tsx';
import { Txt } from '../ui/Txt.tsx';
import { inRow, longDay, planDay } from '../ui/words.ts';

export interface HomeScreenProps {
  plan: Plan; today: DayKey;
  onAddTask(title: string): void; onRenameTask(id: string, title: string): void; onRemoveTask(id: string): void;
  onSetTask(day: DayKey, id: string, done: boolean): void; onSetDay(day: DayKey, done: boolean): void;
  onStartAgain(): void; onSetSound(on: boolean): void;
  onSetReminder(r: { on: boolean; hour: number; minute: number }): Promise<'ok' | 'blocked'>;
  onOpenPhoneSettings(): void;
  onUndoRemove(before: Plan, id: string): void; onUndoDay(before: Plan, day: DayKey): void;
  /** Called once, when the wall and the calendar are on the screen. */
  onReady?(): void;
}

export default function HomeScreen(props: HomeScreenProps) {
  const faces = useFaces(), t = useTheme();
  return <GestureHandlerRootView style={{ flex: 1, backgroundColor: t.wall }}>{faces && <Wall {...props} faces={faces} t={t} />}</GestureHandlerRootView>;
}

/** How far the calendar hangs over the top of the list. */
const TUCK = 12;
/** The paper of the list comes in pieces of this height; every second one is turned over, so the grain runs on. */
const PIECE = 640;
/** Free wall above the calendar: the nail, and one row of small buttons. */
const STRIP = 42;

function Wall({ plan, today, faces, t, onAddTask, onRenameTask, onRemoveTask, onSetTask, onSetDay, onStartAgain, onSetSound, onSetReminder, onOpenPhoneSettings, onUndoRemove, onUndoDay, onReady }: HomeScreenProps & { faces: Faces; t: Theme }) {
  const { width, height } = useWindowDimensions(), inset = useSafeAreaInsets(), feel = useFeel(plan.sound);
  const paperW = Math.min(width - (width < 350 ? 16 : 24), 456), padW = paperW - 20;
  const l = useMemo(() => pageLayout(paperW, height - inset.top - inset.bottom - STRIP - 230), [paperW, height, inset.top, inset.bottom]);
  const wall = useMemo(() => drawWall(width, height, t), [width, height, t]);

  const [page, setPage] = useState(() => pageOf(today));
  useEffect(() => { let n = 3; const step = () => (n-- ? requestAnimationFrame(step) : onReady?.()); step(); }, []);
  const [crossing, setCrossing] = useState<{ day: DayKey; draw: boolean } | null>(null);
  const [byHand, setByHand] = useState(false); // today was finished with a tap, so the writing may play
  const [sheet, setSheet] = useState<'settings' | DayKey | null>(null), [lastDay, setLastDay] = useState(today);
  const [edit, setEdit] = useState<string | 'new' | null>(null);
  const [slip, setSlip] = useState<SlipNote | null>(null);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null), scrolled = useRef(0), timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const later = (ms: number, f: () => void) => { timers.current.push(setTimeout(f, ms)); };
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  useEffect(() => { setPage(pageOf(today)); }, [today]);

  const list = listedTasks(plan), now = progress(plan, today), status = statusOf(plan, today, today), run = streak(plan, today);
  const earliest = Math.min(pageOf(today) - 12, ...plan.tasks.map(k => pageOf(k.from)));

  /* ----- crossing off ----- */
  const drawCross = (day: DayKey, wait: number) => later(wait, () => setCrossing(c => { if (c?.day !== day) return c; feel.cross(); return { day, draw: true }; }));
  const finish = (day: DayKey, wait: number) => {
    setCrossing({ day, draw: false });
    if (day === today) { setByHand(true); finishedAt.current = Date.now(); }
    if (sheet !== null) return; // waits until the sheet is closed
    if (page !== pageOf(today)) { setPage(pageOf(today)); wait += 620; }
    if (scrolled.current > 20) { scroll.current?.scrollTo({ y: 0, animated: true }); wait += 260; }
    drawCross(day, wait);
    AccessibilityInfo.announceForAccessibility(`Done for today. ${inRow(run + 1)}.`);
  };
  const toggle = (day: DayKey, id: string) => {
    const value = !isTaskDone(plan, day, id);
    setSlip(s => (s?.kind === 'day' ? null : s));
    onSetTask(day, id, value);
    if (value) {
      feel.stroke();
      if (statusOf(setTaskDone(plan, day, id, true), day, today) === 'done') finish(day, STRIKE_MS);
    } else {
      feel.undo();
      setCrossing(c => (c?.day === day ? null : c));
      if (day === today) setByHand(false);
    }
  };
  const finishedAt = useRef(0);
  const tapDay = (day: DayKey) => {
    if (day === today && Date.now() - finishedAt.current < 1500) return;
    if (day !== today || status === 'done') { setLastDay(day); setSheet(day); return; }
    if (doneCount(plan, today).total === 0) { setEdit('new'); return; }
    const before = plan;
    onSetDay(today, true); feel.stroke(); finish(today, STRIKE_MS);
    say('Everything crossed off for today', () => { feel.undo(); setCrossing(null); setByHand(false); onUndoDay(before, today); }, 'day');
  };
  const closeSheet = () => { Keyboard.dismiss(); setSheet(null); if (crossing && !crossing.draw) drawCross(crossing.day, 260); };

  /* ----- the list ----- */
  const count = useRef(0);
  const say = (text: string, undo: () => void, kind: SlipNote['kind'] = 'task') => setSlip({ id: ++count.current, text, undo, kind });
  const add = (title: string) => { if (!canAddTask(plan)) return false; setSlip(null); onAddTask(title); return true; };
  const remove = (id: string, title: string) => {
    const before = plan;
    setEdit(null); Keyboard.dismiss(); setByHand(false); onRemoveTask(id); feel.undo();
    say(`Deleted: ${title}`, () => onUndoRemove(before, id));
  };

  /* ----- keyboard: the line being written on stays above it ----- */
  const writing = useRef<Input | null>(null), root = useRef<ComponentRef<typeof View>>(null), [covered, setCovered] = useState(0), keys = useRef(0);
  const reveal = useCallback(() => {
    if (!keys.current) return;
    writing.current?.measureInWindow((_x, y, _w, h) => {
      const over = y + h + 72 - keys.current;
      if (over > 0) scroll.current?.scrollTo({ y: scrolled.current + over, animated: true });
    });
  }, []);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', e => {
      keys.current = e.endCoordinates.screenY;
      root.current?.measureInWindow((_x, y, _w, h) => setCovered(Math.max(0, y + h - e.endCoordinates.screenY)));
      setTimeout(reveal, 60);
    });
    const hide = Keyboard.addListener('keyboardDidHide', () => { keys.current = 0; setCovered(0); writing.current?.blur(); });
    return () => { show.remove(); hide.remove(); };
  }, [reveal]);
  const focusAt = (input: Input) => { writing.current = input; setTimeout(reveal, 60); };

  // The 12th task closes the writing line; the message that takes its place is scrolled into view.
  const full = !canAddTask(plan), wasFull = useRef(full);
  useEffect(() => {
    if (full && !wasFull.current) setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 350);
    wasFull.current = full;
  }, [full]);

  /* ----- the pad is as long as the wall you can see, or longer ----- */
  const [padH, setPadH] = useState(0), [moved, setMoved] = useState(false);
  const pad = useMemo(() => drawPad(padW, PIECE, t, themes.day), [padW, t]);
  const top = inset.top + STRIP, listTop = top + l.height - TUCK;

  const over = !!now?.over, firstTime = !now && !list.length;
  const shut = sheet !== null;
  const opened = sheet && sheet !== 'settings' ? sheet : lastDay, openedDay = planDay(plan, opened), openedCount = doneCount(plan, opened);
  const openedDone = statusOf(plan, opened, today) === 'done';

  return (
    <View ref={root} style={{ flex: 1 }} collapsable={false}>
      <Canvas style={StyleSheet.absoluteFill} pointerEvents="none"><Image image={wall} x={0} y={0} width={width} height={height} /></Canvas>
      <ScrollView
        ref={scroll} style={{ flex: 1 }} contentContainerStyle={{ minHeight: height, alignItems: 'center' }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
        overScrollMode="never" scrollEventThrottle={32} onScroll={e => { scrolled.current = e.nativeEvent.contentOffset.y; setMoved(scrolled.current > 8); }} importantForAccessibility={shut ? 'no-hide-descendants' : 'auto'} aria-hidden={shut}
      >
        <View style={{ position: 'absolute', top: top - PAD.top, left: 0, width, height: calendarHeight(l), zIndex: 1 }} pointerEvents="box-none">
          <WallCalendar width={width} l={l} faces={faces} t={t} plan={plan} today={today} page={page} first={earliest} last={pageOf(today) + 12}
            onPage={p => { setPage(p); feel.page(); }} onDay={tapDay} crossing={crossing} onCrossed={() => later(500, () => setCrossing(c => (c?.draw ? null : c)))} />
        </View>
        <View style={[styles.strip, { top: inset.top, left: (width - paperW) / 2, width: paperW }]} pointerEvents="box-none">
          {page !== pageOf(today) ? (
            <Press tint={t.print} accessibilityLabel="Back to today" onPress={() => { setPage(pageOf(today)); feel.page(); }} style={{ paddingBottom: 14 }}>
              <View style={[styles.tag, { backgroundColor: t.paper }]}><Icon name={page > pageOf(today) ? 'left' : 'right'} size={16} color={t.spot} /><Txt kind="small" maxFontSizeMultiplier={1.2} color={t.spot} style={{ fontFamily: scale.button.fontFamily }}>Today</Txt></View>
            </Press>
          ) : <View />}
          <Press tint={t.onWall} borderless accessibilityLabel="Settings" onPress={() => { setEdit(null); Keyboard.dismiss(); setSheet('settings'); }} style={{ alignItems: 'center', paddingBottom: 14 }}><Icon name="settings" size={24} color={t.onWall} /></Press>
        </View>

        <View style={{ marginTop: listTop, width: padW, flexGrow: 1, paddingTop: TUCK }} onLayout={e => setPadH(e.nativeEvent.layout.height)}>
          <View pointerEvents="none" style={{ position: 'absolute', top: 0, bottom: 0, left: -PAD_SIDE, right: -PAD_SIDE, overflow: 'hidden' }}>
            {Array.from({ length: Math.ceil(Math.max(padH, height) / (PIECE - 2)) }, (_, i) => (
              <Canvas key={i} style={{ width: padW + PAD_SIDE * 2, height: PIECE, marginTop: i ? -2 : 0, transform: [{ scaleY: i % 2 ? -1 : 1 }] }}><Image image={pad} x={0} y={0} width={padW + PAD_SIDE * 2} height={PIECE} /></Canvas>
            ))}
          </View>
          <View style={styles.head}>
            {firstTime ? (
              <>
                <Txt kind="title" color={t.print} accessibilityRole="header">Your first daily task</Txt>
                <Txt color={t.printSoft}>What will you do every day? Write one thing.</Txt>
              </>
            ) : over ? (
              <>
                <Txt kind="title" color={t.print} accessibilityRole="header">Your 30 days are over</Txt>
                <Txt color={t.print}>You crossed off {now!.finished} of {PLAN_DAYS} days.</Txt>
                <Press tint={t.onSpot} onPress={onStartAgain} style={[styles.button, { backgroundColor: t.spot }]}><Txt kind="button" color={t.onSpot}>Start the next 30 days</Txt></Press>
              </>
            ) : (
              <>
                {status !== 'done' || crossing?.draw === false ? (
                  <>
                    <Txt kind="title" color={t.print} accessibilityRole="header">Day {now?.day ?? 1} of {PLAN_DAYS}</Txt>
                    <View style={styles.streak}>
                      {run > 0 && run <= 45 && <Tally count={run} color={t.pen} />}
                      <Txt kind="small" color={t.printSoft}>{run > 0 ? inRow(run) : list.length ? 'Tap a task when it is done' : 'Write a task for every day'}</Txt>
                    </View>
                  </>
                ) : null}
                <DoneToday key={byHand ? 'plays' : 'still'} visible={status === 'done' && crossing?.draw !== false} streak={run} day={now?.day ?? 1} color={t.markerFlat} captionStyle={[scale.small, { color: t.printSoft }]} />
              </>
            )}
          </View>

          {list.map(task => (
            <View key={task.id} style={[styles.line, { borderColor: t.rule }]}>
              {edit === task.id
                ? <WriteRow start={task.title} label="Task" t={t} focus onSave={title => { onRenameTask(task.id, title); return true; }} onClose={() => setEdit(e => (e === task.id ? null : e))} onDelete={() => remove(task.id, task.title)} onFocusAt={focusAt} />
                : <TaskRow task={task} done={isTaskDone(plan, today, task.id)} later={task.from > today} t={t} onToggle={() => toggle(today, task.id)} onEdit={() => { setSlip(null); setEdit(task.id); }} />}
            </View>
          ))}
          <View style={[styles.line, { borderColor: t.rule }]}>
            {edit === 'new' || firstTime ? (
              <WriteRow label={firstTime ? 'Your first daily task' : 'New task'} placeholder={firstTime ? 'Maybe exercise' : 'New task'} t={t} focus={edit === 'new'} keep onSave={title => { setEdit('new'); return add(title); }} onClose={() => setEdit(e => (e === 'new' ? null : e))} onFocusAt={focusAt} />
            ) : canAddTask(plan) ? (
              <Press tint={t.print} onPress={() => setEdit('new')} style={styles.add}>
                <Icon name="plus" size={20} color={t.spot} /><Txt kind="button" color={t.spot}>Add a task</Txt>
              </Press>
            ) : null}
            {!canAddTask(plan) && <Txt kind="small" color={t.printSoft} style={{ paddingVertical: space.m }}>The list is full with {MAX_TASKS} tasks. Delete one to add another.</Txt>}
          </View>
          {/* the empty lines of the pad */}
          <View style={{ flexGrow: 1, minHeight: inset.bottom + covered + (slip ? 72 : 16), overflow: 'hidden' }} pointerEvents="none">
            {Array.from({ length: 12 }, (_, i) => <View key={i} style={{ position: 'absolute', left: space.l, right: space.l, top: i * ROW, height: 1, backgroundColor: t.rule, opacity: 0.55 }} />)}
          </View>
        </View>
      </ScrollView>
      {moved && inset.top > 0 && <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: inset.top, backgroundColor: t.wall, opacity: 0.94 }} />}

      <Slip note={slip} bottom={Math.max(inset.bottom, covered)} t={t} onEnd={() => setSlip(null)} />
      <Sheet open={sheet === 'settings'} title="Settings" t={t} onClose={closeSheet}>
        <Settings plan={plan} t={t} onSetReminder={onSetReminder} onSetSound={onSetSound} onOpenPhoneSettings={onOpenPhoneSettings} />
      </Sheet>
      <Sheet open={shut && sheet !== 'settings'} title={longDay(opened)} t={t} onClose={closeSheet}
        note={[opened === today ? 'Today' : null, openedDay && `Day ${openedDay} of ${PLAN_DAYS}`, openedDone ? 'Finished' : `${openedCount.done} of ${openedCount.total} done`].filter(Boolean).join(', ')}>
        {tasksOn(plan, opened).map((task, i) => (
          <View key={task.id} style={[i > 0 && { borderTopWidth: 1, borderColor: t.rule }]}><TaskRow task={task} done={isTaskDone(plan, opened, task.id)} t={t} onToggle={() => toggle(opened, task.id)} /></View>
        ))}
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  strip: { position: 'absolute', zIndex: 2, flexDirection: 'row', justifyContent: 'space-between', height: TOUCH },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 2, borderRadius: radius.paper, paddingVertical: 4, paddingLeft: 6, paddingRight: 10, boxShadow: '1px 2px 4px rgba(10,20,18,0.4)' },
  head: { minHeight: 108, justifyContent: 'center', paddingHorizontal: space.l, paddingTop: space.l, paddingBottom: space.m, gap: 2 },
  streak: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.s, minHeight: 22 },
  line: { borderTopWidth: 1, marginHorizontal: space.l },
  add: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: 14, minHeight: ROW },
  button: { alignSelf: 'flex-start', borderRadius: radius.button, paddingHorizontal: space.l, marginTop: space.s },
});
