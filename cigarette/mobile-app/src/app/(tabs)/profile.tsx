import React, { useState, useCallback, useEffect } from "react";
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
import { useLocalSearchParams, useRouter } from "expo-router";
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
import { LinearGradient } from "expo-linear-gradient";
import { SkyBackground, Rise, webData } from "@/components/Sky";

const LINE_GREEN = "#06C755"; // LINE's own brand green, kept so the LINE row is recognisable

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

  // ?focus=line (from the LINE rich menu): bring the LINE settings card into view once it has rendered.
  const { focus } = useLocalSearchParams<{ focus?: string }>();
  useEffect(() => {
    if (focus !== "line" || typeof document === "undefined") return;
    const t = setTimeout(() => document.getElementById("line-settings")?.scrollIntoView({ behavior: "smooth", block: "start" }), 600);
    return () => clearTimeout(t);
  }, [focus]);

  const memberSince = user?.createdAt
    ? new Date(user.createdAt).toLocaleDateString("en-US", {
        month: "long",
        year: "numeric",
      })
    : "";

  return (
    <SafeAreaView style={styles.safeArea}>
      <SkyBackground />
      <ScrollView showsVerticalScrollIndicator={false} showsHorizontalScrollIndicator={false}
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
      >
        <View style={styles.column}>
        <Rise i={0} style={styles.header}>
          <Text style={styles.title}>โปรไฟล์</Text>
        </Rise>

        {/* User card: the screen's one blue lead card */}
        <Rise i={1} style={styles.userCard}>
          <LinearGradient colors={[NB.primaryDeep, NB.primary, NB.primarySoft]} locations={[0, 0.5, 1]} start={{ x: 0, y: 0 }} end={{ x: 1.6, y: 1.6 }} style={StyleSheet.absoluteFill} />
          <View style={styles.leadSun} pointerEvents="none" />
          <View style={styles.avatar}>
            <Feather name="wind" size={30} color={NB.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.userEmail}>{user?.role === "SMOKER" ? "รหัสประจำตัวผู้สูบ" : "รหัสประจำตัว"}</Text>
            <Text style={styles.userName}>{user?.displayId}</Text>
            <Text style={styles.memberSince}>เป็นสมาชิกตั้งแต่ {memberSince}</Text>
          </View>
        </Rise>

        {user?.role === "SMOKER" && (
          <>
            {/* Stats */}
            <Rise i={2} style={styles.statsCard}>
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
            </Rise>

            {/* Badges Section */}
            <Rise i={3}>
              <Pressable
                style={({ pressed }) => [styles.linkCard, pressed && styles.pressed]}
                onPress={() => { playClick(); router.push('/badges'); }}
                accessibilityRole="button"
                {...webData({ nbPress: "1" })}
              >
                <View style={styles.badgeIconCircle}>
                  <Feather name="award" size={22} color={NB.onAmber} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.linkTitle}>เหรียญตราและภารกิจ</Text>
                  <Text style={styles.linkSub}>ดูความสำเร็จและภารกิจของคุณ</Text>
                </View>
                <Feather name="chevron-right" size={20} color={NB.textMute} />
              </Pressable>
            </Rise>
          </>
        )}

        {user?.role === "SMOKER" && (
          <Rise i={4} style={styles.settingsCard}>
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
            <View style={[styles.settingRow, styles.settingRowLine]}>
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
          </Rise>
        )}

        {/* Emergency Contact setting */}
        {user?.role === "SMOKER" && (
          <Rise i={5} style={styles.settingsCard}>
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
                  placeholderTextColor={NB.textMute}
                  accessibilityLabel="Emergency contact"
                />
              ) : (
                <Text style={styles.settingValue}>
                  {user?.emergencyContact || "ไม่ได้ตั้งค่า"}
                </Text>
              )}
            </View>
          </Rise>
        )}

        {/* QR Code Section */}
        <Rise i={6} style={[styles.settingsCard, user?.role === "EXPLORER" && { display: "none" }]}>
          <Text style={styles.settingsTitle}>สแกนเพื่อติดตาม</Text>
          <Text style={styles.qrNote}>
            {user?.role === "FAMILY" 
              ? "ให้ผู้สูบสแกน QR Code นี้เพื่อเพิ่มคุณเป็นผู้ติดตาม"
              : "ให้ผู้ติดตามสแกน QR Code นี้เพื่อเพิ่มคุณ"}
          </Text>
          <View style={styles.qrFrame}>
            <QRCode 
              value={`${typeof window !== "undefined" && window.location?.origin?.startsWith("http") ? window.location.origin : process.env.EXPO_PUBLIC_APP_URL || "https://app-ciga-next9.vercel.app"}/?target=${user?.displayId}`}
              size={168}
              color={NB.text}
              backgroundColor={NB.surface}
            />
          </View>
        </Rise>

        <Rise i={7}>
        {user?.role !== "EXPLORER" && <View nativeID="line-settings"><LineSettings /></View>}

        {/* LINE OA Contact */}
        <Pressable
          style={({ pressed }) => [styles.linkCard, pressed && styles.pressed]}
          onPress={() => {
            playClick();
            Linking.openURL('https://lin.ee/xwrSHNg');
          }}
          accessibilityRole="link"
          {...webData({ nbPress: "1" })}
        >
          <View style={styles.lineIconCircle}>
            <Feather name="message-circle" size={20} color={NB.onPrimary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.linkTitle}>คุยกับเจ้าหน้าที่ช่วยเหลือ</Text>
            <Text style={styles.linkSub}>ผ่าน LINE Official Account</Text>
          </View>
          <Feather name="external-link" size={18} color={NB.textMute} />
        </Pressable>

        {/* Action buttons */}
        {editing ? (
          <View style={styles.editActions}>
            <Pressable
              style={({ pressed }) => [styles.actionButton, styles.saveButton, pressed && styles.pressed]}
              onPress={() => { playClick(); handleSave(); }}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator color={NB.onPrimary} size="small" />
              ) : (
                <Text style={styles.saveButtonText}>บันทึกการเปลี่ยนแปลง</Text>
              )}
            </Pressable>
            <Pressable
              style={({ pressed }) => [styles.actionButton, styles.cancelButton, pressed && styles.pressed]}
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
            style={({ pressed }) => [styles.actionButton, styles.editButton, pressed && styles.pressed]}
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

        <Pressable style={({ pressed }) => [styles.actionButton, styles.logoutButton, pressed && styles.pressed]} onPress={() => { playClick(); handleLogout(); }} accessibilityRole="button">
          <Feather name="log-out" size={18} color={NB.danger} />
          <Text style={styles.logoutButtonText}>ออกจากระบบ</Text>
        </Pressable>
        </Rise>
        </View>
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
  safeArea: { flex: 1, backgroundColor: NB.bg, overflow: "hidden" },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 24, paddingBottom: 140, alignItems: "center" },
  column: { width: "100%", maxWidth: 560 },
  pressed: { transform: [{ scale: 0.97 }] },
  header: { paddingTop: 28, marginBottom: 18 },
  title: { fontFamily: NB.font, fontSize: 32, lineHeight: 42, fontWeight: "800", color: NB.text },

  userCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 18,
    padding: 22,
    borderRadius: NB.r.xl,
    overflow: "hidden",
    marginBottom: 16,
    ...NB.shadow.lg,
    shadowColor: NB.primary,
    shadowOpacity: 0.32,
  },
  leadSun: { position: "absolute", width: 180, height: 180, borderRadius: 90, right: -60, top: -80, backgroundColor: NB.glass, opacity: 0.22 },
  avatar: { width: 72, height: 72, borderRadius: 36, backgroundColor: NB.surface, alignItems: "center", justifyContent: "center", ...NB.shadow.md },
  userEmail: { fontFamily: NB.body, fontSize: 15, color: NB.onPrimary },
  userName: { fontFamily: NB.font, fontSize: 36, lineHeight: 46, fontWeight: "800", color: NB.onPrimary },
  memberSince: { fontFamily: NB.body, fontSize: 14, color: NB.onPrimary },

  statsCard: { paddingVertical: 18, paddingHorizontal: 8, borderRadius: NB.r.lg, backgroundColor: NB.surface, marginBottom: 16, ...NB.shadow.md },
  statRow: { flexDirection: "row", alignItems: "flex-start" },
  statItem: { flex: 1, alignItems: "center", paddingHorizontal: 4 },
  statValue: { fontFamily: NB.font, fontSize: 32, lineHeight: 42, fontWeight: "800", color: NB.amber },
  statLabel: { fontFamily: NB.body, fontSize: 14, lineHeight: 20, color: NB.textDim, textAlign: "center" },
  statDivider: { width: 1, alignSelf: "stretch", backgroundColor: NB.line },

  linkCard: { flexDirection: "row", alignItems: "center", gap: 14, padding: 18, minHeight: 80, borderRadius: NB.r.lg, backgroundColor: NB.surface, marginBottom: 16, ...NB.shadow.md },
  badgeIconCircle: { width: 48, height: 48, borderRadius: 24, backgroundColor: NB.amber, justifyContent: "center", alignItems: "center" },
  linkTitle: { fontFamily: NB.font, fontSize: 17, lineHeight: 25, fontWeight: "700", color: NB.text },
  linkSub: { fontFamily: NB.body, fontSize: 15, color: NB.textDim, marginTop: 1 },

  settingsCard: { padding: 20, borderRadius: NB.r.lg, backgroundColor: NB.surface, marginBottom: 16, ...NB.shadow.md },
  settingsTitle: { fontFamily: NB.font, fontSize: 19, lineHeight: 27, fontWeight: "800", color: NB.text, marginBottom: 6 },
  settingRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", minHeight: 52, paddingVertical: 6 },
  settingRowLine: { borderTopWidth: 1, borderTopColor: NB.line },
  settingLabel: { fontFamily: NB.body, fontSize: 16, color: NB.textDim, flex: 1, paddingRight: 12 },
  settingValue: { fontFamily: NB.font, fontSize: 17, fontWeight: "700", color: NB.text },
  settingInput: {
    fontFamily: NB.body,
    borderRadius: NB.r.sm,
    backgroundColor: NB.bg,
    borderWidth: 1,
    borderColor: NB.lineStrong,
    paddingHorizontal: 12,
    minHeight: 48,
    fontSize: 16,
    color: NB.text,
    width: 140,
    textAlign: "right",
  },
  qrNote: { fontFamily: NB.body, fontSize: 15, lineHeight: 22, color: NB.textDim, marginBottom: 16 },
  qrFrame: { alignSelf: "center", backgroundColor: NB.surface, padding: 14, borderRadius: NB.r.md, borderWidth: 1, borderColor: NB.line },

  editActions: { flexDirection: "row", gap: 12, marginBottom: 12 },
  actionButton: { minHeight: 56, flexDirection: "row", gap: 8, justifyContent: "center", borderRadius: NB.r.pill, alignItems: "center", marginBottom: 12 },
  editButton: { backgroundColor: NB.surface, ...NB.shadow.sm },
  editButtonText: { fontFamily: NB.font, fontSize: 17, fontWeight: "700", color: NB.primary },
  saveButton: { flex: 1, backgroundColor: NB.primary, ...NB.shadow.md, shadowColor: NB.primary, shadowOpacity: 0.3 },
  saveButtonText: { fontFamily: NB.font, fontSize: 17, fontWeight: "800", color: NB.onPrimary },
  cancelButton: { flex: 1, backgroundColor: NB.surface, borderWidth: 1, borderColor: NB.lineStrong },
  cancelButtonText: { fontFamily: NB.font, fontSize: 17, fontWeight: "700", color: NB.textDim },
  logoutButton: { backgroundColor: NB.surface, ...NB.shadow.sm },
  logoutButtonText: { fontFamily: NB.font, fontSize: 17, fontWeight: "700", color: NB.danger },

  modalOverlay: { flex: 1, backgroundColor: NB.scrim, justifyContent: "center", alignItems: "center", padding: 32 },
  modalCard: { width: "100%", maxWidth: 420, borderRadius: NB.r.xl, backgroundColor: NB.surface, padding: 28, alignItems: "center", ...NB.shadow.lg },
  modalIcon: { marginBottom: 12 },
  modalName: { fontFamily: NB.font, fontSize: 22, lineHeight: 30, fontWeight: "800", color: NB.text, marginBottom: 8 },
  modalDesc: { fontFamily: NB.body, fontSize: 16, color: NB.textDim, textAlign: "center", lineHeight: 25 },
  modalDivider: { height: 1, backgroundColor: NB.line, width: "100%", marginVertical: 16 },
  modalCriteria: { fontFamily: NB.font, fontSize: 15, color: NB.primary, fontWeight: "600" },
  modalCategory: { fontFamily: NB.body, fontSize: 14, color: NB.textMute, marginTop: 4 },
  modalClose: { marginTop: 20, minHeight: 48, justifyContent: "center", paddingHorizontal: 32, borderRadius: NB.r.pill, backgroundColor: NB.primaryDim },
  modalCloseText: { fontFamily: NB.font, fontSize: 16, fontWeight: "700", color: NB.primary },
  lineIconCircle: { width: 48, height: 48, borderRadius: 24, backgroundColor: LINE_GREEN, justifyContent: "center", alignItems: "center" },
});
