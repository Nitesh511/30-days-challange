import { drawAsPicture, Group, ImageShader, Rect, rect, Shader, Skia, Vertices, type SkImage, type SkRuntimeEffect } from '@shopify/react-native-skia';
import { useEffect, useMemo, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { PixelRatio } from 'react-native';
import { useAnimatedReaction, useDerivedValue, useReducedMotion, useSharedValue, withSpring, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { snapshot } from './snapshot';
import { PAGE_MS } from './timing';

export type PageTurnProps = {
  /** Which page is on top. Any whole number, e.g. year * 12 + month. Change it and the sheet turns. */
  page: number;
  /** Size of one sheet. The wire is along its top edge (y = 0). */
  width: number; height: number;
  /** Draws one whole sheet from (0,0) to (width,height): paper, print, old crosses. Skia elements only. */
  renderPage: (page: number) => ReactElement;
  /** Changes when the look of any page changes (a new cross, another size). */
  version: string | number;
  /** Paper colour, for the back of the sheet. */
  paper?: string;
  /** How far above the sheet a turning page may still be seen, dp. Default 64. The Canvas must reach that far, or it is cut there. */
  above?: number;
  /** Things that live on the top page but are not part of the picture yet: the X being drawn now. Hidden while turning. */
  children?: ReactNode;
};

/*
 * The sheet hangs from the wire. Every point of it has an angle: 0 = flat on the calendar, 180 = straight up.
 * The free end goes first and the wire end follows, so the paper bends by itself.
 */
const FULL = 3.4, LEAD = 0.62, LEAN = 0.11, DEPTH = 2.7, BEND = 1.35;
/** The turn ends here: by then the whole sheet is over the wire and falling behind. */
const OVER = 0.80;
const ROWS = 26, COLS = 6;

const turnedAt = (p: number, u: number) => {
  'worklet';
  const q = Math.min(1, Math.max(0, p * (1 + LEAD) - LEAD * (1 - u)));
  return FULL * Math.pow(q, BEND);
};
/** The right corner is lifted a little earlier: that is the hand that turns it. */
const leanAt = (p: number, v: number) => {
  'worklet';
  return Math.min(1, Math.max(0, p + LEAN * (v - 0.5) * 4 * p * (1 - p)));
};

const SHEET = `
uniform shader page; uniform float2 size; uniform float p; uniform float3 paper; uniform float lead; uniform float full; uniform float lean; uniform float bend; uniform float3 flip;
half4 main(float2 at) {
  float2 uv = clamp(at / size, 0.0, 1.0);
  float pp = clamp(p + lean * (uv.x - 0.5) * 4.0 * p * (1.0 - p), 0.0, 1.0);
  float q = clamp(pp * (1.0 + lead) - lead * (1.0 - uv.y), 0.0, 1.0);
  float a = full * pow(q, bend);
  half4 print = page.eval(clamp(at, float2(0.5), size - 0.5));
  // The lamp is above the top left. The paper is brightest when it faces it.
  float faces = 0.88 * cos(a) + 0.47 * sin(a);
  // flip: where the paper turns its back to the eye, at the left side, the middle and the right side.
  float side = uv.x * 2.0 - 1.0;
  float turn = flip.y + side * (flip.z - flip.x) * 0.5 + side * side * ((flip.x + flip.z) * 0.5 - flip.y);
  float front = step(uv.y, turn);
  float light = front > 0.5 ? mix(0.62, 1.0, clamp(faces / 0.88, 0.0, 1.06)) : mix(0.66, 0.98, clamp(-faces / 0.88 + 0.12, 0.0, 1.0));
  // Light comes through thin paper, so the back is never dead grey, and the ink can be seen from behind.
  half3 behind = half3(paper) * mix(half3(1.0), print.rgb / max(print.a, 0.01) / half3(paper), 0.10);
  half3 c = front > 0.5 ? print.rgb : behind * print.a;
  return half4(c * half(light), print.a);
}`;
const UNDER = `
uniform shader page; uniform float2 size; uniform float edge; uniform float soft; uniform float dark; uniform float slope;
half4 main(float2 at) {
  half4 c = page.eval(clamp(at, float2(0.5), size - 0.5));
  float y = at.y - edge - slope * (at.x / size.x - 0.5);
  // Deep shade under the sheet, then a soft edge that grows with the height of the paper.
  float s = 1.0 - smoothstep(-soft * 0.35, soft, y);
  return half4(c.rgb * half(1.0 - dark * s), c.a);
}`;
let sheetEffect: SkRuntimeEffect | null = null, underEffect: SkRuntimeEffect | null = null;
const effects = () => {
  sheetEffect ??= Skia.RuntimeEffect.Make(SHEET);
  underEffect ??= Skia.RuntimeEffect.Make(UNDER);
  if (!sheetEffect || !underEffect) throw new Error('The page shader did not compile');
  return { sheet: sheetEffect, under: underEffect };
};

async function photograph(element: ReactElement, width: number, height: number): Promise<SkImage | null> {
  const k = Math.min(PixelRatio.get(), 3), W = Math.ceil(width * k), H = Math.ceil(height * k);
  const drawn = await drawAsPicture(element, Skia.XYWHRect(0, 0, width, height));
  return snapshot(W, H, canvas => { canvas.scale(k, k); canvas.drawPicture(drawn); });
}

let blank: SkImage | null = null;
function blankPaper(color: string) {
  if (!blank) {
    const s = Skia.Surface.Make(4, 4)!;
    s.getCanvas().drawColor(Skia.Color(color));
    s.flush();
    blank = s.makeImageSnapshot();
  }
  return blank;
}

type Pictures = Record<number, SkImage>;

/** The sheets in motion. `at` = 5.3 means: page 5 has been turned for 30 %, page 6 is under it. Also used by the lab. */
export function TurningSheets({ at, pictures, width: w, height: h, paper, above = 64 }: { at: SharedValue<number>; pictures: SharedValue<Pictures>; width: number; height: number; paper: string; above?: number }) {
  const { sheet, under } = effects(), empty = useMemo(() => blankPaper(paper), [paper]);
  const rgb = useMemo(() => [...Skia.Color(paper)].slice(0, 3), [paper]);
  const top = useDerivedValue(() => Math.floor(at.value + 0.0005));
  const p = useDerivedValue(() => Math.max(0, at.value - top.value) * OVER);
  const upper = useDerivedValue(() => pictures.value[top.value] ?? empty, [empty]);
  const lower = useDerivedValue(() => pictures.value[top.value + 1] ?? empty, [empty]);

  const mesh = useMemo(() => {
    const textures: { x: number; y: number }[] = [], indices: number[] = [];
    for (let r = 0; r <= ROWS; r++) for (let c = 0; c <= COLS; c++) textures.push({ x: (c / COLS) * w, y: (r / ROWS) * h });
    // From the wire to the free end: the free end is nearest to the eye and is drawn last.
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const i = r * (COLS + 1) + c, j = i + COLS + 1;
      indices.push(i, i + 1, j, i + 1, j + 1, j);
    }
    return { textures, indices };
  }, [w, h]);

  const shape = useDerivedValue(() => {
    const eye = h * DEPTH, cx = w / 2, cy = h * 0.42, step = h / ROWS;
    const points: { x: number; y: number }[] = new Array((ROWS + 1) * (COLS + 1));
    let left = 0, right = 0, high = 0;
    const flip = [2, 2, 2];
    for (let c = 0; c <= COLS; c++) {
      const v = c / COLS, pp = leanAt(p.value, v);
      let y = 0, z = 0, low = 0, lowRow = 0;
      const seen: number[] = [];
      for (let r = 0; r <= ROWS; r++) {
        if (r > 0) {
          const a = turnedAt(pp, (r - 0.5) / ROWS);
          y += Math.cos(a) * step;
          z += Math.sin(a) * step;
        }
        const k = eye / (eye - Math.max(-h, z)), sy = cy + (y - cy) * k;
        points[r * (COLS + 1) + c] = { x: cx + (v * w - cx) * k, y: sy };
        seen.push(sy);
        if (sy > low) { low = sy; lowRow = r; }
        if (z > high) high = z;
      }
      // The lowest point of the outline is the fold. Between two rows: the top of the curve through three of them.
      if (lowRow < ROWS && c % (COLS / 2) === 0) {
        const a = seen[Math.max(0, lowRow - 1)], b = seen[lowRow], d = seen[lowRow + 1], bow = a - 2 * b + d;
        flip[c / (COLS / 2)] = (lowRow + (bow < -1e-6 ? (0.5 * (a - d)) / bow : 0)) / ROWS - 0.004;
      }
      if (c === 0) left = low;
      if (c === COLS) right = low;
    }
    return { points, left, right, high, flip };
  }, [w, h]);

  const vertices = useDerivedValue(() => shape.value.points);
  const sheetUniforms = useDerivedValue(() => ({ size: [w, h], p: p.value, paper: rgb, lead: LEAD, full: FULL, lean: LEAN, bend: BEND, flip: shape.value.flip }), [w, h, rgb]);
  const underUniforms = useDerivedValue(() => {
    const s = shape.value, tall = s.high / h;
    return { size: [w, h], edge: (s.left + s.right) / 2 + tall * h * 0.05, slope: s.right - s.left, soft: 6 + tall * h * 0.34, dark: 0.40 * Math.min(1, p.value * 14) * (1 - 0.45 * tall) * (1 - Math.max(0, p.value / OVER - 0.8) * 5) };
  }, [w, h]);
  const area = rect(0, 0, w, h);
  // Over the wire the paper folds and falls behind the calendar: its highest line comes down to the wire.
  const window = useDerivedValue(() => {
    const k = Math.min(1, Math.max(0, (p.value / OVER - 0.62) / 0.36)), up = above * (1 - k * k * (3 - 2 * k));
    return Skia.XYWHRect(-w, -up, w * 3, h * 3);
  }, [w, h, above]);
  return (
    <>
      <Rect rect={area}>
        <Shader source={under} uniforms={underUniforms}><ImageShader image={lower} fit="fill" rect={area} /></Shader>
      </Rect>
      <Group clip={window}>
        <Vertices vertices={vertices} textures={mesh.textures} indices={mesh.indices} mode="triangles">
          <Shader source={sheet} uniforms={sheetUniforms}><ImageShader image={upper} fit="fill" rect={area} /></Shader>
        </Vertices>
      </Group>
    </>
  );
}

// The sheet is over the wire after about PAGE_MS; then it only settles. It never passes its place. A second tap keeps the speed the sheet already has.
const RATE = 5.4 / (PAGE_MS / 1000);
const SPRING = { mass: 1, stiffness: RATE * RATE, damping: 2 * RATE, overshootClamping: true } as const;

/** A month sheet on its wire. Inside a Skia Canvas. */
export function PageTurn({ page, width, height, renderPage, version, paper = '#F5F4F0', above, children }: PageTurnProps) {
  const still = useReducedMotion();
  const at = useSharedValue(page), goal = useSharedValue(page);
  const pictures = useSharedValue<Pictures>({});
  const [moving, setMoving] = useState(false);
  /** The page that lies on top when nothing moves. */
  const [onTop, setOnTop] = useState(page);
  const store = useRef<{ version: string | number; got: Pictures; busy: Set<number>; alive: boolean }>({ version, got: {}, busy: new Set(), alive: true });
  const latest = useRef({ page, renderPage, width, height, version });
  latest.current = { page, renderPage, width, height, version };

  const want = async (n: number) => {
    const s = store.current;
    if (s.got[n] || s.busy.has(n)) return;
    s.busy.add(n);
    const now = s.version, l = latest.current;
    try {
      const image = await photograph(l.renderPage(n), l.width, l.height);
      if (!image || !s.alive || s.version !== now) return;
      // Only the pages near the one on top are kept: five at most.
      const keep: Pictures = { [n]: image };
      for (const k of Object.keys(s.got).map(Number)) if (Math.abs(k - latest.current.page) <= 2) keep[k] = s.got[k];
      s.got = keep;
      pictures.value = keep;
    } finally { if (s.version === now) s.busy.delete(n); }
  };

  // New look: throw the old pictures away. Take new ones when the person is not doing anything.
  useEffect(() => {
    const s = store.current;
    s.alive = true;
    if (s.version !== version) { s.version = version; s.got = {}; s.busy = new Set(); }
    if (still || moving) return;
    let stop = false;
    const wait = setTimeout(async () => { for (const n of [page, page + 1, page - 1]) { if (stop) return; await want(n); await new Promise(r => setTimeout(r, 30)); } }, 500);
    return () => { stop = true; clearTimeout(wait); };
  }, [version, page, moving, still, width, height]);
  useEffect(() => () => { store.current.alive = false; }, []);

  const last = useRef(page);
  useEffect(() => {
    const from = last.current;
    if (from === page) return;
    last.current = page;
    if (still) { at.value = page; goal.value = page; setOnTop(page); setMoving(false); return; }
    let cancelled = false;
    (async () => {
      // Usually all of these are ready. If not, the two that are needed first are taken now.
      await Promise.all([want(from), want(page)]);
      if (cancelled || !store.current.alive) return;
      setMoving(true);
      goal.value = page;
      at.value = withSpring(page, SPRING);
      const way = Math.sign(page - from);
      want(page + way);
      for (let n = from + way; n !== page; n += way) want(n);
    })();
    return () => { cancelled = true; };
  }, [page]);

  const rest = (n: number) => { if (latest.current.page === n) { setOnTop(n); setMoving(false); } };
  useAnimatedReaction(() => Math.abs(at.value - goal.value) < 0.004, (there, before) => {
    if (there && before === false) { const n = goal.value; at.value = n; scheduleOnRN(rest, n); }
  });

  if (moving) return <TurningSheets at={at} pictures={pictures} width={width} height={height} paper={paper} above={above} />;
  const shown = still ? page : onTop;
  return <Group>{renderPage(shown)}{shown === page ? children : null}</Group>;
}
