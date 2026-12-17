import React, { useState, useCallback } from "react";
import { Feather } from "@expo/vector-icons";
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  Dimensions,
  ActivityIndicator,
} from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withSequence,
  withTiming,
  interpolateColor,
} from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { getMotivationalMessage } from "@/utils/calculations";
import { api } from "@/lib/api";
import { NB } from "@/constants/theme";
import { BreathRings, Glow } from "@/components/BreathRing";
import { LinearGradient } from "expo-linear-gradient";
import { Chip, Rise } from "@/components/Sky";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const COUNTER_SIZE = Math.min(SCREEN_WIDTH * 0.5, 210);

interface DailyTrackerProps {
  baseline: number | null;
  onSave: (count: number) => Promise<void>;
  initialCount?: number;
  isSaving?: boolean;
  isLoading?: boolean;
  smokingType?: "CIGARETTE" | "POD";
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export default function DailyTracker({
  baseline,
  onSave,
  initialCount = 0,
  isSaving = false,
  isLoading = false,
  smokingType = "CIGARETTE",
}: DailyTrackerProps) {
  const [count, setCount] = useState(initialCount);
  const [saved, setSaved] = useState(false);

  // Sync count if initialCount changes (e.g. after data loads asynchronously)
  React.useEffect(() => {
    setCount(initialCount);
  }, [initialCount]);

  // Animated values
  const counterScale = useSharedValue(1);
  const buttonPulse = useSharedValue(1);
  const colorProgress = useSharedValue(0);
  const saveScale = useSharedValue(1);

  // Update color based on count relative to baseline
  React.useEffect(() => {
    const ratio = baseline && baseline > 0 ? count / baseline : count / 20;
    colorProgress.value = withTiming(Math.min(ratio, 1), { duration: 400 });
  }, [count, baseline, colorProgress]);

  const counterAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: counterScale.value }],
  }));

  const counterBorderStyle = useAnimatedStyle(() => ({
    borderColor: interpolateColor(
      colorProgress.value,
      [0, 0.5, 1],
      [NB.primary, NB.amber, NB.danger]
    ),
  }));

  const saveButtonStyle = useAnimatedStyle(() => ({
    transform: [{ scale: saveScale.value }],
  }));

  const handleIncrement = useCallback(() => {
    setCount((prev) => prev + 1);
    setSaved(false);
    counterScale.value = withSequence(
      withSpring(1.08, { damping: 8, stiffness: 400 }),
      withSpring(1, { damping: 12, stiffness: 200 })
    );
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {
      // Haptics not available (e.g., web)
    });
  }, [counterScale]);

  const handleDecrement = useCallback(() => {
    setCount((prev) => Math.max(0, prev - 1));
    setSaved(false);
    counterScale.value = withSequence(
      withSpring(0.93, { damping: 8, stiffness: 400 }),
      withSpring(1, { damping: 12, stiffness: 200 })
    );
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {
      // Haptics not available
    });
  }, [counterScale]);

  const handleSave = useCallback(async () => {
    saveScale.value = withSequence(
      withSpring(0.95, { damping: 10 }),
      withSpring(1, { damping: 8 })
    );

    try {
      await onSave(count);
      api.postActionLog({
        action: "LOG_CIGARETTE",
        details: `บันทึกบุหรี่/พัฟ จำนวน ${count}`,
        metadata: { count }
      }).catch(() => {});
      setSaved(true);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => {
          // Haptics not available
        }
      );
    } catch {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(
        () => {
          // Haptics not available
        }
      );
    }
  }, [count, onSave, saveScale]);

  const message = getMotivationalMessage(count, baseline);

  return (
    <View style={styles.container}>
      {/* Header: the page title, the date under it */}
      <Rise i={1} style={styles.header}>
        <Text style={styles.title} accessibilityRole="header">ตัวติดตามวันนี้</Text>
        <Text style={styles.subtitle}>
          {new Date().toLocaleDateString("th-TH", {
            weekday: "long",
            month: "long",
            day: "numeric",
          })}
        </Text>
      </Rise>

      {/* The dial: a glass orb between − and +, breath rings behind; the ring colour follows today vs the baseline */}
      <Rise i={2} style={styles.dialRow}>
        <AnimatedPressable
          onPress={handleDecrement}
          style={styles.circleButton}
          accessibilityLabel="Decrease cigarette count"
          accessibilityRole="button"
        >
          <Feather name="minus" size={26} color={NB.primary} />
        </AnimatedPressable>

        <View style={styles.counterWrapper}>
          <Glow size={COUNTER_SIZE * 1.9} style={styles.glow} />
          <BreathRings size={COUNTER_SIZE} style={styles.rings} />
          <Animated.View style={[styles.counterOuter, counterBorderStyle, counterAnimatedStyle]}>
            <LinearGradient colors={[NB.surface, NB.auroraA]} start={{ x: 0.2, y: 0 }} end={{ x: 0.9, y: 1 }} style={styles.counterInner}>
              <Text style={styles.counterLabel}>{smokingType === "POD" ? "จำนวนพัฟ (Pod)" : "จำนวนบุหรี่"}</Text>
              {isLoading ? (
                <ActivityIndicator size="large" color={NB.primary} style={{ marginVertical: 18 }} />
              ) : (
                <Text style={styles.counterNumber}>{count}</Text>
              )}
              <Text style={styles.counterToday}>วันนี้</Text>
            </LinearGradient>
          </Animated.View>
        </View>

        <AnimatedPressable
          onPress={handleIncrement}
          style={[styles.circleButton, styles.circleButtonPlus]}
          accessibilityLabel="Increase cigarette count"
          accessibilityRole="button"
        >
          <Feather name="plus" size={26} color={NB.onPrimary} />
        </AnimatedPressable>
      </Rise>

      {/* Quick-set chips */}
      <Rise i={3} style={styles.quickSetRow}>
        {[0, 1, 3, 5, 10].map((val) => (
          <Chip
            key={val}
            label={String(val)}
            selected={count === val}
            onPress={() => {
              setCount(val);
              setSaved(false);
            }}
            accessibilityLabel={`ตั้งเป็น ${val}`}
          />
        ))}
      </Rise>

      {/* Motivational message */}
      <Rise i={4} style={styles.messageContainer}>
        <Feather name="sun" size={18} color={NB.amber} style={{ marginTop: 3 }} />
        <Text style={styles.message}>{message}</Text>
      </Rise>

      {/* Save */}
      <Rise i={5}>
        <AnimatedPressable
          onPress={handleSave}
          disabled={isSaving}
          style={[styles.saveButton, saved && styles.saveButtonSaved, saveButtonStyle]}
          accessibilityLabel="Save today's log"
          accessibilityRole="button"
        >
          {isSaving ? (
            <ActivityIndicator color={NB.onPrimary} size="small" />
          ) : (
            <>
              <Feather name={saved ? "check-circle" : "check"} size={20} color={saved ? NB.primary : NB.onPrimary} />
              <Text style={[styles.saveButtonText, saved && styles.saveButtonTextSaved]}>
                {saved ? "บันทึกแล้ว" : "บันทึกข้อมูลวันนี้"}
              </Text>
            </>
          )}
        </AnimatedPressable>
      </Rise>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: 20, paddingTop: 28 },
  header: { marginBottom: 4 },
  title: { fontFamily: NB.font, fontSize: 32, fontWeight: "800", color: NB.text, lineHeight: 44 },
  subtitle: { fontFamily: NB.body, fontSize: 16, color: NB.textMute, marginTop: 2 },
  dialRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 28, marginBottom: 28 },
  counterWrapper: { alignItems: "center", justifyContent: "center", width: COUNTER_SIZE, height: COUNTER_SIZE },
  glow: { position: "absolute" },
  rings: { position: "absolute" },
  counterOuter: {
    width: COUNTER_SIZE,
    height: COUNTER_SIZE,
    borderRadius: COUNTER_SIZE / 2,
    borderWidth: 4,
    backgroundColor: NB.surface,
    overflow: "hidden",
    ...NB.shadow.lg,
  },
  counterInner: { flex: 1, alignItems: "center", justifyContent: "center" },
  counterLabel: { fontFamily: NB.font, fontSize: 14, color: NB.textDim, fontWeight: "600" },
  counterNumber: { fontFamily: NB.font, fontSize: 84, fontWeight: "800", color: NB.text, lineHeight: 100 },
  counterToday: { fontFamily: NB.font, fontSize: 15, color: NB.textMute, fontWeight: "500" },
  circleButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: NB.surface,
    ...NB.shadow.md,
  },
  circleButtonPlus: { backgroundColor: NB.primary, shadowColor: NB.primary, shadowOpacity: 0.35 },
  quickSetRow: { flexDirection: "row", justifyContent: "center", gap: 10, marginBottom: 20 },
  messageContainer: { flexDirection: "row", gap: 10, padding: 16, borderRadius: NB.r.md, backgroundColor: NB.amberDim, marginBottom: 18 },
  message: { flex: 1, fontFamily: NB.body, fontSize: 16, color: NB.text, lineHeight: 25 },
  saveButton: {
    minHeight: 58,
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: NB.r.pill,
    backgroundColor: NB.primary,
    ...NB.shadow.md,
    shadowColor: NB.primary,
    shadowOpacity: 0.35,
  },
  saveButtonSaved: { backgroundColor: NB.primaryDim, shadowOpacity: 0, elevation: 0 },
  saveButtonText: { fontFamily: NB.font, fontSize: 18, fontWeight: "700", color: NB.onPrimary },
  saveButtonTextSaved: { color: NB.primary },
});
