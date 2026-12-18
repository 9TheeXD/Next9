import React, { useState, useEffect, useCallback } from "react";
import { View, Text, StyleSheet, ScrollView, SafeAreaView, Pressable, Linking, Platform, DeviceEventEmitter, BackHandler } from "react-native";
import { useFocusEffect, useNavigation, useLocalSearchParams, useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { NB } from "@/constants/theme";
import BreathRing from "@/components/BreathRing";
import { SkyBackground, GlassSurface, Rise, Card, SectionHeader, webData } from "@/components/Sky";
import { TAB_BAR } from "./_layout";
import { useAlert } from "@/contexts/AlertContext";
import { useAuth } from "@/contexts/AuthContext";
import { useAppSounds } from "@/hooks/useAppSounds";
import { api } from "@/lib/api";
import { loadPlan, insights, type Insights } from "@/lib/quitPlan";
import { findGame, type GameDefinition } from "@/games";
import CravingJournal from "@/components/CravingJournal";
import VoiceMessages from "@/components/VoiceMessages";
import AlternativeActivities from "@/components/AlternativeActivities";
import GameLibrary from "@/components/GameLibrary";
import GameHost from "@/components/GameHost";
import CravingRescue from "@/components/CravingRescue";
import MoveBreak from "@/components/MoveBreak";
import SlipRecovery from "@/components/SlipRecovery";

type SOSView = "MENU" | "RESCUE" | "GAME" | "MOVE" | "SLIP" | "JOURNAL" | "VOICE_MSG" | "ACTIVITIES";
const VIEWS: SOSView[] = ["MENU", "RESCUE", "GAME", "MOVE", "SLIP", "JOURNAL", "VOICE_MSG", "ACTIVITIES"];


export default function SOSScreen() {
  const { showAlert } = useAlert();
  const { user } = useAuth();
  const { playClick } = useAppSounds();
  const navigation = useNavigation();
  const params = useLocalSearchParams<{ view?: string; game?: string }>();
  const [currentView, setCurrentView] = useState<SOSView>("MENU");
  const [game, setGame] = useState<GameDefinition | null>(null);
  const [stats, setStats] = useState<Insights | null>(null);
  const router = useRouter();

  // Full-screen tools hide the tab bar
  useEffect(() => {
    navigation.setOptions({ tabBarStyle: { ...TAB_BAR, display: currentView === "MENU" ? "flex" : "none" } } as any);
  }, [currentView, navigation]);

  const changeView = useCallback((v: SOSView) => {
    if (v === "MENU") {
      if (Platform.OS === "web" && typeof window !== "undefined" && new URLSearchParams(window.location.search).get("view")) {
        window.history.back();
      }
      setCurrentView("MENU");
      setGame(null);
    } else {
      if (Platform.OS === "web" && typeof window !== "undefined") window.history.pushState({}, "", `?view=${v}`);
      setCurrentView(v);
    }
  }, []);

  // Open straight into a view, e.g. /sos?view=RESCUE from the home screen. The param is cleared
  // afterwards so the next link with the same view opens it again.
  useEffect(() => {
    const v = (params.view || "").toUpperCase() as SOSView;
    if (!v || !VIEWS.includes(v) || v === "MENU") return;
    if (v === "GAME") {
      const g = findGame(params.game || "blocks");
      if (!g) return;
      setGame(g);
    }
    setCurrentView(v);
    router.setParams({ view: undefined, game: undefined } as any);
  }, [params.view, params.game, router]);

  // Browser back button returns to the menu
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const onPop = () => {
      const v = (new URLSearchParams(window.location.search).get("view") || "MENU") as SOSView;
      setCurrentView(VIEWS.includes(v) ? v : "MENU");
      if (v === "MENU") setGame(null);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useEffect(() => {
    const sub = DeviceEventEmitter.addListener("reset_tab_sos", () => changeView("MENU"));
    return () => sub.remove();
  }, [changeView]);

  useFocusEffect(
    useCallback(() => {
      loadPlan(user?.id).then((p) => setStats(insights(p)));
      const onBack = () => {
        if (currentView !== "MENU") {
          changeView("MENU");
          return true;
        }
        return false;
      };
      const sub = BackHandler.addEventListener("hardwareBackPress", onBack);
      return () => sub.remove();
    }, [currentView, changeView, user?.id])
  );

  const openGame = (g: GameDefinition) => {
    playClick();
    setGame(g);
    changeView("GAME");
  };

  const handleFamilyAlert = async () => {
    try {
      await api.sendFamilyAlert();
      showAlert({ title: "ส่งแจ้งเตือนครอบครัวแล้ว", message: "แจ้งคนที่ติดตามคุณแล้วว่าตอนนี้ต้องการกำลังใจ", type: "success" });
    } catch {
      showAlert({ title: "ส่งไม่ได้", message: "ยังไม่มีครอบครัวที่ติดตามคุณ หรือเครือข่ายขัดข้อง", type: "error" });
    }
  };

  const handleQuickCall = () => {
    if (!user?.emergencyContact) {
      showAlert({ title: "ยังไม่มีเบอร์คนสนิท", message: "ตั้งค่าเบอร์คนสนิทได้ในหน้าโปรไฟล์", type: "warning" });
      return;
    }
    Linking.openURL(`tel:${user.emergencyContact.trim()}`);
  };

  // ── Full-screen views ─────────────────────────────────────────────────────
  // Games rule (DESIGN.md): GameHost renders bare, with no sky, Rise or glass around its canvas.
  if (currentView === "RESCUE") {
    return (
      <View style={styles.full}>
        <CravingRescue onClose={() => changeView("MENU")} />
      </View>
    );
  }
  if (currentView === "GAME" && game) {
    return (
      <View style={styles.full}>
        <GameHost game={game} onExit={() => changeView("MENU")} />
      </View>
    );
  }
  if (currentView === "MOVE" || currentView === "SLIP") {
    return (
      <View style={[styles.full, { backgroundColor: NB.bg }]}>
        <SkyBackground variant="calm" />
        <SubHeader title={currentView === "MOVE" ? "ขยับร่างกาย 4 นาที" : "เผลอสูบไป"} onBack={() => changeView("MENU")} />
        {currentView === "MOVE" ? <MoveBreak onDone={() => changeView("MENU")} /> : <SlipRecovery onDone={() => changeView("MENU")} />}
      </View>
    );
  }
  if (currentView === "JOURNAL" || currentView === "VOICE_MSG" || currentView === "ACTIVITIES") {
    const title = currentView === "JOURNAL" ? "บันทึกความอยาก" : currentView === "VOICE_MSG" ? "ข้อความให้กำลังใจ" : "กิจกรรมทดแทน";
    return (
      <SafeAreaView style={styles.safeArea}>
        <SkyBackground variant="calm" />
        <SubHeader title={title} onBack={() => changeView("MENU")} />
        {currentView === "ACTIVITIES" ? (
          <AlternativeActivities onClose={() => changeView("MENU")} />
        ) : (
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.subScroll}>
            <View style={styles.column}>
              {currentView === "JOURNAL" ? (
                <CravingJournal onLogComplete={() => changeView("MENU")} />
              ) : (
                <VoiceMessages onClose={() => changeView("MENU")} />
              )}
            </View>
          </ScrollView>
        )}
      </SafeAreaView>
    );
  }

  // ── Menu ──────────────────────────────────────────────────────────────────
  return (
    <SafeAreaView style={styles.safeArea}>
      <SkyBackground />
      <ScrollView showsVerticalScrollIndicator={false} style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        <View style={styles.column}>
          <Rise i={0}>
            <Text style={styles.title}>ช่วยเหลือตอนอยากสูบ</Text>
            <Text style={styles.subtitle}>ความอยากแต่ละครั้งมักเบาลงภายในไม่กี่นาที เลือกวิธีที่ช่วยให้ผ่านช่วงนี้ไปได้</Text>
          </Rise>

          <Rise i={1}>
            <Pressable
              onPress={() => {
                playClick();
                changeView("RESCUE");
              }}
              style={({ pressed }) => [styles.hero, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="ฉันอยากสูบตอนนี้ เริ่มขั้นตอนรับมือ"
              {...webData({ nbPress: "1" })}
            >
              <BreathRing size={220} color={NB.danger} style={styles.heroRing} />
              <View style={styles.heroIcon}>
                <Feather name="life-buoy" size={24} color={NB.onDanger} />
              </View>
              <Text style={styles.heroTitle}>ฉันอยากสูบตอนนี้</Text>
              <Text style={styles.heroSub}>ทำทีละขั้น วัดความอยากก่อน-หลัง ใช้เวลาราว 3–5 นาที</Text>
              <View style={styles.heroGo}>
                <Text style={styles.heroGoText}>เริ่มหายใจ</Text>
                <Feather name="arrow-right" size={20} color={NB.onDanger} />
              </View>
            </Pressable>
          </Rise>

          {stats && stats.total > 0 ? (
            <Rise i={2} style={styles.statsCard}>
              <Stat value={`${stats.resisted}`} label="ครั้งที่ผ่านความอยาก" color={NB.primary} />
              <View style={styles.statDivider} />
              <Stat value={stats.avgDrop !== null ? `−${stats.avgDrop.toFixed(1)}` : "–"} label="ความอยากลดลงเฉลี่ย" color={NB.sky} />
              <View style={styles.statDivider} />
              <Stat value={`${stats.thisWeek}`} label="ครั้งในสัปดาห์นี้" color={NB.amber} />
            </Rise>
          ) : null}

          <Rise i={3}>
            <SectionHeader title="เกมเบี่ยงความสนใจ" note="เล่นสั้นๆ 2–5 นาที ให้ความอยากผ่านไป" style={styles.section} />
            <GameLibrary onPlay={openGame} />
          </Rise>

          <Rise i={4}>
            <SectionHeader title="เครื่องมืออื่นๆ" style={styles.section} />
            <Card style={styles.group}>
              <Row icon="activity" color={NB.primary} title="ขยับร่างกาย 4 นาที" desc="6 ท่าง่ายๆ ในห้อง ออกกำลังสั้นๆ ช่วยลดความอยาก" onPress={() => { playClick(); changeView("MOVE"); }} />
              <Row icon="mic" color={NB.sky} title="ข้อความให้กำลังใจ" desc="ฟังเสียงให้กำลังใจเมื่อรู้สึกท้อ" onPress={() => { playClick(); changeView("VOICE_MSG"); }} />
              <Row icon="edit-3" color={NB.amber} title="บันทึกความอยาก" desc="จดสิ่งกระตุ้นและความรู้สึก เพื่อรู้ทันตัวเอง" onPress={() => { playClick(); changeView("JOURNAL"); }} />
              <Row icon="coffee" color={NB.amber} title="กิจกรรมทดแทน" desc="ไอเดียสิ่งที่ทำแทนการสูบ" onPress={() => { playClick(); changeView("ACTIVITIES"); }} />
              <Row icon="refresh-ccw" color={NB.textDim} title="เผลอสูบไป" desc="ไม่ต้องโทษตัวเอง มาวางแผนรับมือครั้งหน้ากัน" onPress={() => { playClick(); changeView("SLIP"); }} last />
            </Card>
          </Rise>

          <Rise i={5}>
            <SectionHeader title="คุยกับคน" note="มีคนพร้อมฟังเสมอ โทรฟรี" style={styles.section} />
            <Card style={styles.group}>
              <Row icon="phone-call" color={NB.danger} title="โทร 1600 สายเลิกบุหรี่" desc="โทรฟรี ผู้เชี่ยวชาญช่วยวางแผนเลิกและให้กำลังใจ" onPress={() => Linking.openURL("tel:1600")} />
              <Row icon="smartphone" color={NB.primary} title="โทรหาคนสนิท" desc="ผู้ติดต่อที่คุณตั้งไว้ในโปรไฟล์" onPress={() => { playClick(); handleQuickCall(); }} />
              <Row icon="bell" color={NB.amber} title="ขอกำลังใจจากครอบครัว" desc="ส่งแจ้งเตือนไปหาคนที่ติดตามคุณในแอป" onPress={() => { playClick(); handleFamilyAlert(); }} />
              <Row icon="heart" color={NB.sky} title="สายด่วนสุขภาพจิต 1323" desc="เครียด กังวล หรือรู้สึกไม่ไหว โทรฟรี" onPress={() => Linking.openURL("tel:1323")} last />
            </Card>
          </Rise>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

/** Fixed glass header for the full-screen tools (chrome, not a scrolling list). */
function SubHeader({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <GlassSurface style={styles.subHeader}>
      <Pressable onPress={onBack} style={({ pressed }) => [styles.backButton, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel="กลับ">
        <Feather name="chevron-left" size={22} color={NB.primary} />
        <Text style={styles.backButtonText}>กลับ</Text>
      </Pressable>
      <Text style={styles.subTitle} numberOfLines={1}>{title}</Text>
      <View style={{ width: 76 }} />
    </GlassSurface>
  );
}

function Stat({ value, label, color }: { value: string; label: string; color: string }) {
  return (
    <View style={styles.stat}>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function Row({ icon, color, title, desc, onPress, last }: { icon: string; color: string; title: string; desc: string; onPress: () => void; last?: boolean }) {
  return (
    <Pressable style={({ pressed }) => [styles.row, !last && styles.rowLine, pressed && { backgroundColor: NB.surfaceHi }]} onPress={onPress} accessibilityRole="button">
      <Feather name={icon as any} size={22} color={color} style={styles.rowIcon} />
      <View style={styles.rowContent}>
        <Text style={styles.rowTitle}>{title}</Text>
        <Text style={styles.rowDesc}>{desc}</Text>
      </View>
      <Feather name="chevron-right" size={18} color={NB.textMute} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  full: { flex: 1 },
  safeArea: { flex: 1, backgroundColor: NB.bg, overflow: "hidden" },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 24, paddingTop: 28, paddingBottom: 140, alignItems: "center" },
  subScroll: { paddingBottom: 48, alignItems: "center" },
  column: { width: "100%", maxWidth: 560 },
  pressed: { transform: [{ scale: 0.97 }] },
  title: { fontFamily: NB.font, fontSize: 32, lineHeight: 42, fontWeight: "800", color: NB.text },
  subtitle: { fontFamily: NB.body, fontSize: 16, color: NB.textDim, marginTop: 6, lineHeight: 25, maxWidth: 380 },
  hero: {
    marginTop: 22,
    borderRadius: NB.r.xl,
    backgroundColor: NB.surface,
    padding: 24,
    overflow: "hidden",
    ...NB.shadow.lg,
    shadowColor: NB.danger,
    shadowOpacity: 0.18,
  },
  heroRing: { position: "absolute", right: -60, top: -50 },
  heroIcon: { width: 52, height: 52, borderRadius: 26, backgroundColor: NB.danger, alignItems: "center", justifyContent: "center", marginBottom: 14 },
  heroTitle: { fontFamily: NB.font, color: NB.text, fontSize: 28, lineHeight: 38, fontWeight: "800" },
  heroSub: { fontFamily: NB.body, color: NB.textDim, fontSize: 16, marginTop: 4, lineHeight: 24, maxWidth: 280 },
  heroGo: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: NB.danger, borderRadius: NB.r.pill, paddingHorizontal: 24, minHeight: 56, marginTop: 20, ...NB.shadow.md, shadowColor: NB.danger, shadowOpacity: 0.3 },
  heroGoText: { fontFamily: NB.font, color: NB.onDanger, fontSize: 17, fontWeight: "800" },
  statsCard: { flexDirection: "row", alignItems: "center", marginTop: 16, paddingVertical: 16, paddingHorizontal: 6, borderRadius: NB.r.lg, backgroundColor: NB.surface, ...NB.shadow.md },
  stat: { flex: 1, alignItems: "center", paddingHorizontal: 6 },
  statDivider: { width: 1, alignSelf: "stretch", backgroundColor: NB.line },
  statValue: { fontFamily: NB.font, fontSize: 26, lineHeight: 34, fontWeight: "800" },
  statLabel: { fontFamily: NB.body, fontSize: 13, color: NB.textDim, marginTop: 2, lineHeight: 18, textAlign: "center" },
  section: { marginTop: 36 },
  group: { paddingVertical: 4, paddingHorizontal: 0, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", minHeight: 76, paddingVertical: 14, paddingHorizontal: 18, gap: 16 },
  rowLine: { borderBottomWidth: 1, borderBottomColor: NB.line },
  rowIcon: { width: 26, textAlign: "center" },
  rowContent: { flex: 1 },
  rowTitle: { fontFamily: NB.font, fontSize: 17, lineHeight: 25, fontWeight: "700", color: NB.text },
  rowDesc: { fontFamily: NB.body, fontSize: 15, color: NB.textDim, marginTop: 2, lineHeight: 21 },
  subHeader: { flexDirection: "row", alignItems: "center", marginHorizontal: 12, marginTop: 10, marginBottom: 4, paddingHorizontal: 6, minHeight: 56, borderRadius: NB.r.pill, zIndex: 5 },
  backButton: { flexDirection: "row", alignItems: "center", gap: 2, paddingHorizontal: 8, width: 76, minHeight: 48 },
  backButtonText: { fontFamily: NB.font, color: NB.primary, fontSize: 16, fontWeight: "700" },
  subTitle: { flex: 1, fontFamily: NB.font, textAlign: "center", color: NB.text, fontSize: 18, fontWeight: "800" },
});
