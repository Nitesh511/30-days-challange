import { Canvas, Path, Skia } from '@shopify/react-native-skia';
import { useMemo } from 'react';
import { View } from 'react-native';

const STEP = 4.6, BUNDLE = 25, H = 20;
export const tallyWidth = (n: number) => Math.floor(n / 5) * BUNDLE + (n % 5) * STEP + 4;

/** Days in a row, counted the way people count on a wall: four strokes, and the fifth across them. */
export function Tally({ count, color }: { count: number; color: string }) {
  const path = useMemo(() => {
    const b = Skia.PathBuilder.Make(), r = (n: number) => { const v = Math.sin(n * 71.3) * 4375.5; return v - Math.floor(v) - 0.5; };
    for (let i = 0; i < count; i++) {
      const x = 3 + Math.floor(i / 5) * BUNDLE, j = i % 5;
      if (j === 4) b.moveTo(x - 2.4, 14.4 + r(i) * 2).quadTo(x + 7, 10.4 + r(i + 9), x + 16.6, 5 + r(i + 5) * 2);
      else b.moveTo(x + j * STEP + r(i) * 1.2, 2.6 + r(i + 3) * 1.6).quadTo(x + j * STEP + r(i + 40) * 1.6, 10, x + j * STEP + r(i + 7) * 1.2 - 0.4, 17.2 + r(i + 11) * 1.8);
    }
    return b.build();
  }, [count]);
  return (
    <View pointerEvents="none" importantForAccessibility="no-hide-descendants">
      <Canvas style={{ width: tallyWidth(count), height: H }}><Path path={path} style="stroke" strokeWidth={1.7} strokeCap="round" color={color} /></Canvas>
    </View>
  );
}
