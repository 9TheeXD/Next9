/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://reactnativeunistyles.vercel.app), etc.
 */

import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#000000',
    background: '#ffffff',
    backgroundElement: '#F0F0F3',
    backgroundSelected: '#E0E1E6',
    textSecondary: '#60646C',
  },
  dark: {
    text: '#ffffff',
    background: '#000000',
    backgroundElement: '#212225',
    backgroundSelected: '#2E3135',
    textSecondary: '#B0B4BA',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;

/**
 * "Dusk Breath": the one palette for the whole app. Every screen takes its colours from here, never a
 * literal hex. Dark, calm and a little luminous, so it sits naturally next to the game canvases.
 * Mint = the next breath (primary). Amber = reward and warmth. Coral = danger and SOS only.
 */
export const NB = {
  bg: '#0A1A22',
  bg2: '#0F2530',
  surface: '#14303B',
  surfaceHi: '#1B3B48',
  line: 'rgba(244,238,226,0.10)',
  lineStrong: 'rgba(244,238,226,0.22)',
  text: '#F4EEE2',
  textDim: '#B7C4C4',
  textMute: '#7E9598',
  primary: '#5EE0C1',
  onPrimary: '#05231C',
  primaryDim: 'rgba(94,224,193,0.14)',
  primaryLine: 'rgba(94,224,193,0.35)',
  amber: '#FFB347',
  onAmber: '#2A1700',
  amberDim: 'rgba(255,179,71,0.14)',
  danger: '#FF7A6B',
  onDanger: '#2B0905',
  dangerDim: 'rgba(255,122,107,0.14)',
  sky: '#8FD3FF',
  skyDim: 'rgba(143,211,255,0.14)',
  scrim: 'rgba(5,12,16,0.72)',
  r: { sm: 12, md: 18, lg: 26, xl: 34, pill: 999 },
  font: Platform.select({ web: "'NBPrompt','Prompt','Kanit','Sarabun',sans-serif", default: 'Prompt' }) as string,
} as const;
