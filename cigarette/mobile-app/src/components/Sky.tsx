import React, { useEffect, useState } from "react";
import { useIsFocused } from "@react-navigation/native";
import { Platform, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle, type PressableProps } from "react-native";
import Svg, { Circle, Defs, RadialGradient, Stop } from "react-native-svg";
import { NB } from "@/constants/theme";

/**
 * "Clear Sky" primitives (see DESIGN.md). Web motion and glass run as CSS hooked by data-* attributes
 * declared in src/app/+html.tsx, so they stay on the compositor and honour prefers-reduced-motion.
 */

const WEB = Platform.OS === "web";
/** Props that set data-* attributes on web (react-native-web's dataSet); nothing on native. */
export const webData = (d: Record<string, string>) => (WEB ? ({ dataSet: d } as any) : {});

function Blob({ size, color, kind, style, live }: { size: number; color: string; kind: "a" | "b" | "c"; style: ViewStyle; live: boolean }) {
  const id = `nbBlob${kind}`;
  return (
    <View pointerEvents="none" style={[{ position: "absolute", width: size, height: size }, style]} {...(live ? webData({ nbBlob: kind }) : {})}>
      <Svg width={size} height={size}>
        <Defs>
          <RadialGradient id={id} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={color} stopOpacity={0.95} />
            <Stop offset="0.55" stopColor={color} stopOpacity={0.45} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={size / 2} fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

/** Soft drifting aurora (sky, apricot, aqua) behind a screen. Absolute-fill; put it first inside the root view. */
export function SkyBackground({ variant = "default" }: { variant?: "default" | "calm" }) {
  // Tabs stay mounted in the background: drift only while this screen is the one on show.
  const live = useIsFocused();
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: "hidden", backgroundColor: NB.bg }]}>
      <Blob live={live} kind="a" size={620} color={NB.auroraA} style={{ top: -260, right: -240 }} />
      <Blob live={live} kind="b" size={520} color={NB.auroraB} style={{ top: variant === "calm" ? 380 : 240, left: -300, opacity: 0.9 }} />
      <Blob live={live} kind="c" size={560} color={NB.auroraC} style={{ bottom: -280, right: -200, opacity: 0.8 }} />
    </View>
  );
}

/** Frosted surface for fixed chrome only (tab bar, floating buttons, sticky headers, sheets). Never on scrolling lists. */
export function GlassSurface({ style, children, ...rest }: React.ComponentProps<typeof View>) {
  return (
    <View {...rest} style={[styles.glass, style]} {...webData({ nbGlass: "1" })}>
      {children}
    </View>
  );
}

/** Staggered entrance: fades and rises once on mount (web CSS; instant on native). `i` = stagger index 0..8. */
export function Rise({ i = 0, style, children }: { i?: number; style?: StyleProp<ViewStyle>; children: React.ReactNode }) {
  const n = Math.max(0, Math.min(8, i));
  // Plays once: the attribute is dropped after the animation, so re-showing a kept-alive tab never re-fades it.
  const [done, setDone] = useState(!WEB);
  useEffect(() => {
    const t = setTimeout(() => setDone(true), 560 + n * 70);
    return () => clearTimeout(t);
  }, [n]);
  return (
    <View style={style} {...(done ? {} : webData({ nbRise: String(n) }))}>
      {children}
    </View>
  );
}

/** White card with tinted one-sun elevation. `lead` = the one blue hero card of a screen (wrap content yourself). */
export function Card({ style, children, ...rest }: React.ComponentProps<typeof View>) {
  return (
    <View {...rest} style={[styles.card, style]}>
      {children}
    </View>
  );
}

export function SectionHeader({ title, note, right, style }: { title: string; note?: string; right?: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.sectionHeader, style]}>
      <View style={{ flex: 1 }}>
        <Text style={styles.sectionTitle}>{title}</Text>
        {note ? <Text style={styles.sectionNote}>{note}</Text> : null}
      </View>
      {right}
    </View>
  );
}

export function Chip({ label, selected, style, ...rest }: { label: string; selected?: boolean; style?: StyleProp<ViewStyle> } & Omit<PressableProps, "style">) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      {...rest}
      style={({ pressed }) => [styles.chip, selected && styles.chipOn, pressed && { transform: [{ scale: 0.96 }] }, style]}
    >
      <Text style={[styles.chipText, selected && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

export const skyStyles = StyleSheet.create({
  /** Blue lead card: use with a LinearGradient [NB.primary, NB.primarySoft] inside, or alone as a flat fill. */
  lead: { borderRadius: NB.r.xl, backgroundColor: NB.primary, overflow: "hidden", ...NB.shadow.lg, shadowColor: NB.primary, shadowOpacity: 0.35 },
});

const styles = StyleSheet.create({
  glass: { backgroundColor: NB.glass, borderWidth: 1, borderColor: NB.glassLine, ...NB.shadow.md },
  card: { backgroundColor: NB.surface, borderRadius: NB.r.lg, padding: 20, ...NB.shadow.md },
  sectionHeader: { flexDirection: "row", alignItems: "flex-end", gap: 12, marginBottom: 14 },
  sectionTitle: { fontFamily: NB.font, fontSize: 22, lineHeight: 30, fontWeight: "700", color: NB.text },
  sectionNote: { fontFamily: NB.body, fontSize: 15, lineHeight: 22, color: NB.textMute, marginTop: 2 },
  chip: { minHeight: 44, minWidth: 48, paddingHorizontal: 16, borderRadius: NB.r.pill, alignItems: "center", justifyContent: "center", backgroundColor: NB.surface, borderWidth: 1, borderColor: NB.line, ...NB.shadow.sm },
  chipOn: { backgroundColor: NB.primary, borderColor: NB.primary },
  chipText: { fontFamily: NB.font, fontSize: 16, fontWeight: "700", color: NB.textDim },
  chipTextOn: { color: NB.onPrimary },
});
