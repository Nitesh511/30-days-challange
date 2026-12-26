// In-app icons: one white picture per icon, made once from assets/icon-source/ui-icons.js and coloured
// by the phone. No canvas and no path work while the app runs, so any number of them can be on screen.
import { Image, type ImageSourcePropType } from 'react-native';

const pictures = {
  plus: require('./png/plus.png'),
  bell: require('./png/bell.png'),
  'bell-off': require('./png/bell-off.png'),
  sound: require('./png/sound.png'),
  'sound-off': require('./png/sound-off.png'),
  settings: require('./png/settings.png'),
  left: require('./png/left.png'),
  right: require('./png/right.png'),
  close: require('./png/close.png'),
  trash: require('./png/trash.png'),
  edit: require('./png/edit.png'),
  more: require('./png/more.png'),
  check: require('./png/check.png'),
  flame: require('./png/flame.png'),
} satisfies Record<string, ImageSourcePropType>;

export type IconName = keyof typeof pictures;

/** Decorative: the button around it carries the label. */
export function Icon({ name, size = 24, color }: { name: IconName; size?: number; color: string }) {
  return (
    <Image
      source={pictures[name]}
      style={{ width: size, height: size }}
      tintColor={color}
      resizeMode="contain"
      fadeDuration={0}
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no"
    />
  );
}
