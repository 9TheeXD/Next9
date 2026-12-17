import React, { useEffect, useRef } from "react";
import { Animated, Easing, StyleSheet, View, type ViewStyle } from "react-native";
import { NB } from "@/constants/theme";

/**
 * The app's signature: soft concentric rings that swell and fade on a 4 s breath. Sits behind content
 * (pointer-events off). With reduced motion the rings stay still.
 */
export default function BreathRing({ size = 220, color = NB.primary, rings = 3, style }: { size?: number; color?: string; rings?: number; style?: ViewStyle }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const reduce = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;
    const loop = Animated.loop(Animated.timing(t, { toValue: 1, duration: 4000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [t]);
  return (
    <View pointerEvents="none" style={[{ width: size, height: size, alignItems: "center", justifyContent: "center" }, style]}>
      {Array.from({ length: rings }).map((_, i) => {
        const d = size * (0.5 + (i * 0.5) / Math.max(1, rings - 1));
        const phase = i / rings;
        const scale = t.interpolate({ inputRange: [0, 1], outputRange: [0.86 + phase * 0.05, 1.06 + phase * 0.05] });
        const opacity = t.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.55 - i * 0.14, 0.9 - i * 0.2, 0.55 - i * 0.14] });
        return <Animated.View key={i} style={[StyleSheet.absoluteFill, styles.ring, { left: (size - d) / 2, top: (size - d) / 2, width: d, height: d, borderRadius: d / 2, borderColor: color, opacity, transform: [{ scale }] }]} />;
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  ring: { borderWidth: 1.5, position: "absolute" },
});
