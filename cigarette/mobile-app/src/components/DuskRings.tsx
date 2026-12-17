import React, { useEffect, useRef, useState } from "react";
import { Animated, AccessibilityInfo, Easing, Platform, StyleSheet, View, ViewStyle } from "react-native";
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

interface RingsProps {
  size: number; // diameter of the innermost ring
  color?: string;
  style?: ViewStyle;
}

/**
 * The "breath ring": concentric soft rings that swell and fade on a 4 s loop, one after another.
 * Sits behind a hero element. Static (one faint ring) when the user asked for less motion.
 */
export function BreathRings({ size, color = NB.primary, style }: RingsProps) {
  const reduced = useReducedMotion();
  const phases = useRef([0, 1, 2].map(() => new Animated.Value(0))).current;
  useEffect(() => {
    if (reduced) return;
    const loops = phases.map((v, i) => {
      v.setValue(0);
      const loop = Animated.loop(
        Animated.sequence([
          Animated.delay(i * 1300),
          Animated.timing(v, { toValue: 1, duration: 4000, easing: Easing.out(Easing.quad), useNativeDriver: Platform.OS !== "web" }),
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
            styles.ring,
            {
              width: size,
              height: size,
              borderRadius: size / 2,
              borderColor: color,
              opacity: reduced ? (i === 0 ? 0.22 : 0) : v.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 0.4, 0] }),
              transform: [{ scale: reduced ? 1.12 : v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.75] }) }],
            },
          ]}
        />
      ))}
    </View>
  );
}

/** A soft mint glow made of stacked translucent discs (a real blur is not available on native). */
export function DuskGlow({ size, color = NB.primary, style }: RingsProps) {
  return (
    <View pointerEvents="none" style={[styles.center, { width: size, height: size }, style]}>
      {[1, 0.74, 0.5, 0.3].map((k, i) => (
        <View
          key={i}
          style={{
            position: "absolute",
            width: size * k,
            height: size * k,
            borderRadius: (size * k) / 2,
            backgroundColor: color,
            opacity: 0.035,
          }}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: "center", justifyContent: "center" },
  ring: { position: "absolute", borderWidth: 1.5 },
});
