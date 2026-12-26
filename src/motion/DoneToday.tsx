import { Canvas, Group } from '@shopify/react-native-skia';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { PixelRatio, Text, View, type StyleProp, type TextStyle } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useDerivedValue, useReducedMotion, useSharedValue, withDelay, withTiming, type SharedValue } from 'react-native-reanimated';
import { hand, INK, takeOf } from './ink';
import { write } from './lettering';
import { MarkerLine } from './MarkerLine';
import { CROSS_MS, DONE_MS } from './timing';

export type DoneTodayProps = {
  visible: boolean; streak: number; day: number;
  /** Wait before writing starts, ms. Default: the time the X needs. Give 0 if you set visible from the X's onDone. */
  delay?: number;
  /** Marker colour. Default the ink red. */
  color?: string;
  /** Style of the small line under the writing (font, size, colour). */
  captionStyle?: StyleProp<TextStyle>;
};

const MARK_MS = 130, REST = 1e6, MOST_MARKS = 30;
/** The mark of today is made after a short breath. */
const MARK_AT = DONE_MS + 90;
export const DONE_END = MARK_AT + MARK_MS + 140;

/** The number of days in a row, counted the way people do on paper: four lines and one across. */
function marksOf(n: number, seed: number) {
  const r = hand(seed + 31), step = 6.6, out: { points: { x: number; y: number }[]; length: number }[] = [];
  let x = 5;
  for (let i = 0; i < n; i++) {
    const k = i % 5;
    const a = k < 4 ? { x: x + r.near(-0.6, 0.9), y: 4.5 + r.near(-1.2, 1.2) } : { x: x - 4 * step - 1.5 + r.near(-1, 1), y: 18 + r.near(-1.5, 1.5) };
    const b = k < 4 ? { x: x + r.near(-1.4, 0.4), y: 22 + r.near(-1.2, 1.2) } : { x: x - 1 + r.near(0, 2), y: 8 + r.near(-1.5, 1.5) };
    const c = { x: (a.x + b.x) / 2 + r.near(-0.5, 0.5), y: (a.y + b.y) / 2 + r.near(-0.5, 0.5) };
    out.push({ points: [a, c, b], length: Math.hypot(c.x - a.x, c.y - a.y) + Math.hypot(b.x - c.x, b.y - c.y) });
    x += k < 3 ? step : k === 3 ? step * 0.9 : step * 0.8 + 3;
  }
  return { marks: out, width: Math.ceil(x + 3), height: 27 };
}

const captionOf = (streak: number, day: number) => (streak > 1 ? `${streak} days in a row` : `Day ${day} is finished`);

/** The drawing at one moment, ms after the pen touches the paper. */
export function DoneInk({ streak, day, color = INK, captionStyle, time, caption }: Omit<DoneTodayProps, 'visible' | 'delay'> & { time: SharedValue<number> | number; caption?: any }) {
  const scale = 1.46 * Math.min(1.25, Math.max(1, PixelRatio.getFontScale())), take = useMemo(() => takeOf(color), [color]);
  const text = useMemo(() => write(day * 13 + streak, scale, 9, 19.5 * scale + 6, DONE_MS), [day, streak, scale]);
  const count = useMemo(() => (streak > 1 && streak <= MOST_MARKS ? marksOf(streak, day) : null), [streak, day]);
  // The marks of the days before come up quietly while the pen is writing; then today's mark is made.
  const older = useDerivedValue(() => Math.min(1, Math.max(0, (typeof time === 'number' ? time : time.value) - 200) / 350), [time]);
  const high = Math.ceil(27.5 * scale + 6), wide = Math.ceil(Math.max(text.width + 22, count?.width ?? 0));
  // Up to three groups of marks fit beside the words. More of them get their own line.
  const beside = count !== null && streak <= 15;
  return (
    <View>
      <Canvas style={{ width: wide, height: high + (count ? count.height : 0) }}>
        {text.strokes.map((s, i) => <MarkerLine key={i} {...s} half={1.36 * scale} seed={day * 97 + i} take={take} time={time} />)}
        {count && (
          <Group transform={[{ translateX: 3 }, { translateY: high }]} opacity={older}>
            {count.marks.map((m, i) => <MarkerLine key={i} {...m} half={1.25} seed={day * 31 + i} take={take} dry={0.8} from={MARK_AT} ms={MARK_MS} time={i === streak - 1 ? time : REST} />)}
          </Group>
        )}
      </Canvas>
      <View style={{ minHeight: 27, justifyContent: 'center', paddingLeft: beside ? count.width + 10 : 6, marginTop: beside ? -count.height : 0 }}>
        {caption ?? <Text style={[{ fontSize: 16, lineHeight: 22 }, captionStyle]}>{captionOf(streak, day)}</Text>}
      </View>
    </View>
  );
}

/** "Done for today!", written with the marker that made the X. Then it stays on the paper. */
export function DoneToday({ visible, delay = CROSS_MS + 120, ...ink }: DoneTodayProps) {
  const still = useReducedMotion();
  const time = useSharedValue(visible ? REST : 0);
  const was = useRef(visible);
  const [ready, setReady] = useState(visible);
  useLayoutEffect(() => {
    if (was.current === visible) return;
    was.current = visible;
    cancelAnimation(time);
    if (!visible) { time.value = 0; setReady(false); return; }
    time.value = still ? REST : 0;
    setReady(true);
    if (!still) time.value = withDelay(delay, withTiming(DONE_END, { duration: DONE_END, easing: Easing.linear }, ok => { 'worklet'; if (ok) time.value = REST; }));
  }, [visible]);
  useEffect(() => () => cancelAnimation(time), []);
  const fade = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, (time.value - DONE_MS * 0.9) / 220)) }));
  if (!visible || !ready) return null;
  const words = captionOf(ink.streak, ink.day);
  return (
    <View accessible accessibilityLiveRegion="polite" accessibilityLabel={`Done for today. ${words}.`} pointerEvents="none">
      <DoneInk {...ink} time={time} caption={<Animated.Text style={[{ fontSize: 16, lineHeight: 22 }, ink.captionStyle, fade]}>{words}</Animated.Text>} />
    </View>
  );
}
