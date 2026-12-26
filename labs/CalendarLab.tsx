import { Canvas, Image, Path, useTypeface } from '@shopify/react-native-skia';
import { useMemo } from 'react';
import { useWindowDimensions } from 'react-native';
import { PAD, drawBack, drawBinding, drawPage, drawWall, numeralBase, ringPath } from '../src/calendar/draw';
import { monthLayout, pageLayout } from '../src/calendar/layout';
import { themes, useTheme } from '../src/theme';

export default function CalendarLab() {
  const { width, height } = useWindowDimensions(), t = useTheme();
  const numeral = useTypeface(require('../assets/fonts/Besley-Bold.ttf')), strong = useTypeface(require('../assets/fonts/LibreFranklin-SemiBold.ttf'));
  const text = useTypeface(require('../assets/fonts/LibreFranklin-Medium.ttf')), hand = useTypeface(require('../assets/fonts/Kalam-Regular.ttf'));
  const q = new URLSearchParams(location.search), year = Number(q.get('y') ?? 2026), month = Number(q.get('m') ?? 12) - 1;
  const l = useMemo(() => pageLayout(width - 26, 460), [width]);
  const made = useMemo(() => {
    if (!numeral || !strong || !text || !hand) return null;
    const a = performance.now();
    const r = { wall: drawWall(width, height, t), back: drawBack(l, t, themes.day), page: drawPage(l, { numeral, strong, text, hand }, themes.day, t.lamp, year, month), wire: drawBinding(l, t) };
    console.log('drawn', performance.now() - a); return r;
  }, [numeral, strong, text, hand, t, l]);
  if (!made) return null;
  const x = 13, y = 60, today = monthLayout(l, year, month).squares[25];
  return (
    <Canvas style={{ width, height }}>
      <Image image={made.wall} x={0} y={0} width={width} height={height} />
      <Image image={made.back} x={x - PAD.left} y={y - PAD.top} width={l.width + PAD.left + PAD.right} height={l.height + PAD.top + PAD.bottom} />
      <Image image={made.page} x={x} y={y} width={l.width} height={l.height} />
      {today && <Path path={ringPath(x + today.x + today.width / 2, y + numeralBase(today.y, today.height) - 8, 18, 16, 3)} color={t.pen} opacity={0.88} blendMode="multiply" />}
      <Image image={made.wire} x={x - PAD.left} y={y - PAD.top} width={l.width + PAD.left + PAD.right} height={30 + PAD.top} />
    </Canvas>
  );
}
