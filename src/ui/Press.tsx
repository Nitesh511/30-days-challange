import type { ReactNode } from 'react';
import { Platform, Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import { TOUCH } from '../theme.ts';

/** Every tappable thing: a ripple in the ink of what it lies on, and never smaller than 48. */
export function Press({ tint, style, children, borderless, ...rest }: Omit<PressableProps, 'style' | 'children'> & { tint: string; style?: StyleProp<ViewStyle>; children?: ReactNode; borderless?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      android_ripple={{ color: tint + '26', borderless: !!borderless, ...(borderless ? { radius: 24 } : null) }}
      {...rest}
      style={({ pressed }) => [{ minHeight: TOUCH, minWidth: TOUCH, justifyContent: 'center' }, style, Platform.OS === 'web' && pressed && { opacity: 0.6 }]}
    >
      {children}
    </Pressable>
  );
}
