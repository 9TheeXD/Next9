import React, { useState, useEffect } from 'react';
import { Modal, View, Text, StyleSheet, Pressable, Animated } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { NB } from '@/constants/theme';
import { BreathRings } from '@/components/DuskRings';
import { useAppSounds } from '@/hooks/useAppSounds';
import { GENERAL_QUOTES, COMPLIMENT_QUOTES } from '@/constants/quotes';
import { useGamification } from '@/contexts/GamificationContext';



interface Props {
  visible: boolean;
  onClose: () => void;
}

export default function DailyQuotePopup({ visible, onClose }: Props) {
  const { playClick, playCorrect } = useAppSounds();
  const { reductionPercent } = useGamification();
  const [quote, setQuote] = useState("");
  const scaleAnim = React.useRef(new Animated.Value(0.8)).current;
  const opacityAnim = React.useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      if (reductionPercent !== null && reductionPercent >= 20) {
        const rawQuote = COMPLIMENT_QUOTES[Math.floor(Math.random() * COMPLIMENT_QUOTES.length)];
        setQuote(rawQuote.replace('{percent}', reductionPercent.toString()));
      } else {
        setQuote(GENERAL_QUOTES[Math.floor(Math.random() * GENERAL_QUOTES.length)]);
      }
      
      Animated.parallel([
        Animated.spring(scaleAnim, {
          toValue: 1,
          friction: 6,
          tension: 50,
          useNativeDriver: true,
        }),
        Animated.timing(opacityAnim, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        })
      ]).start();

      // Play a nice sound when popup opens
      setTimeout(() => {
        playCorrect();
      }, 100);
    } else {
      scaleAnim.setValue(0.8);
      opacityAnim.setValue(0);
    }
  }, [visible]);

  const handleClose = () => {
    playClick();
    Animated.parallel([
      Animated.timing(scaleAnim, {
        toValue: 0.8,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.timing(opacityAnim, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      })
    ]).start(() => {
      onClose();
    });
  };

  if (!visible) return null;

  return (
    <Modal transparent visible={true} animationType="none">
      <View style={styles.overlay}>
        <Animated.View style={[styles.modalContainer, { transform: [{ scale: scaleAnim }], opacity: opacityAnim }]}>
          <View style={styles.card}>
            <View style={styles.sunWrap}>
              <BreathRings size={64} color={NB.amber} style={styles.sunRings} />
              <View style={styles.iconContainer}>
                <Feather name="sun" size={30} color={NB.amber} />
              </View>
            </View>

            <Text style={styles.title}>ข้อความกำลังใจวันนี้</Text>

            <Text style={styles.quoteText}>{quote}</Text>

            <Pressable style={styles.button} onPress={handleClose} accessibilityRole="button">
              <Text style={styles.buttonText}>ขอบคุณนะ!</Text>
            </Pressable>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: NB.scrim, justifyContent: 'center', alignItems: 'center', padding: 24 },
  modalContainer: { width: '100%', maxWidth: 360, borderRadius: NB.r.xl },
  card: {
    borderRadius: NB.r.xl,
    paddingHorizontal: 26,
    paddingTop: 28,
    paddingBottom: 26,
    backgroundColor: NB.surface,
    borderWidth: 1,
    borderColor: NB.lineStrong,
  },
  sunWrap: { width: 64, height: 64, marginBottom: 22, alignItems: 'center', justifyContent: 'center', alignSelf: 'flex-start' },
  sunRings: { position: 'absolute' },
  iconContainer: { width: 64, height: 64, borderRadius: 32, backgroundColor: NB.amberDim, justifyContent: 'center', alignItems: 'center' },
  title: { fontFamily: NB.font, fontSize: 15, fontWeight: '600', color: NB.amber, marginBottom: 10 },
  quoteText: { fontFamily: NB.font, fontSize: 24, fontWeight: '700', color: NB.text, lineHeight: 36, marginBottom: 28 },
  button: { backgroundColor: NB.primary, minHeight: 54, borderRadius: NB.r.pill, width: '100%', alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontFamily: NB.font, color: NB.onPrimary, fontWeight: '800', fontSize: 17 },
});
