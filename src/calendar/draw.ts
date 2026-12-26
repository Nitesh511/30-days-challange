import {
  BlendMode, BlurStyle, ClipOp, FillType, FilterMode, FontEdging, FontHinting, MipmapMode, PaintStyle, Skia, StrokeCap, StrokeJoin, TileMode,
  type SkCanvas, type SkFont, type SkImage, type SkPath, type SkShader, type SkSurface, type SkTypeface,
} from '@shopify/react-native-skia';
import { PixelRatio, Platform } from 'react-native';
import { addMonths } from '../logic/dates.ts';
import type { Theme } from '../theme.ts';
import { MONTHS, WEEKDAYS, monthLayout, type PageLayout } from './layout.ts';
import { inkShader, paperShader, wallShader } from './shaders.ts';

export interface Faces { numeral: SkTypeface; strong: SkTypeface; text: SkTypeface; hand: SkTypeface }

const rect = (x: number, y: number, w: number, h: number) => Skia.XYWHRect(x, y, w, h);
export function paint(o: { color?: string; alpha?: number; stroke?: number; blur?: number; blend?: BlendMode; shader?: SkShader }) {
  const p = Skia.Paint();
  p.setAntiAlias(true);
  if (o.color) p.setColor(Skia.Color(o.color));
  if (o.alpha !== undefined) p.setAlphaf(o.alpha);
  if (o.stroke) { p.setStyle(PaintStyle.Stroke); p.setStrokeWidth(o.stroke); p.setStrokeCap(StrokeCap.Round); p.setStrokeJoin(StrokeJoin.Round); }
  if (o.blur) p.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, o.blur, true));
  if (o.blend !== undefined) p.setBlendMode(o.blend);
  if (o.shader) p.setShader(o.shader);
  return p;
}

const density = () => Math.min(PixelRatio.get(), 3);
/** A browser allows only a few drawing surfaces, so the preview uses one for everything. */
let shared: { surface: SkSurface; w: number; h: number } | null = null;
function surfaceFor(w: number, h: number): SkSurface {
  if (Platform.OS !== 'web') return Skia.Surface.MakeOffscreen(w, h) ?? Skia.Surface.Make(w, h)!;
  if (!shared || shared.w < w || shared.h < h) {
    const size = { w: Math.max(w, shared?.w ?? 0), h: Math.max(h, shared?.h ?? 0) };
    shared?.surface.dispose();
    shared = { surface: Skia.Surface.MakeOffscreen(size.w, size.h)!, ...size };
  }
  return shared.surface;
}

/** Draws once at the phone's own pixel size and keeps the picture. */
export function picture(width: number, height: number, draw: (c: SkCanvas) => void): SkImage {
  const k = density(), w = Math.ceil(width * k), h = Math.ceil(height * k), surface = surfaceFor(w, h), canvas = surface.getCanvas();
  canvas.save();
  canvas.clear(Skia.Color('transparent'));
  canvas.scale(k, k);
  draw(canvas);
  canvas.restore();
  surface.flush();
  const shot = surface.makeImageSnapshot(rect(0, 0, w, h)), image = shot.makeNonTextureImage() ?? shot;
  if (Platform.OS !== 'web') surface.dispose();
  return image;
}

const across = (x0: number, y0: number, x1: number, y1: number, colors: string[], at?: number[]) =>
  Skia.Shader.MakeLinearGradient({ x: x0, y: y0 }, { x: x1, y: y1 }, colors.map(c => Skia.Color(c)), at ?? null, TileMode.Clamp);

/* ---------- shapes ---------- */

const PITCH = 13.2, HOLE_W = 6.4, HOLE_H = 6, NOTCH = 11;

/** Hole centres. The middle is left free for the hanger, as on real wire-bound calendars. */
export function holes(p: PageLayout): number[] {
  const n = Math.floor((p.width - 14) / PITCH), x0 = (p.width - (n - 1) * PITCH) / 2;
  return Array.from({ length: n }, (_, i) => x0 + i * PITCH).filter(x => Math.abs(x - p.width / 2) > NOTCH + 6);
}

/** One sheet: cut edges that are not quite straight, thumb notch, and a lower right corner that lifts by `curl` (0 to 1). */
export function sheetPath(p: PageLayout, curl: number, withHoles = true): SkPath {
  const { width: w, height: h } = p, m = w / 2, b = Skia.PathBuilder.Make();
  b.moveTo(1.2, 0).lineTo(m - NOTCH - 1.5, 0).quadTo(m - NOTCH, 0, m - NOTCH, 1.6);
  b.cubicTo(m - NOTCH, 12.5, m + NOTCH, 12.5, m + NOTCH, 1.6).quadTo(m + NOTCH, 0, m + NOTCH + 1.5, 0);
  b.lineTo(w - 1.2, 0).quadTo(w, 0, w, 1.2);
  const reach = 74 * curl + 1, dx = 6.5 * curl, dy = 8.5 * curl;
  b.lineTo(w, h - reach).cubicTo(w, h - reach * 0.5, w - dx * 0.35, h - reach * 0.22, w - dx, h - dy);
  b.cubicTo(w - reach * 0.26, h - dy * 0.42, w - reach * 0.55, h, w - reach, h);
  b.lineTo(1.2, h).quadTo(0, h, 0, h - 1.2).lineTo(0, 1.2).quadTo(0, 0, 1.2, 0).close();
  if (withHoles) {
    b.setFillType(FillType.EvenOdd);
    for (const x of holes(p)) b.addRRect(Skia.RRectXY(rect(x - HOLE_W / 2, p.holeY - HOLE_H / 2, HOLE_W, HOLE_H), 1.5, 1.5));
  }
  return b.build();
}

/** A line drawn by hand around something: a little more than one turn, never meeting itself. */
export function ringPath(cx: number, cy: number, rx: number, ry: number, seed: number): SkPath {
  const b = Skia.PathBuilder.Make(), r = (n: number) => { const v = Math.sin(seed * 91.7 + n * 47.3) * 9871.3; return v - Math.floor(v); };
  const start = -2.2 + r(1) * 0.5, turn = 6.75 + r(2) * 0.35, steps = 40, left: [number, number][] = [], right: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, a = start + t * turn, grow = 0.93 + 0.13 * t + 0.035 * Math.sin(a * 2 + r(3) * 6) + 0.02 * Math.sin(a * 3 + r(4) * 6);
    const x = cx + Math.cos(a) * rx * grow, y = cy + Math.sin(a) * ry * grow + (t - 0.5) * 1.2;
    const half = (0.62 + 0.22 * Math.sin(a + 0.8)) * Math.min(1, t * 9 + 0.45, (1 - t) * 6 + 0.12);
    left.push([x + Math.cos(a) * half, y + Math.sin(a) * half]); right.push([x - Math.cos(a) * half, y - Math.sin(a) * half]);
  }
  b.moveTo(...left[0]);
  for (const q of left.slice(1)) b.lineTo(...q);
  for (const q of right.reverse()) b.lineTo(...q);
  return b.close().build();
}

/* ---------- print ---------- */

/** Type set as in print: exact widths, no rounding to pixels. */
function face(typeface: SkTypeface, size: number) {
  const f = Skia.Font(typeface, size);
  f.setSubpixel(true); f.setLinearMetrics(true); f.setHinting(FontHinting.None); f.setEdging(FontEdging.AntiAlias);
  return f;
}

const centred = (c: SkCanvas, s: string, x: number, y: number, f: SkFont, p: ReturnType<typeof paint>) => c.drawText(s, x - f.getTextWidth(s) / 2, y, p, f);

/** Fixed-width figures for the tiny months, right-aligned like type set in columns. */
function miniMonth(c: SkCanvas, l: PageLayout, faces: Faces, t: Theme, x: number, year: number, month: number, dir: -1 | 1) {
  const w = l.miniW, name = MONTHS[month].slice(0, 3), head = face(faces.strong, 9.5), tiny = face(faces.strong, 5.1);
  const ink = paint({ color: t.print }), spot = paint({ color: t.spot }), nameW = head.getTextWidth(name), top = l.headY + 9;
  centred(c, name, x + w / 2, top, head, spot);
  const ax = x + w / 2 + dir * (nameW / 2 + 6), tri = Skia.PathBuilder.Make().moveTo(ax + dir * 2.6, top - 3.4).lineTo(ax - dir * 1.9, top - 6.4).lineTo(ax - dir * 1.9, top - 0.4).close().build();
  c.drawPath(tri, spot);
  const pitchX = (w - 4) / 7, pitchY = 6.3, m = monthLayout(l, year, month);
  for (const s of m.squares) {
    const row = Math.round((s.y - l.gridY) / m.rowH), text = String(s.day);
    c.drawText(text, x + 2 + pitchX * (s.column + 0.86) - tiny.getTextWidth(text), top + 9 + row * pitchY, s.column % 6 ? ink : spot, tiny);
  }
}

function drawPrint(c: SkCanvas, l: PageLayout, faces: Faces, t: Theme, year: number, month: number) {
  const m = monthLayout(l, year, month), ink = paint({ color: t.print }), spot = paint({ color: t.spot });
  const before = addMonths(year, month, -1), after = addMonths(year, month, 1), mid = l.width / 2;
  miniMonth(c, l, faces, t, l.gridX, before.year, before.month, -1);
  miniMonth(c, l, faces, t, l.gridX + l.gridW - l.miniW, after.year, after.month, 1);

  const big = face(faces.numeral, 34), room = l.gridW - l.miniW * 2 - 12, name = MONTHS[month], wide = big.getTextWidth(name);
  if (wide > room) big.setSize(34 * room / wide);
  centred(c, name, mid, l.headY + 32, big, ink);
  centred(c, String(year), mid, l.headY + 48, face(faces.strong, 12), spot);

  const week = face(faces.strong, 10);
  WEEKDAYS.forEach((d, i) => centred(c, d.slice(0, 3), l.gridX + (i + 0.5) * l.cellW, l.weekY + 12.5, week, i % 6 ? ink : spot));
  c.drawRect(rect(l.gridX, l.gridY - 1.3, l.gridW, 1.3), ink);

  const rule = paint({ color: t.print, alpha: 0.42 });
  for (let r = 1; r <= m.rows; r++) c.drawRect(rect(l.gridX, l.gridY + r * m.rowH - 0.3, l.gridW, 0.6), rule);
  for (let i = 0; i <= 7; i++) c.drawRect(rect(l.gridX + i * l.cellW - 0.3, l.gridY, 0.6, l.gridH), rule);

  const num = face(faces.numeral, Math.min(25, l.cellW * 0.52));
  for (const s of m.squares) centred(c, String(s.day), s.x + s.width / 2, numeralBase(s.y, s.height), num, s.column % 6 ? ink : spot);
}
/** Baseline of the number: a little above the middle, so there is room under it to write. */
export const numeralBase = (y: number, height: number) => y + height * 0.5 + 6.5;

/* ---------- pictures ---------- */

export function drawPage(l: PageLayout, faces: Faces, day: Theme, lamp: string, year: number, month: number): SkImage {
  const seed = ((year * 12 + month) % 17) * 0.61 + 1;
  const k = density(), print = picture(l.width, l.height, c => drawPrint(c, l, faces, day, year, month))
    .makeShaderOptions(TileMode.Decal, TileMode.Decal, FilterMode.Linear, MipmapMode.None, Skia.Matrix().scale(1 / k, 1 / k));
  return picture(l.width, l.height, c => {
    const shape = sheetPath(l, 1), all = rect(0, 0, l.width, l.height);
    c.save();
    c.clipPath(shape, ClipOp.Intersect, true);
    c.drawRect(all, paint({ shader: paperShader({ width: l.width, height: l.height, seed, curl: 1, bind: 1, color: day.paper }) }));
    c.drawRect(all, paint({ shader: inkShader(l.width, l.height, seed, print), blend: BlendMode.Multiply }));
    for (const x of holes(l)) {   // each hole pressed the paper down a little: shade above, light below
      c.drawRRect(Skia.RRectXY(rect(x - HOLE_W / 2 - 0.5, l.holeY - HOLE_H / 2 - 0.6, HOLE_W + 1, HOLE_H + 1), 2, 2), paint({ color: '#000', alpha: 0.16, stroke: 0.7, blur: 0.5 }));
      c.drawRRect(Skia.RRectXY(rect(x - HOLE_W / 2, l.holeY - HOLE_H / 2 + 0.7, HOLE_W + 0.4, HOLE_H + 0.3), 1.6, 1.6), paint({ color: '#fff', alpha: 0.8, stroke: 0.5 }));
    }
    c.drawPath(sheetPath(l, 1, false), paint({ color: '#fff', alpha: 0.7, stroke: 1.1 }));
    c.drawRect(all, paint({ color: lamp, blend: BlendMode.Multiply }));
    c.restore();
  });
}

/** Everything behind the page: shadow on the wall, nail, hanger, cardboard and the sheets still to come. Drawn with its own margin. */
export const PAD = { left: 30, top: 34, right: 34, bottom: 46 };

export function drawBack(l: PageLayout, t: Theme, day: Theme): SkImage {
  return picture(l.width + PAD.left + PAD.right, l.height + PAD.top + PAD.bottom, c => {
    c.translate(PAD.left, PAD.top);
    const flat = sheetPath(l, 0, false), shadow = (dx: number, dy: number, blur: number, alpha: number) => {
      c.save(); c.translate(dx, dy); c.drawPath(flat, paint({ color: t.shadow, alpha, blur })); c.restore();
    };
    const k = t.dark ? 1.5 : 1;
    shadow(9, 20, 13, 0.20 * k); shadow(5, 10, 6, 0.20 * k); shadow(2.2, 4, 2, 0.36 * k);
    hanger(c, l, t);
    // cardboard at the back, then the sheets of the months to come. No two are cut or hung exactly alike.
    c.save(); c.translate(1.6, 4.2); c.drawPath(flat, paint({ color: '#8E8778' })); c.drawPath(flat, paint({ color: '#5E584C', stroke: 0.6 })); c.restore();
    [[1.5, 3.1, 0.10], [0.2, 2.5, -0.12], [1.1, 1.7, 0.05], [0.4, 0.9, -0.03]].forEach(([dx, dy, turn], i) => {
      c.save(); c.translate(dx, dy); c.rotate(turn, l.width / 2, 0);
      c.drawPath(flat, paint({ color: '#000', alpha: 0.42, stroke: 0.9, blur: 0.5 }));
      c.save(); c.clipPath(flat, ClipOp.Intersect, true);
      c.drawRect(rect(0, 0, l.width, l.height), paint({ shader: paperShader({ width: l.width, height: l.height, seed: 20 + i, curl: 0, bind: 1, color: i % 2 ? '#E9E8E3' : day.paper }) }));
      c.restore(); c.restore();
    });
    // shadow of the lifted corner on the sheet below
    c.save(); c.clipPath(flat, ClipOp.Intersect, true);
    c.save(); c.translate(1.5, 3); c.drawPath(sheetPath(l, 1, false), paint({ color: '#0D1514', alpha: 0.62, blur: 2.6 })); c.restore();
    for (const x of holes(l)) c.drawRRect(Skia.RRectXY(rect(x - HOLE_W / 2 - 0.5, l.holeY - HOLE_H / 2 - 0.5, HOLE_W + 1, HOLE_H + 1), 1.5, 1.5), paint({ color: '#1A1D1D', alpha: 0.86 }));
    c.restore();
    if (t.dark) dim(c, t);
  });
}

/** The low lamp of the evening on everything drawn so far; the empty parts stay empty. */
const dim = (c: SkCanvas, t: Theme) => c.drawRect(rect(-99, -99, 2000, 9000), paint({ color: t.lamp, blend: BlendMode.Modulate }));

const STEEL = ['#4B5254', '#C9CFD0', '#FFFFFF', '#9AA2A4', '#3E4547'];

/** A thin steel rod in the binding, bent up in the middle and hung on a nail. */
function hanger(c: SkCanvas, l: PageLayout, t: Theme) {
  const m = l.width / 2, y = 1, top = -17;
  const rod = Skia.PathBuilder.Make().moveTo(6, y).lineTo(m - 19, y).cubicTo(m - 13, y, m - 13, y - 3, m - 9.5, y - 8)
    .cubicTo(m - 5.5, top + 1.5, m - 3.5, top, m, top).cubicTo(m + 3.5, top, m + 5.5, top + 1.5, m + 9.5, y - 8)
    .cubicTo(m + 13, y - 3, m + 13, y, m + 19, y).lineTo(l.width - 6, y).build();
  c.save(); c.translate(2.4, 4.6); c.drawPath(rod, paint({ color: t.shadow, alpha: 0.42, stroke: 1.7, blur: 1.3 })); c.restore();
  // nail shadow: a short streak away from the lamp
  c.drawLine(m + 0.5, top + 2, m + 5.5, top + 12, paint({ color: t.shadow, alpha: 0.42, stroke: 3.4, blur: 1.5 }));
  c.drawPath(rod, paint({ color: '#2F3638', stroke: 2 }));
  c.drawPath(rod, paint({ stroke: 1.4, shader: across(0, top, 0, y + 1, ['#E9EDED', '#A9B0B1', '#737B7D']) }));
  c.save(); c.translate(-0.25, -0.35); c.drawPath(rod, paint({ color: '#fff', alpha: 0.75, stroke: 0.4 })); c.restore();
  c.drawCircle(m + 0.7, top + 1.7, 4.2, paint({ color: t.shadow, alpha: 0.5, blur: 1 }));
  c.drawCircle(m, top + 0.6, 3.9, paint({ color: '#2B3032' }));
  c.drawCircle(m, top + 0.6, 3.5, paint({ shader: Skia.Shader.MakeRadialGradient({ x: m - 1.2, y: top - 0.9 }, 5, ['#F6F8F8', '#B6BDBE', '#6B7375', '#3C4345'].map(x => Skia.Color(x)), [0, 0.3, 0.72, 1], TileMode.Clamp) }));
}

/** The wire loops, in front of the page. Two wires through every hole, over the top edge and away behind. */
export function drawBinding(l: PageLayout, t: Theme): SkImage {
  return picture(l.width + PAD.left + PAD.right, 30 + PAD.top, c => {
    c.translate(PAD.left, PAD.top);
    const top = -6.4, end = l.holeY + 1.2;
    holes(l).forEach((x, i) => {
      const jig = (((i * 7919) % 13) / 13 - 0.5) * 0.7;
      for (const side of [-1.3, 1.3]) {
        const a = x + side + jig, wire = Skia.PathBuilder.Make().moveTo(a - 0.2, end).cubicTo(a - 0.5, end - 5, a - 0.2, top + 2.2, a + 1.5, top).build();
        c.save(); c.clipRect(rect(-9, 0.2, l.width + 18, 40), ClipOp.Intersect, true); c.translate(1.5, 2.5);
        c.drawPath(wire, paint({ color: '#0B1211', alpha: 0.36, stroke: 1.7, blur: 0.9 })); c.restore();
        c.drawPath(wire, paint({ stroke: 2.05, shader: across(0, top, 0, end, ['#1F2527', '#4A5153', '#363D3F', '#2A3032']) }));
        c.drawPath(wire, paint({ stroke: 1.45, shader: across(0, top, 0, end, ['#6E7678', ...STEEL.slice(1, 4), '#8E9698', '#596163'], [0, 0.14, 0.32, 0.55, 0.86, 1]) }));
        c.save(); c.translate(-0.3, 0); c.drawPath(wire, paint({ stroke: 0.42, shader: across(0, top, 0, end, ['#FFFFFF00', '#FFFFFF', '#FFFFFF', '#FFFFFF00'], [0.05, 0.22, 0.45, 0.85]) })); c.restore();
      }
    });
    if (t.dark) c.drawRect(rect(-PAD.left, -PAD.top, 999, 99), paint({ color: '#B9B2A4', blend: BlendMode.Modulate }));
  });
}

/** The list: a long narrow pad that hangs from behind the calendar. Its lower end is far below. */
export const PAD_SIDE = 16;
export const drawPad = (width: number, height: number, t: Theme, day: Theme) => picture(width + PAD_SIDE * 2, height, c => {
  c.translate(PAD_SIDE, 0);
  const all = rect(0, -20, width, height + 40), k = t.dark ? 1.5 : 1;
  for (const [dx, dy, blur, alpha] of [[7, 10, 9, 0.22], [2.6, 4, 2.4, 0.34]] as const) c.drawRect(rect(dx, dy - 20, width, height + 40), paint({ color: t.shadow, alpha: alpha * k, blur }));
  c.drawRect(rect(1.8, -20, width, height + 40), paint({ color: '#CFCEC8' }));
  c.drawRect(rect(1.8, -20, width, height + 40), paint({ color: '#6E6F6B', stroke: 0.5 }));
  c.drawRect(rect(0.4, -20, width + 0.4, height + 40), paint({ color: '#000', alpha: 0.35, stroke: 0.8, blur: 0.5 }));
  c.save(); c.clipRect(all, ClipOp.Intersect, true);
  c.drawRect(all, paint({ shader: paperShader({ width, height: 2400, seed: 41, curl: 0, bind: 0, color: day.paper }) }));
  c.drawLine(0.3, -20, 0.3, height + 20, paint({ color: '#fff', alpha: 0.8, stroke: 0.7 }));
  c.restore();
  if (t.dark) dim(c, t);
});

export const drawSheet = (width: number, height: number, top: number, t: Theme, day: Theme) => picture(width, height, c => {
  c.drawRect(rect(-20, top, width + 40, height), paint({ color: t.shadow, alpha: 0.4, blur: 9 }));
  c.save(); c.translate(0, top);
  c.drawRect(rect(0, 0, width, height), paint({ shader: paperShader({ width, height: 2400, seed: 63, curl: 0, bind: 0, color: day.paper }) }));
  c.drawLine(0, 0.4, width, 0.4, paint({ color: '#fff', stroke: 0.9 }));
  if (t.dark) c.drawRect(rect(0, 0, width, height), paint({ color: t.lamp, blend: BlendMode.Multiply }));
  c.restore();
});

export const drawWall = (width: number, height: number, t: Theme) => picture(width, height, c =>
  c.drawRect(rect(0, 0, width, height), paint({ shader: wallShader({ width, height, mid: t.wall, lit: t.wallLit, shade: t.wallShade, rough: t.dark ? 0.10 : 0.085 }) })));
