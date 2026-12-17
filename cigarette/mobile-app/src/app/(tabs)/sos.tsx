import React, { useState, useEffect, useCallback } from "react";
import { View, Text, StyleSheet, ScrollView, SafeAreaView, Pressable, Linking, Platform, DeviceEventEmitter, BackHandler } from "react-native";
import { useFocusEffect, useNavigation, useLocalSearchParams, useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { NB } from "@/constants/theme";
import BreathRing from "@/components/BreathRing";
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

const TAB_BAR = {
  backgroundColor: NB.bg2,
  borderTopColor: NB.line,
  borderTopWidth: 1,
  height: 65,
  paddingBottom: 8,
  paddingTop: 6,
};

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
        <View style={styles.darkHeader}>
          <Pressable onPress={() => changeView("MENU")} style={styles.darkBack} accessibilityRole="button" accessibilityLabel="กลับ">
            <Feather name="chevron-left" size={22} color={NB.text} />
            <Text style={styles.darkBackText}>กลับ</Text>
          </Pressable>
          <Text style={styles.darkTitle}>{currentView === "MOVE" ? "ขยับร่างกาย 4 นาที" : "เผลอสูบไป"}</Text>
          <View style={{ width: 70 }} />
        </View>
        {currentView === "MOVE" ? <MoveBreak onDone={() => changeView("MENU")} /> : <SlipRecovery onDone={() => changeView("MENU")} />}
      </View>
    );
  }
  if (currentView === "JOURNAL" || currentView === "VOICE_MSG" || currentView === "ACTIVITIES") {
    const title = currentView === "JOURNAL" ? "บันทึกความอยาก" : currentView === "VOICE_MSG" ? "ข้อความให้กำลังใจ" : "กิจกรรมทดแทน";
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.subViewHeader}>
          <Pressable onPress={() => changeView("MENU")} style={styles.backButton} accessibilityRole="button">
            <Feather name="chevron-left" size={22} color={NB.primary} />
            <Text style={styles.backButtonText}>กลับ</Text>
          </Pressable>
          <Text style={styles.subViewTitle}>{title}</Text>
        </View>
        {currentView === "ACTIVITIES" ? (
          <AlternativeActivities onClose={() => changeView("MENU")} />
        ) : (
          <ScrollView showsVerticalScrollIndicator={false}>
            {currentView === "JOURNAL" ? (
              <CravingJournal onLogComplete={() => changeView("MENU")} />
            ) : (
              <VoiceMessages onClose={() => changeView("MENU")} />
            )}
          </ScrollView>
        )}
      </SafeAreaView>
    );
  }

  // ── Menu ──────────────────────────────────────────────────────────────────
  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView showsVerticalScrollIndicator={false} style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        <Text style={styles.title}>ช่วยเหลือ{"\n"}ตอนอยากสูบ</Text>
        <Text style={styles.subtitle}>ความอยากแต่ละครั้งมักเบาลงภายในไม่กี่นาที เลือกวิธีที่ช่วยให้ผ่านช่วงนี้ไปได้</Text>

        <Pressable
          onPress={() => {
            playClick();
            changeView("RESCUE");
          }}
          style={({ pressed }) => [styles.hero, pressed && { transform: [{ scale: 0.985 }] }]}
          accessibilityRole="button"
          accessibilityLabel="ฉันอยากสูบตอนนี้ เริ่มขั้นตอนรับมือ"
        >
          <BreathRing size={210} color={NB.danger} style={styles.heroRing} />
          <Text style={styles.heroKicker}>กดตอนนี้ได้เลย</Text>
          <Text style={styles.heroTitle}>ฉันอยากสูบตอนนี้</Text>
          <Text style={styles.heroSub}>ทำทีละขั้น วัดความอยากก่อน-หลัง ใช้เวลาราว 3–5 นาที</Text>
          <View style={styles.heroGo}>
            <Text style={styles.heroGoText}>เริ่มหายใจ</Text>
            <Feather name="arrow-right" size={20} color={NB.onDanger} />
          </View>
        </Pressable>

        {stats && stats.total > 0 ? (
          <View style={styles.statsRow}>
            <Stat value={`${stats.resisted}`} label="ครั้งที่ผ่านความอยาก" color={NB.primary} />
            <Stat value={stats.avgDrop !== null ? `−${stats.avgDrop.toFixed(1)}` : "–"} label="ความอยากลดลงเฉลี่ย" color={NB.sky} />
            <Stat value={`${stats.thisWeek}`} label="ครั้งในสัปดาห์นี้" color={NB.amber} />
          </View>
        ) : null}

        <Text style={styles.sectionHeader}>เกมเบี่ยงความสนใจ</Text>
        <GameLibrary onPlay={openGame} />

        <Text style={styles.sectionHeader}>เครื่องมืออื่นๆ</Text>
        <Row icon="activity" color={NB.primary} title="ขยับร่างกาย 4 นาที" desc="6 ท่าง่ายๆ ในห้อง ออกกำลังสั้นๆ ช่วยลดความอยาก" onPress={() => { playClick(); changeView("MOVE"); }} />
        <Row icon="mic" color={NB.sky} title="ข้อความให้กำลังใจ" desc="ฟังเสียงให้กำลังใจเมื่อรู้สึกท้อ" onPress={() => { playClick(); changeView("VOICE_MSG"); }} />
        <Row icon="edit-3" color={NB.amber} title="บันทึกความอยาก" desc="จดสิ่งกระตุ้นและความรู้สึก เพื่อรู้ทันตัวเอง" onPress={() => { playClick(); changeView("JOURNAL"); }} />
        <Row icon="coffee" color={NB.amber} title="กิจกรรมทดแทน" desc="ไอเดียสิ่งที่ทำแทนการสูบ" onPress={() => { playClick(); changeView("ACTIVITIES"); }} />
        <Row icon="refresh-ccw" color={NB.textDim} title="เผลอสูบไป" desc="ไม่ต้องโทษตัวเอง มาวางแผนรับมือครั้งหน้ากัน" onPress={() => { playClick(); changeView("SLIP"); }} />

        <Text style={styles.sectionHeader}>คุยกับคน</Text>
        <Row icon="phone-call" color={NB.danger} title="โทร 1600 สายเลิกบุหรี่" desc="โทรฟรี ผู้เชี่ยวชาญช่วยวางแผนเลิกและให้กำลังใจ" onPress={() => Linking.openURL("tel:1600")} />
        <Row icon="smartphone" color={NB.primary} title="โทรหาคนสนิท" desc="ผู้ติดต่อที่คุณตั้งไว้ในโปรไฟล์" onPress={() => { playClick(); handleQuickCall(); }} />
        <Row icon="bell" color={NB.amber} title="ขอกำลังใจจากครอบครัว" desc="ส่งแจ้งเตือนไปหาคนที่ติดตามคุณในแอป" onPress={() => { playClick(); handleFamilyAlert(); }} />
        <Row icon="heart" color={NB.sky} title="สายด่วนสุขภาพจิต 1323" desc="เครียด กังวล หรือรู้สึกไม่ไหว โทรฟรี" onPress={() => Linking.openURL("tel:1323")} />
      </ScrollView>
    </SafeAreaView>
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

function Row({ icon, color, title, desc, onPress }: { icon: string; color: string; title: string; desc: string; onPress: () => void }) {
  return (
    <Pressable style={({ pressed }) => [styles.sosCard, pressed && { opacity: 0.8 }]} onPress={onPress} accessibilityRole="button">
      <View style={[styles.sosIconContainer, { backgroundColor: NB.surfaceHi }]}>
        <Feather name={icon as any} size={21} color={color} />
      </View>
      <View style={styles.sosContent}>
        <Text style={styles.sosTitle}>{title}</Text>
        <Text style={styles.sosDesc}>{desc}</Text>
      </View>
      <Feather name="chevron-right" size={18} color={NB.textMute} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  full: { flex: 1 },
  safeArea: { flex: 1, backgroundColor: NB.bg },
  scroll: { flex: 1 },
  scrollContent: { padding: 22, paddingBottom: 130 },
  title: { fontFamily: NB.font, fontSize: 38, lineHeight: 46, fontWeight: "800", color: NB.text, marginTop: 8 },
  subtitle: { fontFamily: NB.font, fontSize: 16, color: NB.textDim, marginTop: 10, lineHeight: 24, maxWidth: 340 },
  hero: { marginTop: 24, borderRadius: NB.r.xl, backgroundColor: NB.surface, borderWidth: 1, borderColor: NB.line, padding: 24, paddingBottom: 22, overflow: "hidden" },
  heroRing: { position: "absolute", right: -50, top: -40 },
  heroKicker: { fontFamily: NB.font, fontSize: 14, color: NB.danger, fontWeight: "600" },
  heroTitle: { fontFamily: NB.font, color: NB.text, fontSize: 28, fontWeight: "800", marginTop: 6 },
  heroSub: { fontFamily: NB.font, color: NB.textDim, fontSize: 15, marginTop: 6, lineHeight: 22, maxWidth: 260 },
  heroGo: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: NB.danger, borderRadius: NB.r.pill, paddingHorizontal: 22, minHeight: 52, marginTop: 20 },
  heroGoText: { fontFamily: NB.font, color: NB.onDanger, fontSize: 17, fontWeight: "800" },
  statsRow: { flexDirection: "row", gap: 10, marginTop: 14 },
  stat: { flex: 1, backgroundColor: NB.surface, borderRadius: NB.r.md, padding: 14, borderWidth: 1, borderColor: NB.line },
  statValue: { fontFamily: NB.font, fontSize: 26, fontWeight: "800" },
  statLabel: { fontFamily: NB.font, fontSize: 12, color: NB.textMute, marginTop: 3, lineHeight: 16 },
  sectionHeader: { fontFamily: NB.font, fontSize: 22, fontWeight: "800", color: NB.text, marginTop: 36, marginBottom: 14 },
  sosCard: { flexDirection: "row", alignItems: "center", minHeight: 76, paddingVertical: 14, paddingHorizontal: 4, borderBottomWidth: 1, borderBottomColor: NB.line, gap: 16 },
  sosIconContainer: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center" },
  sosContent: { flex: 1 },
  sosTitle: { fontFamily: NB.font, fontSize: 17, fontWeight: "700", color: NB.text },
  sosDesc: { fontFamily: NB.font, fontSize: 14, color: NB.textMute, marginTop: 3, lineHeight: 20 },
  subViewHeader: { flexDirection: "row", alignItems: "center", padding: 12, borderBottomWidth: 1, borderBottomColor: NB.line },
  backButton: { flexDirection: "row", alignItems: "center", padding: 8, minHeight: 48 },
  backButtonText: { fontFamily: NB.font, color: NB.primary, fontSize: 16, fontWeight: "700" },
  subViewTitle: { fontFamily: NB.font, color: NB.text, fontSize: 20, fontWeight: "800", marginLeft: 10 },
  darkHeader: { flexDirection: "row", alignItems: "center", paddingHorizontal: 10, paddingTop: 10 },
  darkBack: { flexDirection: "row", alignItems: "center", padding: 8, width: 70, minHeight: 48 },
  darkBackText: { fontFamily: NB.font, color: NB.text, fontSize: 15, fontWeight: "700" },
  darkTitle: { fontFamily: NB.font, flex: 1, textAlign: "center", color: NB.text, fontSize: 17, fontWeight: "800" },
});
