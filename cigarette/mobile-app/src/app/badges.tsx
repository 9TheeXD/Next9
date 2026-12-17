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

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Custom Header */}
      <View style={styles.headerBar}>
        <Pressable style={styles.backButton} accessibilityRole="button" accessibilityLabel="กลับ" onPress={() => router.replace("/(tabs)/profile" as any)}>
          <Feather name="arrow-left" size={24} color={NB.text} />
        </Pressable>
        <Text style={styles.headerBarTitle}>เหรียญตราและภารกิจ</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} showsHorizontalScrollIndicator={false}
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        
      >
        {/* Total XP Section */}
        <View style={styles.xpCard}>
          <Text style={styles.xpTitle}>พลังใจรวมของคุณ</Text>
          <View style={styles.xpRow}>
            <Feather name="zap" size={32} color={NB.amber} />
            <Text style={styles.xpValue}>{xp}</Text>
            <Text style={styles.xpLabel}>XP</Text>
          </View>
          <Text style={styles.levelText}>เลเวล {level}</Text>
          <View style={styles.levelProgressBg}>
            <View style={[styles.levelProgressFill, { width: `${progress * 100}%` }]} />
          </View>
          <Text style={styles.levelNext}>เหลืออีก {nextLevelXP - xp} XP ถึงเลเวล {level + 1}</Text>
        </View>

        {/* Missions Section */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>ภารกิจประจำวัน</Text>
        </View>

        <View style={styles.missionCard}>
          <View style={styles.missionInfo}>
            <Text style={styles.missionName}>ล็อกอินเข้าสู่ระบบ</Text>
            <View style={styles.rewardRow}>
              <Text style={styles.missionReward}>+10 XP</Text>
              <Text style={styles.progressTextInline}>{dailyMissions.login ? '1/1' : '0/1'}</Text>
            </View>
          </View>
          {dailyMissions.login ? (
            <Feather name="check-circle" size={28} color={NB.primary} />
          ) : (
            <CircularProgress size={28} strokeWidth={3} progress={0} color={NB.primary} unfilledColor={NB.line} />
          )}
        </View>

        <View style={styles.missionCard}>
          <View style={styles.missionInfo}>
            <Text style={styles.missionName}>เล่นมินิเกมคลายเครียด</Text>
            <View style={styles.rewardRow}>
              <Text style={styles.missionReward}>+20 XP</Text>
              <Text style={styles.progressTextInline}>{dailyMissions.minigame ? '1/1' : '0/1'}</Text>
            </View>
          </View>
          {dailyMissions.minigame ? (
            <Feather name="check-circle" size={28} color={NB.primary} />
          ) : (
            <CircularProgress size={28} strokeWidth={3} progress={0} color={NB.primary} unfilledColor={NB.line} />
          )}
        </View>

        <View style={styles.missionCard}>
          <View style={styles.missionInfo}>
            <Text style={styles.missionName}>อ่านความรู้ 1 บทความสมบูรณ์</Text>
            <View style={styles.rewardRow}>
              <Text style={styles.missionReward}>+50 XP</Text>
              <Text style={styles.progressTextInline}>{dailyMissions.article ? '1/1' : '0/1'}</Text>
            </View>
          </View>
          {dailyMissions.article ? (
            <Feather name="check-circle" size={28} color={NB.primary} />
          ) : (
            <CircularProgress size={28} strokeWidth={3} progress={0} color={NB.primary} unfilledColor={NB.line} />
          )}
        </View>

        <WeeklyQuests />

        <View style={[styles.sectionHeader, { marginTop: 16 }]}>
          <Text style={styles.sectionTitle}>เหรียญตราความสำเร็จ</Text>
          <Text style={styles.subtitle}>ได้รับ {earnedCount} จาก {totalCount}</Text>
        </View>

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
                  style={[styles.badgeCard, isEarned && styles.badgeCardEarned]}
                  onPress={() => setSelectedBadge(badge)}
                >
                  <View style={[styles.badgeIcon, !isEarned && styles.badgeIconLocked]}>
                    <Feather 
                      name={getBadgeFeatherIcon(badge.iconName)} 
                      size={36} 
                      color={isEarned ? NB.amber : NB.textMute} 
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
                      {new Date(earnedEntry.earnedAt).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                      })}
                    </Text>
                  ) : (
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                      <Feather name="lock" size={10} color={NB.textMute} />
                      <Text style={styles.badgeLocked}>ยังไม่ปลดล็อค</Text>
                    </View>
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
                size={56} 
                color={NB.amber} 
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
              style={styles.modalClose}
              onPress={() => setSelectedBadge(null)}
            >
              <Text style={styles.modalCloseText}>ปิด</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: NB.bg },
  headerBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 12, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: NB.line },
  backButton: { width: 48, height: 48, alignItems: "center", justifyContent: "center" },
  headerBarTitle: { fontFamily: NB.font, fontSize: 19, fontWeight: "700", color: NB.text },

  scroll: { flex: 1 },
  scrollContent: { padding: 24, paddingBottom: 48 },

  xpCard: { backgroundColor: NB.surface, borderWidth: 1, borderColor: NB.line, borderRadius: NB.r.xl, padding: 26, alignItems: "flex-start", marginBottom: 36 },
  xpTitle: { fontFamily: NB.font, fontSize: 15, color: NB.textDim, marginBottom: 6, fontWeight: "600" },
  xpRow: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 14 },
  xpValue: { fontFamily: NB.font, fontSize: 64, lineHeight: 72, fontWeight: "800", color: NB.amber, letterSpacing: -1 },
  xpLabel: { fontFamily: NB.font, fontSize: 22, fontWeight: "700", color: NB.amber },
  levelText: { fontFamily: NB.font, fontSize: 17, fontWeight: "700", color: NB.text, marginBottom: 12 },
  levelProgressBg: { width: "100%", height: 8, backgroundColor: NB.surfaceHi, borderRadius: 4, overflow: "hidden", marginBottom: 10 },
  levelProgressFill: { height: "100%", backgroundColor: NB.amber, borderRadius: 4 },
  levelNext: { fontFamily: NB.font, fontSize: 14, color: NB.textDim },
  sectionHeader: { marginBottom: 16 },
  sectionTitle: { fontFamily: NB.font, fontSize: 26, fontWeight: "800", color: NB.text },
  subtitle: { fontFamily: NB.font, fontSize: 15, color: NB.textDim, marginTop: 4 },

  missionCard: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: NB.surface, borderWidth: 1, borderColor: NB.line, padding: 18, minHeight: 72, borderRadius: NB.r.lg, marginBottom: 12 },
  missionInfo: { flex: 1 },
  missionName: { fontFamily: NB.font, fontSize: 17, fontWeight: "600", color: NB.text, marginBottom: 4 },
  missionReward: { fontFamily: NB.font, fontSize: 14, color: NB.amber, fontWeight: "700" },
  rewardRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  progressTextInline: { fontFamily: NB.font, fontSize: 13, color: NB.textMute, fontWeight: "600" },

  progressBar: { height: 6, borderRadius: 3, backgroundColor: NB.surfaceHi, marginBottom: 24, overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: 3, backgroundColor: NB.primary },

  loader: { marginTop: 40 },

  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  badgeCard: { width: "47.5%", padding: 18, borderRadius: NB.r.lg, backgroundColor: NB.surface, borderWidth: 1, borderColor: NB.line, alignItems: "center", gap: 8 },
  badgeCardEarned: { backgroundColor: NB.amberDim, borderColor: NB.amber },
  badgeIcon: { alignItems: "center", justifyContent: "center" },
  badgeIconLocked: { opacity: 0.4 },
  badgeName: { fontFamily: NB.font, fontSize: 15, fontWeight: "700", color: NB.text, textAlign: "center", lineHeight: 21 },
  badgeNameLocked: { color: NB.textDim },
  badgeDate: { fontFamily: NB.font, fontSize: 13, color: NB.amber, fontWeight: "600" },
  badgeLocked: { fontFamily: NB.font, fontSize: 13, color: NB.textMute },

  modalOverlay: { flex: 1, backgroundColor: NB.scrim, justifyContent: "center", alignItems: "center", padding: 24 },
  modalCard: { width: "100%", maxWidth: 420, backgroundColor: NB.surface, borderRadius: NB.r.xl, borderWidth: 1, borderColor: NB.lineStrong, padding: 28, alignItems: "center" },
  modalIcon: { width: 112, height: 112, borderRadius: 56, backgroundColor: NB.amberDim, borderWidth: 2, borderColor: NB.amber, alignItems: "center", justifyContent: "center", marginBottom: 20 },
  modalName: { fontFamily: NB.font, fontSize: 26, fontWeight: "800", color: NB.text, marginBottom: 8, textAlign: "center" },
  modalDesc: { fontFamily: NB.font, fontSize: 16, color: NB.textDim, textAlign: "center", lineHeight: 24 },
  modalDivider: { height: 1, backgroundColor: NB.line, width: "100%", marginVertical: 18 },
  modalCriteria: { fontFamily: NB.font, fontSize: 15, color: NB.amber, fontWeight: "600" },
  modalCategory: { fontFamily: NB.font, fontSize: 14, color: NB.textMute, marginTop: 4 },
  modalClose: { marginTop: 22, minHeight: 52, paddingHorizontal: 36, borderRadius: NB.r.pill, backgroundColor: NB.surfaceHi, alignItems: "center", justifyContent: "center" },
  modalCloseText: { fontFamily: NB.font, fontSize: 16, fontWeight: "700", color: NB.text },
});
