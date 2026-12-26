import { registerRootComponent } from 'expo';
import { LoadSkiaWeb } from '@shopify/react-native-skia/lib/module/web';

// The web build is only used to look at the app on the computer.
LoadSkiaWeb({ locateFile: (file: string) => `/${file}` }).then(() => {
  const App = require('./App').default;
  registerRootComponent(App);
});
