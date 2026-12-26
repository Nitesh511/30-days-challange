import { Canvas, Group, Rect, Shader } from '@shopify/react-native-skia';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useDerivedValue, useReducedMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { hand, inkEffect, NO_STROKE, strokesUniforms, takeOf, type Stroke } from './ink';
import { penMove } from './MarkerCross';
import { STRIKE_MS, STRIKE_UNDO_MS } from './timing';

export type StrikeLine = { x: number; y: number; width: number };
export type TaskStrikeProps = { width: number; height: number; lines: StrikeLine[]; seed: number; done: boolean; color: string };

/** Space around the words: the pen starts before the first letter and stops after the last. */
const ROOM = 12;
const SOAK = 110;
/** The next line starts a little before the hand is quite still. */
const NEXT = 190;

export const strikeTime = (lines: number) => STRIKE_MS + Math.max(0, lines - 1) * NEXT;

function strikeStroke(l: StrikeLine, seed: number): Stroke {
  const r = hand(seed);
  const long = Math.min(1, l.width / 160);
  return {
    line: [l.x - r.near(2, 6), l.y + r.near(-1.4, 1.8), l.x + l.width + r.near(1, 8), l.y + r.near(-2.2, 1.2)],
    bend: [r.near(-2.2, 1.6) * long, r.near(-0.9, 0.9) * long, 1 + r.next() * 90, r.near(-0.5, 0.5)],
    felt: [r.near(1.45, 1.75), r.near(0.45, 1), r.near(0.5, 1), r.near(0.3, 1)],
    end: [r.near(0.5, 0.9), r.next() < 0.4 ? 0.8 : 0, r.next() < 0.5 ? -1 : 1, 0],
  };
}

function Line({ line, index, seed, take, time }: { line: StrikeLine; index: number; seed: number; take: [number, number, number]; time: SharedValue<number> | number }) {
  const fixed = useMemo(() => strokesUniforms(strikeStroke(line, seed + index * 101), NO_STROKE, take, 0.95), [line.x, line.y, line.width, seed, index, take]);
  const uniforms = useDerivedValue(() => {
    const t = (typeof time === 'number' ? time : time.value) - index * NEXT;
    return { ...fixed, head: [t <= 0 ? -1 : penMove(t / STRIKE_MS), -1], rest: [Math.min(1, Math.max(0, (t - STRIKE_MS) / SOAK)), 0] };
  }, [fixed, time, index]);
  return <Rect x={line.x - ROOM} y={line.y - 9} width={line.width + ROOM * 2} height={18}><Shader source={inkEffect()} uniforms={uniforms} /></Rect>;
}

/** The drawing alone, at one moment. */
export const StrikeInk = memo(function StrikeInk({ width, height, lines, seed, color, time }: Omit<TaskStrikeProps, 'done'> & { time: SharedValue<number> | number }) {
  const take = useMemo(() => takeOf(color), [color]);
  return (
    <Canvas style={{ width: width + ROOM * 2, height: height + ROOM * 2 }}>
      <Group transform={[{ translateX: ROOM }, { translateY: ROOM }]}>
        {lines.map((l, i) => <Line key={i} line={l} index={i} seed={seed} take={take} time={time} />)}
      </Group>
    </Canvas>
  );
});

/** The marker through the words of a finished task. Lies over the text and never takes a touch. */
export function TaskStrike({ done, ...ink }: TaskStrikeProps) {
  const still = useReducedMotion();
  const end = strikeTime(ink.lines.length) + SOAK;
  const time = useSharedValue(done ? 1e6 : 0);
  const shown = useSharedValue(done ? 1 : 0);
  // No canvas at all for a task that is not crossed: a list of twelve tasks costs nothing.
  const [here, setHere] = useState(done);
  const was = useRef(done);

  useEffect(() => {
    if (was.current === done) return;
    was.current = done;
    if (done) {
      setHere(true);
      cancelAnimation(shown);
      shown.value = 1;
      if (still) time.value = 1e6;
      else {
        time.value = 0;
        time.value = withTiming(end, { duration: end, easing: Easing.linear }, ok => { 'worklet'; if (ok) time.value = 1e6; });
      }
    } else if (still) { time.value = 0; setHere(false); }
    else shown.value = withTiming(0, { duration: STRIKE_UNDO_MS, easing: Easing.out(Easing.quad) }, ok => { 'worklet'; if (ok) { time.value = 0; scheduleOnRN(setHere, false); } });
  }, [done, still, end]);

  const fade = useAnimatedStyle(() => ({ opacity: shown.value }));
  if (!here && !done) return null;
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: -ROOM, top: -ROOM }, fade]}>
      <StrikeInk {...ink} time={time} />
    </Animated.View>
  );
}
