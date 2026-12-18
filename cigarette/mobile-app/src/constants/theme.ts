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
 * "Clear Sky": the one light palette for the whole app (see DESIGN.md). Every screen takes its colours
 * from here, never a literal hex. primary/amber/danger/sky are text-safe (>= 4.5:1 on bg and on white).
 * Decorative brights (primarySoft, sun, aurora*) are for fills and glows only, never for text.
 */
const shadowTint = "#1B4C8F";
export const NB = {
  bg: '#F4F8FD',
  bg2: '#EAF2FB',
  surface: '#FFFFFF',
  surfaceHi: '#EEF4FB',
  line: 'rgba(13,34,64,0.09)',
  lineStrong: 'rgba(13,34,64,0.18)',
  text: '#0D2240',
  textDim: '#3E5573',
  textMute: '#5E728D',
  primary: '#1767D2',
  primarySoft: '#5AAEFF',
  primaryDeep: '#0F4FA8',
  onPrimary: '#FFFFFF',
  primaryDim: 'rgba(23,103,210,0.10)',
  primaryLine: 'rgba(23,103,210,0.28)',
  amber: '#AD5408',
  sun: '#FFB547',
  onAmber: '#FFFFFF',
  amberDim: 'rgba(255,165,60,0.16)',
  danger: '#D12E63',
  onDanger: '#FFFFFF',
  dangerDim: 'rgba(209,46,99,0.10)',
  sky: '#0A7880',
  skyDim: 'rgba(10,120,128,0.10)',
  auroraA: '#CFE6FF',
  auroraB: '#FFE3CC',
  auroraC: '#CBF1EA',
  glass: 'rgba(255,255,255,0.72)',
  glassLine: 'rgba(255,255,255,0.9)',
  scrim: 'rgba(13,34,64,0.42)',
  r: { sm: 12, md: 18, lg: 26, xl: 34, pill: 999 },
  font: Platform.select({ web: "'NBPrompt','Prompt','Kanit','Sarabun',sans-serif", default: 'Prompt' }) as string,
  body: Platform.select({ web: "'NBSarabun','Sarabun','Prompt',sans-serif", default: 'Sarabun' }) as string,
  /** Tinted, one-sun elevation. Spread into a style: `...NB.shadow.md`. */
  shadow: {
    sm: { shadowColor: shadowTint, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 6, elevation: 2 },
    md: { shadowColor: shadowTint, shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.1, shadowRadius: 24, elevation: 4 },
    lg: { shadowColor: shadowTint, shadowOffset: { width: 0, height: 22 }, shadowOpacity: 0.22, shadowRadius: 40, elevation: 10 },
  },
} as const;

/** The old dark palette, kept only for chrome that sits on the dark game canvases (GameHost, GameGuide). */
export const NB_DARK = {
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
  r: NB.r,
  font: NB.font,
} as const;
