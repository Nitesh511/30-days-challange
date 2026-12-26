import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect } from 'react';
import { Alert, Linking } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as rules from './src/logic/plan.ts';
import { askToRemind } from './src/reminder';
import HomeScreen from './src/screens/HomeScreen';
import { usePlan } from './src/store/usePlan';

SplashScreen.preventAutoHideAsync().catch(() => {});
const hideSplash = () => { SplashScreen.hideAsync().catch(() => {}); };

export default function App() {
  const { plan, setPlan, today, state, retry } = usePlan();
  // The start picture stays until the calendar is drawn. Never longer than 8 seconds, whatever happens.
  useEffect(() => { const timer = setTimeout(hideSplash, 8000); return () => clearTimeout(timer); }, []);
  useEffect(() => {
    if (state !== 'failed') return;
    hideSplash();
    Alert.alert('Your calendar could not be read', 'Nothing is lost. Please try again.', [{ text: 'Try again', onPress: retry }], { cancelable: false });
  }, [state, retry]);

  const setReminder = useCallback(async (reminder: rules.Plan['reminder']) => {
    const allowed = !reminder.on || (await askToRemind());
    setPlan(p => ({ ...p, reminder: { ...reminder, on: reminder.on && allowed } }));
    return allowed ? ('ok' as const) : ('blocked' as const);
  }, [setPlan]);

  if (state !== 'ready') return null;
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StatusBar style="auto" />
        <HomeScreen
          plan={plan}
          today={today}
          onAddTask={title => setPlan(p => rules.addTask(p, title, today))}
          onRenameTask={(id, title) => setPlan(p => rules.renameTask(p, id, title))}
          onRemoveTask={id => setPlan(p => rules.removeTask(p, id, today))}
          onSetTask={(day, id, done) => setPlan(p => rules.setTaskDone(p, day, id, done))}
          onSetDay={(day, done) => setPlan(p => rules.setDayDone(p, day, done))}
          onStartAgain={() => setPlan(p => rules.startAgain(p, today))}
          onSetSound={sound => setPlan(p => ({ ...p, sound }))}
          onSetReminder={setReminder}
          onOpenPhoneSettings={() => { Linking.openSettings(); }}
          onReady={hideSplash}
          onUndoRemove={(before, id) => setPlan(p => rules.undoRemove(p, before, id))}
          onUndoDay={(before, day) => setPlan(p => rules.undoDay(p, before, day))}
        />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
