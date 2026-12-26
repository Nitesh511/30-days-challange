import type { ComponentRef, Ref } from 'react';
import { Platform, StyleSheet, Text, type TextProps } from 'react-native';
import { type } from '../theme.ts';

/** Text on the phone follows the system text size by itself. The browser preview has no such setting, so the lab can set one. */
export const previewScale = (): number => (Platform.OS === 'web' ? (globalThis as { __textScale?: number }).__textScale ?? 1 : 1);

export function Txt({ kind = 'body', color, style, ...rest }: Omit<TextProps, 'ref'> & { kind?: keyof typeof type; color: string; ref?: Ref<ComponentRef<typeof Text>> }) {
  const k = previewScale(), base = type[kind];
  return <Text {...rest} style={[base, { includeFontPadding: false }, k !== 1 && { fontSize: base.fontSize * k, lineHeight: base.lineHeight * k }, { color }, StyleSheet.flatten(style)]} />;
}
