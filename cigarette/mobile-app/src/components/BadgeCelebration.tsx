import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Modal, Animated, Pressable, Platform } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { NB } from '@/constants/theme';
import { BreathRings } from '@/components/DuskRings';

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

  useEffect(() => {
    if (badge) {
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
  }, [badge, scaleAnim, opacityAnim]);

  if (!badge) return null;

  return (
    <Modal visible={!!badge} transparent animationType="none" onRequestClose={onClose}>
      <Animated.View style={[styles.overlay, { opacity: opacityAnim }]}>
        <Animated.View style={[styles.card, { transform: [{ scale: scaleAnim }] }]}>
          <View style={styles.titleContainer}>
            <Text style={styles.title}>ปลดล็อคความสำเร็จแล้ว! </Text>
            <Feather name="award" size={18} color={NB.amber} />
          </View>
          
          <View style={styles.iconWrap}>
            <BreathRings size={120} color={NB.amber} style={styles.iconRings} />
            <View style={styles.iconContainer}>
              <Feather name={getBadgeFeatherIcon(badge.iconName)} size={60} color={NB.amber} />
            </View>
          </View>
          
          <Text style={styles.badgeName}>{badge.name}</Text>
          <Text style={styles.badgeDesc}>{badge.description}</Text>
          
          <Pressable style={styles.button} onPress={onClose} accessibilityRole="button">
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
    borderWidth: 1,
    borderColor: NB.lineStrong,
  },
  titleContainer: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 28 },
  title: { fontFamily: NB.font, fontSize: 16, fontWeight: '700', color: NB.amber },
  iconWrap: { width: 120, height: 120, alignItems: 'center', justifyContent: 'center', marginBottom: 28 },
  iconRings: { position: 'absolute' },
  iconContainer: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: NB.amberDim,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: NB.amber,
  },
  badgeName: { fontFamily: NB.font, fontSize: 28, fontWeight: '800', color: NB.text, marginBottom: 8, textAlign: 'center', lineHeight: 38 },
  badgeDesc: { fontFamily: NB.font, fontSize: 16, color: NB.textDim, textAlign: 'center', lineHeight: 24, marginBottom: 32 },
  button: { width: '100%', minHeight: 54, backgroundColor: NB.primary, borderRadius: NB.r.pill, alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontFamily: NB.font, color: NB.onPrimary, fontSize: 17, fontWeight: '800' },
});
