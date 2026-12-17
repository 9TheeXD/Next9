import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Pressable, Animated, Platform } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { NB } from '@/constants/theme';
import { useReducedMotion } from '@/components/DuskRings';
import { AdaptiveMission } from '@/utils/AdaptiveMissionEngine';
import { useIsFocused } from '@react-navigation/native';

interface MissionBubbleProps {
  mission: AdaptiveMission | null;
  onPress: () => void;
}

export default function MissionBubble({ mission, onPress }: MissionBubbleProps) {
  const floatAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  // Tabs stay mounted in the background; on the web these loops run on the main thread every frame,
  // so they only run while the home tab is on screen (otherwise they steal frames from the games).
  const focused = useIsFocused();
  const reduced = useReducedMotion();

  useEffect(() => {
    if (!focused || reduced) return;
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
  }, [mission?.status, focused, reduced]);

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
    : { fg: NB.primary, bg: NB.surfaceHi, line: NB.primaryLine };

  return (
    <Animated.View
      style={[
        styles.container,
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
      >
        <View style={[styles.bubble, { borderColor: tone.line, backgroundColor: tone.bg }]}>
          {/* Top indicator / icon */}
          <View style={[styles.iconContainer, { backgroundColor: tone.fg }]}>
            {isCompleted ? (
              <Feather name="check" size={16} color={NB.bg} />
            ) : isSurvey ? (
              <Feather name="edit-3" size={15} color={NB.bg} />
            ) : (
              <Feather name="zap" size={16} color={NB.bg} />
            )}
          </View>
          {/* Bubble text */}
          <Text style={styles.bubbleTitle}>
            {isSurvey ? 'อัปเดต\nสภาวะ' : 'ภารกิจเลิก\nวันนี้'}
          </Text>
          <Text style={[styles.statusText, { color: tone.fg }]}>
            {isCompleted ? 'สำเร็จ' : isFailed ? 'พลาด' : 'ท้าทาย'}
          </Text>
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: { position: 'absolute', bottom: 22, left: 14, zIndex: 90, borderRadius: 24 },
  bubblePressable: { width: 78, minHeight: 84, borderRadius: 24, overflow: 'hidden' },
  bubble: {
    width: '100%',
    minHeight: 84,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderWidth: 1.5,
  },
  iconContainer: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', marginBottom: 3 },
  bubbleTitle: { fontFamily: NB.font, fontSize: 12, fontWeight: '800', color: NB.text, textAlign: 'center', lineHeight: 15 },
  statusText: { fontFamily: NB.font, fontSize: 11, fontWeight: '700', marginTop: 2 },
});
