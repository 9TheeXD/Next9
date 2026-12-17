import React, { useState, useEffect, useCallback, useRef } from "react";
import { View, Text, StyleSheet, ScrollView, SafeAreaView, Pressable, ActivityIndicator, BackHandler, ToastAndroid, Platform } from "react-native";
import { Feather } from "@expo/vector-icons";
import DailyTracker from "@/components/DailyTracker";
import BadgeCelebration from "@/components/BadgeCelebration";
import DailyQuotePopup from "@/components/DailyQuotePopup";
import CheerNotification, { CheerData } from "@/components/CheerNotification";
import { useDailyLog } from "@/hooks/useDailyLog";
import { useAuth } from "@/contexts/AuthContext";
import { useGamification } from "@/contexts/GamificationContext";
import { useAppSounds } from "@/hooks/useAppSounds";
import { calculateStreak, calculateMoneySaved, formatCurrency, getBangkokDateString } from "@/utils/calculations";
import { api } from "@/lib/api";
import type { APIResponse } from "@/types";
import { useRouter, useFocusEffect } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import FamilyDashboard from "@/components/FamilyDashboard";
import ExplorerHome from "@/components/ExplorerHome";
import { NB } from "@/constants/theme";
import { SkyBackground, GlassSurface, Rise, webData } from "@/components/Sky";
import { LinearGradient } from "expo-linear-gradient";
import MissionBubble from "@/components/MissionBubble";
import DailyMissionModal from "@/components/DailyMissionModal";
import { useAdaptiveMission } from "@/hooks/useAdaptiveMission";
import { wallet } from "@/games/engine/economy";

export default function TrackerScreen() {
  const { user } = useAuth();
  const { level, xp, nextLevelXP, progress, completeDailyMission } = useGamification();
  const { playClick } = useAppSounds();
  const { todayLog, recentLogs, isSaving, saveLog, isLoading: isLogsLoading } = useDailyLog();
  const { mission, completeMission, failMission, submitMicroSurvey } = useAdaptiveMission(recentLogs);
  const [showMissionModal, setShowMissionModal] = useState(false);
  const [earnedBadgesQueue, setEarnedBadgesQueue] = useState<any[]>([]);
  const [activeCheer, setActiveCheer] = useState<CheerData | null>(null);
  const [showQuote, setShowQuote] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const router = useRouter();
  const exitAppRef = useRef(false);

  useFocusEffect(
    useCallback(() => {
      let timeout: any;
      const onBackPress = () => {
        if (exitAppRef.current) {
          BackHandler.exitApp();
          return true;
        }
        exitAppRef.current = true;
        if (Platform.OS === 'android') {
          ToastAndroid.show('กดอีกครั้งเพื่อออกจากแอป', ToastAndroid.SHORT);
        }
        timeout = setTimeout(() => {
          exitAppRef.current = false;
        }, 2000);
        return true;
      };

      let sub = BackHandler.addEventListener('hardwareBackPress', onBackPress);
      return () => {
        sub.remove();
        if (timeout) clearTimeout(timeout);
      };
    }, [])
  );

  useEffect(() => {
    async function checkCheersAndQuote() {
      try {
        const response = (await api.getCheers(1)) as APIResponse<CheerData[]>;
        if (response.success && response.data && response.data.length > 0) {
          setActiveCheer(response.data[0]);
        }
      } catch {
        // fail silently
      }

      try {
        const today = getBangkokDateString();
        const lastQuoteDate = await AsyncStorage.getItem("@ciga_last_quote_date");
        if (lastQuoteDate !== today) {
          setShowQuote(true);
          await AsyncStorage.setItem("@ciga_last_quote_date", today);
        }
      } catch (e) {
        setShowQuote(true);
      }
    }
    checkCheersAndQuote();
  }, []);

  useFocusEffect(
    React.useCallback(() => {
      async function checkUnread() {
        try {
          const lastReadId = await AsyncStorage.getItem("@ciga_last_read_message_id");
          // If we want exact count after a specific message, the API currently takes a date string.
          // For simplicity, we just fetch chat messages and count how many are newer than the lastReadId locally, 
          // or we can use the API if we had lastReadCreatedAt.
          // Since we modified API to support `/chat/unread`, let's just fetch recent messages and calculate locally
          // because we don't have the exact date of lastReadId stored easily without another request.
          // Wait, actually, let's just use the `api.getChatMessages` and find the index.
          const res = await api.getChatMessages(undefined, 50) as APIResponse<any[]>;
          if (res.success && res.data) {
            if (!lastReadId) {
              setUnreadCount(res.data.length);
              return;
            }
            // Reverse because API returns oldest first now. Newest are at the end.
            const reversed = [...res.data].reverse();
            const index = reversed.findIndex(m => m.id === lastReadId);
            if (index === -1) {
              setUnreadCount(reversed.length); // All 50 are unread
            } else {
              setUnreadCount(index);
            }
          }
        } catch (e) {}
      }
      checkUnread();
    }, [])
  );

  if (user?.role === "FAMILY") {
    return <FamilyDashboard />;
  }
  if (user?.role === "EXPLORER") {
    return <ExplorerHome />;
  }

  // Removed full screen loading to allow skeleton loading states

  const baseline = user?.cigarettesPerDay ?? null;
  const { currentStreak } = calculateStreak(recentLogs);

  // Calculate total cigarettes avoided and money saved
  const totalAvoided = recentLogs.reduce((sum, log) => {
    const dayAvoided = Math.max(0, (baseline ?? 0) - log.cigarettesSmoked);
    return sum + dayAvoided;
  }, 0);

  const moneySaved = calculateMoneySaved(
    totalAvoided,
    user?.pricePerPack ?? 0,
    user?.cigarettesPerPack ?? 20
  );

  const handleSaveLog = async (count: number) => {
    const newBadges = await saveLog(count);
    completeDailyMission('dailyLog');
    // Coins for the games shop: most for a smoke-free day, some for smoking less than before
    if (Platform.OS === "web") {
      if (count === 0) wallet.addDaily("log_free", 50);
      else if (baseline && count < baseline) wallet.addDaily("log_less", 15);
    }
    if (newBadges && newBadges.length > 0) {
      setEarnedBadgesQueue(newBadges);
    }
  };

  const handleCloseBadge = () => {
    setEarnedBadgesQueue(prev => prev.slice(1));
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <SkyBackground />
      <ScrollView showsVerticalScrollIndicator={false} showsHorizontalScrollIndicator={false}
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
      >
        <View style={styles.column}>
        {/* XP & level: a slim strip, the tracker below is the hero */}
        <Rise i={0} style={styles.levelCard}>
          <View style={styles.levelBadge}>
            <Text style={styles.levelBadgeSmall}>Lv</Text>
            <Text style={styles.levelBadgeText}>{level}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <View style={styles.levelHeader}>
              <Text style={styles.levelTitle}>ระดับพลังใจ</Text>
              {isLogsLoading ? (
                <ActivityIndicator size="small" color={NB.primary} />
              ) : (
                <Text style={styles.xpText}>{xp} / {nextLevelXP} XP</Text>
              )}
            </View>
            <View style={styles.progressBar}>
              <LinearGradient colors={[NB.primary, NB.primarySoft]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[styles.progressFill, { width: `${Math.max(4, progress * 100)}%` }]} />
            </View>
            <Text style={styles.levelDesc}>สะสม XP จากการเล่นเกมและบันทึกพฤติกรรมเพื่อปลดล็อครางวัล</Text>
          </View>
        </Rise>

        {user?.role === "SMOKER" && (
          <Rise i={0} style={styles.missionRow}>
            <MissionBubble
              inline
              mission={mission}
              onPress={() => {
                playClick();
                setShowMissionModal(true);
              }}
            />
          </Rise>
        )}

        <DailyTracker
          baseline={baseline}
          onSave={handleSaveLog}
          initialCount={todayLog?.cigarettesSmoked ?? 0}
          isSaving={isSaving}
          isLoading={isLogsLoading}
          smokingType={user?.smokingType}
        />

        {/* Streak, avoided, money: the streak leads as the one blue card */}
        <Rise i={6} style={styles.statsRow}>
          <View style={[styles.statLead]}>
            <LinearGradient colors={[NB.primary, NB.primarySoft]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
            <View style={styles.statLeadSun} pointerEvents="none" />
            <View style={styles.statLeadIcon}>
              <Feather name="zap" size={18} color={NB.primary} />
            </View>
            <View>
              {isLogsLoading ? (
                <ActivityIndicator size="small" color={NB.onPrimary} style={{ marginVertical: 18, alignSelf: "flex-start" }} />
              ) : (
                <Text style={styles.statValueLead}>{currentStreak}</Text>
              )}
              <Text style={styles.statLabelLead}>สตรีค (วัน)</Text>
            </View>
          </View>
          <View style={styles.statCol}>
            <View style={styles.stat}>
              {isLogsLoading ? (
                <ActivityIndicator size="small" color={NB.primary} style={{ marginVertical: 2, alignSelf: "flex-start" }} />
              ) : (
                <Text style={styles.statValue}>{totalAvoided}</Text>
              )}
              <Text style={styles.statLabel}>{user?.smokingType === "POD" ? "พัฟที่ลดได้" : "มวนที่ลดได้"}</Text>
            </View>
            <View style={styles.stat}>
              {isLogsLoading ? (
                <ActivityIndicator size="small" color={NB.amber} style={{ marginVertical: 2, alignSelf: "flex-start" }} />
              ) : (
                <Text style={[styles.statValue, { color: NB.amber }]} numberOfLines={1} adjustsFontSizeToFit>{formatCurrency(moneySaved)}</Text>
              )}
              <Text style={styles.statLabel}>ประหยัด (฿)</Text>
            </View>
          </View>
        </Rise>

        {/* Craving help: one tap from home */}
        <Rise i={7}>
          <Pressable
            onPress={() => { playClick(); router.push("/sos?view=RESCUE" as any); }}
            style={({ pressed }) => [styles.rescueCard, pressed && { transform: [{ scale: 0.98 }] }]}
            accessibilityRole="button"
            accessibilityLabel="อยากสูบตอนนี้ เริ่มขั้นตอนรับมือ"
            {...webData({ nbPress: "1" })}
          >
            <View style={styles.rescueIcon}>
              <Feather name="life-buoy" size={24} color={NB.onDanger} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rescueTitle}>อยากสูบตอนนี้?</Text>
              <Text style={styles.rescueSub}>กดเลย เราจะพาผ่านไปทีละขั้นใน 3–5 นาที</Text>
            </View>
            <Feather name="arrow-right" size={22} color={NB.danger} />
          </Pressable>
        </Rise>
        <Rise i={8}>
          <Pressable
            onPress={() => { playClick(); router.push("/knowledge?tab=MINE" as any); }}
            style={({ pressed }) => [styles.planLink, pressed && { transform: [{ scale: 0.97 }] }]}
            accessibilityRole="button"
          >
            <Feather name="git-branch" size={18} color={NB.primary} />
            <Text style={styles.planLinkText}>แผนรับมือและเหตุผลของฉัน</Text>
            <Feather name="chevron-right" size={18} color={NB.textMute} />
          </Pressable>
        </Rise>
        </View>
      </ScrollView>


      {/* Floating Chat Icon (Bottom Right) */}
      <Pressable
        style={styles.chatFloatingWrap}
        onPress={() => { playClick(); router.push('/chat' as any); }}
        accessibilityRole="button"
        accessibilityLabel="แชท"
      >
        <GlassSurface style={styles.chatFloatingButton}>
        <Feather name="message-circle" size={20} color={NB.primary} />
        <Text style={styles.chatFloatingButtonText}>แชท</Text>
        {unreadCount > 0 && (
          <View style={styles.unreadBadge}>
            <Text style={styles.unreadBadgeText}>
              {unreadCount > 99 ? '99+' : unreadCount}
            </Text>
          </View>
        )}
        </GlassSurface>
      </Pressable>

      {/* Adaptive Daily Mission Modal */}
      <DailyMissionModal
        visible={showMissionModal}
        mission={mission}
        onClose={() => setShowMissionModal(false)}
        onCompleteMission={completeMission}
        onFailMission={failMission}
        onSubmitMicroSurvey={submitMicroSurvey}
      />

      {/* Badge Celebration Modal Queue */}
      <BadgeCelebration 
        badge={earnedBadgesQueue.length > 0 ? earnedBadgesQueue[0] : null} 
        onClose={handleCloseBadge} 
      />
      {activeCheer && (
        <CheerNotification cheer={activeCheer} onDismiss={() => setActiveCheer(null)} />
      )}

      {/* Daily Quote Popup */}
      <DailyQuotePopup 
        visible={showQuote} 
        onClose={() => setShowQuote(false)} 
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: NB.bg, overflow: "hidden" },
  scroll: { flex: 1 },
  scrollContent: { paddingBottom: 140, alignItems: "center" },
  column: { width: "100%", maxWidth: 560 },
  levelCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    marginHorizontal: 20,
    marginTop: 16,
    padding: 14,
    paddingRight: 18,
    borderRadius: NB.r.lg,
    backgroundColor: NB.surface,
    ...NB.shadow.md,
  },
  missionRow: { marginHorizontal: 20, marginTop: 12 },
  levelHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 },
  levelBadge: { width: 56, height: 56, borderRadius: 18, backgroundColor: NB.amberDim, alignItems: "center", justifyContent: "center" },
  levelBadgeSmall: { fontFamily: NB.font, color: NB.amber, fontWeight: "700", fontSize: 12, lineHeight: 14 },
  levelBadgeText: { fontFamily: NB.font, color: NB.amber, fontWeight: "800", fontSize: 24, lineHeight: 28 },
  levelTitle: { fontFamily: NB.font, color: NB.text, fontWeight: "700", fontSize: 17 },
  xpText: { fontFamily: NB.font, color: NB.textDim, fontWeight: "600", fontSize: 14 },
  progressBar: { height: 8, borderRadius: 4, backgroundColor: NB.surfaceHi, overflow: "hidden", marginBottom: 8 },
  progressFill: { height: "100%", borderRadius: 4 },
  levelDesc: { fontFamily: NB.body, color: NB.textMute, fontSize: 13, lineHeight: 19 },
  statsRow: { flexDirection: "row", gap: 12, marginHorizontal: 20, marginTop: 28 },
  statLead: { flex: 1.1, justifyContent: "space-between", minHeight: 176, padding: 18, borderRadius: NB.r.xl, overflow: "hidden", ...NB.shadow.lg, shadowColor: NB.primary, shadowOpacity: 0.3 },
  statLeadSun: { position: "absolute", width: 160, height: 160, borderRadius: 80, right: -60, top: -60, backgroundColor: "rgba(255,255,255,0.16)" },
  statLeadIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: NB.surface, alignItems: "center", justifyContent: "center" },
  statValueLead: { fontFamily: NB.font, fontSize: 64, lineHeight: 76, fontWeight: "800", color: NB.onPrimary },
  statLabelLead: { fontFamily: NB.font, fontSize: 15, color: "rgba(255,255,255,0.92)", fontWeight: "600" },
  statCol: { flex: 1, gap: 12 },
  stat: { flex: 1, padding: 16, borderRadius: NB.r.lg, backgroundColor: NB.surface, justifyContent: "center", ...NB.shadow.md },
  statValue: { fontFamily: NB.font, fontSize: 24, fontWeight: "800", color: NB.text, lineHeight: 36 },
  statLabel: { fontFamily: NB.font, fontSize: 14, color: NB.textDim, fontWeight: "500" },
  rescueCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    marginHorizontal: 20,
    marginTop: 16,
    padding: 18,
    minHeight: 88,
    borderRadius: NB.r.lg,
    backgroundColor: NB.surface,
    borderWidth: 1.5,
    borderColor: "rgba(209,46,99,0.22)",
    ...NB.shadow.md,
  },
  rescueIcon: { width: 52, height: 52, borderRadius: 26, backgroundColor: NB.danger, alignItems: "center", justifyContent: "center" },
  rescueTitle: { fontFamily: NB.font, color: NB.text, fontSize: 20, fontWeight: "800", lineHeight: 28 },
  rescueSub: { fontFamily: NB.body, color: NB.textDim, fontSize: 15, marginTop: 2, lineHeight: 21 },
  planLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    alignSelf: "flex-start",
    marginHorizontal: 20,
    marginTop: 14,
    minHeight: 48,
    paddingHorizontal: 18,
    borderRadius: NB.r.pill,
    backgroundColor: NB.surface,
    ...NB.shadow.sm,
  },
  planLinkText: { fontFamily: NB.font, color: NB.text, fontWeight: "600", fontSize: 15 },
  chatFloatingWrap: { position: "absolute", bottom: 16, right: 16, zIndex: 100, borderRadius: 26 },
  chatFloatingButton: {
    height: 52,
    borderRadius: 26,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 18,
    gap: 8,
  },
  chatFloatingButtonText: { fontFamily: NB.font, color: NB.text, fontWeight: "700", fontSize: 15 },
  unreadBadge: {
    position: "absolute",
    top: -6,
    right: -4,
    backgroundColor: NB.danger,
    borderRadius: 12,
    minWidth: 24,
    height: 24,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 6,
    borderWidth: 2,
    borderColor: NB.surface,
  },
  unreadBadgeText: { color: NB.onDanger, fontSize: 11, fontWeight: "800" },
});
