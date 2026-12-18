import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { Link, useLocalSearchParams, useRouter } from "expo-router";
import { useAuth } from "@/contexts/AuthContext";
import { Feather } from "@expo/vector-icons";
import { NB } from "@/constants/theme";
import BreathRing from "@/components/BreathRing";
import { SkyBackground, Rise } from "@/components/Sky";

function getOrGenerateDisplayId() {
  if (Platform.OS === 'web') {
    const match = document.cookie.match(/(^| )ciga_display_id=([^;]+)/);
    if (match) return match[2];
    const newId = Math.floor(Math.random() * 9000 + 1000).toString();
    document.cookie = `ciga_display_id=${newId}; path=/; max-age=31536000`;
    return newId;
  }
  return Math.floor(Math.random() * 9000 + 1000).toString();
}

export default function RegisterScreen() {
  const router = useRouter();
  const { register } = useAuth();
  
  const [role, setRole] = useState<"SMOKER" | "FAMILY">("SMOKER");
  const [targetDisplayId, setTargetDisplayId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleRegister = async () => {

    if (role === "FAMILY" && !targetDisplayId.trim()) {
      setError("กรุณากรอกรหัส 4 หลักของผู้สูบที่ต้องการติดตาม");
      return;
    }

    setError(null);
    setLoading(true);

    try {
      const displayId = getOrGenerateDisplayId();
      await register({
        displayId,
        role,
        targetDisplayId: role === "FAMILY" ? targetDisplayId.trim() : undefined,
      });
      router.replace("/(tabs)");
    } catch (err) {
      setError((err as Error).message || "การสมัครสมาชิกล้มเหลว กรุณาลองใหม่อีกครั้ง");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <SkyBackground />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView showsVerticalScrollIndicator={false} showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.logoContainer}>
            <View style={styles.orb} pointerEvents="none">
              <BreathRing size={180} rings={3} />
              <View style={styles.orbCore}>
                <Feather name="heart" size={30} color={NB.onPrimary} />
              </View>
            </View>
            <Rise i={0}>
              <Text style={styles.appName} accessibilityRole="header">สร้างบัญชี</Text>
            </Rise>
            <Rise i={1}>
              <Text style={styles.tagline}>เริ่มการเดินทางเลิกบุหรี่ของคุณวันนี้ ไม่ต้องใช้ชื่อจริงหรือเบอร์โทร</Text>
            </Rise>
          </View>

          <Rise i={2}>
            <View style={styles.formCard}>
              <Text style={styles.formTitle}>คุณคือใคร</Text>

              {error ? (
                <View style={styles.errorBox} accessibilityLiveRegion="polite">
                  <Feather name="alert-circle" size={18} color={NB.danger} />
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              ) : null}

              <View style={styles.roleContainer} accessibilityRole="radiogroup">
                {([
                  ["SMOKER", "user", "ผู้สูบ"],
                  ["FAMILY", "users", "ครอบครัวผู้สูบ"],
                ] as const).map(([r, icon, label]) => {
                  const on = role === r;
                  return (
                    <Pressable
                      key={r}
                      style={({ pressed }) => [styles.roleButton, on && styles.roleButtonActive, pressed && styles.pressed]}
                      onPress={() => setRole(r)}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: on }}
                    >
                      <Feather name={icon} size={22} color={on ? NB.onPrimary : NB.primary} />
                      <Text style={[styles.roleButtonText, on && styles.roleButtonTextActive]}>{label}</Text>
                    </Pressable>
                  );
                })}
              </View>

              {role === "SMOKER" ? (
                <View style={styles.note}>
                  <Feather name="info" size={18} color={NB.sky} style={{ marginTop: 2 }} />
                  <Text style={styles.noteText}>ข้อมูลพฤติกรรมการสูบบุหรี่จะดึงจากแบบสอบถามที่คุณเคยทำไว้</Text>
                </View>
              ) : (
                <>
                  <View style={styles.divider} />
                  <Text style={styles.sectionTitle}>ติดตามผู้สูบ</Text>
                  <Text style={styles.sectionDesc}>ใส่รหัส 4 หลักของคนในครอบครัวที่คุณอยากติดตาม</Text>
                  <View style={styles.inputGroup}>
                    <Text style={styles.label}>รหัส 4 หลักของผู้สูบ</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="เช่น 1234"
                      placeholderTextColor={NB.textMute}
                      value={targetDisplayId}
                      onChangeText={setTargetDisplayId}
                      keyboardType="numeric"
                      maxLength={4}
                      accessibilityLabel="รหัส 4 หลักของผู้สูบ"
                    />
                  </View>
                </>
              )}

              <Pressable
                style={({ pressed }) => [styles.submitButton, loading && styles.submitButtonDisabled, pressed && styles.pressed]}
                onPress={handleRegister}
                disabled={loading}
                accessibilityRole="button"
                accessibilityLabel="สร้างบัญชี"
              >
                {loading ? (
                  <ActivityIndicator color={NB.onPrimary} size="small" />
                ) : (
                  <>
                    <Text style={styles.submitButtonText}>สร้างบัญชี</Text>
                    <Feather name="arrow-right" size={20} color={NB.onPrimary} />
                  </>
                )}
              </Pressable>
            </View>
          </Rise>

          <Rise i={3}>
            <View style={styles.switchRow}>
              <Text style={styles.switchText}>มีบัญชีอยู่แล้ว?</Text>
              <Link href="/(auth)/login" asChild>
                <Pressable style={styles.switchBtn} accessibilityRole="link">
                  <Text style={styles.switchLink}>เข้าสู่ระบบ</Text>
                </Pressable>
              </Link>
            </View>
          </Rise>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const font = NB.font;
const body = NB.body;

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: NB.bg, overflow: "hidden" },
  flex: { flex: 1 },
  scrollContent: { flexGrow: 1, justifyContent: "center", paddingHorizontal: 24, paddingVertical: 40, width: "100%", maxWidth: 480, alignSelf: "center" },
  logoContainer: { alignItems: "flex-start", marginBottom: 24 },
  orb: { width: 180, height: 180, marginLeft: -54, marginTop: -40, marginBottom: -24, alignItems: "center", justifyContent: "center" },
  orbCore: { position: "absolute", width: 72, height: 72, borderRadius: 36, backgroundColor: NB.primary, alignItems: "center", justifyContent: "center", ...NB.shadow.lg, shadowColor: NB.primary, shadowOpacity: 0.35 },
  appName: { fontFamily: font, fontSize: 32, lineHeight: 42, fontWeight: "800", color: NB.text },
  tagline: { fontFamily: body, fontSize: 16, lineHeight: 25, color: NB.textDim, marginTop: 6 },
  formCard: { borderRadius: NB.r.xl, backgroundColor: NB.surface, padding: 22, marginBottom: 20, ...NB.shadow.md },
  formTitle: { fontFamily: font, fontSize: 20, lineHeight: 28, fontWeight: "700", color: NB.text, marginBottom: 14 },
  errorBox: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: NB.dangerDim, borderRadius: NB.r.md, padding: 14, marginBottom: 16 },
  errorText: { flex: 1, fontFamily: body, color: NB.danger, fontSize: 15, lineHeight: 22 },
  inputGroup: { marginBottom: 14 },
  roleContainer: { flexDirection: "row", gap: 10, marginBottom: 16 },
  roleButton: { flex: 1, minHeight: 96, paddingVertical: 14, paddingHorizontal: 10, gap: 8, borderRadius: NB.r.md, borderWidth: 1, borderColor: NB.line, backgroundColor: NB.surfaceHi, alignItems: "center", justifyContent: "center" },
  roleButtonActive: { borderColor: NB.primary, backgroundColor: NB.primary, ...NB.shadow.md, shadowColor: NB.primary, shadowOpacity: 0.3 },
  roleButtonText: { fontFamily: font, color: NB.text, fontSize: 15, lineHeight: 22, fontWeight: "700", textAlign: "center" },
  roleButtonTextActive: { color: NB.onPrimary },
  pressed: { transform: [{ scale: 0.96 }] },
  note: { flexDirection: "row", gap: 10, marginBottom: 16 },
  noteText: { flex: 1, fontFamily: body, fontSize: 15, lineHeight: 22, color: NB.textDim },
  label: { fontFamily: font, fontSize: 15, fontWeight: "600", color: NB.textDim, marginBottom: 8 },
  input: { fontFamily: font, borderRadius: NB.r.sm, backgroundColor: NB.bg2, borderWidth: 1, borderColor: NB.line, paddingHorizontal: 16, minHeight: 56, fontSize: 20, color: NB.text },
  divider: { height: 1, backgroundColor: NB.line, marginBottom: 16 },
  sectionTitle: { fontFamily: font, fontSize: 18, lineHeight: 26, fontWeight: "700", color: NB.text },
  sectionDesc: { fontFamily: body, fontSize: 15, lineHeight: 22, color: NB.textDim, marginBottom: 14 },
  submitButton: { flexDirection: "row", gap: 10, marginTop: 4, minHeight: 56, borderRadius: NB.r.pill, backgroundColor: NB.primary, alignItems: "center", justifyContent: "center", ...NB.shadow.md, shadowColor: NB.primary, shadowOpacity: 0.3 },
  submitButtonDisabled: { opacity: 0.6 },
  submitButtonText: { fontFamily: font, fontSize: 17, fontWeight: "800", color: NB.onPrimary },
  switchRow: { flexDirection: "row", justifyContent: "center", alignItems: "center", flexWrap: "wrap", gap: 4 },
  switchText: { fontFamily: body, fontSize: 16, color: NB.textDim },
  switchBtn: { minHeight: 48, justifyContent: "center", paddingHorizontal: 8 },
  switchLink: { fontFamily: font, fontSize: 16, fontWeight: "700", color: NB.primary },
});
