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
import { DuskGlow } from "@/components/DuskRings";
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
      <DuskGlow size={520} style={styles.bgGlow} />
      <ScrollView showsVerticalScrollIndicator={false} showsHorizontalScrollIndicator={false}
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
      >
        {/* XP & level */}
        <View style={styles.levelCard}>
          <View style={styles.levelHeader}>
            <View style={styles.levelLeft}>
              <View style={styles.levelBadge}>
                <Text style={styles.levelBadgeText}>Lv {level}</Text>
              </View>
              <Text style={styles.levelTitle}>ระดับพลังใจ</Text>
            </View>
            {isLogsLoading ? (
              <ActivityIndicator size="small" color={NB.primary} />
            ) : (
              <Text style={styles.xpText}>{xp} / {nextLevelXP} XP</Text>
            )}
          </View>
          <View style={styles.progressBar}>
            <View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
          </View>
          <Text style={styles.levelDesc}>สะสม XP จากการเล่นเกมและบันทึกพฤติกรรมเพื่อปลดล็อครางวัล</Text>
        </View>

        <DailyTracker
          baseline={baseline}
          onSave={handleSaveLog}
          initialCount={todayLog?.cigarettesSmoked ?? 0}
          isSaving={isSaving}
          isLoading={isLogsLoading}
          smokingType={user?.smokingType}
        />

        {/* Streak, avoided, money: the streak leads */}
        <View style={styles.statsRow}>
          <View style={[styles.stat, styles.statLead]}>
            <Feather name="zap" size={18} color={NB.primary} />
            {isLogsLoading ? (
              <ActivityIndicator size="small" color={NB.primary} style={{ marginVertical: 6 }} />
            ) : (
              <Text style={[styles.statValue, styles.statValueLead]}>{currentStreak}</Text>
            )}
            <Text style={styles.statLabel}>สตรีค (วัน)</Text>
          </View>
          <View style={styles.statCol}>
            <View style={styles.stat}>
              {isLogsLoading ? (
                <ActivityIndicator size="small" color={NB.primary} style={{ marginVertical: 2 }} />
              ) : (
                <Text style={styles.statValue}>{totalAvoided}</Text>
              )}
              <Text style={styles.statLabel}>{user?.smokingType === "POD" ? "พัฟที่ลดได้" : "มวนที่ลดได้"}</Text>
            </View>
            <View style={styles.stat}>
              {isLogsLoading ? (
                <ActivityIndicator size="small" color={NB.amber} style={{ marginVertical: 2 }} />
              ) : (
                <Text style={[styles.statValue, { color: NB.amber }]}>{formatCurrency(moneySaved)}</Text>
              )}
              <Text style={styles.statLabel}>ประหยัด (฿)</Text>
            </View>
          </View>
        </View>

        {/* Craving help: one tap from home */}
        <Pressable
          onPress={() => { playClick(); router.push("/sos?view=RESCUE" as any); }}
          style={({ pressed }) => [styles.rescueCard, pressed && { opacity: 0.85 }]}
          accessibilityRole="button"
          accessibilityLabel="อยากสูบตอนนี้ เริ่มขั้นตอนรับมือ"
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
        <Pressable
          onPress={() => { playClick(); router.push("/knowledge?tab=MINE" as any); }}
          style={styles.planLink}
          accessibilityRole="button"
        >
          <Feather name="git-branch" size={18} color={NB.primary} />
          <Text style={styles.planLinkText}>แผนรับมือและเหตุผลของฉัน</Text>
          <Feather name="chevron-right" size={18} color={NB.textMute} />
        </Pressable>
      </ScrollView>

      {/* Floating Mission Bubble (Top Left) */}
      {user?.role === "SMOKER" && (
        <MissionBubble
          mission={mission}
          onPress={() => {
            playClick();
            setShowMissionModal(true);
          }}
        />
      )}

      {/* Floating Chat Icon (Bottom Right) */}
      <Pressable 
        style={styles.chatFloatingButton}
        onPress={() => { playClick(); router.push('/chat' as any); }}
      >
        <Feather name="message-circle" size={20} color={NB.primary} />
        <Text style={styles.chatFloatingButtonText}>แชท</Text>
        {unreadCount > 0 && (
          <View style={styles.unreadBadge}>
            <Text style={styles.unreadBadgeText}>
              {unreadCount > 99 ? '99+' : unreadCount}
            </Text>
          </View>
        )}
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
  bgGlow: { position: "absolute", top: -200, right: -220 },
  scroll: { flex: 1 },
  scrollContent: { paddingBottom: 200, overflow: "hidden" },
  levelCard: {
    marginHorizontal: 24,
    marginTop: 20,
    padding: 18,
    borderRadius: NB.r.lg,
    backgroundColor: NB.surface,
    borderWidth: 1,
    borderColor: NB.line,
  },
  levelHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 14 },
  levelLeft: { flexDirection: "row", alignItems: "center", gap: 10 },
  levelBadge: { backgroundColor: NB.primary, paddingHorizontal: 10, paddingVertical: 4, borderRadius: NB.r.pill },
  levelBadgeText: { fontFamily: NB.font, color: NB.onPrimary, fontWeight: "800", fontSize: 13 },
  levelTitle: { fontFamily: NB.font, color: NB.text, fontWeight: "700", fontSize: 17 },
  xpText: { fontFamily: NB.font, color: NB.textDim, fontWeight: "600", fontSize: 14 },
  progressBar: { height: 6, borderRadius: 3, backgroundColor: NB.surfaceHi, overflow: "hidden", marginBottom: 12 },
  progressFill: { height: "100%", backgroundColor: NB.primary, borderRadius: 3 },
  levelDesc: { fontFamily: NB.font, color: NB.textMute, fontSize: 13, lineHeight: 19 },
  statsRow: { flexDirection: "row", gap: 12, marginHorizontal: 24, marginTop: 32 },
  statLead: { flex: 1.1, justifyContent: "space-between", minHeight: 152 },
  statCol: { flex: 1, gap: 12 },
  stat: {
    padding: 16,
    borderRadius: NB.r.lg,
    backgroundColor: NB.surface,
    borderWidth: 1,
    borderColor: NB.line,
  },
  statValue: { fontFamily: NB.font, fontSize: 26, fontWeight: "800", color: NB.text, lineHeight: 34 },
  statValueLead: { fontSize: 56, lineHeight: 64, color: NB.primary },
  statLabel: { fontFamily: NB.font, fontSize: 14, color: NB.textDim, fontWeight: "500" },
  rescueCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    marginHorizontal: 24,
    marginTop: 28,
    padding: 18,
    minHeight: 84,
    borderRadius: NB.r.lg,
    backgroundColor: NB.dangerDim,
  },
  rescueIcon: { width: 52, height: 52, borderRadius: 26, backgroundColor: NB.danger, alignItems: "center", justifyContent: "center" },
  rescueTitle: { fontFamily: NB.font, color: NB.text, fontSize: 20, fontWeight: "800" },
  rescueSub: { fontFamily: NB.font, color: NB.textDim, fontSize: 14, marginTop: 2, lineHeight: 20 },
  planLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    alignSelf: "flex-start",
    marginHorizontal: 24,
    marginTop: 14,
    minHeight: 48,
    paddingHorizontal: 18,
    borderRadius: NB.r.pill,
    backgroundColor: NB.surface,
    borderWidth: 1,
    borderColor: NB.line,
  },
  planLinkText: { fontFamily: NB.font, color: NB.text, fontWeight: "600", fontSize: 15 },
  chatFloatingButton: {
    position: "absolute",
    bottom: 22,
    right: 16,
    height: 52,
    borderRadius: 26,
    backgroundColor: NB.surfaceHi,
    borderWidth: 1,
    borderColor: NB.lineStrong,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 18,
    gap: 8,
    zIndex: 100,
  },
  chatFloatingButtonText: { fontFamily: NB.font, color: NB.text, fontWeight: "700", fontSize: 15 },
  unreadBadge: {
    position: "absolute",
    top: -6,
    right: -4,
    backgroundColor: NB.primary,
    borderRadius: 12,
    minWidth: 24,
    height: 24,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 6,
    borderWidth: 2,
    borderColor: NB.bg,
  },
  unreadBadgeText: { color: NB.onPrimary, fontSize: 11, fontWeight: "800" },
});
