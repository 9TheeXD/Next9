import React, { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  SafeAreaView,
  Pressable,
  ActivityIndicator,
  Modal,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { NB } from "@/constants/theme";
import { LinearGradient } from "expo-linear-gradient";
import { SkyBackground, GlassSurface, Rise, SectionHeader, skyStyles } from "@/components/Sky";
import { useRouter } from "expo-router";
import { api } from "@/lib/api";
import type { APIResponse } from "@/types";
import { useGamification } from "@/contexts/GamificationContext";
import WeeklyQuests from "@/components/WeeklyQuests";
import CircularProgress from "@/components/CircularProgress";

interface Badge {
  id: string;
  name: string;
  description: string;
  iconName: string;
  category: string;
  criteriaDays: number | null;
  criteriaValue: number | null;
}

interface UserBadge {
  id: string;
  badgeId: string;
  earnedAt: string;
}

interface BadgesResponse {
  badges: Badge[];
  earned: UserBadge[];
}

const getBadgeFeatherIcon = (iconName: string): keyof typeof Feather.glyphMap => {
  switch (iconName) {
    case "footprints": return "star";
    case "fire": return "zap";
    case "shield": return "shield";
    case "trophy": return "award";
    case "crown": return "award";
    case "lungs": return "wind";
    case "brain": return "activity";
    case "trending-down": return "trending-down";
    default: return "star";
  }
};

export default function BadgesScreen() {
  const router = useRouter();
  const { level, xp, nextLevelXP, progress, dailyMissions } = useGamification();
  const [badges, setBadges] = useState<Badge[]>([]);
  const [earned, setEarned] = useState<UserBadge[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedBadge, setSelectedBadge] = useState<Badge | null>(null);

  const fetchBadges = useCallback(async () => {
    try {
      const response = (await api.getBadges()) as APIResponse<BadgesResponse>;
      if (response.success && response.data) {
        setBadges(response.data.badges);
        setEarned(response.data.earned);
      }
    } catch {
      // Silently fail
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBadges();
  }, [fetchBadges]);

  const earnedIds = new Set(earned.map((e) => e.badgeId));
  const earnedCount = earned.length;
  const totalCount = badges.length;

  const missions = [
    { key: "login", name: "ล็อกอินเข้าสู่ระบบ", xp: 10, done: !!dailyMissions.login },
    { key: "minigame", name: "เล่นมินิเกมคลายเครียด", xp: 20, done: !!dailyMissions.minigame },
    { key: "article", name: "อ่านบทความให้จบ 1 เรื่อง", xp: 50, done: !!dailyMissions.article },
  ];

  return (
    <SafeAreaView style={styles.safeArea}>
      <SkyBackground />
      <GlassSurface style={styles.headerBar}>
        <Pressable style={styles.backButton} accessibilityRole="button" accessibilityLabel="กลับ" onPress={() => router.replace("/(tabs)/profile" as any)}>
          <Feather name="arrow-left" size={22} color={NB.text} />
        </Pressable>
        <Text style={styles.headerBarTitle} accessibilityRole="header">เหรียญตราและภารกิจ</Text>
        <View style={{ width: 48 }} />
      </GlassSurface>

      <ScrollView showsVerticalScrollIndicator={false} showsHorizontalScrollIndicator={false}
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
      >
        <Rise i={0}>
          <View style={[skyStyles.lead, styles.xpCard]}>
            <LinearGradient colors={[NB.primary, NB.primarySoft]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
            <View style={styles.leadSun} pointerEvents="none" />
            <Text style={styles.xpTitle}>พลังใจรวมของคุณ</Text>
            <View style={styles.xpRow}>
              <Text style={styles.xpValue}>{xp}</Text>
              <Text style={styles.xpLabel}>XP</Text>
              <View style={styles.levelPill}>
                <Feather name="zap" size={16} color={NB.text} />
                <Text style={styles.levelText}>เลเวล {level}</Text>
              </View>
            </View>
            <View style={styles.levelProgressBg}>
              <View style={[styles.levelProgressFill, { width: `${progress * 100}%` }]} />
            </View>
            <Text style={styles.levelNext}>อีก {nextLevelXP - xp} XP ถึงเลเวล {level + 1}</Text>
          </View>
        </Rise>

        <Rise i={1}>
          <SectionHeader title="ภารกิจประจำวัน" note="ทำครบทุกวันเพื่อเก็บพลังใจ" />
          <View style={styles.missionGroup}>
            {missions.map((m, i) => (
              <View key={m.key} style={[styles.missionCard, i > 0 && styles.missionDivider]}>
                <View style={[styles.missionDot, m.done && styles.missionDotDone]}>
                  {m.done ? (
                    <Feather name="check" size={20} color={NB.onPrimary} />
                  ) : (
                    <CircularProgress size={28} strokeWidth={3} progress={0} color={NB.primary} unfilledColor={NB.lineStrong} />
                  )}
                </View>
                <View style={styles.missionInfo}>
                  <Text style={[styles.missionName, m.done && styles.missionNameDone]}>{m.name}</Text>
                  <Text style={styles.progressTextInline}>{m.done ? "1/1 เสร็จแล้ว" : "0/1"}</Text>
                </View>
                <Text style={styles.missionReward}>+{m.xp} XP</Text>
              </View>
            ))}
          </View>
        </Rise>

        <WeeklyQuests />

        <SectionHeader style={{ marginTop: 16 }} title="เหรียญตราความสำเร็จ" note={totalCount > 0 ? `ได้รับ ${earnedCount} จาก ${totalCount}` : undefined} />

        <View style={styles.progressBar}>
          <View
            style={[
              styles.progressFill,
              { width: totalCount > 0 ? `${(earnedCount / totalCount) * 100}%` : "0%" },
            ]}
          />
        </View>

        {loading ? (
          <ActivityIndicator color={NB.primary} size="large" style={styles.loader} />
        ) : (
          <View style={styles.grid}>
            {badges.map((badge) => {
              const isEarned = earnedIds.has(badge.id);
              const earnedEntry = earned.find((e) => e.badgeId === badge.id);
              return (
                <Pressable
                  key={badge.id}
                  style={({ pressed }) => [styles.badgeCard, !isEarned && styles.badgeCardLocked, pressed && styles.pressed]}
                  onPress={() => setSelectedBadge(badge)}
                  accessibilityRole="button"
                  accessibilityLabel={`${badge.name} ${isEarned ? "ได้รับแล้ว" : "ยังไม่ปลดล็อก"}`}
                >
                  <View style={[styles.badgeIcon, !isEarned && styles.badgeIconLocked]}>
                    <Feather
                      name={isEarned ? getBadgeFeatherIcon(badge.iconName) : "lock"}
                      size={isEarned ? 30 : 24}
                      color={isEarned ? NB.text : NB.textMute}
                    />
                  </View>
                  <Text
                    style={[styles.badgeName, !isEarned && styles.badgeNameLocked]}
                    numberOfLines={2}
                  >
                    {badge.name}
                  </Text>
                  {isEarned && earnedEntry ? (
                    <Text style={styles.badgeDate}>
                      {new Date(earnedEntry.earnedAt).toLocaleDateString("th-TH", {
                        month: "short",
                        day: "numeric",
                      })}
                    </Text>
                  ) : (
                    <Text style={styles.badgeLocked}>ยังไม่ปลดล็อก</Text>
                  )}
                </Pressable>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Badge detail modal */}
      <Modal
        visible={!!selectedBadge}
        animationType="fade"
        transparent
        onRequestClose={() => setSelectedBadge(null)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setSelectedBadge(null)}>
          <View style={styles.modalCard}>
            <View style={styles.modalIcon}>
              <Feather 
                name={getBadgeFeatherIcon(selectedBadge?.iconName ?? "")} 
                size={48}
                color={NB.text}
              />
            </View>
            <Text style={styles.modalName}>{selectedBadge?.name}</Text>
            <Text style={styles.modalDesc}>{selectedBadge?.description}</Text>
            <View style={styles.modalDivider} />
            <Text style={styles.modalCriteria}>
              {selectedBadge?.criteriaDays
                ? `ต้องการ ${selectedBadge.criteriaDays} วัน`
                : selectedBadge?.criteriaValue
                ? `ต้องการความสำเร็จ ${selectedBadge.criteriaValue}%`
                : "เงื่อนไขพิเศษ"}
            </Text>
            <Text style={styles.modalCategory}>
              หมวดหมู่: {selectedBadge?.category}
            </Text>
            <Pressable
              style={({ pressed }) => [styles.modalClose, pressed && styles.pressed]}
              onPress={() => setSelectedBadge(null)}
              accessibilityRole="button"
            >
              <Text style={styles.modalCloseText}>ปิด</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const F = NB.font;
const B = NB.body;
const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: NB.bg, overflow: "hidden" },
  headerBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginHorizontal: 12, marginTop: 10, paddingHorizontal: 4, paddingVertical: 4, borderRadius: NB.r.pill, zIndex: 2 },
  backButton: { width: 48, height: 48, alignItems: "center", justifyContent: "center" },
  headerBarTitle: { fontFamily: F, fontSize: 18, lineHeight: 26, fontWeight: "700", color: NB.text },

  scroll: { flex: 1 },
  scrollContent: { padding: 24, paddingBottom: 48, width: "100%", maxWidth: 560, alignSelf: "center" },
  pressed: { transform: [{ scale: 0.96 }] },

  // Lead card: the one blue gradient on this screen.
  xpCard: { padding: 24, marginBottom: 32 },
  leadSun: { position: "absolute", width: 200, height: 200, borderRadius: 100, right: -60, top: -80, backgroundColor: "rgba(255,255,255,0.16)" },
  xpTitle: { fontFamily: F, fontSize: 16, lineHeight: 24, color: NB.onPrimary, fontWeight: "600" },
  xpRow: { flexDirection: "row", alignItems: "baseline", gap: 8, marginTop: 2, marginBottom: 16, flexWrap: "wrap" },
  xpValue: { fontFamily: F, fontSize: 64, lineHeight: 78, fontWeight: "800", color: NB.onPrimary },
  xpLabel: { fontFamily: F, fontSize: 22, fontWeight: "700", color: NB.onPrimary },
  levelPill: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: NB.sun, borderRadius: NB.r.pill, paddingHorizontal: 12, paddingVertical: 4, marginLeft: "auto", alignSelf: "center" },
  levelText: { fontFamily: F, fontSize: 15, lineHeight: 22, fontWeight: "700", color: NB.text },
  levelProgressBg: { width: "100%", height: 10, backgroundColor: "rgba(255,255,255,0.3)", borderRadius: NB.r.pill, overflow: "hidden", marginBottom: 10 },
  levelProgressFill: { height: "100%", backgroundColor: NB.surface, borderRadius: NB.r.pill },
  levelNext: { fontFamily: B, fontSize: 15, lineHeight: 22, color: NB.onPrimary },

  missionGroup: { backgroundColor: NB.surface, borderRadius: NB.r.lg, overflow: "hidden", marginBottom: 20, ...NB.shadow.md },
  missionCard: { flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 18, paddingVertical: 14, minHeight: 72 },
  missionDivider: { borderTopWidth: 1, borderTopColor: NB.line },
  missionDot: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: NB.surfaceHi },
  missionDotDone: { backgroundColor: NB.primary },
  missionInfo: { flex: 1 },
  missionName: { fontFamily: F, fontSize: 16, lineHeight: 24, fontWeight: "600", color: NB.text },
  missionNameDone: { color: NB.textDim },
  missionReward: { fontFamily: F, fontSize: 15, color: NB.amber, fontWeight: "700", backgroundColor: NB.amberDim, borderRadius: NB.r.pill, paddingHorizontal: 10, paddingVertical: 3, overflow: "hidden" },
  progressTextInline: { fontFamily: B, fontSize: 14, color: NB.textMute },

  progressBar: { height: 8, borderRadius: NB.r.pill, backgroundColor: NB.surfaceHi, marginBottom: 20, overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: NB.r.pill, backgroundColor: NB.primary },

  loader: { marginTop: 40 },

  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  badgeCard: { width: "47.5%", padding: 18, borderRadius: NB.r.lg, backgroundColor: NB.surface, alignItems: "center", gap: 8, minHeight: 156, ...NB.shadow.md },
  badgeCardLocked: { backgroundColor: NB.surfaceHi, shadowOpacity: 0, elevation: 0 },
  badgeIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: NB.sun, alignItems: "center", justifyContent: "center" },
  badgeIconLocked: { backgroundColor: NB.surface },
  badgeName: { fontFamily: F, fontSize: 15, fontWeight: "700", color: NB.text, textAlign: "center", lineHeight: 22 },
  badgeNameLocked: { color: NB.textDim },
  badgeDate: { fontFamily: B, fontSize: 14, color: NB.amber, fontWeight: "700" },
  badgeLocked: { fontFamily: B, fontSize: 14, color: NB.textMute },

  modalOverlay: { flex: 1, backgroundColor: NB.scrim, justifyContent: "center", alignItems: "center", padding: 24 },
  modalCard: { width: "100%", maxWidth: 420, backgroundColor: NB.surface, borderRadius: NB.r.xl, padding: 28, alignItems: "center", ...NB.shadow.lg },
  modalIcon: { width: 104, height: 104, borderRadius: 52, backgroundColor: NB.sun, borderWidth: 4, borderColor: NB.surface, alignItems: "center", justifyContent: "center", marginBottom: 18, ...NB.shadow.lg, shadowColor: NB.amber, shadowOpacity: 0.3 },
  modalName: { fontFamily: F, fontSize: 26, lineHeight: 36, fontWeight: "800", color: NB.text, marginBottom: 6, textAlign: "center" },
  modalDesc: { fontFamily: B, fontSize: 16, color: NB.textDim, textAlign: "center", lineHeight: 25 },
  modalDivider: { height: 1, backgroundColor: NB.line, width: "100%", marginVertical: 18 },
  modalCriteria: { fontFamily: F, fontSize: 16, color: NB.amber, fontWeight: "700" },
  modalCategory: { fontFamily: B, fontSize: 15, color: NB.textMute, marginTop: 4 },
  modalClose: { marginTop: 22, minHeight: 52, paddingHorizontal: 40, borderRadius: NB.r.pill, backgroundColor: NB.primary, alignItems: "center", justifyContent: "center", ...NB.shadow.sm },
  modalCloseText: { fontFamily: F, fontSize: 16, fontWeight: "700", color: NB.onPrimary },
});
