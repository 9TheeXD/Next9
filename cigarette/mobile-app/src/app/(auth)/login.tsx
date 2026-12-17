import React, { useState, useEffect, useRef } from "react";
import { View, Text, Pressable, StyleSheet, ActivityIndicator, Platform, Image, ScrollView, useWindowDimensions } from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { useAuth } from "@/contexts/AuthContext";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Feather } from "@expo/vector-icons";
import { NB } from "@/constants/theme";
import BreathRing from "@/components/BreathRing";

interface RememberedAccount {
  displayId: string;
  displayName: string;
  role: string;
  followedSmokerDisplayId?: string | null;
}

async function getNewDisplayId(): Promise<string> {
  const newId = Math.floor(Math.random() * 9000 + 1000).toString();
  await AsyncStorage.setItem("ciga_display_id", newId);
  if (Platform.OS === "web" && typeof document !== "undefined") {
    document.cookie = `ciga_display_id=${newId}; path=/; max-age=31536000`;
  }
  return newId;
}

async function getRememberedAccount(): Promise<RememberedAccount | null> {
  try {
    const raw = await AsyncStorage.getItem("@ciga_remembered_account");
    if (raw) return JSON.parse(raw);
    if (Platform.OS === "web" && typeof localStorage !== "undefined") {
      const webRaw = localStorage.getItem("ciga_remembered_account");
      if (webRaw) return JSON.parse(webRaw);
    }
  } catch (e) {
    console.warn("Failed to read remembered account:", e);
  }
  return null;
}

type Path = "try" | "quit" | "help";

const PATHS: { id: Path; icon: keyof typeof Feather.glyphMap; title: string; text: string; main?: boolean }[] = [
  {
    id: "try",
    icon: "play-circle",
    title: "ลองใช้งานเลย",
    text: "ไม่ต้องตอบคำถามใดๆ เล่นเกม ผ่อนคลาย และดูว่าแอปเป็นยังไง เหมาะกับทุกคน ไม่ต้องสูบก็ใช้ได้",
  },
  {
    id: "quit",
    icon: "wind",
    title: "ฉันอยากเลิกสูบ",
    text: "ตั้งแผนของตัวเอง ดูจำนวนวันและเงินที่ประหยัดได้ มีปุ่มช่วยตอนอยากสูบ ตอบสั้นๆ ข้ามได้ทุกข้อ",
    main: true,
  },
  {
    id: "help",
    icon: "heart",
    title: "ฉันอยากช่วยคนใกล้ตัว",
    text: "ส่งกำลังใจและดูความก้าวหน้าของคนที่คุณห่วง ถ้ามีรหัส 4 หลักของเขาก็ใส่ได้ ไม่มีก็ข้ามไปก่อน",
  },
];

export default function WelcomeScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const wide = width >= 900;
  const { register } = useAuth();
  const params = useLocalSearchParams<{ start?: string }>();
  const [busy, setBusy] = useState<Path | "back" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [remembered, setRemembered] = useState<RememberedAccount | null>(null);
  const [ready, setReady] = useState(false);
  const autoStarted = useRef(false);

  useEffect(() => {
    getRememberedAccount().then((acc) => {
      setRemembered(acc);
      setReady(true);
    });
  }, []);

  // Links from the website can say which path to open (?start=try | quit | help).
  useEffect(() => {
    if (!ready || autoStarted.current || remembered) return;
    const s = params.start;
    if (s === "try" || s === "quit" || s === "help") {
      autoStarted.current = true;
      void choose(s);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, remembered, params.start]);

  const choose = async (path: Path) => {
    setError(null);
    setBusy(path);
    try {
      await getNewDisplayId();
      if (path === "try") {
        const id = (await AsyncStorage.getItem("ciga_display_id")) as string;
        await register({ displayId: id, role: "EXPLORER" });
        router.replace("/(tabs)");
      } else {
        router.push({ pathname: "/onboarding", params: { as: path === "quit" ? "smoker" : "follower" } } as any);
      }
    } catch (err: any) {
      setError(err.message || "เกิดข้อผิดพลาด ลองใหม่อีกครั้ง");
    } finally {
      setBusy(null);
    }
  };

  const resume = async (account: RememberedAccount) => {
    setError(null);
    setBusy("back");
    try {
      if (Platform.OS === "web" && typeof document !== "undefined") {
        document.cookie = `ciga_display_id=${account.displayId}; path=/; max-age=31536000`;
      }
      await AsyncStorage.setItem("ciga_display_id", account.displayId);
      await register({
        displayId: account.displayId,
        role: account.role || "SMOKER",
        targetDisplayId: account.followedSmokerDisplayId || undefined,
      });
      await AsyncStorage.removeItem("@ciga_remembered_account");
      if (Platform.OS === "web" && typeof localStorage !== "undefined") {
        localStorage.removeItem("ciga_remembered_account");
      }
      router.replace("/(tabs)");
    } catch (err: any) {
      if (err.message?.includes("SURVEY_REQUIRED") || err.message?.includes("ACCOUNT_DELETED")) {
        router.push("/onboarding" as any);
      } else {
        setError(err.message || "เข้าใช้งานไม่สำเร็จ");
      }
    } finally {
      setBusy(null);
    }
  };

  const hero = (
    <View style={wide ? styles.heroWide : styles.hero}>
      <View style={wide ? styles.orbWide : styles.orb} pointerEvents="none">
        <BreathRing size={wide ? 520 : 330} />
        <Image source={require("../../../assets/images/icon.png")} style={wide ? styles.coreWide : styles.core} />
      </View>
      <View style={styles.brandRow}>
        <Image source={require("../../../assets/images/icon.png")} style={styles.brandIcon} />
        <Text style={styles.brand}>Next Breath</Text>
      </View>
      <Text style={[styles.headline, wide && styles.headlineWide]}>
        หายใจครั้งต่อไป{"\n"}
        <Text style={{ color: NB.primary }}>ที่ไร้ควัน</Text>
      </Text>
      <Text style={styles.lead}>
        แอปที่ช่วยคนอยากเลิกบุหรี่ และเปิดให้ทุกคนลองเล่นเกมผ่อนคลายได้ฟรี เลือกทางที่ตรงกับคุณได้เลย เปลี่ยนใจทีหลังได้
      </Text>
    </View>
  );

  const choices = (
    <View style={wide ? styles.choicesWide : undefined}>
      {remembered ? (
        <Pressable style={styles.resume} onPress={() => resume(remembered)} disabled={busy !== null} accessibilityRole="button">
          {busy === "back" ? (
            <ActivityIndicator color={NB.primary} />
          ) : (
            <>
              <Feather name="log-in" size={20} color={NB.primary} />
              <View style={{ flex: 1 }}>
                <Text style={styles.resumeTitle}>กลับเข้าบัญชีเดิม</Text>
                <Text style={styles.resumeText}>รหัสของคุณ {remembered.displayId}</Text>
              </View>
              <Feather name="chevron-right" size={20} color={NB.primary} />
            </>
          )}
        </Pressable>
      ) : null}

      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      <Text style={styles.sectionLabel}>{remembered ? "หรือเริ่มใหม่" : "คุณอยากทำอะไร?"}</Text>

      {PATHS.map((p, i) => (
        <Pressable
          key={p.id}
          onPress={() => choose(p.id)}
          disabled={busy !== null}
          style={({ pressed }) => [styles.card, p.main && styles.cardMain, pressed && { opacity: 0.88, transform: [{ scale: 0.985 }] }]}
          accessibilityRole="button"
          accessibilityLabel={p.title}
        >
          <View style={[styles.cardIcon, p.main && styles.cardIconMain]}>
            {busy === p.id ? (
              <ActivityIndicator color={p.main ? NB.onPrimary : NB.primary} />
            ) : (
              <Feather name={p.icon} size={24} color={p.main ? NB.onPrimary : NB.primary} />
            )}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.cardTitle, p.main && styles.cardTitleMain]}>{p.title}</Text>
            <Text style={[styles.cardText, p.main && styles.cardTextMain]}>{p.text}</Text>
          </View>
          <Feather name="arrow-right" size={20} color={p.main ? NB.onPrimary : NB.textMute} />
        </Pressable>
      ))}

      <View style={styles.privacy}>
        <Feather name="shield" size={18} color={NB.primary} style={{ marginTop: 2 }} />
        <Text style={styles.privacyText}>
          ไม่ต้องใช้ชื่อจริง เบอร์โทร หรืออีเมล แอปสุ่มรหัส 4 หลักให้คุณ ตอบคำถามเท่าที่สบายใจ ข้อไหนไม่อยากตอบก็ข้ามได้
        </Text>
      </View>
    </View>
  );

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={wide ? styles.containerWide : styles.container}>
          {hero}
          {choices}
        </View>
      </ScrollView>
    </View>
  );
}

const font = NB.font;

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: NB.bg, overflow: "hidden" },
  scroll: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 36, paddingBottom: 48, alignItems: "center", justifyContent: "center" },
  container: { width: "100%", maxWidth: 480 },
  containerWide: { width: "100%", maxWidth: 1080, flexDirection: "row", alignItems: "center", gap: 72, minHeight: 720 },
  hero: { minHeight: 380, justifyContent: "flex-end", marginBottom: 28 },
  heroWide: { flex: 1.1, justifyContent: "center", minHeight: 560 },
  orb: { position: "absolute", top: -30, right: -120, width: 330, height: 330, alignItems: "center", justifyContent: "center" },
  orbWide: { position: "absolute", top: -40, left: -90, width: 520, height: 520, alignItems: "center", justifyContent: "center", opacity: 0.8 },
  core: { position: "absolute", width: 84, height: 84, borderRadius: 24 },
  coreWide: { position: "absolute", width: 120, height: 120, borderRadius: 34 },
  brandRow: { position: "absolute", top: 0, left: 0, flexDirection: "row", alignItems: "center", gap: 10 },
  brandIcon: { width: 32, height: 32, borderRadius: 9 },
  brand: { fontFamily: font, fontSize: 17, fontWeight: "700", color: NB.text },
  headline: { fontFamily: font, fontSize: 46, lineHeight: 56, fontWeight: "800", color: NB.text, marginTop: 120 },
  headlineWide: { fontSize: 64, lineHeight: 76, marginTop: 200 },
  lead: { fontFamily: font, fontSize: 16, lineHeight: 26, color: NB.textDim, marginTop: 16, maxWidth: 440 },
  choicesWide: { flex: 1, maxWidth: 460 },
  sectionLabel: { fontFamily: font, fontSize: 15, fontWeight: "600", color: NB.textMute, marginBottom: 12 },
  resume: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: NB.primaryDim,
    borderRadius: NB.r.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: NB.primaryLine,
    marginBottom: 20,
    minHeight: 64,
  },
  resumeTitle: { fontFamily: font, fontSize: 16, fontWeight: "700", color: NB.text },
  resumeText: { fontFamily: font, fontSize: 14, color: NB.textDim, marginTop: 2 },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    backgroundColor: NB.surface,
    borderRadius: NB.r.lg,
    padding: 18,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: NB.line,
    minHeight: 88,
  },
  cardMain: { backgroundColor: NB.primary, borderColor: NB.primary },
  cardIcon: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center", backgroundColor: NB.primaryDim },
  cardIconMain: { backgroundColor: NB.onPrimary + "22" },
  cardTitle: { fontFamily: font, fontSize: 18, fontWeight: "700", color: NB.text },
  cardTitleMain: { color: NB.onPrimary },
  cardText: { fontFamily: font, fontSize: 14, lineHeight: 21, color: NB.textDim, marginTop: 3 },
  cardTextMain: { color: NB.onPrimary },
  privacy: { flexDirection: "row", gap: 12, paddingTop: 20, marginTop: 8 },
  privacyText: { flex: 1, fontFamily: font, fontSize: 14, lineHeight: 22, color: NB.textDim },
  errorBox: { backgroundColor: NB.dangerDim, borderRadius: NB.r.md, padding: 12, marginBottom: 12, borderWidth: 1, borderColor: NB.danger },
  errorText: { fontFamily: font, color: NB.danger, fontSize: 14, textAlign: "center" },
});
