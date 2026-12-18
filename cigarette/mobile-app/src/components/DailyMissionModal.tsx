import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  Pressable,
  ScrollView,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { NB } from '@/constants/theme';
import { AdaptiveMission } from '@/utils/AdaptiveMissionEngine';
import { useGamification } from '@/contexts/GamificationContext';
import { useAppSounds } from '@/hooks/useAppSounds';

interface DailyMissionModalProps {
  visible: boolean;
  mission: AdaptiveMission | null;
  onClose: () => void;
  onCompleteMission: (missionId: string, feedbackNote?: string) => Promise<void>;
  onFailMission: (missionId: string) => Promise<void>;
  onSubmitMicroSurvey: (answers: Record<string, any>) => Promise<void>;
}

export default function DailyMissionModal({
  visible,
  mission,
  onClose,
  onCompleteMission,
  onFailMission,
  onSubmitMicroSurvey,
}: DailyMissionModalProps) {
  const { addXP } = useGamification();
  const { playClick, playXP } = useAppSounds();
  const [loading, setLoading] = useState(false);
  const [surveyAnswers, setSurveyAnswers] = useState<Record<string, any>>({});
  const [showDetails, setShowDetails] = useState(false);

  if (!mission) return null;

  const isSurvey = mission.type === 'micro_survey';
  const isCompleted = mission.status === 'completed';
  const isFailed = mission.status === 'failed';
  const tone = isCompleted ? NB.primary : isFailed ? NB.amber : isSurvey ? NB.sky : NB.primary;

  const handleSuccess = async () => {
    playClick();
    setLoading(true);
    try {
      await onCompleteMission(mission.id);
      playXP();
      addXP(mission.xpReward, `ทำภารกิจรายวันสำเร็จ: ${mission.title}`);
      onClose();
    } catch (e) {
      // Handled
    } finally {
      setLoading(false);
    }
  };

  const handleFail = async () => {
    playClick();
    setLoading(true);
    try {
      await onFailMission(mission.id);
      onClose();
    } catch (e) {
      // Handled
    } finally {
      setLoading(false);
    }
  };

  const handleSurveySubmit = async () => {
    playClick();
    if (mission.surveyQuestions) {
      const allAnswered = mission.surveyQuestions.every(
        (q) => surveyAnswers[q.id] !== undefined
      );
      if (!allAnswered) {
        alert('กรุณาตอบคำถามให้ครบทุกข้อเพื่อคำนวณภารกิจใหม่');
        return;
      }
    }

    setLoading(true);
    try {
      await onSubmitMicroSurvey(surveyAnswers);
      playXP();
      addXP(mission.xpReward, 'อัปเดตสภาวะปัจจุบันสำเร็จ');
      onClose();
    } catch (e) {
      // Handled
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalCard}>
          {/* Header Banner */}
          <View style={styles.modalHeader}>
            <View style={[styles.headerIcon, { backgroundColor: tone }]}>
              <Feather name={isSurvey ? 'edit-3' : isCompleted ? 'check' : 'target'} size={22} color={NB.onPrimary} />
            </View>
            <View style={{ flex: 1 }}>
              <View style={styles.trackBadge}>
                <Text style={styles.trackBadgeText}>{mission.trackName}</Text>
              </View>
              <Text style={styles.modalHeaderTitle} accessibilityRole="header">
                {isSurvey ? 'อัปเดตสภาวะปัจจุบัน' : 'ภารกิจวันนี้'}
              </Text>
            </View>

            <Pressable
              style={styles.closeButton}
              accessibilityRole="button"
              accessibilityLabel="ปิด"
              onPress={() => {
                playClick();
                onClose();
              }}
            >
              <Feather name="x" size={20} color={NB.text} />
            </Pressable>
          </View>

          {/* Scrollable Content */}
          <ScrollView
            style={styles.modalBody}
            contentContainerStyle={{ paddingBottom: 24 }}
            showsVerticalScrollIndicator={false}
          >
            {/* Primary Action Directive - Big & Simple */}
            {!isSurvey ? (
              <View style={styles.mainDirectiveCard}>
                <View style={styles.timeBadge}>
                  <Feather name="clock" size={14} color={NB.primary} style={{ marginRight: 5 }} />
                  <Text style={styles.timeBadgeText}>{mission.timeWindow}</Text>
                </View>
                
                <Text style={styles.mainHeadlineText}>{mission.headline || mission.title}</Text>
                {Boolean(mission.subDirective) && (
                  <Text style={styles.subDirectiveText}>{mission.subDirective}</Text>
                )}
              </View>
            ) : (
              <View style={styles.surveyContainer}>
                <Text style={styles.surveyIntroText}>
                  ตอบคำถามสั้นๆ เพื่อให้ระบบคำนวณภารกิจที่ตรงกับสภาพจริงของคุณที่สุด
                </Text>
                {mission.surveyQuestions?.map((q, qIndex) => (
                  <View key={q.id} style={styles.surveyQuestionBox}>
                    <Text style={styles.surveyQuestionText}>
                      {qIndex + 1}. {q.question}
                    </Text>
                    <View style={styles.surveyOptionsGrid}>
                      {q.options.map((opt) => {
                        const isSelected = surveyAnswers[q.id] === opt.value;
                        return (
                          <Pressable
                            key={opt.value}
                            accessibilityRole="radio"
                            accessibilityState={{ checked: isSelected }}
                            style={[
                              styles.surveyOptionBtn,
                              isSelected && styles.surveyOptionBtnSelected,
                            ]}
                            onPress={() => {
                              playClick();
                              setSurveyAnswers((prev) => ({
                                ...prev,
                                [q.id]: opt.value,
                              }));
                            }}
                          >
                            <View
                              style={[
                                styles.radioCircle,
                                isSelected && styles.radioCircleSelected,
                              ]}
                            />
                            <Text
                              style={[
                                styles.surveyOptionText,
                                isSelected && styles.surveyOptionTextSelected,
                              ]}
                            >
                              {opt.text}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                ))}
              </View>
            )}

            {/* Expandable Details Toggle Link */}
            {!isSurvey && (
              <Pressable
                style={styles.toggleDetailsBtn}
                accessibilityRole="button"
                accessibilityState={{ expanded: showDetails }}
                onPress={() => {
                  playClick();
                  setShowDetails(prev => !prev);
                }}
              >
                <Feather 
                  name={showDetails ? "chevron-up" : "chevron-down"} 
                  size={16} 
                  color={NB.primary} 
                  style={{ marginRight: 6 }} 
                />
                <Text style={styles.toggleDetailsText}>
                  {showDetails ? "ซ่อนรายละเอียด" : "ดูเหตุผลและรายละเอียดเพิ่มเติม"}
                </Text>
              </Pressable>
            )}

            {/* Expanded Details Section */}
            {!isSurvey && showDetails && (
              <View style={styles.expandedSection}>
                {/* Calculated Reason Card */}
                <View style={styles.reasonCard}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
                    <Feather name="cpu" size={14} color={NB.primary} style={{ marginRight: 6 }} />
                    <Text style={styles.reasonHeader}>ที่มาของการคำนวณภารกิจนี้</Text>
                  </View>
                  <Text style={styles.reasonText}>{mission.calculatedReason}</Text>
                </View>

                {/* Scientific Tip */}
                <View style={styles.tipCard}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
                    <Feather name="shield" size={14} color={NB.primary} style={{ marginRight: 6 }} />
                    <Text style={styles.tipHeader}>หลักการทางวิทยาศาสตร์</Text>
                  </View>
                  <Text style={styles.tipText}>{mission.scientificTip}</Text>
                </View>
              </View>
            )}

            {/* Reward Preview */}
            <View style={styles.rewardRow}>
              <Feather name="award" size={16} color={NB.amber} style={{ marginRight: 6 }} />
              <Text style={styles.rewardText}>
                รางวัลภารกิจ: +{mission.xpReward} XP
              </Text>
            </View>

            {/* Action Buttons */}
            {isSurvey ? (
              <Pressable
                style={({ pressed }) => [styles.actionBtn, styles.completeBtn, pressed && styles.pressed]}
                accessibilityRole="button"
                onPress={handleSurveySubmit}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color={NB.onPrimary} />
                ) : (
                  <Text style={styles.completeBtnText}>บันทึกและคำนวณภารกิจใหม่</Text>
                )}
              </Pressable>
            ) : isCompleted ? (
              <View style={styles.completedAlert}>
                <Feather name="check-circle" size={18} color={NB.primary} style={{ marginRight: 8 }} />
                <Text style={styles.completedAlertText}>
                  คุณทำภารกิจนี้สำเร็จแล้วในวันนี้
                </Text>
              </View>
            ) : (
              <View style={styles.buttonGroup}>
                <Pressable
                  style={({ pressed }) => [styles.actionBtn, styles.completeBtn, pressed && styles.pressed]}
                  accessibilityRole="button"
                  onPress={handleSuccess}
                  disabled={loading}
                >
                  {loading ? (
                    <ActivityIndicator color={NB.onPrimary} />
                  ) : (
                    <Text style={styles.completeBtnText}>สำเร็จแล้ว</Text>
                  )}
                </Pressable>

                <Pressable
                  style={({ pressed }) => [styles.actionBtn, styles.failBtn, pressed && styles.pressed]}
                  accessibilityRole="button"
                  onPress={handleFail}
                  disabled={loading}
                >
                  {loading ? (
                    <ActivityIndicator color={NB.danger} />
                  ) : (
                    <Text style={styles.failBtnText}>ยังทำไม่สำเร็จ</Text>
                  )}
                </Pressable>
              </View>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const B = NB.body;
const styles = StyleSheet.create({
  modalOverlay: { flex: 1, backgroundColor: NB.scrim, justifyContent: 'center', alignItems: 'center', padding: 20 },
  modalCard: { backgroundColor: NB.surface, borderRadius: NB.r.xl, width: '100%', maxWidth: 460, maxHeight: '88%', overflow: 'hidden', ...NB.shadow.lg },
  modalHeader: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 22, paddingTop: 22, paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: NB.line },
  headerIcon: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', ...NB.shadow.sm },
  trackBadge: { alignSelf: 'flex-start', backgroundColor: NB.primaryDim, paddingHorizontal: 10, paddingVertical: 2, borderRadius: NB.r.pill, marginBottom: 4 },
  trackBadgeText: { fontFamily: B, fontSize: 14, lineHeight: 21, fontWeight: '700', color: NB.primary },
  modalHeaderTitle: { fontFamily: NB.font, fontSize: 22, lineHeight: 30, fontWeight: '800', color: NB.text },
  closeButton: { width: 48, height: 48, borderRadius: 24, backgroundColor: NB.surfaceHi, alignItems: 'center', justifyContent: 'center' },
  modalBody: { padding: 22 },
  // Inner blocks are flat wells (no border, no shadow): cards never nest in cards.
  mainDirectiveCard: { backgroundColor: NB.bg2, padding: 20, borderRadius: NB.r.md, marginBottom: 14, alignItems: 'flex-start' },
  timeBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: NB.surface, paddingHorizontal: 12, paddingVertical: 5, borderRadius: NB.r.pill, marginBottom: 14 },
  timeBadgeText: { fontFamily: B, fontSize: 14, lineHeight: 21, fontWeight: '700', color: NB.primary },
  mainHeadlineText: { fontFamily: NB.font, fontSize: 26, fontWeight: '800', color: NB.text, lineHeight: 36, marginBottom: 8 },
  subDirectiveText: { fontFamily: B, fontSize: 16, color: NB.textDim, lineHeight: 25 },
  toggleDetailsBtn: { flexDirection: 'row', alignItems: 'center', minHeight: 48, marginBottom: 8 },
  toggleDetailsText: { fontFamily: NB.font, fontSize: 15, fontWeight: '600', color: NB.primary },
  expandedSection: { marginBottom: 14, gap: 12 },
  reasonCard: { backgroundColor: NB.bg2, padding: 16, borderRadius: NB.r.md },
  reasonHeader: { fontFamily: NB.font, fontSize: 15, fontWeight: '700', color: NB.text },
  reasonText: { fontFamily: B, fontSize: 15, color: NB.textDim, lineHeight: 22 },
  tipCard: { backgroundColor: NB.primaryDim, padding: 16, borderRadius: NB.r.md },
  tipHeader: { fontFamily: NB.font, fontSize: 15, fontWeight: '700', color: NB.primary },
  tipText: { fontFamily: B, fontSize: 15, color: NB.textDim, lineHeight: 22 },
  surveyContainer: { marginBottom: 16 },
  surveyIntroText: { fontFamily: B, fontSize: 16, color: NB.textDim, marginBottom: 16, lineHeight: 25 },
  surveyQuestionBox: { backgroundColor: NB.bg2, padding: 16, borderRadius: NB.r.md, marginBottom: 12 },
  surveyQuestionText: { fontFamily: NB.font, fontSize: 16, fontWeight: '700', color: NB.text, marginBottom: 12, lineHeight: 24 },
  surveyOptionsGrid: { gap: 8 },
  surveyOptionBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: NB.surface, minHeight: 48, paddingVertical: 10, paddingHorizontal: 14, borderRadius: NB.r.md, borderWidth: 1, borderColor: NB.line },
  surveyOptionBtnSelected: { borderColor: NB.primary, backgroundColor: NB.primaryDim },
  radioCircle: { width: 20, height: 20, borderRadius: 10, borderWidth: 1.5, borderColor: NB.textMute, marginRight: 12 },
  radioCircleSelected: { borderColor: NB.primary, borderWidth: 6 },
  surveyOptionText: { fontFamily: B, fontSize: 16, color: NB.textDim, flex: 1, lineHeight: 24 },
  surveyOptionTextSelected: { color: NB.text, fontWeight: '700' },
  rewardRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: NB.amberDim, paddingVertical: 8, paddingHorizontal: 16, borderRadius: NB.r.pill, marginBottom: 18, alignSelf: 'flex-start' },
  rewardText: { fontFamily: NB.font, fontSize: 15, fontWeight: '700', color: NB.amber },
  buttonGroup: { gap: 10 },
  actionBtn: { minHeight: 56, borderRadius: NB.r.pill, alignItems: 'center', justifyContent: 'center' },
  pressed: { transform: [{ scale: 0.96 }] },
  completeBtn: { backgroundColor: NB.primary, ...NB.shadow.md, shadowColor: NB.primary, shadowOpacity: 0.3 },
  completeBtnText: { fontFamily: NB.font, color: NB.onPrimary, fontSize: 17, fontWeight: '800' },
  failBtn: { backgroundColor: NB.surface, borderWidth: 1, borderColor: NB.lineStrong },
  failBtnText: { fontFamily: NB.font, color: NB.textDim, fontSize: 16, fontWeight: '600' },
  completedAlert: { flexDirection: 'row', alignItems: 'center', backgroundColor: NB.primaryDim, padding: 16, borderRadius: NB.r.md },
  completedAlertText: { fontFamily: NB.font, fontSize: 15, fontWeight: '700', color: NB.primary },
});
