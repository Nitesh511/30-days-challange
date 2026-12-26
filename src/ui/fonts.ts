import { useTypeface } from '@shopify/react-native-skia';
import { useFonts } from 'expo-font';
import { useMemo } from 'react';
import type { Faces } from '../calendar/draw.ts';

const files = {
  'Besley-Bold': require('../../assets/fonts/Besley-Bold.ttf'),
  'LibreFranklin-Medium': require('../../assets/fonts/LibreFranklin-Medium.ttf'),
  'LibreFranklin-SemiBold': require('../../assets/fonts/LibreFranklin-SemiBold.ttf'),
  'Kalam-Regular': require('../../assets/fonts/Kalam-Regular.ttf'),
};

/** The same four files for React Native text and for the drawings. null until both are ready. */
export function useFaces(): Faces | null {
  const [ready, failed] = useFonts(files);
  const numeral = useTypeface(files['Besley-Bold']), text = useTypeface(files['LibreFranklin-Medium']);
  const strong = useTypeface(files['LibreFranklin-SemiBold']), hand = useTypeface(files['Kalam-Regular']);
  return useMemo(() => ((ready || failed) && numeral && text && strong && hand ? { numeral, text, strong, hand } : null), [ready, failed, numeral, text, strong, hand]);
}
