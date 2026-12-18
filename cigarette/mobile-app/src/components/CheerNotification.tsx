import React, { useEffect, useRef, useState } from "react";
import { View, Text, StyleSheet, Animated, Pressable, ActivityIndicator } from "react-native";
import { Feather } from "@expo/vector-icons";
import { Audio } from "expo-av";
import { NB } from "@/constants/theme";
import { useReducedMotion } from "@/components/BreathRing";

export interface CheerData {
  id: string;
  senderName: string;
  message: string;
}

interface CheerNotificationProps {
  cheer: CheerData | null;
  onDismiss: () => void;
}

export default function CheerNotification({ cheer, onDismiss }: CheerNotificationProps) {
  const translateY = useRef(new Animated.Value(-100)).current;
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const timerRef = useRef<any>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (cheer) {
      if (reduced) translateY.setValue(20);
      else Animated.spring(translateY, {
        toValue: 20,
        friction: 5,
        tension: 40,
        useNativeDriver: true,
      }).start();

      // Auto dismiss after 8 seconds to give more time to click play
      timerRef.current = setTimeout(() => {
        handleDismiss();
      }, 8000);
      return () => {
        if (timerRef.current) clearTimeout(timerRef.current);
      };
    } else {
      translateY.setValue(-100);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cheer, translateY, reduced]);

  const handlePlayAudio = async () => {
    if (!cheer || isLoadingAudio) return;
    
    // Clear auto dismiss timer so it doesn't disappear while playing
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    
    setIsLoadingAudio(true);
    try {
      const textToSpeak = `${cheer.senderName} ส่งข้อความมาว่า ${cheer.message}`;
      const url = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(textToSpeak)}&tl=th&client=tw-ob`;
      const { sound } = await Audio.Sound.createAsync({ uri: url });
      
      sound.setOnPlaybackStatusUpdate((status) => {
        if (status.isLoaded && status.didJustFinish) {
          sound.unloadAsync();
        }
      });
      
      await sound.playAsync();
    } catch (e) {
      console.error("Failed to play cheer audio", e);
    } finally {
      setIsLoadingAudio(false);
    }
  };

  const handleDismiss = () => {
    if (reduced) return onDismiss();
    Animated.timing(translateY, {
      toValue: -100,
      duration: 300,
      useNativeDriver: true,
    }).start(() => {
      onDismiss();
    });
  };

  if (!cheer) return null;

  return (
    <Animated.View style={[styles.container, { transform: [{ translateY }] }]} accessibilityLiveRegion="polite">
      <Pressable style={({ pressed }) => [styles.card, pressed && { backgroundColor: NB.surfaceHi }]} onPress={handlePlayAudio} accessibilityRole="button" accessibilityLabel={`ฟังข้อความจาก ${cheer.senderName}`}>
        <View style={styles.iconContainer}>
          {isLoadingAudio ? (
            <ActivityIndicator size="small" color={NB.onAmber} />
          ) : (
            <Feather name="volume-2" size={22} color={NB.onAmber} />
          )}
        </View>
        <View style={styles.content}>
          <Text style={styles.title}>{cheer.senderName} ส่งข้อความมาว่า:</Text>
          <Text style={styles.message} numberOfLines={2}>
            "{cheer.message}"
          </Text>
        </View>
        <Pressable onPress={handleDismiss} style={styles.closeButton} accessibilityRole="button" accessibilityLabel="ปิด">
          <Feather name="x" size={20} color={NB.textDim} />
        </Pressable>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: { position: "absolute", top: 0, left: 16, right: 16, zIndex: 100 },
  card: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "center",
    width: "100%",
    maxWidth: 520,
    backgroundColor: NB.surface, // solid: the card slides in, no blur under motion
    borderRadius: NB.r.lg,
    paddingVertical: 12,
    paddingLeft: 12,
    paddingRight: 4,
    minHeight: 76,
    ...NB.shadow.lg,
  },
  iconContainer: { width: 48, height: 48, borderRadius: 24, backgroundColor: NB.amber, alignItems: "center", justifyContent: "center", marginRight: 14 },
  content: { flex: 1 },
  title: { fontFamily: NB.body, fontSize: 14, lineHeight: 21, fontWeight: "700", color: NB.amber },
  message: { fontFamily: NB.font, fontSize: 16, color: NB.text, fontWeight: "600", lineHeight: 24 },
  closeButton: { width: 48, height: 48, alignItems: "center", justifyContent: "center" },
});
