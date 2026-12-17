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
import { BreathRings, DuskGlow } from "@/components/DuskRings";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const COUNTER_SIZE = Math.min(SCREEN_WIDTH * 0.58, 240);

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
      {/* Header: left-aligned, the date sits under the title */}
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Feather name="activity" size={22} color={NB.primary} />
          <Text style={styles.title}>ตัวติดตามวันนี้</Text>
        </View>
        <Text style={styles.subtitle}>
          {new Date().toLocaleDateString("th-TH", {
            weekday: "long",
            month: "long",
            day: "numeric",
          })}
        </Text>
      </View>

      {/* The dial: breath rings behind, ring colour follows how today compares to the baseline */}
      <View style={styles.counterWrapper}>
        <DuskGlow size={COUNTER_SIZE * 2.1} style={styles.glow} />
        <BreathRings size={COUNTER_SIZE} style={styles.rings} />
        <Animated.View
          style={[styles.counterOuter, counterBorderStyle, counterAnimatedStyle]}
        >
          <View style={styles.counterInner}>
            <Text style={styles.counterLabel}>{smokingType === "POD" ? "จำนวนพัฟ (Pod)" : "จำนวนบุหรี่"}</Text>
            {isLoading ? (
              <ActivityIndicator size="large" color={NB.primary} style={{ marginVertical: 10 }} />
            ) : (
              <Text style={styles.counterNumber}>{count}</Text>
            )}
            <Text style={styles.counterToday}>วันนี้</Text>
          </View>
        </Animated.View>
      </View>

      {/* +/- buttons */}
      <View style={styles.buttonRow}>
        <AnimatedPressable
          onPress={handleDecrement}
          style={styles.circleButton}
          accessibilityLabel="Decrease cigarette count"
          accessibilityRole="button"
        >
          <Feather name="minus" size={26} color={NB.text} />
        </AnimatedPressable>

        <AnimatedPressable
          onPress={handleIncrement}
          style={styles.circleButton}
          accessibilityLabel="Increase cigarette count"
          accessibilityRole="button"
        >
          <Feather name="plus" size={26} color={NB.text} />
        </AnimatedPressable>
      </View>

      {/* Quick-set pills */}
      <View style={styles.quickSetRow}>
        {[0, 1, 3, 5, 10].map((val) => (
          <Pressable
            key={val}
            onPress={() => {
              setCount(val);
              setSaved(false);
            }}
            style={[styles.quickPill, count === val && styles.quickPillActive]}
            accessibilityRole="button"
            accessibilityLabel={`ตั้งเป็น ${val}`}
          >
            <Text style={[styles.quickPillText, count === val && styles.quickPillTextActive]}>{val}</Text>
          </Pressable>
        ))}
      </View>

      {/* Motivational message */}
      <View style={styles.messageContainer}>
        <Text style={styles.message}>{message}</Text>
      </View>

      {/* Save */}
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
            {saved ? <Feather name="check" size={20} color={NB.primary} /> : null}
            <Text style={[styles.saveButtonText, saved && styles.saveButtonTextSaved]}>
              {saved ? "บันทึกแล้ว" : "บันทึกข้อมูลวันนี้"}
            </Text>
          </>
        )}
      </AnimatedPressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 24, paddingTop: 32, overflow: "hidden" },
  header: { marginBottom: 8 },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  title: { fontFamily: NB.font, fontSize: 34, fontWeight: "800", color: NB.text, letterSpacing: -0.5, lineHeight: 42 },
  subtitle: { fontFamily: NB.font, fontSize: 15, color: NB.textMute, marginTop: 2 },
  counterWrapper: { alignItems: "center", justifyContent: "center", marginTop: 36, marginBottom: 36, height: COUNTER_SIZE },
  glow: { position: "absolute" },
  rings: { position: "absolute" },
  counterOuter: {
    width: COUNTER_SIZE,
    height: COUNTER_SIZE,
    borderRadius: COUNTER_SIZE / 2,
    borderWidth: 3,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: NB.bg2,
  },
  counterInner: { alignItems: "center" },
  counterLabel: { fontFamily: NB.font, fontSize: 14, color: NB.textDim, fontWeight: "600" },
  counterNumber: { fontFamily: NB.font, fontSize: 88, fontWeight: "800", color: NB.text, lineHeight: 100 },
  counterToday: { fontFamily: NB.font, fontSize: 15, color: NB.textMute, fontWeight: "500" },
  buttonRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 56, marginBottom: 20 },
  circleButton: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: NB.surface,
    borderWidth: 1,
    borderColor: NB.lineStrong,
  },
  quickSetRow: { flexDirection: "row", justifyContent: "center", gap: 10, marginBottom: 24 },
  quickPill: {
    minWidth: 48,
    minHeight: 48,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: NB.r.pill,
    backgroundColor: NB.surface,
    borderWidth: 1,
    borderColor: NB.line,
  },
  quickPillActive: { backgroundColor: NB.primaryDim, borderColor: NB.primaryLine },
  quickPillText: { fontFamily: NB.font, fontSize: 16, fontWeight: "700", color: NB.textDim },
  quickPillTextActive: { color: NB.primary },
  messageContainer: { paddingLeft: 16, borderLeftWidth: 3, borderLeftColor: NB.primaryLine, marginBottom: 24 },
  message: { fontFamily: NB.font, fontSize: 16, color: NB.textDim, lineHeight: 25 },
  saveButton: {
    minHeight: 58,
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: NB.r.pill,
    backgroundColor: NB.primary,
  },
  saveButtonSaved: { backgroundColor: NB.primaryDim, borderWidth: 1, borderColor: NB.primaryLine },
  saveButtonText: { fontFamily: NB.font, fontSize: 18, fontWeight: "800", color: NB.onPrimary },
  saveButtonTextSaved: { color: NB.primary },
});
