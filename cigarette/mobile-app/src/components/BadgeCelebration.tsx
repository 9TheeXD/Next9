import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Modal, Animated, Pressable, Platform } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { NB } from '@/constants/theme';
import { BreathRings, useReducedMotion } from '@/components/BreathRing';

interface Badge {
  id: string;
  name: string;
  description: string;
  iconName: string;
}

interface BadgeCelebrationProps {
  badge: Badge | null;
  onClose: () => void;
}

const getBadgeFeatherIcon = (iconName: string): keyof typeof Feather.glyphMap => {
  switch (iconName) {
    case "footprints": return "star";
    case "fire": return "zap";
    case "shield": return "shield";
    case "trophy": return "award";
    case "crown": return "award";
    case "lungs": return "wind";
    case "brain": return "activity";
    case "trending-down": return "trending-down";
    default: return "star";
  }
};

export default function BadgeCelebration({ badge, onClose }: BadgeCelebrationProps) {
  const scaleAnim = useRef(new Animated.Value(0)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;
  const reduced = useReducedMotion();

  useEffect(() => {
    if (badge && reduced) {
      scaleAnim.setValue(1);
      opacityAnim.setValue(1);
    } else if (badge) {
      Animated.parallel([
        Animated.timing(opacityAnim, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.spring(scaleAnim, {
          toValue: 1,
          friction: 4,
          tension: 40,
          useNativeDriver: true,
        })
      ]).start();
    } else {
      scaleAnim.setValue(0);
      opacityAnim.setValue(0);
    }
  }, [badge, scaleAnim, opacityAnim, reduced]);

  if (!badge) return null;

  return (
    <Modal visible={!!badge} transparent animationType="none" onRequestClose={onClose}>
      <Animated.View style={[styles.overlay, { opacity: opacityAnim }]}>
        <Animated.View style={[styles.card, { transform: [{ scale: scaleAnim }] }]}>
          <View style={styles.iconWrap}>
            <BreathRings size={120} color={NB.sun} style={styles.iconRings} />
            <View style={styles.iconContainer}>
              <Feather name={getBadgeFeatherIcon(badge.iconName)} size={54} color={NB.text} />
            </View>
          </View>

          <View style={styles.titleContainer}>
            <Feather name="award" size={18} color={NB.amber} />
            <Text style={styles.title}>ปลดล็อกความสำเร็จแล้ว</Text>
          </View>
          
          <Text style={styles.badgeName}>{badge.name}</Text>
          <Text style={styles.badgeDesc}>{badge.description}</Text>
          
          <Pressable style={({ pressed }) => [styles.button, pressed && { transform: [{ scale: 0.96 }] }]} onPress={onClose} accessibilityRole="button">
            <Text style={styles.buttonText}>สุดยอด!</Text>
          </Pressable>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: NB.scrim,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    width: '100%',
    maxWidth: Platform.OS === 'web' ? 480 : undefined,
    alignSelf: 'center',
  },
  card: {
    width: '100%',
    backgroundColor: NB.surface,
    borderRadius: NB.r.xl,
    paddingHorizontal: 28,
    paddingVertical: 32,
    alignItems: 'center',
    ...NB.shadow.lg,
  },
  titleContainer: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6, backgroundColor: NB.amberDim, borderRadius: NB.r.pill, paddingHorizontal: 14, paddingVertical: 6 },
  title: { fontFamily: NB.font, fontSize: 15, lineHeight: 22, fontWeight: '700', color: NB.amber },
  iconWrap: { width: 228, height: 160, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  iconRings: { position: 'absolute' },
  iconContainer: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: NB.sun,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 4,
    borderColor: NB.surface,
    ...NB.shadow.lg,
    shadowColor: NB.amber,
    shadowOpacity: 0.3,
  },
  badgeName: { fontFamily: NB.font, fontSize: 28, fontWeight: '800', color: NB.text, marginTop: 10, marginBottom: 8, textAlign: 'center', lineHeight: 38 },
  badgeDesc: { fontFamily: NB.body, fontSize: 16, color: NB.textDim, textAlign: 'center', lineHeight: 24, marginBottom: 32 },
  button: { width: '100%', minHeight: 56, backgroundColor: NB.primary, borderRadius: NB.r.pill, alignItems: 'center', justifyContent: 'center', ...NB.shadow.md, shadowColor: NB.primary, shadowOpacity: 0.3 },
  buttonText: { fontFamily: NB.font, color: NB.onPrimary, fontSize: 17, fontWeight: '800' },
});
