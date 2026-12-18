import React, { useState } from "react";
import { View, Text, Pressable, StyleSheet, SafeAreaView, TextInput, ActivityIndicator, Platform, ScrollView } from "react-native";
import { useRouter } from "expo-router";
import { useAuth } from "@/contexts/AuthContext";
import { Feather } from "@expo/vector-icons";
import { NB } from "@/constants/theme";
import BreathRing from "@/components/BreathRing";
import { SkyBackground, GlassSurface, Rise } from "@/components/Sky";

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
      <SkyBackground />
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <GlassSurface style={styles.backGlass}>
            <Pressable onPress={() => router.back()} style={styles.backButton} accessibilityRole="button" accessibilityLabel="ย้อนกลับ">
              <Feather name="arrow-left" size={22} color={NB.text} />
            </Pressable>
          </GlassSurface>
        </View>

        <View style={styles.logoContainer}>
          <View style={styles.orb} pointerEvents="none">
            <BreathRing size={180} rings={3} />
            <View style={styles.orbCore}>
              <Feather name="users" size={30} color={NB.onPrimary} />
            </View>
          </View>
          <Rise i={0}>
            <Text style={styles.appName} accessibilityRole="header">ติดตามผู้สูบ</Text>
          </Rise>
          <Rise i={1}>
            <Text style={styles.lead}>ส่งกำลังใจและดูความก้าวหน้าของคนที่คุณห่วง</Text>
          </Rise>
        </View>

        <Rise i={2}>
          <View style={styles.card}>
            {error ? (
              <View style={styles.errorBox} accessibilityLiveRegion="polite">
                <Feather name="alert-circle" size={18} color={NB.danger} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            <Text style={styles.promptText}>รหัส 4 หลักของผู้สูบ</Text>

            <TextInput
              style={[styles.input, targetId ? styles.inputFilled : null]}
              placeholder="เช่น 1234"
              placeholderTextColor={NB.textMute}
              value={targetId}
              onChangeText={setTargetId}
              keyboardType="numeric"
              maxLength={4}
              accessibilityLabel="รหัส 4 หลักของผู้สูบ"
            />

            <View style={styles.instructionBox}>
              <Feather name="info" size={20} color={NB.primary} style={{ marginTop: 2 }} />
              <View style={{ flex: 1 }}>
                <Text style={styles.instructionTitle}>ดูรหัส 4 หลักได้ที่ไหน</Text>
                <Text style={styles.instructionText}>
                  ให้ผู้สูบเปิดแอป ไปที่เมนู &quot;โปรไฟล์&quot; (มุมขวาล่าง) แล้วดูรหัส 4 หลักที่อยู่ใต้ชื่อ
                </Text>
              </View>
            </View>

            <Pressable
              style={({ pressed }) => [styles.button, styles.primaryButton, pressed && { transform: [{ scale: 0.96 }] }]}
              onPress={handleFamilySelect}
              disabled={loading}
              accessibilityRole="button"
            >
              {loading ? (
                <ActivityIndicator color={NB.onPrimary} />
              ) : (
                <>
                  <Text style={styles.primaryButtonText}>ยืนยันเพื่อติดตาม</Text>
                  <Feather name="arrow-right" size={20} color={NB.onPrimary} />
                </>
              )}
            </Pressable>
          </View>
        </Rise>
      </ScrollView>
    </SafeAreaView>
  );
}

const font = NB.font;
const body = NB.body;

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: NB.bg, overflow: "hidden" },
  container: { flexGrow: 1, padding: 24, paddingTop: 20, width: "100%", maxWidth: 480, alignSelf: "center" },
  header: { marginBottom: 8, zIndex: 2 },
  backGlass: { width: 48, height: 48, borderRadius: 24 },
  backButton: { width: 48, height: 48, alignItems: "center", justifyContent: "center" },
  logoContainer: { alignItems: "flex-start", marginBottom: 24 },
  orb: { width: 180, height: 180, marginLeft: -54, marginTop: -6, marginBottom: -24, alignItems: "center", justifyContent: "center" },
  orbCore: { position: "absolute", width: 72, height: 72, borderRadius: 36, backgroundColor: NB.primary, alignItems: "center", justifyContent: "center", ...NB.shadow.lg, shadowColor: NB.primary, shadowOpacity: 0.35 },
  appName: { fontFamily: font, fontSize: 32, lineHeight: 42, fontWeight: "800", color: NB.text },
  lead: { fontFamily: body, fontSize: 16, lineHeight: 25, color: NB.textDim, marginTop: 6 },
  card: { backgroundColor: NB.surface, padding: 22, borderRadius: NB.r.xl, ...NB.shadow.md },
  promptText: { fontFamily: font, fontSize: 18, lineHeight: 26, fontWeight: "700", color: NB.text, marginBottom: 12 },
  instructionBox: { flexDirection: "row", gap: 12, backgroundColor: NB.primaryDim, padding: 16, borderRadius: NB.r.md, marginBottom: 20 },
  instructionTitle: { fontFamily: font, fontSize: 15, lineHeight: 22, fontWeight: "700", color: NB.primary, marginBottom: 2 },
  instructionText: { fontFamily: body, fontSize: 15, color: NB.textDim, lineHeight: 22 },
  button: { flexDirection: "row", gap: 10, minHeight: 56, borderRadius: NB.r.pill, alignItems: "center", justifyContent: "center" },
  primaryButton: { backgroundColor: NB.primary, ...NB.shadow.md, shadowColor: NB.primary, shadowOpacity: 0.3 },
  primaryButtonText: { fontFamily: font, color: NB.onPrimary, fontSize: 17, fontWeight: "800" },
  errorBox: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: NB.dangerDim, padding: 14, borderRadius: NB.r.md, marginBottom: 16 },
  errorText: { flex: 1, fontFamily: body, color: NB.danger, fontSize: 15, lineHeight: 22 },
  input: { fontFamily: font, backgroundColor: NB.bg2, borderWidth: 1, borderColor: NB.line, minHeight: 68, paddingHorizontal: 16, borderRadius: NB.r.md, fontSize: 24, fontWeight: "700", color: NB.text, textAlign: "center", marginBottom: 16 },
  // Spacing only for the digits: letter-spacing would break the Thai placeholder.
  inputFilled: { fontSize: 32, letterSpacing: 10 },
});
