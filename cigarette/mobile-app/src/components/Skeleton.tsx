import React, { useEffect, useRef } from "react";
import { View, StyleSheet, Animated, DimensionValue, StyleProp, ViewStyle } from "react-native";
import { NB } from "@/constants/theme";
import { useReducedMotion } from "@/components/BreathRing";

interface SkeletonProps {
  width?: DimensionValue;
  height?: DimensionValue;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
}

export function Skeleton({
  width = "100%",
  height = 20,
  borderRadius = 8,
  style,
}: SkeletonProps) {
  const opacityAnim = useRef(new Animated.Value(0.6)).current;
  const reduced = useReducedMotion();

  useEffect(() => {
    if (reduced) return;
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(opacityAnim, {
          toValue: 1,
          duration: 700,
          useNativeDriver: true,
        }),
        Animated.timing(opacityAnim, {
          toValue: 0.55,
          duration: 700,
          useNativeDriver: true,
        }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, [opacityAnim, reduced]);

  return (
    <Animated.View
      style={[
        styles.skeleton,
        {
          width,
          height,
          borderRadius,
          opacity: opacityAnim,
        },
        style,
      ]}
    />
  );
}

export function SkeletonCard({ style }: { style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.card, style]}>
      <Skeleton width="40%" height={16} borderRadius={6} style={{ marginBottom: 12 }} />
      <Skeleton width="80%" height={24} borderRadius={8} style={{ marginBottom: 16 }} />
      <View style={{ flexDirection: "row", gap: 12 }}>
        <Skeleton width="48%" height={60} borderRadius={12} />
        <Skeleton width="48%" height={60} borderRadius={12} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  skeleton: {
    backgroundColor: NB.surfaceHi,
  },
  card: {
    backgroundColor: NB.surface,
    borderRadius: NB.r.lg,
    padding: 20,
    marginBottom: 16,
    ...NB.shadow.md,
  },
});
