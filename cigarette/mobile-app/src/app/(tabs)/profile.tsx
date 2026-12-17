import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  ScrollView,
  SafeAreaView,
  ActivityIndicator,
  Platform,
  Modal,
  Linking,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useAuth } from "@/contexts/AuthContext";
import { useAlert } from "@/contexts/AlertContext";
import { useGamification } from "@/contexts/GamificationContext";
import { useAppSounds } from "@/hooks/useAppSounds";
import { api } from "@/lib/api";
import { useDailyLog } from "@/hooks/useDailyLog";
import { calculateStreak } from "@/utils/calculations";
import type { APIResponse, UserProfile } from "@/types";
import QRCode from "react-native-qrcode-svg";
import LineSettings from "@/components/LineSettings";
import { NB } from "@/constants/theme";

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


export default function ProfileScreen() {
  const { user, logout, refreshProfile } = useAuth();
  const { showAlert, showConfirm } = useAlert();
  const { recentLogs } = useDailyLog();
  const router = useRouter();

  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [cigarettesPerDay, setCigarettesPerDay] = useState(
    user?.cigarettesPerDay?.toString() ?? ""
  );
  const [pricePerPack, setPricePerPack] = useState(
    user?.pricePerPack?.toString() ?? ""
  );
  const [emergencyContact, setEmergencyContact] = useState(user?.emergencyContact ?? "");

  const { currentStreak, longestStreak } = calculateStreak(recentLogs);

  const { level } = useGamification();
  const [badges, setBadges] = useState<Badge[]>([]);
  const [earned, setEarned] = useState<UserBadge[]>([]);
  const [loadingBadges, setLoadingBadges] = useState(true);
  const [selectedBadge, setSelectedBadge] = useState<Badge | null>(null);
  const { playClick, playNav } = useAppSounds();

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
      setLoadingBadges(false);
    }
  }, []);

  React.useEffect(() => {
    fetchBadges();
  }, [fetchBadges]);

  const earnedIds = new Set(earned.map((e) => e.badgeId));
  const earnedCount = earned.length;
  const totalCount = badges.length;


  const handleSave = useCallback(async () => {
    setSaving(true);
    try {
      await api.updateProfile({
        cigarettesPerDay: cigarettesPerDay ? parseInt(cigarettesPerDay, 10) : undefined,
        pricePerPack: pricePerPack ? parseFloat(pricePerPack) : undefined,
        emergencyContact: emergencyContact.trim() || null,
      });
      await refreshProfile();
      setEditing(false);
    } catch (err) {
      showAlert({ title: "ข้อผิดพลาด", message: (err as Error).message || "บันทึกโปรไฟล์ล้มเหลว", type: "error" });
    } finally {
      setSaving(false);
    }
  }, [cigarettesPerDay, pricePerPack, emergencyContact, refreshProfile]);

  const handleLogout = async () => {
    const isConfirmed = await showConfirm({
      title: "ออกจากระบบ",
      message: "คุณแน่ใจหรือไม่ว่าต้องการออกจากระบบ?",
      confirmText: "ออกจากระบบ",
      isDanger: true
    });
    if (isConfirmed) {
      await logout();
      router.replace('/(auth)/login');
    }
  };

  const memberSince = user?.createdAt
    ? new Date(user.createdAt).toLocaleDateString("en-US", {
        month: "long",
        year: "numeric",
      })
    : "";

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView showsVerticalScrollIndicator={false} showsHorizontalScrollIndicator={false}
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        
      >
        <View pointerEvents="none" style={styles.glow} />
        <View style={styles.header}>
          <Text style={styles.title}>โปรไฟล์</Text>
        </View>

        {/* User card */}
        <View style={styles.userCard}>
          <View style={styles.avatarRing}>
            <View style={styles.avatar}>
              <Feather name="wind" size={30} color={NB.primary} />
            </View>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.userEmail}>{user?.role === "SMOKER" ? "รหัสประจำตัวผู้สูบ" : "รหัสประจำตัว"}</Text>
            <Text style={styles.userName}>{user?.displayId}</Text>
            <Text style={styles.memberSince}>เป็นสมาชิกตั้งแต่ {memberSince}</Text>
          </View>
        </View>

        {user?.role === "SMOKER" && (
          <>
            {/* Stats */}
            <View style={styles.statsCard}>
              <View style={styles.statRow}>
                <View style={styles.statItem}>
                  <Text style={styles.statValue}>{currentStreak}</Text>
                  <Text style={styles.statLabel}>วันที่ต่อเนื่อง</Text>
                </View>
                <View style={styles.statDivider} />
                <View style={styles.statItem}>
                  <Text style={styles.statValue}>{longestStreak}</Text>
                  <Text style={styles.statLabel}>ต่อเนื่องนานที่สุด</Text>
                </View>
                <View style={styles.statDivider} />
                <View style={styles.statItem}>
                  <Text style={styles.statValue}>{recentLogs.length}</Text>
                  <Text style={styles.statLabel}>วันที่บันทึกทั้งหมด</Text>
                </View>
              </View>
            </View>

            {/* Badges Section */}
            <Pressable 
              style={[styles.settingsCard, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }]}
              onPress={() => { playClick(); router.push('/badges'); }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: NB.amberDim, justifyContent: 'center', alignItems: 'center' }}>
                  <Feather name="award" size={20} color={NB.amber} />
                </View>
                <View>
                  <Text style={{ fontSize: 16, fontWeight: '700', color: NB.text }}>เหรียญตราและภารกิจ</Text>
                  <Text style={{ fontSize: 14, color: NB.textMute, marginTop: 2 }}>ดูความสำเร็จและภารกิจของคุณ</Text>
                </View>
              </View>
              <Feather name="chevron-right" size={20} color={NB.textMute} />
            </Pressable>
          </>
        )}

        {user?.role === "SMOKER" && (
          <View style={styles.settingsCard}>
            <Text style={styles.settingsTitle}>การตั้งค่าการสูบบุหรี่</Text>
            <View style={styles.settingRow}>
              <Text style={styles.settingLabel}>จำนวนบุหรี่/วัน (พื้นฐาน)</Text>
              {editing ? (
                <TextInput
                  style={styles.settingInput}
                  value={cigarettesPerDay}
                  onChangeText={setCigarettesPerDay}
                  keyboardType="numeric"
                  accessibilityLabel="Cigarettes per day"
                />
              ) : (
                <Text style={styles.settingValue}>{user?.cigarettesPerDay ?? "–"}</Text>
              )}
            </View>
            <View style={styles.settingRow}>
              <Text style={styles.settingLabel}>ราคา/ซอง (บาท)</Text>
              {editing ? (
                <TextInput
                  style={styles.settingInput}
                  value={pricePerPack}
                  onChangeText={setPricePerPack}
                  keyboardType="decimal-pad"
                  accessibilityLabel="Price per pack"
                />
              ) : (
                <Text style={styles.settingValue}>
                  {user?.pricePerPack ? `${user.pricePerPack} บาท` : "–"}
                </Text>
              )}
            </View>
          </View>
        )}

        {/* Emergency Contact setting */}
        {user?.role === "SMOKER" && (
          <View style={styles.settingsCard}>
            <Text style={styles.settingsTitle}>ติดต่อฉุกเฉิน</Text>
            <View style={styles.settingRow}>
              <Text style={styles.settingLabel}>เบอร์คนสนิท</Text>
              {editing ? (
                <TextInput
                  style={styles.settingInput}
                  value={emergencyContact}
                  onChangeText={setEmergencyContact}
                  keyboardType="phone-pad"
                  placeholder="เช่น 0812345678"
                  accessibilityLabel="Emergency contact"
                />
              ) : (
                <Text style={styles.settingValue}>
                  {user?.emergencyContact || "ไม่ได้ตั้งค่า"}
                </Text>
              )}
            </View>
          </View>
        )}

        {/* QR Code Section */}
        <View style={[styles.settingsCard, user?.role === "EXPLORER" && { display: "none" }]}>
          <Text style={styles.settingsTitle}>สแกนเพื่อติดตาม</Text>
          <Text style={{ fontSize: 13, color: NB.textMute, marginBottom: 16, textAlign: 'center' }}>
            {user?.role === "FAMILY" 
              ? "ให้ผู้สูบสแกน QR Code นี้เพื่อเพิ่มคุณเป็นผู้ติดตาม"
              : "ให้ผู้ติดตามสแกน QR Code นี้เพื่อเพิ่มคุณ"}
          </Text>
          <View style={{ alignItems: 'center', backgroundColor: NB.text, padding: 16, borderRadius: NB.r.md }}>
            <QRCode 
              value={`${typeof window !== "undefined" && window.location?.origin?.startsWith("http") ? window.location.origin : process.env.EXPO_PUBLIC_APP_URL || "https://app-ciga-next9.vercel.app"}/?target=${user?.displayId}`}
              size={150}
            />
          </View>
        </View>

        {user?.role !== "EXPLORER" && <LineSettings />}

        {/* LINE OA Contact */}
        <Pressable
          style={styles.lineOaButton}
          onPress={() => {
            playClick();
            Linking.openURL('https://lin.ee/xwrSHNg');
          }}
        >
          <View style={styles.lineIconCircle}>
            <Feather name="message-circle" size={20} color={NB.text} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.lineOaText}>คุยกับเจ้าหน้าที่ช่วยเหลือ</Text>
            <Text style={styles.lineOaSubText}>ผ่าน LINE Official Account</Text>
          </View>
          <Feather name="external-link" size={16} color="#06C755" />
        </Pressable>

        {/* Action buttons */}
        {editing ? (
          <View style={styles.editActions}>
            <Pressable
              style={[styles.actionButton, styles.saveButton]}
              onPress={() => { playClick(); handleSave(); }}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={styles.saveButtonText}>บันทึกการเปลี่ยนแปลง</Text>
              )}
            </Pressable>
            <Pressable
              style={[styles.actionButton, styles.cancelButton]}
              onPress={() => {
                playClick();
                setEditing(false);
                setCigarettesPerDay(user?.cigarettesPerDay?.toString() ?? "");
                setPricePerPack(user?.pricePerPack?.toString() ?? "");
                setEmergencyContact(user?.emergencyContact ?? "");
              }}
            >
              <Text style={styles.cancelButtonText}>ยกเลิก</Text>
            </Pressable>
          </View>
        ) : (
          <Pressable
            style={[styles.actionButton, styles.editButton, { flexDirection: "row", justifyContent: "center", gap: 8 }]}
            onPress={() => {
              playClick();
              setCigarettesPerDay(user?.cigarettesPerDay?.toString() ?? "");
              setPricePerPack(user?.pricePerPack?.toString() ?? "");
              setEmergencyContact(user?.emergencyContact ?? "");
              setEditing(true);
            }}
          >
            <Feather name="edit-2" size={16} color={NB.primary} />
            <Text style={styles.editButtonText}>แก้ไขโปรไฟล์</Text>
          </Pressable>
        )}

        <Pressable style={[styles.actionButton, styles.logoutButton]} onPress={() => { playClick(); handleLogout(); }}>
          <Text style={styles.logoutButtonText}>ออกจากระบบ</Text>
        </Pressable>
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
                color={NB.primary} 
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
  scroll: { flex: 1 },
  scrollContent: { padding: 24, paddingBottom: 40 },
  glow: { position: "absolute", top: -160, left: -120, width: 380, height: 380, borderRadius: 190, backgroundColor: NB.primaryDim, opacity: 0.45 },
  header: { marginBottom: 20, marginTop: 8 },
  title: { fontSize: 36, fontWeight: "800", color: NB.text, letterSpacing: -0.5 },

  userCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 18,
    padding: 22,
    borderRadius: NB.r.xl,
    backgroundColor: NB.surface,
    borderWidth: 1,
    borderColor: NB.line,
    marginBottom: 16,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: NB.surfaceHi,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarRing: { width: 84, height: 84, borderRadius: 42, borderWidth: 1, borderColor: NB.primaryLine, backgroundColor: NB.primaryDim, alignItems: "center", justifyContent: "center" },
  userName: { fontSize: 34, fontWeight: "800", color: NB.primary, letterSpacing: 2 },
  userEmail: { fontSize: 14, color: NB.textDim },
  memberSince: { fontSize: 13, color: NB.textMute, marginTop: 2 },
  editContainer: { width: "100%", marginTop: 8 },

  statsCard: {
    padding: 20,
    borderRadius: NB.r.xl,
    backgroundColor: NB.surface,
    borderWidth: 1,
    borderColor: NB.line,
    marginBottom: 16,
  },
  statRow: { flexDirection: "row", alignItems: "center" },
  statItem: { flex: 1, alignItems: "center" },
  statValue: { fontSize: 34, fontWeight: "800", color: NB.amber },
  statLabel: { fontSize: 13, color: NB.textDim, marginTop: 2, textAlign: "center" },
  statDivider: { width: 1, height: 40, backgroundColor: NB.line },

  settingsCard: {
    padding: 20,
    borderRadius: NB.r.xl,
    backgroundColor: NB.surface,
    borderWidth: 1,
    borderColor: NB.line,
    marginBottom: 16,
  },
  settingsTitle: { fontSize: 20, fontWeight: "800", color: NB.text, marginBottom: 12 },
  settingRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 8,
  },
  settingLabel: { fontSize: 15, color: NB.textDim, flex: 1, paddingRight: 12 },
  settingValue: { fontSize: 16, fontWeight: "700", color: NB.text },
  settingInput: {
    borderRadius: 10,
    backgroundColor: NB.bg,
    borderWidth: 1,
    borderColor: NB.line,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 48,
    fontSize: 16,
    color: NB.text,
    width: 120,
    textAlign: "right",
  },

  input: {
    borderRadius: 14,
    backgroundColor: NB.bg,
    borderWidth: 1,
    borderColor: NB.line,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 15,
    color: NB.text,
  },

  editActions: { flexDirection: "row", gap: 12, marginBottom: 12 },
  actionButton: { minHeight: 52, justifyContent: "center", borderRadius: NB.r.pill, alignItems: "center" },
  editButton: { backgroundColor: "rgba(94,224,193,0.15)", borderWidth: 1, borderColor: "rgba(94,224,193,0.3)" },
  editButtonText: { fontSize: 16, fontWeight: "700", color: NB.primary },
  saveButton: { flex: 1, backgroundColor: NB.primary },
  saveButtonText: { fontSize: 16, fontWeight: "800", color: NB.onPrimary },
  cancelButton: { flex: 1, backgroundColor: NB.bg },
  cancelButtonText: { fontSize: 16, fontWeight: "700", color: NB.textDim },
  logoutButton: {
    backgroundColor: "rgba(255,122,107,0.1)",
    borderWidth: 1,
    borderColor: "rgba(255,122,107,0.25)",
    marginTop: 4,
  },

  logoutButtonText: { fontSize: 16, fontWeight: "700", color: NB.danger },

  progressBar: {
    height: 6,
    borderRadius: 3,
    backgroundColor: NB.bg,
    marginBottom: 20,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 3,
    backgroundColor: NB.primaryDim,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  badgeCard: {
    width: "47%",
    padding: 16,
    borderRadius: 18,
    backgroundColor: NB.surface,
    borderWidth: 1,
    borderColor: NB.line,
    alignItems: "center",
    gap: 6,
  },
  badgeCardEarned: {
    backgroundColor: "rgba(143,211,255,0.08)",
    borderColor: "rgba(143,211,255,0.2)",
  },
  badgeIcon: { alignItems: "center", justifyContent: "center" },
  badgeIconLocked: { opacity: 0.3 },
  badgeName: { fontSize: 14, fontWeight: "700", color: NB.text, textAlign: "center" },
  badgeNameLocked: { color: NB.textDim },
  
  modalOverlay: {
    flex: 1,
    backgroundColor: NB.scrim,
    justifyContent: "center",
    alignItems: "center",
    padding: 32,
  },
  modalCard: {
    width: "100%",
    borderRadius: 24,
    backgroundColor: NB.surface,
    padding: 28,
    alignItems: "center",
    borderWidth: 1,
    borderColor: NB.line,
  },
  modalIcon: { marginBottom: 12 },
  modalName: { fontSize: 22, fontWeight: "800", color: NB.text, marginBottom: 8 },
  modalDesc: { fontSize: 16, color: NB.textDim, textAlign: "center", lineHeight: 24 },
  modalDivider: { height: 1, backgroundColor: "rgba(244,238,226,0.06)", width: "100%", marginVertical: 16 },
  modalCriteria: { fontSize: 13, color: NB.primary, fontWeight: "600" },
  modalCategory: { fontSize: 13, color: NB.textMute, marginTop: 4 },
  modalClose: { marginTop: 20, minHeight: 48, justifyContent: "center", paddingHorizontal: 32, borderRadius: NB.r.pill, backgroundColor: "rgba(244,238,226,0.06)" },
  modalCloseText: { fontSize: 16, fontWeight: "600", color: NB.text },
  lineOaButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 18,
    borderRadius: 20,
    backgroundColor: "rgba(6, 199, 85, 0.08)",
    borderWidth: 1,
    borderColor: "rgba(6, 199, 85, 0.2)",
    marginBottom: 20,
  },
  lineIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#06C755",
    justifyContent: "center",
    alignItems: "center",
  },
  lineOaText: {
    fontSize: 16,
    fontWeight: "700",
    color: NB.text,
  },
  lineOaSubText: {
    fontSize: 14,
    color: NB.textMute,
    marginTop: 2,
  },
});
