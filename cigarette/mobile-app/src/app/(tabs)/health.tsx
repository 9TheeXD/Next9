import React from "react";
import { View, Text, StyleSheet, ScrollView, SafeAreaView } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useAuth } from "@/contexts/AuthContext";
import { getHealthTimeline } from "@/utils/healthTimeline";
import { useDailyLog } from "@/hooks/useDailyLog";
import { NB } from "@/constants/theme";
import BreathRing from "@/components/BreathRing";
import { calculateMoneySaved, formatCurrency } from "@/utils/calculations";

export default function HealthScreen() {
  const { user } = useAuth();
  const { recentLogs } = useDailyLog();

  const milestones = getHealthTimeline(user?.quitDate ?? null);

  const baseline = user?.cigarettesPerDay ?? 0;
  const totalAvoided = recentLogs.reduce((sum, log) => {
    return sum + Math.max(0, baseline - log.cigarettesSmoked);
  }, 0);
  const moneySaved = calculateMoneySaved(
    totalAvoided,
    user?.pricePerPack ?? 0,
    user?.cigarettesPerPack ?? 20
  );

  // Equivalency for fun
  const coffeesEquiv = Math.floor(moneySaved / 5);
  const movieTicketsEquiv = Math.floor(moneySaved / 15);

  const done = milestones.filter((m) => m.achieved).length;

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView showsVerticalScrollIndicator={false} style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        <View style={styles.header}>
          <Text style={styles.kicker}>สุขภาพและการเงิน</Text>
          <Text style={styles.title}>ร่างกายคุณ{"\n"}กำลังฟื้นตัว</Text>
          <Text style={styles.subtitle}>การเดินทางฟื้นฟูร่างกายของคุณ</Text>
        </View>

        {/* Money saved: the number sits inside the breathing rings */}
        <View style={styles.moneySavedCard}>
          <BreathRing size={240} color={NB.amber} style={styles.ring} />
          <Text style={styles.moneyLabel}>ประหยัดเงินได้ทั้งหมด</Text>
          <Text style={styles.moneyValue}>{formatCurrency(moneySaved)}</Text>
          <View style={styles.equivRow}>
            <View style={styles.equivItem}>
              <Feather name="coffee" size={18} color={NB.amber} />
              <Text style={styles.equivValue}>{coffeesEquiv}</Text>
              <Text style={styles.equivLabel}>กาแฟ</Text>
            </View>
            <View style={styles.equivItem}>
              <Feather name="film" size={18} color={NB.sky} />
              <Text style={styles.equivValue}>{movieTicketsEquiv}</Text>
              <Text style={styles.equivLabel}>ดูหนัง</Text>
            </View>
            <View style={styles.equivItem}>
              <Feather name="minus-circle" size={18} color={NB.primary} />
              <Text style={styles.equivValue}>{totalAvoided}</Text>
              <Text style={styles.equivLabel}>ลดบุหรี่ได้</Text>
            </View>
          </View>
        </View>

        {/* Health Recovery Timeline */}
        <View style={styles.timelineHead}>
          <Text style={styles.timelineTitle}>ไทม์ไลน์การฟื้นฟู</Text>
          <Text style={styles.timelineCount}>{done}/{milestones.length}</Text>
        </View>
        <View style={styles.timeline}>
          {milestones.map((milestone, i) => (
            <View key={i} style={styles.milestoneRow}>
              <View style={styles.lineColumn}>
                <View style={[styles.dot, milestone.achieved ? styles.dotAchieved : styles.dotLocked]}>
                  <Feather
                    name={milestone.achieved ? "check" : (milestone.icon as keyof typeof Feather.glyphMap)}
                    size={milestone.achieved ? 15 : 13}
                    color={milestone.achieved ? NB.onPrimary : NB.textMute}
                  />
                </View>
                {i < milestones.length - 1 && <View style={[styles.line, milestone.achieved ? styles.lineAchieved : styles.lineLocked]} />}
              </View>

              <View style={[styles.milestoneCard, milestone.achieved && styles.milestoneCardAchieved]}>
                <View style={styles.milestoneTitleContainer}>
                  <Feather name={milestone.icon as keyof typeof Feather.glyphMap} size={16} color={milestone.achieved ? NB.primary : NB.textMute} />
                  <Text style={[styles.milestoneTitle, !milestone.achieved && styles.milestoneTitleLocked]}>{milestone.title}</Text>
                </View>
                <Text style={[styles.milestoneDesc, !milestone.achieved && styles.milestoneDescLocked]}>{milestone.description}</Text>
              </View>
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: NB.bg },
  scroll: { flex: 1 },
  scrollContent: { padding: 24, paddingBottom: 140 },
  header: { marginBottom: 28, paddingTop: 36 },
  kicker: { fontFamily: NB.font, fontSize: 14, fontWeight: "600", color: NB.primary },
  title: { fontFamily: NB.font, fontSize: 38, lineHeight: 46, fontWeight: "800", color: NB.text, marginTop: 6 },
  subtitle: { fontFamily: NB.font, fontSize: 16, lineHeight: 24, color: NB.textDim, marginTop: 8 },

  moneySavedCard: {
    paddingVertical: 36,
    paddingHorizontal: 20,
    borderRadius: NB.r.xl,
    backgroundColor: NB.surface,
    borderWidth: 1,
    borderColor: NB.line,
    marginBottom: 36,
    alignItems: "center",
    overflow: "hidden",
  },
  ring: { position: "absolute", top: 6, alignSelf: "center", opacity: 0.55 },
  moneyLabel: { fontFamily: NB.font, fontSize: 14, color: NB.textDim, fontWeight: "600" },
  moneyValue: { fontFamily: NB.font, fontSize: 56, lineHeight: 68, fontWeight: "800", color: NB.amber, marginVertical: 6 },
  equivRow: { flexDirection: "row", width: "100%", marginTop: 20, paddingTop: 18, borderTopWidth: 1, borderTopColor: NB.line },
  equivItem: { flex: 1, alignItems: "center", gap: 4 },
  equivValue: { fontFamily: NB.font, fontSize: 22, fontWeight: "800", color: NB.text },
  equivLabel: { fontFamily: NB.font, fontSize: 13, color: NB.textMute, fontWeight: "500" },

  timelineHead: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", marginBottom: 18 },
  timelineTitle: { fontFamily: NB.font, fontSize: 24, fontWeight: "800", color: NB.text },
  timelineCount: { fontFamily: NB.font, fontSize: 16, fontWeight: "700", color: NB.primary },
  timeline: { paddingLeft: 2 },
  milestoneRow: { flexDirection: "row", minHeight: 88 },
  lineColumn: { width: 34, alignItems: "center" },
  dot: { width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  dotAchieved: { backgroundColor: NB.primary },
  dotLocked: { backgroundColor: NB.bg2, borderWidth: 1, borderColor: NB.lineStrong },
  line: { width: 2, flex: 1, marginVertical: 4, borderRadius: 1 },
  lineAchieved: { backgroundColor: NB.primaryLine },
  lineLocked: { backgroundColor: NB.line },
  milestoneCard: {
    flex: 1,
    marginLeft: 12,
    marginBottom: 12,
    padding: 16,
    borderRadius: NB.r.md,
    backgroundColor: NB.bg2,
    borderWidth: 1,
    borderColor: NB.line,
  },
  milestoneCardAchieved: { backgroundColor: NB.primaryDim, borderColor: NB.primaryLine },
  milestoneTitleContainer: { flexDirection: "row", alignItems: "center", gap: 8 },
  milestoneTitle: { flex: 1, fontFamily: NB.font, fontSize: 16, fontWeight: "700", color: NB.text },
  milestoneTitleLocked: { color: NB.textDim },
  milestoneDesc: { fontFamily: NB.font, fontSize: 15, color: NB.textDim, marginTop: 6, lineHeight: 22 },
  milestoneDescLocked: { color: NB.textMute },
});
