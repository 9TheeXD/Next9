import React from "react";
import { View, Text, StyleSheet, ScrollView, SafeAreaView } from "react-native";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useAuth } from "@/contexts/AuthContext";
import { getHealthTimeline } from "@/utils/healthTimeline";
import { useDailyLog } from "@/hooks/useDailyLog";
import { NB } from "@/constants/theme";
import BreathRing from "@/components/BreathRing";
import { SkyBackground, Rise, SectionHeader } from "@/components/Sky";
import { calculateMoneySaved } from "@/utils/calculations";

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
      <SkyBackground />
      <ScrollView showsVerticalScrollIndicator={false} style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        <View style={styles.column}>
          <Rise i={0} style={styles.header}>
            <Text style={styles.title}>ร่างกายคุณกำลังฟื้นตัว</Text>
            <Text style={styles.subtitle}>ทุกวันที่ไม่สูบ ปอด หัวใจ และกระเป๋าเงินของคุณดีขึ้นทีละนิด</Text>
          </Rise>

          {/* Money saved: the lead card, the number sits inside the breathing rings */}
          <Rise i={1} style={styles.lead}>
            {/* The light end stays off-card so white body text keeps 4.5:1 */}
        <LinearGradient colors={[NB.primaryDeep, NB.primary, NB.primarySoft]} locations={[0, 0.5, 1]} start={{ x: 0, y: 0 }} end={{ x: 1.6, y: 1.6 }} style={StyleSheet.absoluteFill} />
            <BreathRing size={240} color={NB.onPrimary} style={styles.ring} />
            <Text style={styles.moneyLabel}>ประหยัดเงินได้ทั้งหมด</Text>
            <Text style={styles.moneyValue} numberOfLines={1} adjustsFontSizeToFit>{moneySaved.toFixed(2)}</Text>
            <Text style={styles.moneyUnit}>บาท</Text>
          </Rise>

          <Rise i={2} style={styles.equivCard}>
            <Equiv icon="coffee" color={NB.amber} value={coffeesEquiv} label="แก้วกาแฟ" />
            <View style={styles.equivDivider} />
            <Equiv icon="film" color={NB.sky} value={movieTicketsEquiv} label="ตั๋วหนัง" />
            <View style={styles.equivDivider} />
            <Equiv icon="minus-circle" color={NB.primary} value={totalAvoided} label={user?.smokingType === "POD" ? "พัฟที่ลดได้" : "มวนที่ลดได้"} />
          </Rise>

          {/* Health Recovery Timeline */}
          <Rise i={3}>
            <SectionHeader
              title="ไทม์ไลน์การฟื้นฟู"
              note="ร่างกายเริ่มซ่อมแซมตัวเองตั้งแต่ชั่วโมงแรก"
              right={<Text style={styles.timelineCount}>{done}/{milestones.length}</Text>}
              style={styles.sectionHead}
            />
          </Rise>
          <Rise i={4} style={styles.timelineCard}>
            {milestones.map((milestone, i) => (
              <View key={i} style={styles.milestoneRow}>
                <View style={styles.lineColumn}>
                  <View style={[styles.dot, milestone.achieved ? styles.dotAchieved : styles.dotLocked]}>
                    <Feather
                      name={milestone.achieved ? "check" : (milestone.icon as keyof typeof Feather.glyphMap)}
                      size={milestone.achieved ? 16 : 14}
                      color={milestone.achieved ? NB.onPrimary : NB.textMute}
                    />
                  </View>
                  {i < milestones.length - 1 && <View style={[styles.line, milestone.achieved ? styles.lineAchieved : styles.lineLocked]} />}
                </View>

                <View style={styles.milestoneBody}>
                  <Text style={[styles.milestoneTitle, !milestone.achieved && styles.milestoneTitleLocked]}>{milestone.title}</Text>
                  <Text style={styles.milestoneDesc}>{milestone.description}</Text>
                  {milestone.achieved ? (
                    <View style={styles.doneChip}>
                      <Feather name="check-circle" size={13} color={NB.primary} />
                      <Text style={styles.doneChipText}>ผ่านแล้ว</Text>
                    </View>
                  ) : null}
                </View>
              </View>
            ))}
          </Rise>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Equiv({ icon, color, value, label }: { icon: keyof typeof Feather.glyphMap; color: string; value: number; label: string }) {
  return (
    <View style={styles.equivItem}>
      <Feather name={icon} size={20} color={color} />
      <Text style={styles.equivValue}>{value.toLocaleString()}</Text>
      <Text style={styles.equivLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: NB.bg, overflow: "hidden" },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 24, paddingBottom: 140, alignItems: "center" },
  column: { width: "100%", maxWidth: 560 },
  header: { paddingTop: 28, marginBottom: 22 },
  title: { fontFamily: NB.font, fontSize: 32, lineHeight: 42, fontWeight: "800", color: NB.text },
  subtitle: { fontFamily: NB.body, fontSize: 16, lineHeight: 25, color: NB.textDim, marginTop: 6 },

  lead: {
    paddingVertical: 40,
    paddingHorizontal: 20,
    borderRadius: NB.r.xl,
    alignItems: "center",
    overflow: "hidden",
    ...NB.shadow.lg,
    shadowColor: NB.primary,
    shadowOpacity: 0.32,
  },
  ring: { position: "absolute", top: 10, alignSelf: "center", opacity: 0.35 },
  moneyLabel: { fontFamily: NB.font, fontSize: 16, color: NB.onPrimary, fontWeight: "600" },
  moneyValue: { fontFamily: NB.font, fontSize: 64, lineHeight: 78, fontWeight: "800", color: NB.onPrimary, marginTop: 4 },
  moneyUnit: { fontFamily: NB.font, fontSize: 16, color: NB.onPrimary, fontWeight: "600" },

  equivCard: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 16,
    paddingVertical: 18,
    paddingHorizontal: 8,
    borderRadius: NB.r.lg,
    backgroundColor: NB.surface,
    ...NB.shadow.md,
  },
  equivItem: { flex: 1, alignItems: "center", gap: 4 },
  equivDivider: { width: 1, alignSelf: "stretch", backgroundColor: NB.line },
  equivValue: { fontFamily: NB.font, fontSize: 24, lineHeight: 32, fontWeight: "800", color: NB.text },
  equivLabel: { fontFamily: NB.body, fontSize: 14, color: NB.textDim, textAlign: "center" },

  sectionHead: { marginTop: 36 },
  timelineCount: { fontFamily: NB.font, fontSize: 18, fontWeight: "800", color: NB.primary, paddingBottom: 4 },
  timelineCard: { backgroundColor: NB.surface, borderRadius: NB.r.lg, paddingVertical: 20, paddingHorizontal: 18, ...NB.shadow.md },
  milestoneRow: { flexDirection: "row" },
  lineColumn: { width: 36, alignItems: "center" },
  dot: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  dotAchieved: { backgroundColor: NB.primary, ...NB.shadow.sm, shadowColor: NB.primary, shadowOpacity: 0.3 },
  dotLocked: { backgroundColor: NB.surfaceHi },
  line: { width: 2, flex: 1, marginVertical: 4, borderRadius: 1 },
  lineAchieved: { backgroundColor: NB.primaryLine },
  lineLocked: { backgroundColor: NB.line },
  milestoneBody: { flex: 1, marginLeft: 14, paddingTop: 6, paddingBottom: 22 },
  milestoneTitle: { fontFamily: NB.font, fontSize: 17, lineHeight: 25, fontWeight: "700", color: NB.text },
  milestoneTitleLocked: { color: NB.textDim },
  milestoneDesc: { fontFamily: NB.body, fontSize: 15, color: NB.textDim, marginTop: 4, lineHeight: 23 },
  doneChip: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", marginTop: 8, paddingHorizontal: 10, paddingVertical: 4, borderRadius: NB.r.pill, backgroundColor: NB.primaryDim },
  doneChipText: { fontFamily: NB.font, fontSize: 13, fontWeight: "700", color: NB.primary },
});
