import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useGamification } from '@/contexts/GamificationContext';
import CircularProgress from '@/components/CircularProgress';
import { NB } from "@/constants/theme";

export default function WeeklyQuests() {
  const { 
    weeklyMissions, 
    thisWeekCigs, 
    weeklyGoalCigs,
    cravingDays,
    knowledgeDays,
    loggedDays,
    claimWeeklyMission 
  } = useGamification();

  const hasGoal = weeklyGoalCigs !== null;
  const reductionMet = hasGoal && thisWeekCigs <= (weeklyGoalCigs as number);
  const reductionClaimed = weeklyMissions.reduction;

  const renderQuestItem = (
    title: string, 
    desc: string, 
    xp: number, 
    isMet: boolean, 
    isClaimed: boolean, 
    onClaim: () => void,
    progressText: string,
    progressPercent: number
  ) => (
    <View style={styles.missionCard}>
      <View style={styles.missionInfo}>
        <Text style={styles.missionName}>{title}</Text>
        <Text style={styles.missionDesc}>{desc}</Text>
        <View style={styles.rewardRow}>
          <Text style={styles.missionReward}>+{xp} XP</Text>
          <Text style={styles.progressTextInline}>{progressText}</Text>
        </View>
      </View>
      
      {isClaimed ? (
        <Feather name="check-circle" size={28} color={NB.primary} />
      ) : isMet ? (
        <Pressable style={styles.claimButton} onPress={onClaim}>
          <Text style={styles.claimButtonText}>รับรางวัล</Text>
        </Pressable>
      ) : (
        <CircularProgress size={28} strokeWidth={3} progress={progressPercent} color={NB.primary} unfilledColor={NB.line} />
      )}
    </View>
  );

  return (
    <View style={styles.container}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>ภารกิจประจำสัปดาห์</Text>
      </View>

      {renderQuestItem(
        "นักสู้ผู้มุ่งมั่น",
        hasGoal ? `ลดสูบให้เหลือไม่เกิน ${weeklyGoalCigs} มวน` : "กำลังรวบรวมข้อมูลสัปดาห์ก่อน",
        1000,
        reductionMet,
        reductionClaimed,
        () => claimWeeklyMission('reduction'),
        hasGoal ? `${thisWeekCigs} / ${weeklyGoalCigs} มวน` : `0 / 0 มวน`,
        hasGoal ? Math.min(1, thisWeekCigs / Math.max(1, weeklyGoalCigs as number)) : 0
      )}

      {renderQuestItem(
        "ยอดมนุษย์ใจแข็ง",
        "เอาชนะความอยากสูบด้วย SOS (5 ครั้ง/สัปดาห์)",
        300,
        cravingDays >= 5, 
        weeklyMissions.craving,
        () => claimWeeklyMission('craving'),
        `${Math.min(5, cravingDays)} / 5 วัน`,
        Math.min(1, cravingDays / 5)
      )}

      {renderQuestItem(
        "นักเรียนรู้ตัวยง",
        "ทำภารกิจรายวัน อ่านบทความ/แบบทดสอบ (5 วัน)",
        400,
        knowledgeDays >= 5, 
        weeklyMissions.knowledge,
        () => claimWeeklyMission('knowledge'),
        `${Math.min(5, knowledgeDays)} / 5 วัน`,
        Math.min(1, knowledgeDays / 5)
      )}

      {renderQuestItem(
        "ความสม่ำเสมอคือพลัง",
        "บันทึกพฤติกรรมประจำวัน ครบ 7 วัน",
        500,
        loggedDays >= 7, 
        weeklyMissions.consistency,
        () => claimWeeklyMission('consistency'),
        `${Math.min(7, loggedDays)} / 7 วัน`,
        Math.min(1, loggedDays / 7)
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginTop: 8,
    marginBottom: 0,
  },
  sectionHeader: {
    marginBottom: 16,
  },
  sectionTitle: {
    fontFamily: NB.font,
    fontSize: 24,
    fontWeight: '800',
    color: NB.text,
  },
  missionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: NB.surface,
    padding: 18,
    borderRadius: NB.r.md,
    marginBottom: 12, ...NB.shadow.md },
  missionInfo: {
    flex: 1,
    paddingRight: 16,
  },
  missionName: { fontFamily: NB.font,
    fontSize: 16,
    fontWeight: '600',
    color: NB.text,
    marginBottom: 4,
  },
  missionDesc: { fontFamily: NB.body,
    fontSize: 13,
    color: NB.textMute,
    marginBottom: 6,
  },
  missionReward: { fontFamily: NB.font,
    fontSize: 13,
    fontWeight: '700',
    color: NB.amber,
  },
  rewardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  progressTextInline: { fontFamily: NB.font,
    fontSize: 14,
    color: NB.textMute,
    fontWeight: '600',
  },
  claimButton: {
    backgroundColor: NB.primary,
    paddingHorizontal: 18,
    minHeight: 48,
    justifyContent: 'center',
    borderRadius: NB.r.pill,
  },
  claimButtonText: { fontFamily: NB.font,
    color: NB.onPrimary,
    fontWeight: '700',
    fontSize: 14,
  },
});
