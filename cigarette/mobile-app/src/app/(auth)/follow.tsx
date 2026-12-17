import React, { useState } from "react";
import { View, Text, Pressable, StyleSheet, SafeAreaView, TextInput, ActivityIndicator, Platform } from "react-native";
import { useRouter } from "expo-router";
import { useAuth } from "@/contexts/AuthContext";
import { Feather } from "@expo/vector-icons";
import { NB } from "@/constants/theme";
import BreathRing from "@/components/BreathRing";

import AsyncStorage from "@react-native-async-storage/async-storage";

async function getDisplayId() {
  if (Platform.OS === 'web') {
    const match = document.cookie.match(/(^| )ciga_display_id=([^;]+)/);
    if (match) return match[2];
  }
  const stored = await AsyncStorage.getItem("ciga_display_id");
  if (stored) return stored;

  const newId = Math.floor(Math.random() * 9000 + 1000).toString();
  await AsyncStorage.setItem("ciga_display_id", newId);
  if (Platform.OS === 'web') {
    document.cookie = `ciga_display_id=${newId}; path=/; max-age=31536000`;
  }
  return newId;
}

export default function FollowScreen() {
  const router = useRouter();
  const { register, user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [targetId, setTargetId] = useState("");

  const handleFamilySelect = async () => {
    if (!targetId.trim() || targetId.trim().length !== 4) {
      setError("กรุณากรอกรหัส 4 หลักของผู้สูบให้ถูกต้อง");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const displayId = user?.displayId || await getDisplayId();
      await register({ displayId, role: "FAMILY", targetDisplayId: targetId.trim() });
      router.replace("/(tabs)");
    } catch (err: any) {
      setError(err.message || "รหัส 4 หลักไม่ถูกต้อง หรือไม่พบผู้ใช้งาน");
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={styles.backButton}>
            <Feather name="arrow-left" size={24} color={NB.text} />
          </Pressable>
        </View>

        <View style={styles.logoContainer}>
          <View style={styles.logoCircle}>
            <BreathRing size={150} rings={3} style={styles.logoRing} />
            <Feather name="users" size={30} color={NB.primary} />
          </View>
          <Text style={styles.appName}>ติดตามผู้สูบ</Text>
        </View>

        <View style={styles.card}>
          {error ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          <Text style={styles.promptText}>กรุณาระบุรหัส 4 หลักของผู้สูบ</Text>
          
          <View style={styles.instructionBox}>
            <Feather name="info" size={20} color={NB.primary} style={{ marginTop: 2 }} />
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={styles.instructionTitle}>วิธีดูรหัส 4 หลัก:</Text>
              <Text style={styles.instructionText}>
                ให้ผู้สูบเปิดแอปพลิเคชัน ไปที่เมนู "โพรไฟล์" (มุมขวาล่าง) จากนั้นดูรหัส 4 หลักที่แสดงอยู่ใต้ชื่อผู้ใช้งาน
              </Text>
            </View>
          </View>
          
          <TextInput
            style={styles.input}
            placeholder="เช่น 1234"
            placeholderTextColor={NB.textMute}
            value={targetId}
            onChangeText={setTargetId}
            keyboardType="numeric"
            maxLength={4}
          />

          <Pressable
            style={[styles.button, styles.primaryButton]}
            onPress={handleFamilySelect}
            disabled={loading}
          >
            {loading ? <ActivityIndicator color={NB.onPrimary} /> : <Text style={styles.primaryButtonText}>ยืนยันเพื่อติดตาม</Text>}
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

const font = NB.font;

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: NB.bg },
  container: { flex: 1, padding: 24, paddingTop: 32, width: "100%", maxWidth: 480, alignSelf: "center" },
  header: { marginBottom: 16 },
  backButton: { width: 48, height: 48, marginLeft: -12, alignItems: "center", justifyContent: "center" },
  logoContainer: { alignItems: "flex-start", marginBottom: 28 },
  logoCircle: { width: 72, height: 72, alignItems: "center", justifyContent: "center", marginBottom: 20 },
  logoRing: { position: "absolute", top: -39, left: -39 },
  appName: { fontFamily: font, fontSize: 34, fontWeight: "800", color: NB.text },
  card: { backgroundColor: NB.surface, padding: 24, borderRadius: NB.r.xl, borderWidth: 1, borderColor: NB.line },
  promptText: { fontFamily: font, fontSize: 19, fontWeight: "700", color: NB.text, marginBottom: 16 },
  instructionBox: { flexDirection: "row", backgroundColor: NB.primaryDim, padding: 16, borderRadius: NB.r.md, marginBottom: 24 },
  instructionTitle: { fontFamily: font, fontSize: 15, fontWeight: "700", color: NB.primary, marginBottom: 4 },
  instructionText: { fontFamily: font, fontSize: 14, color: NB.textDim, lineHeight: 21 },
  button: { minHeight: 56, borderRadius: NB.r.pill, alignItems: "center", justifyContent: "center" },
  primaryButton: { backgroundColor: NB.primary },
  primaryButtonText: { fontFamily: font, color: NB.onPrimary, fontSize: 17, fontWeight: "800" },
  errorBox: { backgroundColor: NB.dangerDim, padding: 12, borderRadius: NB.r.md, marginBottom: 16, borderWidth: 1, borderColor: NB.danger },
  errorText: { fontFamily: font, color: NB.danger, fontSize: 14, lineHeight: 20 },
  input: { fontFamily: font, backgroundColor: NB.bg2, borderWidth: 1, borderColor: NB.lineStrong, minHeight: 64, paddingHorizontal: 16, borderRadius: NB.r.md, fontSize: 28, fontWeight: "700", color: NB.text, textAlign: "center", marginBottom: 24, letterSpacing: 8 },
});
