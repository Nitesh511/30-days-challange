import { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, Switch, View } from 'react-native';
import { Icon, type IconName } from '../icons';
import type { Plan } from '../logic/plan.ts';
import { radius, space, TOUCH, type Theme } from '../theme.ts';
import { Press } from './Press.tsx';
import { Txt } from './Txt.tsx';
import { clock } from './words.ts';

type Reminder = Plan['reminder'];

function SwitchRow({ icon, title, note, on, t, onChange }: { icon: IconName; title: string; note: string; on: boolean; t: Theme; onChange: (on: boolean) => void }) {
  return (
    <Press tint={t.print} accessibilityRole="switch" accessibilityLabel={`${title}, ${note}`} accessibilityState={{ checked: on }} aria-checked={on} onPress={() => onChange(!on)} style={styles.row}>
      <Icon name={icon} size={24} color={t.print} />
      <View style={{ flex: 1 }}>
        <Txt kind="row" color={t.print}>{title}</Txt>
        <Txt kind="small" color={t.printSoft}>{note}</Txt>
      </View>
      <View pointerEvents="none" importantForAccessibility="no-hide-descendants" aria-hidden>
        <Switch value={on} trackColor={{ false: t.rule, true: t.spot }} thumbColor={on ? t.onSpot : t.paper} {...(Platform.OS === 'web' ? { activeThumbColor: t.onSpot } : null)} />
      </View>
    </Press>
  );
}

function Wheel({ value, label, t, onStep }: { value: string; label: string; t: Theme; onStep: (d: 1 | -1) => void }) {
  return (
    <View accessible accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ text: value }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={e => onStep(e.nativeEvent.actionName === 'increment' ? 1 : -1)} style={{ alignItems: 'center', flex: 1, maxWidth: 104 }}>
      <Press tint={t.print} accessibilityLabel={`${label}, later`} onPress={() => onStep(1)} style={styles.step}><View style={{ transform: [{ rotate: '90deg' }] }}><Icon name="left" size={22} color={t.spot} /></View></Press>
      <Txt kind="title" color={t.print}>{value}</Txt>
      <Press tint={t.print} accessibilityLabel={`${label}, earlier`} onPress={() => onStep(-1)} style={styles.step}><View style={{ transform: [{ rotate: '90deg' }] }}><Icon name="right" size={22} color={t.spot} /></View></Press>
    </View>
  );
}

export function Settings({ plan, t, onSetReminder, onSetSound, onOpenPhoneSettings }: {
  plan: Plan; t: Theme; onSetReminder: (r: Reminder) => Promise<'ok' | 'blocked'>; onSetSound: (on: boolean) => void; onOpenPhoneSettings: () => void;
}) {
  // What the fingers have chosen, shown at once. It is sent when they rest, not at every step.
  const [want, setWant] = useState<Reminder | null>(null), [blocked, setBlocked] = useState(false);
  const r = want ?? plan.reminder, timer = useRef<ReturnType<typeof setTimeout> | null>(null), latest = useRef<Reminder | null>(null), send = useRef(onSetReminder);
  send.current = onSetReminder;
  const flush = async () => {
    const next = latest.current;
    if (timer.current) clearTimeout(timer.current);
    if (!next) return;
    latest.current = null;
    const answer = await send.current(next).catch(() => 'blocked' as const);
    if (latest.current) return;
    setBlocked(answer === 'blocked'); setWant(null);
  };
  const choose = (next: Reminder, wait: number) => {
    setWant(next); latest.current = next;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(flush, wait);
  };
  useEffect(() => () => { flush(); }, []);
  const minutes = (d: number) => { const all = (r.hour * 60 + r.minute + d + 1440) % 1440; choose({ on: true, hour: Math.floor(all / 60), minute: all % 60 }, 500); };
  return (
    <View>
      <SwitchRow icon={r.on ? 'bell' : 'bell-off'} title="Evening reminder" note={r.on ? `Every day at ${clock(r.hour, r.minute)}` : 'Off'} on={r.on} t={t} onChange={on => choose({ ...r, on }, 0)} />
      {blocked && !r.on && (
        <View style={[styles.note, { borderColor: t.printSoft }]}>
          <Txt color={t.print}>Your phone does not let this app send reminders. You can allow it in the phone settings.</Txt>
          <Press tint={t.onSpot} onPress={onOpenPhoneSettings} style={[styles.button, { backgroundColor: t.spot }]}><Txt kind="button" color={t.onSpot}>Open phone settings</Txt></Press>
        </View>
      )}
      {r.on && (
        <View style={styles.time}>
          <Wheel label="Hour" value={String(r.hour % 12 || 12)} t={t} onStep={d => minutes(d * 60)} />
          <Wheel label="Minute" value={String(r.minute).padStart(2, '0')} t={t} onStep={d => minutes(d * 5)} />
          <Wheel label="Morning or evening" value={r.hour < 12 ? 'am' : 'pm'} t={t} onStep={() => minutes(720)} />
        </View>
      )}
      <View style={{ height: 1, backgroundColor: t.rule }} />
      <SwitchRow icon={plan.sound ? 'sound' : 'sound-off'} title="Marker sound" note={plan.sound ? 'On' : 'Off'} on={plan.sound} t={t} onChange={onSetSound} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.l, minHeight: 68, paddingVertical: space.m },
  step: { width: 64, height: TOUCH, alignItems: 'center' },
  time: { flexDirection: 'row', justifyContent: 'center', paddingBottom: space.m },
  note: { borderWidth: 1, borderRadius: radius.paper, padding: space.l, gap: space.m, marginBottom: space.l },
  button: { alignSelf: 'flex-start', borderRadius: radius.button, paddingHorizontal: space.l, paddingVertical: space.s },
});
