import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Pressable, Animated, Platform } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { NB } from '@/constants/theme';
import { useReducedMotion } from '@/components/BreathRing';
import { AdaptiveMission } from '@/utils/AdaptiveMissionEngine';
import { useIsFocused } from '@react-navigation/native';

interface MissionBubbleProps {
  mission: AdaptiveMission | null;
  onPress: () => void;
  /** In the page flow (home): no floating, no absolute position. */
  inline?: boolean;
}

export default function MissionBubble({ mission, onPress, inline = false }: MissionBubbleProps) {
  const floatAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  // Tabs stay mounted in the background; on the web these loops run on the main thread every frame,
  // so they only run while the home tab is on screen (otherwise they steal frames from the games).
  const focused = useIsFocused();
  const reduced = useReducedMotion();

  useEffect(() => {
    if (!focused || reduced || inline) return;
    // Smooth floating animation
    const floatLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim, {
          toValue: -6,
          duration: 1800,
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.timing(floatAnim, {
          toValue: 0,
          duration: 1800,
          useNativeDriver: Platform.OS !== 'web',
        }),
      ])
    );
    floatLoop.start();

    // Pulse animation if mission is pending
    if (mission && mission.status === 'pending') {
      const pulseLoop = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.06,
            duration: 1200,
            useNativeDriver: Platform.OS !== 'web',
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 1200,
            useNativeDriver: Platform.OS !== 'web',
          }),
        ])
      );
      pulseLoop.start();
      return () => {
        floatLoop.stop();
        pulseLoop.stop();
      };
    }

    return () => floatLoop.stop();
  }, [mission?.status, focused, reduced, inline]);

  if (!mission) return null;

  const isCompleted = mission.status === 'completed';
  const isFailed = mission.status === 'failed';
  const isSurvey = mission.type === 'micro_survey';
  // mint = done, amber = missed, sky = survey, mint-dim = a live challenge
  const tone = isCompleted
    ? { fg: NB.primary, bg: NB.primaryDim, line: NB.primaryLine }
    : isFailed
    ? { fg: NB.amber, bg: NB.amberDim, line: NB.amber }
    : isSurvey
    ? { fg: NB.sky, bg: NB.skyDim, line: NB.sky }
    : { fg: NB.primary, bg: NB.surface, line: NB.primaryLine };

  return (
    <Animated.View
      style={[
        inline ? styles.inline : styles.container,
        {
          transform: [
            { translateY: floatAnim },
            { scale: isCompleted ? 1 : pulseAnim },
          ],
        },
      ]}
    >
      <Pressable
        style={({ pressed }) => [
          styles.bubblePressable,
          pressed && { opacity: 0.88, transform: [{ scale: 0.95 }] },
        ]}
        onPress={onPress}
        accessibilityRole="button"
      >
        <View style={[styles.bubble, { borderColor: tone.line, backgroundColor: tone.bg }]}>
          {/* Top indicator / icon */}
          <View style={[styles.iconContainer, { backgroundColor: tone.fg }]}>
            {isCompleted ? (
              <Feather name="check" size={16} color={NB.onPrimary} />
            ) : isSurvey ? (
              <Feather name="edit-3" size={15} color={NB.onPrimary} />
            ) : (
              <Feather name="zap" size={16} color={NB.onPrimary} />
            )}
          </View>
          {/* Bubble text */}
          <View>
            <Text style={styles.bubbleTitle}>{isSurvey ? 'อัปเดตสภาวะ' : 'ภารกิจเลิกวันนี้'}</Text>
            <Text style={[styles.statusText, { color: tone.fg }]}>
              {isCompleted ? 'สำเร็จ' : isFailed ? 'พลาด' : 'ท้าทาย'}
            </Text>
          </View>
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: { position: 'absolute', bottom: 16, left: 16, zIndex: 90, borderRadius: 26, ...NB.shadow.md },
  inline: { alignSelf: 'flex-start', borderRadius: 26, ...NB.shadow.sm },
  bubblePressable: { minHeight: 52, borderRadius: 26, overflow: 'hidden' },
  bubble: {
    minHeight: 52,
    borderRadius: 26,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingLeft: 8,
    paddingRight: 16,
    paddingVertical: 6,
    borderWidth: 1,
  },
  iconContainer: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  bubbleTitle: { fontFamily: NB.font, fontSize: 14, fontWeight: '700', color: NB.text, lineHeight: 19 },
  statusText: { fontFamily: NB.font, fontSize: 12, fontWeight: '700', lineHeight: 16 },
});
