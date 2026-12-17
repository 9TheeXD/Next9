import React, { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, Platform, StyleSheet, View, type ViewStyle } from "react-native";
import { NB } from "@/constants/theme";

/** True when the system asks for less motion (RN accessibility setting, or the CSS media query on web). */
export function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    let live = true;
    if (Platform.OS === "web" && typeof matchMedia === "function") {
      setReduced(matchMedia("(prefers-reduced-motion: reduce)").matches);
    } else {
      AccessibilityInfo.isReduceMotionEnabled().then((v) => live && setReduced(v)).catch(() => {});
    }
    return () => {
      live = false;
    };
  }, []);
  return reduced;
}

const NATIVE = Platform.OS !== "web";

/**
 * The app's signature: soft concentric rings that swell and fade on a 4 s breath, all together.
 * Sits behind content (pointer-events off). With reduced motion the rings stay still.
 */
export default function BreathRing({ size = 220, color = NB.primarySoft, rings = 3, style }: { size?: number; color?: string; rings?: number; style?: ViewStyle }) {
  const reduced = useReducedMotion();
  const t = useRef(new Animated.Value(0.5)).current;
  useEffect(() => {
    if (reduced) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(t, { toValue: 1, duration: 4000, easing: Easing.inOut(Easing.sin), useNativeDriver: NATIVE }),
        Animated.timing(t, { toValue: 0, duration: 4000, easing: Easing.inOut(Easing.sin), useNativeDriver: NATIVE }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [t, reduced]);
  return (
    <View pointerEvents="none" style={[{ width: size, height: size, alignItems: "center", justifyContent: "center" }, style]}>
      {Array.from({ length: rings }).map((_, i) => {
        const d = size * (0.5 + (i * 0.5) / Math.max(1, rings - 1));
        const scale = t.interpolate({ inputRange: [0, 1], outputRange: [0.9 + i * 0.02, 1.04 + i * 0.03] });
        const opacity = t.interpolate({ inputRange: [0, 1], outputRange: [0.5 - i * 0.12, 0.85 - i * 0.2] });
        return (
          <Animated.View
            key={i}
            style={[styles.ring, { left: (size - d) / 2, top: (size - d) / 2, width: d, height: d, borderRadius: d / 2, borderColor: color, opacity, transform: [{ scale }] }]}
          />
        );
      })}
    </View>
  );
}

interface RingsProps {
  size: number; // diameter of the innermost ring
  color?: string;
  style?: ViewStyle;
}

/** Rings that ripple outward one after another from a hero element. One faint still ring under reduced motion. */
export function BreathRings({ size, color = NB.primarySoft, style }: RingsProps) {
  const reduced = useReducedMotion();
  const phases = useRef([0, 1, 2].map(() => new Animated.Value(0))).current;
  useEffect(() => {
    if (reduced) return;
    const loops = phases.map((v, i) => {
      v.setValue(0);
      const loop = Animated.loop(
        Animated.sequence([
          Animated.delay(i * 1300),
          Animated.timing(v, { toValue: 1, duration: 4000, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE }),
        ])
      );
      loop.start();
      return loop;
    });
    return () => loops.forEach((l) => l.stop());
  }, [reduced, phases]);
  return (
    <View pointerEvents="none" style={[styles.center, { width: size * 1.9, height: size * 1.9 }, style]}>
      {phases.map((v, i) => (
        <Animated.View
          key={i}
          style={[
            styles.ripple,
            {
              width: size,
              height: size,
              borderRadius: size / 2,
              borderColor: color,
              opacity: reduced ? (i === 0 ? 0.3 : 0) : v.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 0.55, 0] }),
              transform: [{ scale: reduced ? 1.12 : v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.75] }) }],
            },
          ]}
        />
      ))}
    </View>
  );
}

/** A soft glow made of stacked translucent discs (cheap: no blur filter). */
export function Glow({ size, color = NB.primarySoft, style }: RingsProps) {
  return (
    <View pointerEvents="none" style={[styles.center, { width: size, height: size }, style]}>
      {[1, 0.74, 0.5, 0.3].map((k, i) => (
        <View key={i} style={{ position: "absolute", width: size * k, height: size * k, borderRadius: (size * k) / 2, backgroundColor: color, opacity: 0.06 }} />
      ))}
    </View>
  );
}
/** @deprecated old name, use Glow. */
export const DuskGlow = Glow;

const styles = StyleSheet.create({
  center: { alignItems: "center", justifyContent: "center" },
  ring: { position: "absolute", borderWidth: 1.5 },
  ripple: { position: "absolute", borderWidth: 1.5 },
});
