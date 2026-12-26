import { Shader, Vertices } from '@shopify/react-native-skia';
import { useMemo } from 'react';
import { useDerivedValue, type SharedValue } from 'react-native-reanimated';
import { hand, inkEffect, NO_STROKE, strokesUniforms, type Stroke } from './ink';
import { penMove } from './MarkerCross';

/**
 * One marker line along any way. The ink is worked out on a straight line, and a narrow band of paper bends it along the way.
 * So a letter has the same ends, streaks and pools as the X.
 */
export function MarkerLine({ points, length, half, seed, take, from, ms, time, dry = 0.5 }: {
  points: { x: number; y: number }[]; length: number; half: number; seed: number; take: [number, number, number];
  from: number; ms: number; time: SharedValue<number> | number; dry?: number;
}) {
  // Multiply reads the paper once for each drawing, so a band that crosses itself would rub out its own start.
  // Where the way has turned far enough to meet itself, a new band begins.
  const bands = useMemo(() => {
    const side = half * 1.35 + 1.5, end = half * 2 + 1.5, n = points.length;
    type XY = { x: number; y: number };
    const way = (i: number) => { const a = points[Math.max(0, i - 1)], b = points[Math.min(n - 1, i + 1)], l = Math.hypot(b.x - a.x, b.y - a.y) || 1; return { x: (b.x - a.x) / l, y: (b.y - a.y) / l }; };
    const out: { vertices: XY[]; textures: XY[]; indices: number[] }[] = [];
    let vertices: XY[] = [], textures: XY[] = [], along = 0, turned = 0;
    const put = (x: number, y: number, d: XY, s: number) => {
      vertices.push({ x: x + d.y * side, y: y - d.x * side }, { x: x - d.y * side, y: y + d.x * side });
      textures.push({ x: s, y: -side }, { x: s, y: side });
    };
    const close = () => {
      const indices: number[] = [];
      for (let k = 0; k + 3 < vertices.length; k += 2) indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
      out.push({ vertices, textures, indices });
      vertices = []; textures = []; turned = 0;
    };
    let before = way(0);
    put(points[0].x - before.x * end, points[0].y - before.y * end, before, -end);
    for (let i = 0; i < n; i++) {
      const d = way(i);
      if (i) along += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
      put(points[i].x, points[i].y, d, along);
      turned += Math.abs(Math.atan2(before.x * d.y - before.y * d.x, before.x * d.x + before.y * d.y));
      before = d;
      if (turned > 2.4 && i < n - 1) { close(); put(points[i].x, points[i].y, d, along); }
    }
    put(points[n - 1].x + before.x * end, points[n - 1].y + before.y * end, before, along + end);
    close();
    return out;
  }, [points, half]);
  const fixed = useMemo(() => {
    const r = hand(seed);
    const s: Stroke = {
      line: [0, 0, length, 0], bend: [0, 0, 1 + r.next() * 90, r.near(-0.35, 0.35)],
      felt: [half * r.near(0.94, 1.06), dry * r.near(0.3, 1), r.near(0.4, 0.9), r.near(0.3, 0.9)], end: [r.near(0.6, 0.95), 0, r.next() < 0.5 ? -1 : 1, 0],
    };
    return strokesUniforms(s, NO_STROKE, take);
  }, [length, half, seed, take, dry]);
  const uniforms = useDerivedValue(() => {
    const t = (typeof time === 'number' ? time : time.value) - from;
    return { ...fixed, head: [t <= 0 ? -1 : penMove(t / ms), -1], rest: [Math.min(1, Math.max(0, (t - ms) / 110)), 0] };
  }, [fixed, time, from, ms]);
  return (
    <>
      {bands.map((b, i) => (
        <Vertices key={i} vertices={b.vertices} textures={b.textures} indices={b.indices} mode="triangles" blendMode="multiply">
          <Shader source={inkEffect()} uniforms={uniforms} />
        </Vertices>
      ))}
    </>
  );
}
