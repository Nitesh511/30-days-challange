import { registerRootComponent } from 'expo';
import type { ComponentType } from 'react';
import { LoadSkiaWeb } from '@shopify/react-native-skia/lib/module/web';

/** Show one component alone in the browser: mount(() => require('./Thing').default) */
export function mount(load: () => ComponentType) {
  LoadSkiaWeb({ locateFile: (file: string) => `/${file}` }).then(() => registerRootComponent(load()));
}
