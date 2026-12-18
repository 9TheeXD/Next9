import React, { useState, useEffect, useCallback } from "react";
import { NB } from "@/constants/theme";
import { View, Text, StyleSheet, ScrollView, SafeAreaView, Pressable, DeviceEventEmitter, BackHandler, Platform } from "react-native";
import { useFocusEffect, useNavigation } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useAppSounds } from "@/hooks/useAppSounds";
import type { GameDefinition } from "@/games";
import GameLibrary from "@/components/GameLibrary";
import GameHost from "@/components/GameHost";
import { TAB_BAR } from "./_layout";
import VoiceMessages from "@/components/VoiceMessages";
import { SkyBackground, GlassSurface, Rise, SectionHeader, webData } from "@/components/Sky";

type View_ = "MENU" | "GAME" | "VOICE_MSG";


/** Games for family members: the same games the smoker has, to play together or to unwind. */
export default function GamesScreen() {
  const [currentView, setCurrentView] = useState<View_>("MENU");
  const [game, setGame] = useState<GameDefinition | null>(null);
  const navigation = useNavigation();
  const { playClick } = useAppSounds();

  useEffect(() => {
    navigation.setOptions({ tabBarStyle: { ...TAB_BAR, display: currentView === "MENU" ? "flex" : "none" } } as any);
  }, [currentView, navigation]);

  const changeView = useCallback((v: View_) => {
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

  useEffect(() => {
    if (Platform.OS !== "web") return;
    const onPop = () => {
      const v = new URLSearchParams(window.location.search).get("view");
      if (!v) {
        setCurrentView("MENU");
        setGame(null);
      }
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useEffect(() => {
    const sub = DeviceEventEmitter.addListener("reset_tab_games", () => changeView("MENU"));
    return () => sub.remove();
  }, [changeView]);

  useFocusEffect(
    useCallback(() => {
      const onBack = () => {
        if (currentView !== "MENU") {
          changeView("MENU");
          return true;
        }
        return false;
      };
      const sub = BackHandler.addEventListener("hardwareBackPress", onBack);
      return () => sub.remove();
    }, [currentView, changeView])
  );

  // Games rule (DESIGN.md): GameHost renders bare, no sky, Rise or glass around its canvas.
  if (currentView === "GAME" && game) {
    return <GameHost game={game} onExit={() => changeView("MENU")} />;
  }

  if (currentView === "VOICE_MSG") {
    return (
      <SafeAreaView style={styles.safeArea}>
        <SkyBackground variant="calm" />
        <GlassSurface style={styles.subViewHeader}>
          <Pressable onPress={() => changeView("MENU")} style={styles.backButton} accessibilityRole="button" accessibilityLabel="กลับ">
            <Feather name="chevron-left" size={22} color={NB.primary} />
            <Text style={styles.backButtonText}>กลับ</Text>
          </Pressable>
          <Text style={styles.subViewTitle}>ข้อความให้กำลังใจ</Text>
        </GlassSurface>
        <ScrollView showsVerticalScrollIndicator={false}>
          <VoiceMessages onClose={() => changeView("MENU")} />
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <SkyBackground />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <View style={styles.column}>
        <Rise i={0}>
        <Text style={styles.title}>เกมและพักใจ</Text>
        <Text style={styles.subtitle}>
          เกมชุดเดียวกับที่คนที่คุณดูแลใช้ตอนอยากสูบ ลองเล่นให้รู้จัก แล้วชวนเขาเล่นตอนที่เขาอยาก หรือใช้พักใจเมื่อคุณเครียดเองก็ได้
        </Text>
        </Rise>
        <View style={{ height: 20 }} />
        <Rise i={1}>
        <GameLibrary
          showWhy={false}
          onPlay={(g) => {
            playClick();
            setGame(g);
            changeView("GAME");
          }}
        />
        </Rise>
        <Rise i={2}>
        <SectionHeader title="อื่นๆ" style={{ marginTop: 32 }} />
        <Pressable style={({ pressed }) => [styles.card, pressed && { transform: [{ scale: 0.97 }] }]} onPress={() => { playClick(); changeView("VOICE_MSG"); }} accessibilityRole="button" {...webData({ nbPress: "1" })}>
          <View style={styles.icon}>
            <Feather name="mic" size={22} color={NB.onPrimary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.cardTitle}>ข้อความให้กำลังใจ</Text>
            <Text style={styles.cardDesc}>ฟังเสียงให้กำลังใจ</Text>
          </View>
          <Feather name="chevron-right" size={18} color={NB.textMute} />
        </Pressable>
        </Rise>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: NB.bg, overflow: "hidden" },
  scrollContent: { paddingHorizontal: 24, paddingTop: 28, paddingBottom: 140, alignItems: "center" },
  column: { width: "100%", maxWidth: 560 },
  title: { fontFamily: NB.font, fontSize: 32, lineHeight: 42, fontWeight: "800", color: NB.text },
  subtitle: { fontFamily: NB.body, fontSize: 16, color: NB.textDim, marginTop: 6, lineHeight: 25 },
  card: { flexDirection: "row", alignItems: "center", padding: 18, minHeight: 80, borderRadius: NB.r.lg, backgroundColor: NB.surface, gap: 14, ...NB.shadow.md },
  icon: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center", backgroundColor: NB.primary },
  cardTitle: { fontFamily: NB.font, fontSize: 17, lineHeight: 25, fontWeight: "700", color: NB.text },
  cardDesc: { fontFamily: NB.body, fontSize: 15, color: NB.textDim, marginTop: 2 },
  subViewHeader: { flexDirection: "row", alignItems: "center", marginHorizontal: 12, marginTop: 10, marginBottom: 4, paddingHorizontal: 6, minHeight: 56, borderRadius: NB.r.pill, zIndex: 5 },
  backButton: { flexDirection: "row", alignItems: "center", gap: 2, paddingHorizontal: 8, minHeight: 48 },
  backButtonText: { fontFamily: NB.font, color: NB.primary, fontSize: 16, fontWeight: "700" },
  subViewTitle: { fontFamily: NB.font, color: NB.text, fontSize: 18, fontWeight: "800", marginLeft: 8 },
});
