import { Skia, type SkCanvas, type SkImage, type SkSurface } from '@shopify/react-native-skia';

// One drawing surface for each size, used again and again: making a new one is slow, and a browser only allows a few.
const surfaces = new Map<string, SkSurface>();

/** Draws once and keeps the result as a picture of width x height pixels. */
export function snapshot(width: number, height: number, draw: (canvas: SkCanvas) => void): SkImage | null {
  const key = `${width}x${height}`;
  let surface = surfaces.get(key);
  if (!surface) {
    surface = Skia.Surface.MakeOffscreen(width, height) ?? Skia.Surface.Make(width, height) ?? undefined;
    if (!surface) return null;
    if (surfaces.size >= 3) surfaces.delete(surfaces.keys().next().value!);
    surfaces.set(key, surface);
  }
  const canvas = surface.getCanvas();
  canvas.clear(Skia.Color('transparent'));
  canvas.save();
  draw(canvas);
  canvas.restore();
  surface.flush();
  const shot = surface.makeImageSnapshot();
  // Out of the graphics chip's private memory, so that every canvas can use it.
  return shot.makeNonTextureImage() ?? shot;
}
