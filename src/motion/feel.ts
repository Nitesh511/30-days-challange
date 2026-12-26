import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { AndroidHaptics, ImpactFeedbackStyle, impactAsync, performAndroidHapticsAsync } from 'expo-haptics';
import { useEffect, useMemo } from 'react';
import { Platform } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { CROSS } from './timing';

export type Feel = {
  /** A task is crossed off. */ stroke(): void;
  /** The X starts now. */ cross(): void;
  /** Something is taken back. Touch only. */ undo(): void;
  /** The month page turns. */ page(): void;
};

const FILES = {
  stroke: [require('../../assets/sounds/stroke-1.wav'), require('../../assets/sounds/stroke-2.wav'), require('../../assets/sounds/stroke-3.wav')],
  cross: [require('../../assets/sounds/cross-1.wav'), require('../../assets/sounds/cross-2.wav')],
  // Two players of the same file: the next page may start while the last one still sounds.
  page: [require('../../assets/sounds/page.wav'), require('../../assets/sounds/page.wav')],
};
type Name = keyof typeof FILES;

/** One set of players for the whole app, made when sound is first switched on. */
let players: Record<Name, AudioPlayer[]> | null = null;
let ready = false;
const turn: Record<Name, number> = { stroke: 0, cross: 0, page: 0 };

function load() {
  if (players) return;
  try {
    // Play beside the person's own music: Android is not asked for audio focus. Silent when the phone is on silent or vibrate.
    // No sound before this is set: until then expo-audio would ask for focus and stop the music.
    const quiet = setAudioModeAsync({ interruptionMode: 'mixWithOthers', playsInSilentMode: false, shouldPlayInBackground: false });
    players = { stroke: [], cross: [], page: [] };
    for (const name of Object.keys(FILES) as Name[]) players[name] = FILES[name].map(file => createAudioPlayer(file, { updateInterval: 60_000 }));
    quiet.then(() => { ready = true; }, () => {});
  } catch { players = null; }
}

/** The next player of the set starts from the beginning. The others play on, so quick taps overlap like real strokes. */
function play(name: Name) {
  if (!players || !ready) return;
  const set = players[name], p = set[turn[name]++ % set.length];
  try {
    p.seekTo(0).catch(() => {});
    p.play();
  } catch { /* no sound is better than a stop */ }
}

/** Light touches. On web nothing happens. A phone without this touch stays still. */
function touch(android: AndroidHaptics, ios: ImpactFeedbackStyle) {
  if (Platform.OS === 'android') performAndroidHapticsAsync(android).catch(() => {});
  else if (Platform.OS === 'ios') impactAsync(ios).catch(() => {});
}

export function useFeel(sound: boolean): Feel {
  const still = useReducedMotion();
  useEffect(() => { if (sound) load(); }, [sound]);
  return useMemo(() => {
    const later = (ms: number, android: AndroidHaptics, ios: ImpactFeedbackStyle) => setTimeout(() => touch(android, ios), ms);
    return {
      // The felt lands.
      stroke() { if (sound) play('stroke'); touch(AndroidHaptics.Keyboard_Press, ImpactFeedbackStyle.Light); },
      // It lands twice, and the second stroke ends the day: a little stronger.
      cross() {
        // The X is already there: one short sound and one touch, not a drawing nobody sees.
        if (still) { if (sound) play('stroke'); touch(AndroidHaptics.Confirm, ImpactFeedbackStyle.Medium); return; }
        if (sound) play('cross');
        touch(AndroidHaptics.Keyboard_Press, ImpactFeedbackStyle.Light);
        later(CROSS.first + CROSS.lift, AndroidHaptics.Keyboard_Press, ImpactFeedbackStyle.Light);
        later(CROSS.first + CROSS.lift + CROSS.second * 0.85, AndroidHaptics.Confirm, ImpactFeedbackStyle.Medium);
      },
      undo() { touch(AndroidHaptics.Keyboard_Release, ImpactFeedbackStyle.Soft); },
      page() { if (sound) play('page'); touch(AndroidHaptics.Segment_Tick, ImpactFeedbackStyle.Soft); },
    };
  }, [sound, still]);
}
