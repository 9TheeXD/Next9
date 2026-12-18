import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Pressable, Platform, ActivityIndicator } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useGamification } from '@/contexts/GamificationContext';
import { useAlert } from '@/contexts/AlertContext';
import { Audio } from 'expo-av';
import { api } from '@/lib/api';
import { NB } from "@/constants/theme";

interface SoundItem {
  id: string;
  name: string;
  description: string;
  url: string;
  duration: number;
}

export default function VoiceMessages({ onClose }: { onClose: () => void }) {
  const { addXP } = useGamification();
  const { showAlert } = useAlert();
  const [messages, setMessages] = useState<SoundItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [currentSoundId, setCurrentSoundId] = useState<string | null>(null);
  const soundRef = useRef<Audio.Sound | null>(null);

  useEffect(() => {
    fetchMessages();
    
    // Configure audio mode
    Audio.setAudioModeAsync({
      allowsRecordingIOS: false,
      playsInSilentModeIOS: true,
      staysActiveInBackground: false,
      shouldDuckAndroid: true,
    });

    return () => {
      if (soundRef.current) {
        soundRef.current.unloadAsync();
      }
    };
  }, []);

  const fetchMessages = async () => {
    try {
      const res = await api.getSounds("ENCOURAGEMENT");
      if (res.success && res.data) {
        setMessages(res.data);
      } else {
        setError('ไม่สามารถดึงข้อความเสียงได้');
      }
    } catch (err) {
      setError('เกิดข้อผิดพลาดในการเชื่อมต่อ');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const playMessage = async (item: SoundItem) => {
    try {
      // Stop currently playing
      if (soundRef.current) {
        await soundRef.current.unloadAsync();
        soundRef.current = null;
      }

      setCurrentSoundId(item.id);
      setIsLoadingAudio(true);
      setIsPlaying(false);

      if (Platform.OS === 'web') {
        const audio = new window.Audio(item.url);
        audio.onended = () => {
          setIsPlaying(false);
          setCurrentSoundId(null);
          addXP(5, 'รับฟังข้อความให้กำลังใจ');
          api.postLog({ soundsListened: 1 }).catch(() => {});
        };
        await audio.play();
        soundRef.current = {
          stopAsync: async () => { audio.pause(); audio.currentTime = 0; },
          unloadAsync: async () => { audio.pause(); audio.src = ''; }
        } as any;
        setIsLoadingAudio(false);
        setIsPlaying(true);
      } else {
        const { sound } = await Audio.Sound.createAsync(
          { uri: item.url },
          { shouldPlay: true },
          (status) => {
            if (status.isLoaded && status.didJustFinish) {
              setIsPlaying(false);
              setCurrentSoundId(null);
              addXP(5, 'รับฟังข้อความให้กำลังใจ');
              api.postLog({ soundsListened: 1 }).catch(() => {});
            }
          }
        );
        soundRef.current = sound;
        setIsLoadingAudio(false);
        setIsPlaying(true);
      }
    } catch (err) {
      console.error('Error playing sound:', err);
      setIsLoadingAudio(false);
      setIsPlaying(false);
      setCurrentSoundId(null);
      showAlert({ title: 'ข้อผิดพลาด', message: 'ไม่สามารถเล่นไฟล์เสียงนี้ได้', type: 'error' });
    }
  };

  const stopMessage = async () => {
    if (soundRef.current) {
      await soundRef.current.stopAsync();
      setIsPlaying(false);
      setIsLoadingAudio(false);
      setCurrentSoundId(null);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title} accessibilityRole="header">กล่องข้อความให้กำลังใจ</Text>
      <Text style={styles.subtitle}>เลือกฟังข้อความเพื่อเสริมความเข้มแข็ง</Text>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={NB.primary} />
          <Text style={styles.loadingText}>กำลังโหลดข้อความเสียง...</Text>
        </View>
      ) : error ? (
        <View style={styles.centerBox}>
          <Feather name="wifi-off" size={28} color={NB.textMute} style={{ marginBottom: 10 }} />
          <Text style={styles.errorText}>{error}</Text>
          <Pressable style={({ pressed }) => [styles.retryBtn, pressed && { transform: [{ scale: 0.96 }] }]} onPress={fetchMessages} accessibilityRole="button">
            <Text style={styles.retryText}>ลองใหม่</Text>
          </Pressable>
        </View>
      ) : messages.length === 0 ? (
        <View style={styles.centerBox}>
          <Feather name="inbox" size={28} color={NB.textMute} style={{ marginBottom: 10 }} />
          <Text style={styles.emptyText}>ยังไม่มีข้อความให้กำลังใจในระบบ</Text>
        </View>
      ) : (
        <View style={styles.group}>
        {messages.map((msg, i) => {
          const isActive = isPlaying && currentSoundId === msg.id;
          const isThisLoading = isLoadingAudio && currentSoundId === msg.id;
          return (
            <Pressable
              key={msg.id}
              accessibilityRole="button"
              accessibilityLabel={`${isActive ? 'หยุด' : 'ฟัง'} ${msg.name}`}
              style={({ pressed }) => [
                styles.messageCard,
                i > 0 && styles.divider,
                (isActive || isThisLoading) ? styles.playingCard : {},
                pressed && { backgroundColor: NB.surfaceHi },
              ]}
              onPress={() => (isActive || isThisLoading) ? stopMessage() : playMessage(msg)}
            >
              <View style={[styles.iconContainer, (isActive || isThisLoading) ? styles.playingIcon : {}]}>
                {isThisLoading ? (
                  <ActivityIndicator size="small" color={NB.primary} />
                ) : (
                  <Feather 
                    name={isActive ? "square" : "play"} 
                    size={20} 
                    color={isActive ? NB.onPrimary : NB.primary} 
                  />
                )}
              </View>
              <View style={styles.textContent}>
                <Text style={styles.messageTitle}>{msg.name}</Text>
                <Text style={styles.messagePreview} numberOfLines={2}>
                  {msg.description || "ข้อความให้กำลังใจ"}
                </Text>
              </View>
              {isActive && (
                <Feather name="volume-2" size={20} color={NB.primary} />
              )}
            </Pressable>
          );
        })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 24, paddingBottom: 40 },
  title: { fontFamily: NB.font, fontSize: 22, lineHeight: 30, fontWeight: '700', color: NB.text },
  subtitle: { fontFamily: NB.body, fontSize: 15, lineHeight: 22, color: NB.textMute, marginTop: 2, marginBottom: 18 },
  centerBox: { padding: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: NB.surface, borderRadius: NB.r.lg, ...NB.shadow.md },
  loadingText: { fontFamily: NB.body, marginTop: 12, color: NB.textMute, fontSize: 15 },
  errorText: { fontFamily: NB.body, color: NB.danger, fontSize: 15, lineHeight: 22, textAlign: 'center', marginBottom: 16 },
  emptyText: { fontFamily: NB.body, color: NB.textMute, fontSize: 15, textAlign: 'center' },
  retryBtn: { paddingHorizontal: 24, minHeight: 48, justifyContent: 'center', backgroundColor: NB.primary, borderRadius: NB.r.pill },
  retryText: { fontFamily: NB.font, color: NB.onPrimary, fontWeight: '700', fontSize: 16 },
  group: { backgroundColor: NB.surface, borderRadius: NB.r.lg, overflow: 'hidden', ...NB.shadow.md },
  messageCard: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 18, paddingVertical: 16, minHeight: 80 },
  divider: { borderTopWidth: 1, borderTopColor: NB.line },
  playingCard: { backgroundColor: NB.primaryDim },
  iconContainer: { width: 48, height: 48, borderRadius: 24, backgroundColor: NB.primaryDim, justifyContent: 'center', alignItems: 'center' },
  playingIcon: { backgroundColor: NB.primary },
  textContent: { flex: 1 },
  messageTitle: { fontFamily: NB.font, color: NB.text, fontSize: 17, lineHeight: 25, fontWeight: '700' },
  messagePreview: { fontFamily: NB.body, color: NB.textDim, fontSize: 15, lineHeight: 22, marginTop: 2 },
});
