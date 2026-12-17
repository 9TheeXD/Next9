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
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView showsVerticalScrollIndicator={false} showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {/* Logo */}
          <View style={styles.logoContainer}>
            <View style={styles.logoCircle}>
              <BreathRing size={150} rings={3} style={styles.logoRing} />
              <Feather name="heart" size={30} color={NB.primary} />
            </View>
            <Text style={styles.appName}>Next Breath</Text>
            <Text style={styles.tagline}>เริ่มการเดินทางเลิกบุหรี่ของคุณวันนี้</Text>
          </View>

          {/* Form */}
          <View style={styles.formCard}>
            <Text style={styles.formTitle}>สร้างบัญชี</Text>

            {error ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}



            {/* Role Selection */}
            <View style={styles.roleContainer}>
              <Pressable
                style={[styles.roleButton, role === "SMOKER" && styles.roleButtonActive]}
                onPress={() => setRole("SMOKER")}
              >
                <Text style={[styles.roleButtonText, role === "SMOKER" && styles.roleButtonTextActive]}>ฉันคือผู้สูบ</Text>
              </Pressable>
              <Pressable
                style={[styles.roleButton, role === "FAMILY" && styles.roleButtonActive]}
                onPress={() => setRole("FAMILY")}
              >
                <Text style={[styles.roleButtonText, role === "FAMILY" && styles.roleButtonTextActive]}>ฉันคือครอบครัวผู้สูบ</Text>
              </Pressable>
            </View>





            {role === "SMOKER" ? (
              <View style={{ marginBottom: 16 }}>
                <Text style={styles.sectionDesc}>
                  ข้อมูลพฤติกรรมการสูบบุหรี่จะถูกดึงจากแบบสอบถามที่คุณเคยทำไว้
                </Text>
              </View>
            ) : (
              <>
                <View style={styles.divider} />
                <Text style={styles.sectionTitle}>ติดตามผู้สูบ</Text>
                <Text style={styles.sectionDesc}>
                  ระบุรหัส 4 หลักของคนในครอบครัวที่คุณต้องการติดตาม
                </Text>

                <View style={styles.inputGroup}>
                  <Text style={styles.label}>รหัส 4 หลักของผู้สูบ *</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="เช่น 1234"
                    placeholderTextColor={NB.textMute}
                    value={targetDisplayId}
                    onChangeText={setTargetDisplayId}
                    keyboardType="numeric"
                    accessibilityLabel="Target Display ID"
                  />
                </View>
              </>
            )}

            <Pressable
              style={[styles.submitButton, loading && styles.submitButtonDisabled]}
              onPress={handleRegister}
              disabled={loading}
              accessibilityRole="button"
              accessibilityLabel="Create account"
            >
              {loading ? (
                <ActivityIndicator color={NB.onPrimary} size="small" />
              ) : (
                <Text style={styles.submitButtonText}>สร้างบัญชี</Text>
              )}
            </Pressable>
          </View>

          {/* Login link */}
          <View style={styles.switchRow}>
            <Text style={styles.switchText}>มีบัญชีผู้ใช้แล้วใช่ไหม? </Text>
            <Link href="/(auth)/login" asChild>
              <Pressable>
                <Text style={styles.switchLink}>เข้าสู่ระบบ</Text>
              </Pressable>
            </Link>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const font = NB.font;

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: NB.bg },
  flex: { flex: 1 },
  scrollContent: { flexGrow: 1, justifyContent: "center", paddingHorizontal: 24, paddingVertical: 40, width: "100%", maxWidth: 480, alignSelf: "center" },
  logoContainer: { alignItems: "flex-start", marginBottom: 28 },
  logoCircle: { width: 72, height: 72, alignItems: "center", justifyContent: "center", marginBottom: 20 },
  logoRing: { position: "absolute", top: -39, left: -39 },
  appName: { fontFamily: font, fontSize: 34, fontWeight: "800", color: NB.text },
  tagline: { fontFamily: font, fontSize: 16, color: NB.textDim, marginTop: 6 },
  formCard: { borderRadius: NB.r.xl, backgroundColor: NB.surface, borderWidth: 1, borderColor: NB.line, padding: 24, marginBottom: 24 },
  formTitle: { fontFamily: font, fontSize: 22, fontWeight: "700", color: NB.text, marginBottom: 20 },
  errorBox: { backgroundColor: NB.dangerDim, borderRadius: NB.r.md, padding: 12, marginBottom: 16, borderWidth: 1, borderColor: NB.danger },
  errorText: { fontFamily: font, color: NB.danger, fontSize: 14, lineHeight: 20 },
  inputGroup: { marginBottom: 14 },
  roleContainer: { flexDirection: "row", gap: 10, marginBottom: 16 },
  roleButton: { flex: 1, minHeight: 52, paddingVertical: 12, paddingHorizontal: 8, borderRadius: NB.r.md, borderWidth: 1, borderColor: NB.lineStrong, backgroundColor: "transparent", alignItems: "center", justifyContent: "center" },
  roleButtonActive: { borderColor: NB.primary, backgroundColor: NB.primary },
  roleButtonText: { fontFamily: font, color: NB.textDim, fontSize: 15, fontWeight: "600", textAlign: "center" },
  roleButtonTextActive: { color: NB.onPrimary },
  label: { fontFamily: font, fontSize: 14, fontWeight: "600", color: NB.textDim, marginBottom: 8 },
  input: { fontFamily: font, borderRadius: NB.r.md, backgroundColor: NB.bg2, borderWidth: 1, borderColor: NB.lineStrong, paddingHorizontal: 16, minHeight: 52, fontSize: 18, color: NB.text },
  divider: { height: 1, backgroundColor: NB.line, marginVertical: 16 },
  sectionTitle: { fontFamily: font, fontSize: 17, fontWeight: "700", color: NB.text, marginBottom: 4 },
  sectionDesc: { fontFamily: font, fontSize: 14, lineHeight: 21, color: NB.textDim, marginBottom: 14 },
  rowInputs: { flexDirection: "row", gap: 12 },
  halfInput: { flex: 1 },
  submitButton: { marginTop: 8, minHeight: 56, borderRadius: NB.r.pill, backgroundColor: NB.primary, alignItems: "center", justifyContent: "center" },
  submitButtonDisabled: { opacity: 0.6 },
  submitButtonText: { fontFamily: font, fontSize: 17, fontWeight: "800", color: NB.onPrimary },
  switchRow: { flexDirection: "row", justifyContent: "flex-start", alignItems: "center", flexWrap: "wrap" },
  switchText: { fontFamily: font, fontSize: 15, color: NB.textDim },
  switchLink: { fontFamily: font, fontSize: 15, fontWeight: "700", color: NB.primary },
});
