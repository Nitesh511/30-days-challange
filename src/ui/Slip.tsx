import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeOut, SlideInDown, useReducedMotion } from 'react-native-reanimated';
import { radius, space, type Theme } from '../theme.ts';
import { Press } from './Press.tsx';
import { Txt } from './Txt.tsx';

export interface SlipNote { id: number; text: string; undo: () => void; /** What Undo takes back: one task, or the whole day. */ kind: 'task' | 'day' }

/** The message at the bottom after something can be taken back. */
export function Slip({ note, bottom, t, onEnd }: { note: SlipNote | null; bottom: number; t: Theme; onEnd: () => void }) {
  const still = useReducedMotion();
  useEffect(() => { if (!note) return; const timer = setTimeout(onEnd, 7000); return () => clearTimeout(timer); }, [note]);
  if (!note) return null;
  return (
    <Animated.View key={note.id} entering={still ? undefined : SlideInDown.duration(220)} exiting={still ? undefined : FadeOut.duration(140)} pointerEvents="box-none" style={[styles.at, { bottom: bottom + space.m }]}>
      <View style={[styles.slip, { backgroundColor: t.slip }]} accessibilityLiveRegion="polite">
        <Txt color={t.onSlip} style={{ flex: 1, paddingVertical: space.m }} numberOfLines={2}>{note.text}</Txt>
        <Press tint={t.slipAction} accessibilityLabel="Undo" onPress={() => { note.undo(); onEnd(); }} style={{ paddingHorizontal: space.l }}><Txt kind="button" color={t.slipAction}>Undo</Txt></Press>
      </View>
    </Animated.View>
  );
}
const styles = StyleSheet.create({
  at: { position: 'absolute', left: space.m, right: space.m, alignItems: 'center' },
  slip: { width: '100%', maxWidth: 480, flexDirection: 'row', alignItems: 'center', borderRadius: radius.button, paddingLeft: space.l, elevation: 6, boxShadow: '0 4px 12px rgba(0,0,0,0.3)' },
});
