import { useEffect, useState, type ReactNode } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { Icon } from '../icons';
import { space, type Theme } from '../theme.ts';
import { PaperFill } from './PaperFill.tsx';
import { Press } from './Press.tsx';
import { Txt } from './Txt.tsx';

const OUT = Easing.bezier(0.2, 0.8, 0.2, 1);

/** A sheet of the same paper that comes up from below. Closes with Back, the cross, a tap beside it or a pull down. */
export function Sheet({ open, title, note, t, onClose, onClosed, children }: {
  open: boolean; title: string; note?: string; t: Theme; onClose: () => void;
  /** After it has left the screen. */
  onClosed?: () => void; children: ReactNode;
}) {
  const { height, width } = useWindowDimensions(), inset = useSafeAreaInsets(), still = useReducedMotion();
  const [here, setHere] = useState(open), up = useSharedValue(0), pull = useSharedValue(0), tall = useSharedValue(height);
  if (open && !here) setHere(true);
  const gone = () => { setHere(false); onClosed?.(); };
  useEffect(() => {
    if (open) pull.value = 0;
    up.value = withTiming(open ? 1 : 0, { duration: still ? 0 : open ? 300 : 190, easing: OUT }, done => { 'worklet'; if (done && !open) scheduleOnRN(gone); });
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { onClose(); return true; });
    return () => sub.remove();
  }, [open, onClose]);
  const back = useAnimatedStyle(() => ({ opacity: up.value }));
  const panel = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.value) * tall.value + pull.value }] }));
  const drag = Gesture.Pan().activeOffsetY(8).runOnJS(true)
    .onUpdate(e => { pull.value = Math.max(0, e.translationY); })
    .onEnd(e => { if (e.translationY > 90 || e.velocityY > 700) onClose(); else pull.value = withTiming(0, { duration: 180 }); });
  if (!here) return null;
  return (
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: t.scrim }, back]}>
        <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" />
      </Animated.View>
      <Animated.View onLayout={e => { tall.value = e.nativeEvent.layout.height + 24; }}
        style={[styles.panel, { maxHeight: height - inset.top - 40, width: Math.min(width, 520) }, panel]}>
        <PaperFill t={t} />
        <GestureDetector gesture={drag}>
          <View style={styles.head} collapsable={false}>
            <View style={{ flex: 1, paddingTop: space.m }}>
              <Txt kind="title" color={t.print} accessibilityRole="header">{title}</Txt>
              {!!note && <Txt kind="small" color={t.printSoft}>{note}</Txt>}
            </View>
            <Press tint={t.print} borderless accessibilityLabel="Close" onPress={onClose} style={{ alignItems: 'center' }}><Icon name="close" size={22} color={t.print} /></Press>
          </View>
        </GestureDetector>
        <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: space.l + 4, paddingBottom: inset.bottom + space.xl }}>{children}</ScrollView>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { position: 'absolute', bottom: 0, alignSelf: 'center' },
  head: { flexDirection: 'row', alignItems: 'flex-start', paddingLeft: space.l + 4, paddingRight: space.s, paddingTop: space.s, paddingBottom: space.s },
});
