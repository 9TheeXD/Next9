import React, { useState, useEffect, useRef } from "react";
import { View, Text, Pressable, StyleSheet, ActivityIndicator, Platform, Image, ScrollView, useWindowDimensions } from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { useAuth } from "@/contexts/AuthContext";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Feather } from "@expo/vector-icons";
import { NB } from "@/constants/theme";
import BreathRing from "@/components/BreathRing";
import { LinearGradient } from "expo-linear-gradient";
import { SkyBackground, GlassSurface, Rise, webData } from "@/components/Sky";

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

  const main = PATHS.find((p) => p.main)!;
  const others = PATHS.filter((p) => !p.main);

  const orb = (
    <View style={wide ? styles.orbWide : styles.orb} pointerEvents="none">
      <BreathRing size={wide ? 360 : 280} rings={3} />
      <LinearGradient colors={[NB.surface, NB.auroraA]} start={{ x: 0.2, y: 0 }} end={{ x: 0.9, y: 1 }} style={wide ? styles.sphereWide : styles.sphere}>
        <Image source={require("../../../assets/images/icon.png")} style={wide ? styles.coreWide : styles.core} />
      </LinearGradient>
      <View style={[styles.sunDot, wide && styles.sunDotWide]} />
    </View>
  );

  const hero = (
    <View style={wide ? styles.heroWide : styles.hero}>
      {orb}
      <Rise i={0}>
        <GlassSurface style={styles.brandRow}>
          <Image source={require("../../../assets/images/icon.png")} style={styles.brandIcon} />
          <Text style={styles.brand}>Next Breath</Text>
        </GlassSurface>
      </Rise>
      <Rise i={1}>
        <Text style={[styles.headline, wide && styles.headlineWide]} accessibilityRole="header">
          หายใจครั้งต่อไป{"\n"}ที่ไร้ควัน
        </Text>
      </Rise>
      <Rise i={2}>
        <Text style={[styles.lead, wide && styles.leadWide]}>
          แอปที่ช่วยคนอยากเลิกบุหรี่ และเปิดให้ทุกคนลองเล่นเกมผ่อนคลายได้ฟรี เลือกทางที่ตรงกับคุณได้เลย เปลี่ยนใจทีหลังได้
        </Text>
      </Rise>
    </View>
  );

  const choices = (
    <View style={wide ? styles.choicesWide : undefined}>
      {remembered ? (
        <Rise i={3}>
          <Pressable style={({ pressed }) => [styles.resume, pressed && styles.pressed]} onPress={() => resume(remembered)} disabled={busy !== null} accessibilityRole="button" {...webData({ nbPress: "1" })}>
            {busy === "back" ? (
              <ActivityIndicator color={NB.primary} />
            ) : (
              <>
                <View style={styles.resumeAvatar}>
                  <Text style={styles.resumeAvatarText}>{remembered.displayId}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.resumeTitle}>กลับเข้าบัญชีเดิม</Text>
                  <Text style={styles.resumeText}>รหัสของคุณ {remembered.displayId}</Text>
                </View>
                <Feather name="chevron-right" size={22} color={NB.primary} />
              </>
            )}
          </Pressable>
        </Rise>
      ) : null}

      {error ? (
        <View style={styles.errorBox} accessibilityLiveRegion="polite">
          <Feather name="alert-circle" size={18} color={NB.danger} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      <Rise i={4}>
        <Text style={styles.sectionLabel}>{remembered ? "หรือเริ่มใหม่" : "คุณอยากทำอะไร?"}</Text>
      </Rise>

      <Rise i={5}>
        <Pressable
          onPress={() => choose(main.id)}
          disabled={busy !== null}
          style={({ pressed }) => [styles.mainCard, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={main.title}
          {...webData({ nbPress: "1" })}
        >
          <LinearGradient colors={[NB.primary, NB.primarySoft]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
          <View style={styles.mainSun} pointerEvents="none" />
          <View style={styles.mainSun2} pointerEvents="none" />
          <View style={styles.mainTop}>
            <Feather name={main.icon} size={30} color={NB.onPrimary} />
            <View style={styles.mainGo}>
              {busy === main.id ? <ActivityIndicator color={NB.primary} /> : <Feather name="arrow-right" size={22} color={NB.primary} />}
            </View>
          </View>
          <Text style={styles.mainTitle}>{main.title}</Text>
          <Text style={styles.mainText}>{main.text}</Text>
        </Pressable>
      </Rise>

      <Rise i={6}>
        <View style={styles.group}>
          {others.map((p, i) => (
            <Pressable
              key={p.id}
              onPress={() => choose(p.id)}
              disabled={busy !== null}
              style={({ pressed }) => [styles.row, i > 0 && styles.rowDivider, pressed && { backgroundColor: NB.surfaceHi }]}
              accessibilityRole="button"
              accessibilityLabel={p.title}
            >
              <View style={[styles.rowIcon, { backgroundColor: p.id === "help" ? NB.amber : NB.sky }]}>
                {busy === p.id ? <ActivityIndicator color={NB.onPrimary} /> : <Feather name={p.icon} size={20} color={NB.onPrimary} />}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle}>{p.title}</Text>
                <Text style={styles.rowText}>{p.text}</Text>
              </View>
              <Feather name="chevron-right" size={20} color={NB.textMute} />
            </Pressable>
          ))}
        </View>
      </Rise>

      <Rise i={7}>
        <View style={styles.privacy}>
          <Feather name="shield" size={18} color={NB.sky} style={{ marginTop: 3 }} />
          <Text style={styles.privacyText}>
            ไม่ต้องใช้ชื่อจริง เบอร์โทร หรืออีเมล แอปสุ่มรหัส 4 หลักให้คุณ ตอบคำถามเท่าที่สบายใจ ข้อไหนไม่อยากตอบก็ข้ามได้
          </Text>
        </View>
      </Rise>
    </View>
  );

  return (
    <View style={styles.root}>
      <SkyBackground />
      <ScrollView contentContainerStyle={[styles.scroll, wide && styles.scrollWide]} showsVerticalScrollIndicator={false}>
        <View style={wide ? styles.containerWide : styles.container}>
          {hero}
          {choices}
        </View>
      </ScrollView>
    </View>
  );
}

const font = NB.font;
const body = NB.body;

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: NB.bg, overflow: "hidden" },
  scroll: { flexGrow: 1, paddingHorizontal: 20, paddingTop: 20, paddingBottom: 48, alignItems: "center" },
  scrollWide: { justifyContent: "center", paddingTop: 32 },
  container: { width: "100%", maxWidth: 480 },
  containerWide: { width: "100%", maxWidth: 1120, flexDirection: "row", alignItems: "center", gap: 64 },
  hero: { marginBottom: 28, paddingTop: 4 },
  heroWide: { flex: 1.15, justifyContent: "center" },
  orb: { position: "absolute", top: 8, right: -86, width: 280, height: 280, alignItems: "center", justifyContent: "center" },
  orbWide: { position: "absolute", top: -150, right: 0, width: 360, height: 360, alignItems: "center", justifyContent: "center" },
  sphere: { position: "absolute", width: 128, height: 128, borderRadius: 64, alignItems: "center", justifyContent: "center", borderWidth: 1.5, borderColor: NB.glassLine, ...NB.shadow.lg },
  sphereWide: { position: "absolute", width: 168, height: 168, borderRadius: 84, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: NB.glassLine, ...NB.shadow.lg },
  core: { width: 72, height: 72, borderRadius: 20 },
  coreWide: { width: 96, height: 96, borderRadius: 26 },
  sunDot: { position: "absolute", top: 54, left: 62, width: 26, height: 26, borderRadius: 13, backgroundColor: NB.sun, ...NB.shadow.sm },
  sunDotWide: { top: 70, left: 78, width: 34, height: 34, borderRadius: 17 },
  brandRow: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 6, paddingLeft: 6, paddingRight: 16, borderRadius: NB.r.pill },
  brandIcon: { width: 32, height: 32, borderRadius: 10 },
  brand: { fontFamily: font, fontSize: 16, fontWeight: "700", color: NB.text },
  headline: { fontFamily: font, fontSize: 44, lineHeight: 58, fontWeight: "800", color: NB.text, marginTop: 168 },
  headlineWide: { fontSize: 68, lineHeight: 88, marginTop: 110 },
  lead: { fontFamily: body, fontSize: 17, lineHeight: 27, color: NB.textDim, marginTop: 14, maxWidth: 420 },
  leadWide: { fontSize: 19, lineHeight: 31, maxWidth: 480, marginTop: 20 },
  choicesWide: { flex: 1, maxWidth: 480 },
  sectionLabel: { fontFamily: font, fontSize: 18, lineHeight: 26, fontWeight: "700", color: NB.text, marginBottom: 12 },
  pressed: { transform: [{ scale: 0.98 }] },
  resume: { flexDirection: "row", alignItems: "center", gap: 14, backgroundColor: NB.surface, borderRadius: NB.r.lg, padding: 14, marginBottom: 24, minHeight: 72, borderWidth: 1.5, borderColor: NB.primaryLine, ...NB.shadow.md },
  resumeAvatar: { minWidth: 56, height: 44, paddingHorizontal: 8, borderRadius: 14, backgroundColor: NB.primary, alignItems: "center", justifyContent: "center" },
  resumeAvatarText: { fontFamily: font, fontSize: 16, fontWeight: "800", color: NB.onPrimary },
  resumeTitle: { fontFamily: font, fontSize: 17, fontWeight: "700", color: NB.text },
  resumeText: { fontFamily: body, fontSize: 14, color: NB.textDim, marginTop: 2 },
  mainCard: { borderRadius: NB.r.xl, padding: 22, minHeight: 196, overflow: "hidden", marginBottom: 14, ...NB.shadow.lg, shadowColor: NB.primary, shadowOpacity: 0.34 },
  mainSun: { position: "absolute", width: 220, height: 220, borderRadius: 110, right: -70, top: -90, backgroundColor: "rgba(255,255,255,0.16)" },
  mainSun2: { position: "absolute", width: 120, height: 120, borderRadius: 60, right: 20, top: -30, backgroundColor: "rgba(255,255,255,0.14)" },
  mainTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 18 },
  mainGo: { width: 48, height: 48, borderRadius: 24, backgroundColor: NB.surface, alignItems: "center", justifyContent: "center" },
  mainTitle: { fontFamily: font, fontSize: 26, lineHeight: 36, fontWeight: "800", color: NB.onPrimary },
  mainText: { fontFamily: body, fontSize: 16, lineHeight: 24, color: "rgba(255,255,255,0.92)", marginTop: 4 },
  group: { backgroundColor: NB.surface, borderRadius: NB.r.lg, overflow: "hidden", ...NB.shadow.md },
  row: { flexDirection: "row", alignItems: "center", gap: 14, padding: 18, minHeight: 88 },
  rowDivider: { borderTopWidth: 1, borderTopColor: NB.line },
  rowIcon: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  rowTitle: { fontFamily: font, fontSize: 18, lineHeight: 26, fontWeight: "700", color: NB.text },
  rowText: { fontFamily: body, fontSize: 15, lineHeight: 22, color: NB.textDim, marginTop: 2 },
  privacy: { flexDirection: "row", gap: 12, paddingTop: 20, paddingHorizontal: 4 },
  privacyText: { flex: 1, fontFamily: body, fontSize: 14, lineHeight: 22, color: NB.textMute },
  errorBox: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: NB.dangerDim, borderRadius: NB.r.md, padding: 14, marginBottom: 16 },
  errorText: { flex: 1, fontFamily: body, color: NB.danger, fontSize: 15 },
});
