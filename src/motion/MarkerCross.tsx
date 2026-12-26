import { Group, Image, rect, Rect, Shader, Skia, type SkImage } from '@shopify/react-native-skia';
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { PixelRatio } from 'react-native';
import { cancelAnimation, Easing, useDerivedValue, useReducedMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { crossRoom, crossStrokes, graphiteEffect, hand, INK, inkEffect, strokesUniforms, takeOf } from './ink';
import { snapshot } from './snapshot';
import { CROSS, CROSS_MS } from './timing';

export type MarkProps = { x: number; y: number; width: number; height: number; seed: number };
export type MarkerCrossProps = MarkProps & { play?: boolean; onDone?: () => void };

const END = CROSS_MS + CROSS.settle;
const SOAK = 150;

/** A real hand: gathers speed, is quickest just before the middle, then brakes. No jerk at either end. */
export const penMove = (t: number) => {
  'worklet';
  const u = Math.pow(Math.min(1, Math.max(0, t)), 0.86);
  return u * u * u * (10 - 15 * u + 6 * u * u);
};

/** Where both strokes are at t milliseconds. */
const at = (t: number) => {
  'worklet';
  const two = CROSS.first + CROSS.lift;
  const soak = (ms: number) => Math.min(1, Math.max(0, ms / SOAK));
  return {
    head: [t <= 0 ? -1 : penMove(t / CROSS.first), t < two ? -1 : penMove((t - two) / CROSS.second)],
    rest: [soak(t - CROSS.first), soak(t - CROSS_MS)],
  };
};

const snap = (v: number) => { const d = PixelRatio.get(); return Math.round(v * d) / d; };

// ---- Finished crosses are kept as small pictures, made one at a time when nothing else is happening. ----
const kept = new Map<string, SkImage>();
const waiting: { key: string; make: () => SkImage | null; tell: (i: SkImage) => void }[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;
let canKeep = true;
const work = () => {
  timer = null;
  const job = waiting.shift();
  if (job && canKeep) {
    const image = kept.get(job.key) ?? job.make();
    if (image) {
      kept.set(job.key, image);
      if (kept.size > 96) kept.delete(kept.keys().next().value!);
      job.tell(image);
    } else canKeep = false; // this phone cannot; the live drawing stays, which looks the same
  }
  if (waiting.length && canKeep) timer = setTimeout(work, 12);
};

function picture(w: number, h: number, room: number, seed: number): SkImage | null {
  try {
    const d = PixelRatio.get(), W = Math.ceil((w + room * 2) * d), H = Math.ceil((h + room * 2) * d);
    const [a, b] = crossStrokes(w, h, seed), effect = inkEffect(), all: Record<string, unknown> = { ...strokesUniforms(a, b, takeOf(INK)), ...at(END) };
    const list: number[] = [];
    for (let i = 0; i < effect.getUniformCount(); i++) list.push(...[all[effect.getUniformName(i)] as number | number[]].flat());
    const paint = Skia.Paint();
    paint.setShader(effect.makeShader(list));
    return snapshot(W, H, canvas => {
      canvas.scale(d, d);
      canvas.translate(room, room);
      canvas.drawRect(Skia.XYWHRect(-room, -room, w + room * 2, h + room * 2), paint);
    });
  } catch {
    return null;
  }
}

/** The X at one moment in time. Also used by the lab to look at single moments. */
export function CrossInk({ x, y, width: w, height: h, seed, time }: MarkProps & { time: SharedValue<number> | number }) {
  const room = crossRoom(w, h);
  const fixed = useMemo(() => { const [a, b] = crossStrokes(w, h, seed); return strokesUniforms(a, b, takeOf(INK)); }, [w, h, seed]);
  const uniforms = useDerivedValue(() => ({ ...fixed, ...at(typeof time === 'number' ? time : time.value) }), [fixed, time]);
  return (
    <Group transform={[{ translateX: snap(x) }, { translateY: snap(y) }]}>
      <Rect x={-room} y={-room} width={w + room * 2} height={h + room * 2} blendMode="multiply">
        <Shader source={inkEffect()} uniforms={uniforms} />
      </Rect>
    </Group>
  );
}

/** A finished X. */
const StillCross = memo(function StillCross({ x, y, width: w, height: h, seed }: MarkProps) {
  const room = crossRoom(w, h), key = `${w}|${h}|${seed}|${PixelRatio.get()}`;
  const [made, setMade] = useState<{ key: string; image: SkImage } | null>(null);
  const image = made?.key === key ? made.image : kept.get(key);
  const uniforms = useMemo(() => { const [a, b] = crossStrokes(w, h, seed); return { ...strokesUniforms(a, b, takeOf(INK)), ...at(END) }; }, [w, h, seed]);
  useEffect(() => {
    if (kept.has(key) || !canKeep) return;
    const job = { key, make: () => picture(w, h, room, seed), tell: (i: SkImage) => setMade({ key, image: i }) };
    waiting.push(job);
    timer ??= setTimeout(work, 350);
    return () => { const i = waiting.indexOf(job); if (i >= 0) waiting.splice(i, 1); };
  }, [key]);
  const d = PixelRatio.get(), left = snap(x), top = snap(y);
  return image
    ? <Image image={image} x={left - room} y={top - room} width={image.width() / d} height={image.height() / d} fit="fill" blendMode="multiply" />
    : (
      <Group transform={[{ translateX: left }, { translateY: top }]}>
        <Rect rect={rect(-room, -room, w + room * 2, h + room * 2)} blendMode="multiply"><Shader source={inkEffect()} uniforms={uniforms} /></Rect>
      </Group>
    );
});

function PlayedCross({ onDone, onStill, ...mark }: MarkProps & { onDone: () => void; onStill: () => void }) {
  const time = useSharedValue(0);
  useEffect(() => {
    const linear = Easing.linear;
    time.value = withTiming(CROSS_MS, { duration: CROSS_MS, easing: linear }, ok => {
      'worklet';
      if (!ok) return;
      scheduleOnRN(onDone);
      time.value = withTiming(END, { duration: END - CROSS_MS, easing: linear }, ok2 => { 'worklet'; if (ok2) scheduleOnRN(onStill); });
    });
    return () => cancelAnimation(time);
  }, []);
  return <CrossInk {...mark} time={time} />;
}

/** A red marker X over one square. Inside a Skia Canvas, after the paper and the number. */
export function MarkerCross({ play = false, onDone, ...mark }: MarkerCrossProps) {
  const still = useReducedMotion();
  const done = useRef(onDone);
  done.current = onDone;
  // Counts the times it is drawn. 0 = nothing is moving.
  const [run, setRun] = useState(play && !still ? 1 : 0);
  const was = useRef(play);
  useLayoutEffect(() => {
    if (play && !was.current && !still) setRun(n => n + 1);
    was.current = play;
  }, [play]);
  useEffect(() => { if (play && still) done.current?.(); }, [play, still]);
  if (!run) return <StillCross {...mark} />;
  return <PlayedCross key={run} {...mark} onDone={() => done.current?.()} onStill={() => setRun(0)} />;
}

/** A day where only a part is done: one short pencil line, low in the square. Half an X, in grey. */
export function PencilMark({ x, y, width: w, height: h, seed }: MarkProps) {
  const uniforms = useMemo(() => {
    const r = hand(seed + 7919), m = Math.min(w, h), size = m * r.near(0.30, 0.38);
    const cx = w * r.near(0.60, 0.70), cy = h * r.near(0.62, 0.70), lean = r.near(0.62, 0.95);
    return {
      line: [cx + size * 0.5, cy - size * 0.5 * lean, cx - size * 0.5, cy + size * 0.5 * lean],
      bend: [m * r.near(-0.03, 0.05), r.next() * 90], lead: [Math.max(0.6, m * 0.0135), 1.05], take: takeOf('#4A4C51'),
    };
  }, [w, h, seed]);
  return (
    <Group transform={[{ translateX: snap(x) }, { translateY: snap(y) }]}>
      <Rect x={0} y={0} width={w} height={h} blendMode="multiply"><Shader source={graphiteEffect()} uniforms={uniforms} /></Rect>
    </Group>
  );
}
