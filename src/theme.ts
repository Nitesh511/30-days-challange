import { useColorScheme } from 'react-native';

/**
 * One wall, one lamp. Everything on the screen is an object on that wall:
 * paper, printed ink, blue pen, pencil and one red marker.
 * Red belongs to the marker alone. Nothing else in the app is red, not even Sundays.
 */

/** The lamp is up and to the left, so shadows fall down and to the right. Unit vector of the shadow, y down. */
export const light = { x: 0.45, y: 0.89 };

export interface Theme {
  dark: boolean;
  /** The painted wall, and words or icons that sit on it. */
  wall: string; wallLit: string; wallShade: string; onWall: string; onWallSoft: string;
  /** Paper: base colour, colour in shade, and the edge that catches light. Sheets and the task pad use paper too. */
  paper: string; paperShade: string; paperEdge: string;
  /** What the lamp leaves of white paper. White in the day; a dim warm tone at night. Multiply it over paper drawn with the day colours. */
  lamp: string;
  /** Printed on paper: main ink, second line, thin rules, and the printer's one spot colour (weekends, buttons). */
  print: string; printSoft: string; rule: string; spot: string; onSpot: string;
  /** Written on paper by hand. */
  marker: string; pen: string; pencil: string;
  /** Marker over paper when it cannot be multiplied (a React Native view). */
  markerFlat: string;
  shadow: string;
  /** Behind a bottom sheet. */
  scrim: string;
  /** The message strip at the bottom with Undo. */
  slip: string; onSlip: string; slipAction: string;
}

const day: Theme = {
  dark: false,
  wall: '#8FAFAA', wallLit: '#A9C5BF', wallShade: '#75958F', onWall: '#16302D', onWallSoft: '#294844',
  paper: '#F5F4F0', paperShade: '#DEDDD8', paperEdge: '#FFFFFF', lamp: '#FFFFFF',
  print: '#22252A', printSoft: '#575B61', rule: '#A9ABAC', spot: '#24517A', onSpot: '#F7F8F8',
  marker: '#C4161C', pen: '#1F3E9C', pencil: '#5A5C61', markerFlat: '#C4161C',
  shadow: '#12211F', scrim: 'rgba(12,24,22,0.46)',
  slip: '#1C2B2A', onSlip: '#F3F4F1', slipAction: '#A8D3EE',
};

const night: Theme = {
  dark: true,
  wall: '#2B3836', wallLit: '#4A5A54', wallShade: '#161E1D', onWall: '#DCE3DD', onWallSoft: '#B3BFB9',
  paper: '#C6C0B4', paperShade: '#A49E93', paperEdge: '#DAD4C7', lamp: '#CEC8BC',
  print: '#1B1C1E', printSoft: '#3E3E3E', rule: '#8C867A', spot: '#17395A', onSpot: '#ECE7DC',
  marker: '#C4161C', pen: '#182F78', pencil: '#45443F', markerFlat: '#9A0F14',
  shadow: '#000000', scrim: 'rgba(0,0,0,0.6)',
  slip: '#0D1413', onSlip: '#E6E3DA', slipAction: '#9CC8E4',
};

export const themes = { day, night };
export const useTheme = (): Theme => (useColorScheme() === 'dark' ? night : day);

/** Names of the font files in assets/fonts. A printer's pair (Clarendon + Franklin Gothic), and one pen. */
export const font = {
  numeral: 'Besley-Bold',
  text: 'LibreFranklin-Medium',
  strong: 'LibreFranklin-SemiBold',
  hand: 'Kalam-Regular',
} as const;

/** sp. Everything here follows the phone's text size; print on the calendar does not. */
export const type = {
  title: { fontFamily: font.numeral, fontSize: 22, lineHeight: 28 },
  task: { fontFamily: font.hand, fontSize: 20, lineHeight: 28 },
  row: { fontFamily: font.text, fontSize: 18, lineHeight: 24 },
  body: { fontFamily: font.text, fontSize: 16, lineHeight: 22 },
  button: { fontFamily: font.strong, fontSize: 16, lineHeight: 22 },
  small: { fontFamily: font.text, fontSize: 14, lineHeight: 20 },
} as const;

export const space = { xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 32 } as const;
/** Smallest tap area. */
export const TOUCH = 48;
/** Paper corners are cut, not rounded. */
export const radius = { paper: 2, button: 4 } as const;
