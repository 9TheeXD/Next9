import React, { useEffect, useRef } from 'react';
import { Animated, Text, StyleSheet, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { NB } from '@/constants/theme';
import { useGamification } from '@/contexts/GamificationContext';

export default function XPToast() {
  const { activeToast, clearToast } = useGamification();
  const translateY = useRef(new Animated.Value(-100)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (activeToast) {
      // Show toast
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
  }, [activeToast, clearToast, opacity, translateY]);

  if (!activeToast) return null;

  return (
    <Animated.View style={[styles.container, { opacity, transform: [{ translateY }] }]}>
      <View style={styles.iconContainer}>
        <Feather name="star" size={22} color={NB.amber} />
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
    backgroundColor: NB.surfaceHi,
    borderRadius: NB.r.lg,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: NB.lineStrong,
    zIndex: 9999,
  },
  iconContainer: { width: 48, height: 48, borderRadius: 24, backgroundColor: NB.amberDim, justifyContent: 'center', alignItems: 'center', marginRight: 14 },
  textContainer: { flex: 1 },
  amountText: { fontFamily: NB.font, fontSize: 20, fontWeight: '800', color: NB.amber, marginBottom: 2 },
  messageText: { fontFamily: NB.font, fontSize: 14, color: NB.textDim, lineHeight: 20 },
});
