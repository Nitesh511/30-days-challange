import { Canvas, Fill, Group, Line, Text, useFont, vec } from '@shopify/react-native-skia';
import { useState } from 'react';
import { Pressable, Text as Words, View } from 'react-native';
import { CrossInk, MarkerCross, PencilMark } from '../src/motion/MarkerCross';

// The web canvas shows sRGB numbers as Display P3: reds look stronger than on the phone. Keep sRGB here to judge the ink.
for (const C of [WebGL2RenderingContext, WebGLRenderingContext]) Object.defineProperty(C.prototype, 'drawingBufferColorSpace', { set() {}, get: () => 'srgb', configurable: true });

import { StrikeInk, TaskStrike } from '../src/motion/TaskStrike';

import { useDerivedValue, useSharedValue } from 'react-native-reanimated';
import { PageTurn, TurningSheets } from '../src/motion/usePageTurn';
import { drawAsPicture, Rect, Skia, type SkFont, type SkImage } from '@shopify/react-native-skia';
import { useEffect } from 'react';

import { DoneInk, DoneToday } from '../src/motion/DoneToday';

import { useFeel } from '../src/motion/feel';

const q = new URLSearchParams(location.search), view = q.get('v') ?? 'page';
const S = 56, W = 392;

function Paper({ cell, cols, rows, from = 1, numbers = true, children }: { cell: number; cols: number; rows: number; from?: number; numbers?: boolean; children?: any }) {
  const f = useFont(require('../assets/fonts/Besley-Bold.ttf'), cell * 0.36);
  return (
    <Canvas style={{ width: cell * cols, height: cell * rows }}>
      <Fill color="#F5F4F0" />
      {Array.from({ length: rows + 1 }, (_, i) => <Line key={'r' + i} p1={vec(0, i * cell)} p2={vec(cols * cell, i * cell)} color="#A9ABAC" strokeWidth={0.7} />)}
      {Array.from({ length: cols + 1 }, (_, i) => <Line key={'c' + i} p1={vec(i * cell, 0)} p2={vec(i * cell, rows * cell)} color="#A9ABAC" strokeWidth={0.7} />)}
      {numbers && f && Array.from({ length: rows * cols }, (_, i) => <Text key={i} font={f} text={String(from + i)} x={(i % cols) * cell + cell * 0.12} y={Math.floor(i / cols) * cell + cell * 0.4} color="#22252A" />)}
      {children}
    </Canvas>
  );
}
const spot = (i: number, cols: number, cell: number) => ({ x: (i % cols) * cell, y: Math.floor(i / cols) * cell, width: cell, height: cell });

function Page() {
  const [play, setPlay] = useState(false), feel = useFeel(true);
  return (
    <Pressable aria-label="play" onPress={() => { if (!play) feel.cross(); else feel.undo(); setPlay(p => !p); }}>
      <Paper cell={S} cols={7} rows={5}>
        {Array.from({ length: 24 }, (_, i) => i % 7 === 3 && i > 7 ? <PencilMark key={i} {...spot(i, 7, S)} seed={500 + i} /> : <MarkerCross key={i} {...spot(i, 7, S)} seed={500 + i} />)}
        {play && <MarkerCross {...spot(24, 7, S)} seed={524} play onDone={() => ((window as any).done = ((window as any).done ?? 0) + 1)} />}
      </Paper>
    </Pressable>
  );
}
const Close = () => <Paper cell={190} cols={2} rows={4} from={11}>{[0, 1, 2, 3, 4, 5, 6, 7].map(i => <CrossInk key={i} {...spot(i, 2, 190)} x={spot(i, 2, 190).x + 30} y={spot(i, 2, 190).y + 30} width={130} height={130} seed={+(q.get('s') ?? 40) + i} time={9999} />)}</Paper>;
const Film = () => {
  const c = 98, step = +(q.get('step') ?? 45);
  return <Paper cell={c} cols={4} rows={5}>{Array.from({ length: 20 }, (_, i) => <Group key={i}><CrossInk {...spot(i, 4, c)} x={spot(i, 4, c).x + 16} y={spot(i, 4, c).y + 16} width={66} height={66} seed={+(q.get('s') ?? 7)} time={i * step} /></Group>)}</Paper>;
};
const tasks = ['Exercise 20 minutes', 'Drink 8 glasses of water', 'Walk', 'No sweets after dinner, not even the small ones from the box', 'Read'];
const Task = ({ t, i, done, time }: { t: string; i: number; done?: boolean; time?: number }) => {
  const [width, setWidth] = useState(0), [height, setHeight] = useState(24), n = Math.round(height / 24);
  const lines = Array.from({ length: n }, (_, k) => ({ x: 0, y: k * 24 + 13.5, width: k === n - 1 && n > 1 ? width * 0.7 : width }));
  return <View style={{ margin: 12, alignSelf: 'flex-start', maxWidth: 300 }}>
    <Words onLayout={(e: any) => { setWidth(e.nativeEvent.layout.width); setHeight(e.nativeEvent.layout.height); }} style={{ fontSize: 18, lineHeight: 24, color: '#22252A', fontFamily: 'sans-serif' }}>{t}</Words>
    {time !== undefined ? width > 0 && <View style={{ position: 'absolute', left: -12, top: -12 }}><StrikeInk {...{ width, height, lines }} seed={i} color="#C4161C" time={time} /></View> : <TaskStrike {...{ width, height, lines }} seed={i} done={!!done} color="#C4161C" />}
  </View>;
};
const Strikes = () => { const [done, setDone] = useState(false); return <Pressable aria-label="play" onPress={() => setDone(d => !d)} style={{ backgroundColor: '#F5F4F0' }}>{tasks.map((t, i) => <Task key={i} t={t} i={i} done={done || i === 2} />)}</Pressable>; };
const StrikeFilm = () => <View style={{ backgroundColor: '#F5F4F0' }}>{Array.from({ length: 12 }, (_, i) => <Task key={i} t={tasks[i < 8 ? 0 : 3]} i={3} time={i < 8 ? i * 40 : (i - 7) * 110} />)}</View>;
const PW = 340, PH = 400;
function Sheet({ n, big, small }: { n: number; big: SkFont; small: SkFont }) {
  const c = PW / 7, name = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][((n % 12) + 12) % 12];
  return <Group>
    <Rect x={0} y={0} width={PW} height={PH} color="#F5F4F0" />
    <Text font={big} text={name} x={16} y={64} color="#22252A" />
    {Array.from({ length: 31 }, (_, i) => <Text key={i} font={small} text={String(i + 1)} x={(i % 7) * c + 6} y={118 + Math.floor(i / 7) * 58} color="#22252A" />)}
    {Array.from({ length: 6 }, (_, i) => <Rect key={i} x={0} y={96 + i * 58} width={PW} height={0.7} color="#A9ABAC" />)}
    {n % 2 === 0 && Array.from({ length: 17 }, (_, i) => <MarkerCross key={i} x={(i % 7) * c} y={96 + Math.floor(i / 7) * 58} width={c} height={58} seed={n * 40 + i} />)}
  </Group>;
}
const useFonts = () => ({ big: useFont(require('../assets/fonts/Besley-Bold.ttf'), 40), small: useFont(require('../assets/fonts/Besley-Bold.ttf'), 18) });
const Wire = () => <>{Array.from({ length: 24 }, (_, i) => <Rect key={i} x={10 + i * 14} y={-7} width={2} height={15} color="#333" />)}</>;
function Turn() {
  const { big, small } = useFonts(), [page, setPage] = useState(12);
  return <View style={{ backgroundColor: '#8FAFAA' }}>
    <Canvas style={{ width: W, height: 494 }}>{big && small && <Group transform={[{ translateX: 26 }, { translateY: 64 }]}>
      <PageTurn page={page} width={PW} height={PH} version="1" renderPage={n => <Sheet n={n} big={big} small={small} />} /><Wire /></Group>}</Canvas>
    <Pressable aria-label="next" onPress={() => setPage(p => p + 1)} style={{ height: 50 }}><Words>next {page}</Words></Pressable>
    <Pressable aria-label="back" onPress={() => setPage(p => p - 1)} style={{ height: 50 }}><Words>back</Words></Pressable>
  </View>;
}
function Moment({ t, pics }: { t: number; pics: Record<number, SkImage> }) {
  const at = useSharedValue(12 + t), pictures = useSharedValue(pics);
  return <Canvas style={{ width: W, height: 494, backgroundColor: '#8FAFAA' }}><Group transform={[{ translateX: 26 }, { translateY: 64 }]}><TurningSheets at={at} pictures={pictures} width={PW} height={PH} paper="#F5F4F0" /><Wire /></Group></Canvas>;
}
function TurnFilm() {
  const { big, small } = useFonts(), [pics, setPics] = useState<Record<number, SkImage> | null>(null);
  useEffect(() => { if (big && small) (async () => {
    const out: Record<number, SkImage> = {};
    for (const n of [12, 13]) { const pic = await drawAsPicture(<Sheet n={n} big={big} small={small} />), s = Skia.Surface.Make(PW * 2, PH * 2)!; s.getCanvas().scale(2, 2); s.getCanvas().drawPicture(pic); s.flush(); out[n] = s.makeImageSnapshot(); }
    setPics(out);
  })(); }, [big, small]);
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', width: W * 4 }}>{pics && Array.from({ length: 12 }, (_, i) => { const r = (i + 1) * 0.045 * 10; return 1 - (1 + r) * Math.exp(-r); }).map(t => <Moment key={t} t={t} pics={pics} />)}</View>;
}
const DonePlay = () => { const [on, setOn] = useState(false), feel = useFeel(true); return <Pressable aria-label="play" onPress={() => { feel.stroke(); feel.page(); setOn(v => !v); }} style={{ backgroundColor: '#F5F4F0', height: 200, padding: 20 }}><DoneToday visible={on} streak={7} day={9} delay={0} /></Pressable>; };
const DoneFilm = () => <View style={{ backgroundColor: '#F5F4F0', flexDirection: 'row', flexWrap: 'wrap', width: W * 2 }}>{[60, 200, 360, 540, 760, 980, 1130, 1190, 1240, 1500].map(t => <View key={t} style={{ width: W, height: 98, paddingLeft: 20 }}><DoneInk streak={7} day={9} time={t} /></View>)}</View>;
const DoneRest = () => <View style={{ backgroundColor: '#F5F4F0', gap: 14, padding: 14 }}>{[[1, 1], [4, 4], [13, 16], [30, 30], [31, 1]].map(([s, d]) => <DoneInk key={d + '-' + s} streak={s} day={d} time={1e6} />)}</View>;
const views: Record<string, () => any> = { page: Page, close: Close, film: Film, strikes: Strikes, sfilm: StrikeFilm, turn: Turn, tfilm: TurnFilm, done: DonePlay, dfilm: DoneFilm, drest: DoneRest };
export default function MotionLab() { const V = views[view]; return <View style={{ width: view === 'tfilm' ? W * 4 : view === 'dfilm' ? W * 2 : W, backgroundColor: '#ddd' }}><V /></View>; }
