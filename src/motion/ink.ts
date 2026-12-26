import { Skia, type SkRuntimeEffect } from '@shopify/react-native-skia';

/** The red of the marker on white paper, one layer. */
export const INK = '#C4161C';

/** Small steady random numbers: the same seed always gives the same hand. */
export function hand(seed: number) {
  let a = (Math.imul(Math.round(seed) ^ 0x5bd1e995, 0x9e3779b1) ^ 0x1f83d9ab) >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next(); next();
  /** from..to, more often near the middle, like a hand that aims. */
  const near = (from: number, to: number) => from + (to - from) * (next() + next()) * 0.5;
  return { next, near };
}

/**
 * A red felt marker on paper, two strokes at most, in dp.
 * Everything is worked out per pixel from the line of the pen: width, blunt ends, ink pools, dry streaks, paper grain, bleed.
 * It gives what the ink takes from white as colour with alpha, so with blend mode multiply the print underneath stays readable,
 * and on an empty (clear) canvas it still looks like ink.
 */
const SOURCE = `
uniform float4 lineA; uniform float4 bendA; uniform float4 feltA; uniform float4 endA;
uniform float4 lineB; uniform float4 bendB; uniform float4 feltB; uniform float4 endB;
uniform float2 head;   // how far each stroke has come, 0..1; below 0 = the pen has not landed
uniform float2 rest;   // 1 = the pen has stopped and the ink has gone in
uniform float3 take;   // -log of the ink colour
uniform float strength;

float hash(float2 p) {
  float3 q = fract(float3(p.x, p.y, p.x) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise(float2 p) {
  float2 i = floor(p); float2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + float2(1.0, 0.0)), f.x), mix(hash(i + float2(0.0, 1.0)), hash(i + float2(1.0, 1.0)), f.x), f.y);
}

// line: from, to.  bend: bow, s-curve, start of noise, slant of the tip.  felt: half width, dryness, pool at start, pool at end.  end: corner, flick, side of the drier edge, -
float layer(float2 p, float4 line, float4 bend, float4 felt, float4 end, float h, float still, float grain, float fibre) {
  if (h < 0.0) return 0.0;
  float2 run = line.zw - line.xy;
  float len = length(run);
  float2 dir = run / len;
  float2 rel = p - line.xy;
  float along = dot(rel, dir);
  float s = clamp(along / len, 0.0, 1.0);
  float hw = felt.x;
  float off = bend.z;
  float side = dir.x * rel.y - dir.y * rel.x;
  // Far from the pen: nothing to work out. This is most of the square.
  if (abs(side) > hw * 1.35 + abs(bend.x) + abs(bend.y) + 2.0 || along < -hw * 2.0 - 2.0 || along - h * len > hw * 2.0 + 2.0) return 0.0;
  side -= bend.x * 4.0 * s * (1.0 - s) + bend.y * sin(6.2832 * s) + (noise(float2(s * 4.0 + off, 3.7)) - 0.5) * hw * 0.28;

  // Speed of the hand: slow where it lands and stops, quickest a little after the middle.
  float u = pow(s, 0.88);
  float speed = pow(clamp(4.0 * u * (1.0 - u), 0.0, 1.0), 0.7);
  float reach = h * len;
  float back = reach - along;

  float start = exp(-pow(max(along + hw * 0.2, 0.0) / (hw * 1.15), 2.0));
  float stop = exp(-pow(max(back + hw * 0.2, 0.0) / (hw * 1.05), 2.0)) * still;

  // Fast = lighter pressure = a little thinner. The felt spreads where it stands.
  float w = hw * (1.0 - 0.13 * speed + 0.07 * start * felt.z + 0.08 * stop * felt.w - end.y * 0.30 * smoothstep(0.62, 1.0, s));
  w *= 1.0 + 0.10 * (noise(float2(along / (hw * 3.2) + off, side > 0.0 ? 11.0 : 23.0)) - 0.5);

  // Blunt tip, cut at an angle.
  float a = along + side * bend.w;
  float2 q = abs(float2(a - reach * 0.5, side)) - float2(reach * 0.5 + hw * 0.62, w);
  float corner = min(end.x * hw, reach * 0.5 + hw * 0.6);
  q += corner;
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - corner;

  // Edge: the tooth of the paper and small fibres that pull ink out.
  float rough = (noise(float2(along * 1.15 + off * 3.0, side > 0.0 ? 5.0 : 41.0)) - 0.5) * 0.42 + (grain - 0.5) * 0.55;
  float size = min(1.0, 0.35 + hw * 0.21); // a thin line has a finer edge
  float e = d + rough * (0.55 + 0.5 * speed) * size;
  float body = 1.0 - smoothstep(-0.34, 0.30, e);
  float bleed = (1.0 - smoothstep(0.0, 1.25 * size, e)) * (0.05 + 0.20 * smoothstep(0.45, 0.85, fibre)) * (1.0 - body);

  // Streaks: lines of the felt that run dry, along the way of the pen.
  float across = side / hw;
  float wander = noise(float2(along / (hw * 5.0) + off, 7.3)) * 0.7;
  float fine = noise(float2(along / (hw * 7.5) + off * 1.7, across * 6.5 + wander + off));
  float finer = noise(float2(along / (hw * 3.4) + off * 2.3, across * 14.0 + wander + off * 0.7));
  float line1 = fine * 0.62 + finer * 0.38;
  float edgeSide = 0.10 * smoothstep(0.35, 1.0, across * end.z);
  float dry = felt.y * speed * smoothstep(0.10, 0.70, s) + edgeSide * speed;
  float gap = smoothstep(0.70 - dry * 0.42, 0.86 - dry * 0.30, line1 + (grain - 0.5) * 0.34);
  gap *= smoothstep(0.02, 0.22, dry);

  // How much ink lies here.
  float ink = 0.97 + 0.20 * (line1 - 0.5) + 0.16 * (noise(p * 0.16 + off) - 0.5) + 0.10 * (grain - 0.5);
  ink -= 0.10 * speed;
  ink += 0.42 * start * felt.z + 0.46 * stop * felt.w;
  float rim = (d + 0.55) / 0.55; // no pow() here: a negative base is undefined on phone graphics chips
  ink += 0.13 * exp(-min(rim * rim, 30.0));
  ink += 0.16 * (1.0 - still) * exp(-max(back, 0.0) / (hw * 5.0));
  return max(ink * (1.0 - 0.80 * gap), 0.0) * body + bleed;
}

half4 main(float2 p) {
  float grain = noise(p * 1.35 + 17.0) * 0.6 + noise(p * 3.1 + 5.0) * 0.4;
  float fibre = noise(float2(p.x * 0.9 + p.y * 0.5, p.y * 1.7 - p.x * 0.6));
  float a = layer(p, lineA, bendA, feltA, endA, head.x, rest.x, grain, fibre);
  float b = layer(p, lineB, bendB, feltB, endB, head.y, rest.y, grain, fibre);
  // Wet over ink that is already in the paper: darker, but not twice as dark.
  float both = a + b - 0.32 * min(a, b);
  float3 left = exp(-take * both * strength);
  float low = min(left.r, min(left.g, left.b));
  return half4(half3(left - low), half(1.0 - low));
}`;

let effect: SkRuntimeEffect | null = null;
export function inkEffect(): SkRuntimeEffect {
  if (!effect) {
    effect = Skia.RuntimeEffect.Make(SOURCE);
    if (!effect) throw new Error('The marker shader did not compile');
  }
  return effect;
}

/** What the ink takes from white light, for the shader. */
export function takeOf(color: string): [number, number, number] {
  const c = Skia.Color(color);
  const t = (v: number) => -Math.log(Math.min(0.985, Math.max(0.03, v)));
  return [t(c[0]), t(c[1]), t(c[2])];
}

export type Vec4 = [number, number, number, number];
export interface Stroke { line: Vec4; bend: Vec4; felt: Vec4; end: Vec4 }
export const NO_STROKE: Stroke = { line: [0, 0, 1, 0], bend: [0, 0, 0, 0], felt: [1, 0, 0, 0], end: [0.5, 0, 1, 0] };

export const strokesUniforms = (a: Stroke, b: Stroke, take: [number, number, number], strength = 1) => ({
  lineA: a.line, bendA: a.bend, feltA: a.felt, endA: a.end,
  lineB: b.line, bendB: b.bend, feltB: b.felt, endB: b.end,
  take, strength,
});

/** The two strokes of an X in a square, from (0,0) to (w,h). Right hand: first \\, then /. */
export function crossStrokes(w: number, h: number, seed: number): [Stroke, Stroke] {
  const r = hand(seed), m = Math.min(w, h);
  const half = m * r.near(0.051, 0.064);
  // A hand aims just inside the corner, and about one end in five shoots over the line.
  // (All ends over the line would join the neighbours into a net.)
  const reach = () => (r.next() < 0.2 ? r.near(0.02, 0.12) : r.near(-0.16, -0.03));
  const slip = () => r.near(-0.075, 0.075);
  const mx = w * r.near(-0.03, 0.03), my = h * r.near(-0.03, 0.03);
  const corner = (cx: number, cy: number): [number, number] => {
    const e = reach();
    return [w * (cx + (cx * 2 - 1) * e + slip() * 0.6) + mx, h * (cy + (cy * 2 - 1) * e + slip()) + my];
  };
  const stroke = (from: [number, number], to: [number, number], k: number): Stroke => ({
    line: [...from, ...to],
    bend: [m * r.near(-0.07, 0.07), m * r.near(-0.02, 0.02), 1 + r.next() * 90, r.near(-0.45, 0.45) * k],
    felt: [half * r.near(0.93, 1.07), r.near(0.25, 1.0), r.near(0.6, 1.25), r.near(0.35, 1.3)],
    end: [r.near(0.45, 0.85), r.next() < 0.3 ? r.near(0.4, 1) : 0, r.next() < 0.5 ? -1 : 1, 0],
  });
  const a = stroke(corner(0, 0), corner(1, 1), 1), b = stroke(corner(1, 0), corner(0, 1), -1);
  return [a, b];
}
/** Room around the square that the ink may need. */
export const crossRoom = (w: number, h: number) => Math.ceil(Math.min(w, h) * 0.24);

/** Graphite: catches only the high points of the paper. One or two short lines. */
const GRAPHITE = `
uniform float4 line; uniform float2 bend; uniform float2 lead; uniform float3 take;
float hash(float2 p) {
  float3 q = fract(float3(p.x, p.y, p.x) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise(float2 p) {
  float2 i = floor(p); float2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + float2(1.0, 0.0)), f.x), mix(hash(i + float2(0.0, 1.0)), hash(i + float2(1.0, 1.0)), f.x), f.y);
}
half4 main(float2 p) {
  float2 run = line.zw - line.xy; float len = length(run); float2 dir = run / len; float2 rel = p - line.xy;
  float along = dot(rel, dir); float s = clamp(along / len, 0.0, 1.0);
  float side = dir.x * rel.y - dir.y * rel.x - bend.x * 4.0 * s * (1.0 - s) - (noise(float2(s * 3.0 + bend.y, 2.0)) - 0.5) * 1.1;
  float over = along - clamp(along, 0.0, len);
  float press = mix(1.0, 0.45, smoothstep(0.35, 1.0, s)) * smoothstep(-0.02, 0.10, s + 0.03);
  float d = length(float2(over, side)) - lead.x * (0.75 + 0.35 * press);
  float grain = noise(p * 2.4 + bend.y) * 0.6 + noise(p * 5.3 + bend.y) * 0.4;
  float tooth = smoothstep(0.62 - 0.42 * press, 0.92 - 0.30 * press, grain + 0.10);
  float ink = (1.0 - smoothstep(-0.45, 0.45, d)) * mix(0.35, 1.0, tooth) * lead.y * (0.55 + 0.45 * press);
  float3 left = exp(-take * ink);
  float low = min(left.r, min(left.g, left.b));
  return half4(half3(left - low), half(1.0 - low));
}`;
let graphite: SkRuntimeEffect | null = null;
export function graphiteEffect(): SkRuntimeEffect {
  graphite ??= Skia.RuntimeEffect.Make(GRAPHITE);
  if (!graphite) throw new Error('The pencil shader did not compile');
  return graphite;
}
