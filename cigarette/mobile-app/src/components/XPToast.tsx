import React, { useEffect, useRef } from 'react';
import { Animated, Text, StyleSheet, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { NB } from '@/constants/theme';
import { useReducedMotion } from '@/components/BreathRing';
import { useGamification } from '@/contexts/GamificationContext';

export default function XPToast() {
  const { activeToast, clearToast } = useGamification();
  const translateY = useRef(new Animated.Value(-100)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const reduced = useReducedMotion();

  useEffect(() => {
    if (activeToast) {
      // Reduced motion: appear in place, no slide or bounce
      if (reduced) {
        translateY.setValue(50);
        opacity.setValue(1);
        const t = setTimeout(clearToast, 3000);
        return () => clearTimeout(t);
      }
      Animated.parallel([
        Animated.spring(translateY, {
          toValue: 50,
          useNativeDriver: true,
          tension: 40,
          friction: 5,
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
      ]).start();

      // Hide toast after 3 seconds
      const timer = setTimeout(() => {
        Animated.parallel([
          Animated.timing(translateY, {
            toValue: -100,
            duration: 300,
            useNativeDriver: true,
          }),
          Animated.timing(opacity, {
            toValue: 0,
            duration: 300,
            useNativeDriver: true,
          }),
        ]).start(() => {
          clearToast();
        });
      }, 3000);

      return () => clearTimeout(timer);
    }
  }, [activeToast, clearToast, opacity, translateY, reduced]);

  if (!activeToast) return null;

  return (
    <Animated.View style={[styles.container, { opacity, transform: [{ translateY }] }]} accessibilityLiveRegion="polite">
      <View style={styles.iconContainer}>
        <Feather name="star" size={22} color={NB.text} />
      </View>
      <View style={styles.textContainer}>
        <Text style={styles.amountText}>+{activeToast.amount} พลังใจ</Text>
        <Text style={styles.messageText}>{activeToast.message}</Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 24,
    right: 24,
    maxWidth: 512,
    alignSelf: 'center',
    backgroundColor: NB.surface, // solid: it slides, and blur under a moving layer costs frames
    borderRadius: NB.r.pill,
    paddingVertical: 10,
    paddingLeft: 10,
    paddingRight: 22,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: NB.line,
    zIndex: 9999,
    ...NB.shadow.lg,
  },
  iconContainer: { width: 48, height: 48, borderRadius: 24, backgroundColor: NB.sun, justifyContent: 'center', alignItems: 'center', marginRight: 14 },
  textContainer: { flex: 1 },
  amountText: { fontFamily: NB.font, fontSize: 18, lineHeight: 26, fontWeight: '800', color: NB.amber },
  messageText: { fontFamily: NB.body, fontSize: 15, color: NB.textDim, lineHeight: 22 },
});
