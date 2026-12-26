import { Skia, type SkRuntimeEffect, type SkShader } from '@shopify/react-native-skia';

const NOISE = `
float hash(float2 p) { float3 q = fract(float3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float2 hash2(float2 p) { float3 q = fract(float3(p.xyx) * float3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float vnoise(float2 p) { float2 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + float2(1, 0)), f.x), mix(hash(i + float2(0, 1)), hash(i + float2(1, 1)), f.x), f.y); }
float fbm(float2 p) { return 0.5 * vnoise(p) + 0.26 * vnoise(p * 2.03 + 17.3) + 0.14 * vnoise(p * 4.1 + 5.1) + 0.1 * vnoise(p * 8.3 + 9.7); }
`;

/** Uncoated paper, and the way light falls on a sheet that hangs from its holes and lifts at one corner. */
const PAPER = `${NOISE}
uniform float2 size; uniform float seed; uniform float curl; uniform float bind; uniform float3 base;
float fibre(float2 p, float cell, float s) {
  float2 g = floor(p / cell); float best = 9.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    float2 c = g + float2(float(x), float(y)); float2 r = hash2(c + s), r2 = hash2(c * 1.7 + s + 3.1);
    float a = r2.x * 6.283; float2 d = float2(cos(a), sin(a)); float2 v = p - (c + r) * cell;
    float along = dot(v, d), len = cell * (0.25 + 0.5 * r2.y);
    float bend = (along * along / len) * (r.x - 0.5) * 1.4;
    float across = abs(dot(v, float2(-d.y, d.x)) - bend);
    best = min(best, across + max(0.0, abs(along) - len) * 2.0);
  }
  return 1.0 - smoothstep(0.0, 0.55, best);
}
float sheet(float2 p) { return 5.0 * vnoise(p / 150.0 + seed) + 1.5 * vnoise(p / 70.0 + seed * 1.7); }
half4 main(float2 p) {
  float2 s = p + seed * 131.0;
  float tone = 1.012;
  tone += (fbm(s / 26.0) - 0.5) * 0.018;                 // cloudy formation of the pulp
  tone += (vnoise(s * 1.55) - 0.5) * 0.016 + (hash(floor(s * 2.6)) - 0.5) * 0.010;  // tooth
  tone += fibre(s, 11.0, 1.0) * 0.008 - fibre(s, 17.0, 7.0) * 0.014;
  // the sheet is not flat: light from the upper left on slow waves
  float e = 3.0; float h = sheet(p);
  float2 n = float2(sheet(p + float2(e, 0.0)) - h, sheet(p + float2(0.0, e)) - h) / e;
  tone += dot(n, float2(0.45, 0.89)) * (0.24 + 0.31 * bind);
  // it bows out just below the holes and hangs back at the bottom
  tone -= bind * (0.075 * exp(-p.y / 9.0) - 0.018 * exp(-pow((p.y - 40.0) / 26.0, 2.0)));
  tone -= 0.030 * smoothstep(0.35, 1.0, p.y / size.y) + 0.018 * smoothstep(0.2, 1.0, p.x / size.x);
  // the corner that lifts: a shallow valley, then a face turned to the lamp, then the roll
  float q = ((size.x - p.x) * 0.78 + (size.y - p.y) * 0.95) / 92.0;
  q += (vnoise(p / 60.0) - 0.5) * 0.05;
  float t = clamp(1.0 - q, 0.0, 1.0);
  tone -= curl * 0.085 * exp(-pow((t - 0.22) / 0.17, 2.0));
  tone += curl * 0.070 * exp(-pow((t - 0.62) / 0.16, 2.0));
  tone -= curl * 0.170 * smoothstep(0.72, 1.0, t);
  float3 c = base * tone;
  c += float3(0.006, 0.002, -0.006) * (fbm(s / 40.0 + 7.0) - 0.5) * 2.0;
  return half4(half3(clamp(c, 0.0, 1.0)), 1.0);
}`;

/** Print on that sheet. The ink follows the lifted corner, and is thinner where the paper did not take it. */
const INK = `${NOISE}
uniform float2 size; uniform float seed; uniform shader print;
half4 main(float2 p) {
  float q = ((size.x - p.x) * 0.78 + (size.y - p.y) * 0.95) / 92.0;
  float t = clamp(1.0 - q, 0.0, 1.0);
  half4 ink = print.eval(p + float2(6.5, 8.5) * t * t * 1.15);
  float2 s = p + seed * 57.0;
  float gone = 0.015 + 0.07 * fbm(s / 30.0) + 0.13 * smoothstep(0.66, 0.97, vnoise(s * 1.9)) + 0.04 * hash(floor(s * 2.6));
  return ink * half(1.0 - gone);
}`;

/** Distemper rolled on plaster, lit from the upper left by one lamp. */
const WALL = `${NOISE}
uniform float2 size; uniform float3 mid; uniform float3 lit; uniform float3 shade; uniform float rough;
float bump(float2 p) { p = float2(0.809 * p.x - 0.588 * p.y, 0.588 * p.x + 0.809 * p.y); return 0.55 * vnoise(p / 3.1) + 0.32 * vnoise(float2(p.y - 0.4 * p.x, p.x + 0.4 * p.y) / 1.7 + 4.0) + 2.2 * fbm(p / 24.0) + 5.0 * fbm(p / 120.0 + 3.0); }
half4 main(float2 p) {
  float2 l = float2(0.45, 0.89); float e = 0.8; float h = bump(p);
  float2 g = float2(bump(p + float2(e, 0.0)) - h, bump(p + float2(0.0, e)) - h) / e;
  float relief = dot(g, l);
  float d = length((p - float2(0.12, 0.02) * size) / float2(1.05 * size.x, 0.86 * size.y));
  float lamp = exp(-d * d * 1.5);
  float3 c = mix(shade, mid, smoothstep(0.0, 0.62, lamp)); c = mix(c, lit, smoothstep(0.35, 1.0, lamp));
  c *= 1.0 + relief * rough + (fbm(p / 70.0 + 11.0) - 0.5) * 0.07 + (hash(p * 3.7) - 0.5) * 0.018;
  return half4(half3(clamp(c, 0.0, 1.0)), 1.0);
}`;

const made: Record<string, SkRuntimeEffect> = {};
const get = (name: string, source: string) => (made[name] ??= Skia.RuntimeEffect.Make(source)!);
const rgb = (color: string) => [...Skia.Color(color)].slice(0, 3);

export const paperShader = (o: { width: number; height: number; seed: number; curl: number; bind: number; color: string }) =>
  get('paper', PAPER).makeShader([o.width, o.height, o.seed, o.curl, o.bind, ...rgb(o.color)]);
export const inkShader = (width: number, height: number, seed: number, print: SkShader) => get('ink', INK).makeShaderWithChildren([width, height, seed], [print]);
export const wallShader = (o: { width: number; height: number; mid: string; lit: string; shade: string; rough: number }) =>
  get('wall', WALL).makeShader([o.width, o.height, ...rgb(o.mid), ...rgb(o.lit), ...rgb(o.shade), o.rough]);
