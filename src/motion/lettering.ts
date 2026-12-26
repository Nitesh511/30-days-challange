import { hand } from './ink';

/*
 * "Done for today!" written with the marker. Not a font: these are the ways the pen goes, in units
 * (line at y = 0, up is minus, a capital is 17 high), so it can be drawn stroke by stroke with the same ink as the X.
 */
type P = [number, number];
type Letter = { wide: number; strokes: P[][] };
const L: Record<string, Letter> = {
  D: { wide: 14.6, strokes: [[[0.6, -17.2], [0.2, -8], [0.5, 0.2]], [[-2, -16.2], [4.5, -17], [10.6, -13], [11.6, -7.2], [8.2, -1.8], [2.6, 0.4], [-1.4, 0.2]]] },
  o: { wide: 11.4, strokes: [[[7.2, -9.2], [3.8, -10.2], [0.6, -7], [0.7, -2.4], [4, 0.2], [7.7, -1.8], [8.5, -6], [6.4, -9.6], [4.2, -9.9]]] },
  n: { wide: 10.9, strokes: [[[0, -10], [0.3, -5], [0.3, 0]], [[0.4, -5], [2.6, -8.9], [5.6, -9.8], [7.4, -7.4], [7.7, -3.4], [8.3, 0.2]]] },
  e: { wide: 10.6, strokes: [[[0.8, -4.9], [4.4, -5.1], [7.8, -6.5], [6.9, -9.4], [3.9, -10], [0.9, -7.4], [0.7, -3], [3.4, 0], [6.4, -0.3], [8.7, -2.2]]] },
  f: { wide: 8.2, strokes: [[[7.4, -16.2], [5, -17.6], [2.9, -14.8], [2.5, -8], [2.3, 0.6]], [[-1.2, -9.3], [2.4, -9.7], [6.4, -10.3]]] },
  r: { wide: 7.8, strokes: [[[0, -10], [0.3, -5], [0.3, 0.1]], [[0.4, -4.8], [2.2, -8.5], [4.4, -9.9], [6.6, -9.2]]] },
  t: { wide: 9.2, strokes: [[[2.7, -15.6], [2.4, -8], [2.8, -1.8], [4.8, 0.1], [7, -1]], [[-1.4, -9.8], [2.4, -10.2], [6.8, -10.9]]] },
  d: { wide: 11.8, strokes: [[[7.4, -8.6], [4.2, -10], [0.8, -7], [0.7, -2.6], [3.4, 0], [6.6, -2.2], [7.9, -6]], [[8.7, -17.6], [8, -9], [8.1, -3], [9, 0.2]]] },
  a: { wide: 11.4, strokes: [[[7.3, -8.8], [4.2, -10.1], [0.8, -7], [0.7, -2.6], [3.2, 0], [6.2, -2.2], [7.6, -6.4]], [[7.9, -9.9], [7.5, -4.6], [8, -1], [9.6, 0.1]]] },
  y: { wide: 10.6, strokes: [[[0.2, -10], [0.8, -5.4], [3.2, -2.9], [5.8, -4.2], [7.6, -8]], [[8.6, -10.1], [7.8, -4], [6, 2.6], [2.8, 6.2], [-0.8, 5.6]]] },
  '!': { wide: 4, strokes: [[[2.3, -17.6], [1.7, -11], [1.2, -5.4]], [[0.7, -0.6], [1.0, -0.1]]] },
};
export const WORDS = 'Done for today!';
const SPACE = 6.4;

export interface Written {
  /** The way of the pen, points about 1 dp apart. */
  points: { x: number; y: number }[];
  length: number;
  /** When it starts, and how long it takes, ms. */
  from: number; ms: number;
}

/** A smooth way through the points of one stroke. */
function smooth(p: P[]): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [], get = (i: number) => p[Math.min(p.length - 1, Math.max(0, i))];
  for (let i = 0; i < p.length - 1; i++) {
    const [a, b, c, d] = [get(i - 1), get(i), get(i + 1), get(i + 2)];
    // Centripetal: no loops where the points are close together.
    const k = (u: P, v: P) => Math.max(1e-3, Math.sqrt(Math.hypot(v[0] - u[0], v[1] - u[1])));
    const t1 = k(a, b), t2 = t1 + k(b, c), t3 = t2 + k(c, d), n = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 0.8));
    for (let s = i ? 1 : 0; s <= n; s++) {
      const t = t1 + ((t2 - t1) * s) / n;
      const mix = (u: P, v: P, x: number, y: number): P => { const q = (t - x) / (y - x); return [u[0] + (v[0] - u[0]) * q, u[1] + (v[1] - u[1]) * q]; };
      const A1 = mix(a, b, 0, t1), A2 = mix(b, c, t1, t2), A3 = mix(c, d, t2, t3), B1 = mix(A1, A2, 0, t2), B2 = mix(A2, A3, t1, t3), C = mix(B1, B2, t1, t2);
      out.push({ x: C[0], y: C[1] });
    }
  }
  return out;
}
const lengthOf = (p: { x: number; y: number }[]) => p.reduce((n, q, i) => (i ? n + Math.hypot(q.x - p[i - 1].x, q.y - p[i - 1].y) : 0), 0);

/** The whole line of writing. `total`: how long the hand needs, ms. */
export function write(seed: number, scale: number, left: number, line: number, total: number): { strokes: Written[]; width: number } {
  const r = hand(seed), strokes: Written[] = [];
  let x = 0, gap = false;
  const pauses: number[] = [];
  for (const ch of WORDS) {
    if (ch === ' ') { x += SPACE + r.near(-0.6, 0.8); gap = true; continue; }
    const l = L[ch], up = r.near(-0.7, 0.7), big = r.near(0.96, 1.05), lean = r.near(0.03, 0.11);
    for (const s of l.strokes) {
      const moved = s.map(([px, py]): P => [x + (px + r.near(-0.35, 0.35)) * big - py * lean, (py + r.near(-0.35, 0.35)) * big + up]);
      // The hand climbs a little towards the end of the line.
      const points = smooth(moved).map(q => ({ x: left + q.x * scale, y: line + (q.y - q.x * 0.022) * scale }));
      pauses.push(gap ? 2.4 : 1);
      gap = false;
      strokes.push({ points, length: lengthOf(points), from: 0, ms: 0 });
    }
    x += l.wide * big + r.near(-0.3, 0.4);
  }
  // Long strokes are faster than short ones, but not as fast as they are long.
  const cost = strokes.map(s => Math.pow(s.length / scale + 3, 0.62)), all = cost.reduce((a, b) => a + b, 0), rest = pauses.reduce((a, b) => a + b, 0);
  const share = total * 0.84;
  let t = 0;
  strokes.forEach((s, i) => { if (i) t += ((total - share) * pauses[i]) / rest; s.from = t; s.ms = (share * cost[i]) / all; t += s.ms; });
  return { strokes, width: x * scale };
}
