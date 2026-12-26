import { Canvas, Image, type SkImage } from '@shopify/react-native-skia';
import { useMemo } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { drawSheet } from '../calendar/draw.ts';
import { themes, type Theme } from '../theme.ts';

const kept = new Map<string, SkImage>();
const TOP = 26;

/** The paper of a bottom sheet, with its shadow on what is behind it. Drawn once for each screen size. */
export function PaperFill({ t }: { t: Theme }) {
  const { width: w, height } = useWindowDimensions(), width = Math.min(w, 520), tall = Math.ceil(height);
  const image = useMemo(() => {
    const key = `${width}|${tall}|${t.dark}`;
    if (!kept.has(key)) { kept.clear(); kept.set(key, drawSheet(width, tall, TOP, t, themes.day)); }
    return kept.get(key)!;
  }, [width, tall, t]);
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { top: -TOP, overflow: 'hidden' }]}>
      <Canvas style={{ width, height: tall }}><Image image={image} x={0} y={0} width={width} height={tall} /></Canvas>
    </View>
  );
}
