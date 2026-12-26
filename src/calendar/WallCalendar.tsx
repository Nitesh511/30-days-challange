import { Canvas, Group, Image, Path, Skia, Text as Ink, type SkFont, type SkImage, type SkPath } from '@shopify/react-native-skia';
import { memo, useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { addDays, addMonths, daysBetween, parts, type DayKey } from '../logic/dates.ts';
import { canOpenDay, PLAN_DAYS, statusOf, type Plan } from '../logic/plan.ts';
import { MarkerCross, PageTurn, PencilMark } from '../motion';
import { themes, type Theme } from '../theme.ts';
import { Press } from '../ui/Press.tsx';
import { squareLabel } from '../ui/words.ts';
import { drawBack, drawBinding, drawPage, numeralBase, PAD, ringPath, sheetPath, type Faces } from './draw.ts';
import { MONTHS, monthLayout, type PageLayout, type Square } from './layout.ts';

/** Finished pages are kept: the one you see and its neighbours. */
const pages = new Map<string, SkImage>();
function pageImage(l: PageLayout, faces: Faces, t: Theme, index: number) {
  const key = `${index}|${l.width}|${l.height}|${t.lamp}`;
  let image = pages.get(key);
  if (!image) {
    image = drawPage(l, faces, themes.day, t.lamp, Math.floor(index / 12), index % 12);
    if (pages.size >= 5) pages.delete(pages.keys().next().value!);
  } else pages.delete(key);
  pages.set(key, image);
  return image;
}

type Mark = { square: Square; kind: 'done' | 'some' };
interface Written { marks: Mark[]; today?: Square; goal?: Square }

/** What was written on one month. `skip` is the day whose X is being drawn right now. */
function written(l: PageLayout, plan: Plan, today: DayKey, index: number, skip: DayKey | null): Written {
  const { squares } = monthLayout(l, Math.floor(index / 12), index % 12), goal = plan.startDay && addDays(plan.startDay, PLAN_DAYS - 1);
  const marks: Mark[] = [];
  for (const square of squares) {
    if (square.key > today || square.key === skip) continue;
    const s = statusOf(plan, square.key, today);
    if (s === 'done' || s === 'some') marks.push({ square, kind: s });
  }
  return { marks, today: squares.find(s => s.key === today), goal: squares.find(s => s.key === goal) };
}

const seedOf = (day: DayKey) => daysBetween('2020-01-01', day);
const box = (s: Square) => ({ x: s.x, y: s.y, width: s.width, height: s.height, seed: seedOf(s.key) });

/** A whole page: paper, print and everything written on it. Also drawn away from the screen for the page turn, so it lives on props only. */
function MonthSheet({ l, image, w, shape, pen, hand }: { l: PageLayout; image: SkImage; w: Written; shape: SkPath; pen: string; hand: SkFont }) {
  return (
    <Group>
      <Image image={image} x={0} y={0} width={l.width} height={l.height} fit="fill" />
      <Group clip={shape}>
        {w.goal && (
          <Group origin={{ x: w.goal.x + w.goal.width / 2, y: w.goal.y + w.goal.height }} transform={[{ rotate: -0.05 }]} blendMode="multiply">
            <Ink text="day 30" font={hand} color={pen} x={w.goal.x + (w.goal.width - hand.getTextWidth('day 30')) / 2} y={w.goal.y + w.goal.height - 4.5} />
          </Group>
        )}
        {w.today && <Path path={ringPath(w.today.x + w.today.width / 2, numeralBase(w.today.y, w.today.height) - 8.4, Math.min(19, l.cellW * 0.44), 15.5, seedOf(w.today.key))} color={pen} opacity={0.9} blendMode="multiply" />}
        {w.marks.map(m => (m.kind === 'done' ? <MarkerCross key={m.square.key} {...box(m.square)} /> : <PencilMark key={m.square.key} {...box(m.square)} />))}
      </Group>
    </Group>
  );
}

export interface WallCalendarProps {
  /** Width of the screen; the calendar hangs in the middle of it. */
  width: number; l: PageLayout; faces: Faces; t: Theme; plan: Plan; today: DayKey;
  /** year * 12 + month of the page on top. */
  page: number; first: number; last: number;
  onPage: (page: number) => void; onDay: (day: DayKey) => void;
  /** The day that gets its X: kept empty while waiting, then drawn. */
  crossing: { day: DayKey; draw: boolean } | null; onCrossed: () => void;
}

export const calendarHeight = (l: PageLayout) => l.height + PAD.top + PAD.bottom;

export const WallCalendar = memo(function WallCalendar({ width, l, faces, t, plan, today, page, first, last, onPage, onDay, crossing, onCrossed }: WallCalendarProps) {
  const left = Math.round((width - l.width) / 2);
  const back = useMemo(() => drawBack(l, t, themes.day), [l, t]), wire = useMemo(() => drawBinding(l, t), [l, t]);
  const shape = useMemo(() => sheetPath(l, 1, false), [l]), hand = useMemo(() => Skia.Font(faces.hand, 11.5), [faces]);
  const skip = crossing?.day ?? null;

  // The pages on both sides are printed while nothing happens, so the first turn does not wait.
  useEffect(() => {
    const timers = [1, -1].map((d, i) => setTimeout(() => pageImage(l, faces, t, page + d), 700 + i * 250));
    return () => timers.forEach(clearTimeout);
  }, [l, faces, t, page]);

  const version = useMemo(() => [page - 1, page, page + 1].map(i => { const w = written(l, plan, today, i, skip); return w.marks.map(m => m.square.key + m.kind).join() + w.goal?.key; }).join('|') + today + l.width + l.height + t.dark, [page, plan, today, skip, l, t]);
  const month = monthLayout(l, Math.floor(page / 12), page % 12), square = crossing && month.squares.find(s => s.key === crossing.day);
  const turn = (d: number) => { const to = page + d; if (to >= first && to <= last) onPage(to); };
  const swipe = Gesture.Pan().activeOffsetX([-16, 16]).failOffsetY([-14, 14]).runOnJS(true)
    .onEnd(e => { if (Math.abs(e.translationX) > 36 || Math.abs(e.velocityX) > 500) turn(e.translationX < 0 ? 1 : -1); });
  const near = (d: number) => { const m = addMonths(Math.floor(page / 12), page % 12, d); return `Go to ${MONTHS[m.month]} ${m.year}`; };

  return (
    <GestureDetector gesture={swipe}>
      <View collapsable={false} style={{ width, height: l.height + PAD.top }}>
        <View pointerEvents="none" style={StyleSheet.absoluteFill} importantForAccessibility="no-hide-descendants">
          <Canvas style={{ width, height: calendarHeight(l) }}>
            <Image image={back} x={left - PAD.left} y={0} width={l.width + PAD.left + PAD.right} height={calendarHeight(l)} fit="fill" />
            <Group transform={[{ translateX: left }, { translateY: PAD.top }]}>
              <PageTurn page={page} width={l.width} height={l.height} version={version} paper={t.dark ? t.paper : t.paperShade}
                renderPage={i => <MonthSheet l={l} image={pageImage(l, faces, t, i)} w={written(l, plan, today, i, skip)} shape={shape} pen={t.pen} hand={hand} />}>
                {crossing?.draw && square ? <MarkerCross key={crossing.day} {...box(square)} play onDone={onCrossed} /> : null}
              </PageTurn>
            </Group>
            <Image image={wire} x={left - PAD.left} y={0} width={l.width + PAD.left + PAD.right} height={30 + PAD.top} fit="fill" />
          </Canvas>
        </View>
        <Press tint={t.print} accessibilityLabel={near(-1)} disabled={page <= first} onPress={() => turn(-1)} style={[styles.abs, { left: left + 2, top: PAD.top + l.headY, width: l.miniW + 14, height: l.headH }]} />
        <View accessible accessibilityRole="header" accessibilityLabel={`${MONTHS[month.month]} ${month.year}`} style={[styles.abs, { left: left + l.miniW + 18, right: left + l.miniW + 18, top: PAD.top + l.headY, height: l.headH }]} />
        <Press tint={t.print} accessibilityLabel={near(1)} disabled={page >= last} onPress={() => turn(1)} style={[styles.abs, { right: left + 2, top: PAD.top + l.headY, width: l.miniW + 14, height: l.headH }]} />
        {month.squares.map(s => {
          const active = s.key === today || canOpenDay(plan, s.key, today);
          return (
            <Press key={s.key} tint={t.print} disabled={!active} accessibilityLabel={squareLabel(plan, s.key, today)} accessibilityState={{ disabled: !active }} onPress={() => onDay(s.key)}
              style={[styles.abs, { minWidth: 0, minHeight: 0, left: left + s.x, top: PAD.top + s.y, width: s.width, height: s.height }]} />
          );
        })}
      </View>
    </GestureDetector>
  );
});

export const pageOf = (day: DayKey) => { const p = parts(day); return p.year * 12 + p.month; };

const styles = StyleSheet.create({ abs: { position: 'absolute' } });
