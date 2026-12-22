import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, ActivityIndicator, ScrollView, RefreshControl, Dimensions } from "react-native";
import { api } from "@/lib/api";
import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { Pressable } from "react-native";
import type { DailyLog } from "@/types";
import { SkeletonCard, Skeleton } from "@/components/Skeleton";
import { NB } from "@/constants/theme";
import { SkyBackground } from "@/components/Sky";

interface FamilySummary {
  smokerName: string;
  targetCigarettes: number | null;
  xp: number;
  cigarettesSmoked: number;
  cravingCount: number;
  mood: string;
  notes: string;
  followedSmokers?: { id: string; displayId: string; displayName: string }[];
  currentSmokerId?: string;
}

export default function FamilyDashboard() {
  const [summary, setSummary] = useState<FamilySummary | null>(null);
  const [recentLogs, setRecentLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [targetSmokerId, setTargetSmokerId] = useState<string | undefined>(undefined);
  const router = useRouter();

  const fetchSummary = async (isBackground = false) => {
    try {
      if (!isBackground) setError(null);
      const [resSummary, resHistory] = await Promise.all([
        api.getFamilySummary(targetSmokerId) as any,
        api.getFamilyHistory(7, 0, targetSmokerId) as any
      ]);
      
      if (resSummary.success && resSummary.data) {
        setSummary(resSummary.data);
        if (!targetSmokerId && resSummary.data.currentSmokerId) {
          setTargetSmokerId(resSummary.data.currentSmokerId);
        }
      } else {
        setError(resSummary.error || "เกิดข้อผิดพลาดในการโหลดข้อมูล");
      }
      
      if (resHistory.success && resHistory.data) {
        setRecentLogs(resHistory.data.logs.reverse()); // Reverse to show oldest left, newest right
      }
      
      // Check for PWA updates when user manually refreshes
      if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
        navigator.serviceWorker.ready.then(reg => reg.update()).catch(console.error);
      }
    } catch (err) {
      setError((err as Error).message || "ไม่สามารถเชื่อมต่อกับเซิร์ฟเวอร์ได้");
    } finally {
      if (!isBackground) setLoading(false);
    }
  };

  useEffect(() => {
    fetchSummary();
    const interval = setInterval(() => {
      fetchSummary(true);
    }, 60000);
    return () => clearInterval(interval);
  }, [targetSmokerId]);

  if (loading && !summary) {
    return (
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        <View style={{ marginBottom: 24, marginTop: 12 }}>
          <Skeleton width="60%" height={26} borderRadius={8} style={{ marginBottom: 8 }} />
          <Skeleton width="40%" height={16} borderRadius={6} />
        </View>
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
      </ScrollView>
    );
  }

  if (error) {
    const isNotLinked = error.includes("No linked smoker found") || error.includes("404");
    return (
      <View style={styles.center}>
        <SkyBackground />
        <Feather name={isNotLinked ? "link" : "alert-circle"} size={48} color={isNotLinked ? NB.primary : NB.danger} style={{ marginBottom: 16 }} />
        <Text style={[styles.errorText, isNotLinked && { color: NB.text, fontSize: 18, fontWeight: "600", marginBottom: 8 }]}>
          {isNotLinked ? "คุณยังไม่ได้เชื่อมต่อกับผู้สูบ" : error}
        </Text>
        {isNotLinked && (
          <>
            <Text style={{ textAlign: "center", color: NB.textMute, marginBottom: 24, paddingHorizontal: 32 }}>
              กรุณาเชื่อมต่อรหัสประจำตัวของผู้สูบ เพื่อเริ่มติดตามข้อมูล
            </Text>
            <Pressable 
              style={{ backgroundColor: NB.primary, paddingHorizontal: 28, minHeight: 52, justifyContent: "center", borderRadius: NB.r.pill }}
              onPress={() => router.push("/(auth)/follow" as any)}
            >
              <Text style={{ fontFamily: NB.font, color: NB.onPrimary, fontWeight: "700", fontSize: 16 }}>ไปที่หน้าเชื่อมต่อ</Text>
            </Pressable>
          </>
        )}
      </View>
    );
  }

  if (!summary) return null;

  return (
    <View style={styles.root}>
    <SkyBackground />
    <ScrollView showsVerticalScrollIndicator={false} showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={fetchSummary} tintColor={NB.primary} />}
    >
      {summary.followedSmokers && summary.followedSmokers.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.smokerList}>
          {summary.followedSmokers.map((s) => (
            <Pressable 
              key={s.id} 
              style={[styles.smokerChip, targetSmokerId === s.id && styles.smokerChipActive]}
              onPress={() => setTargetSmokerId(s.id)}
            >
              <Text style={[styles.smokerChipText, targetSmokerId === s.id && styles.smokerChipTextActive]}>
                {s.displayName}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      )}

      <View style={styles.header}>
        <Text style={styles.title}>ติดตามผลของ {summary.smokerName || "ผู้สูบ"}</Text>
        <Text style={styles.subtitle}>นี่คือข้อมูลสรุปของวันนี้</Text>
      </View>

      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Feather name="activity" size={24} color={NB.primary} />
          <Text style={styles.cardTitle}>จำนวนบุหรี่ที่สูบวันนี้</Text>
        </View>
        <Text style={styles.bigValue}>
          {summary.cigarettesSmoked}
          {summary.targetCigarettes ? <Text style={styles.targetText}> / {summary.targetCigarettes} มวน</Text> : <Text style={styles.targetText}> มวน</Text>}
        </Text>
      </View>

      <View style={styles.rowCards}>
        <View style={[styles.card, styles.halfCard]}>
          <Feather name="star" size={20} color={NB.amber} style={{ marginBottom: 8 }} />
          <Text style={styles.cardTitle}>XP สะสม</Text>
          <Text style={styles.cardValue}>{summary.xp} XP</Text>
        </View>
        <View style={[styles.card, styles.halfCard]}>
          <Feather name="alert-triangle" size={20} color={NB.danger} style={{ marginBottom: 8 }} />
          <Text style={styles.cardTitle}>ความอยากสูบ</Text>
          <Text style={styles.cardValue}>{summary.cravingCount} ครั้ง</Text>
        </View>
      </View>
      <View style={styles.rowCards}>
        <View style={[styles.card, { flex: 1, marginBottom: 0 }]}>
          <Feather name="smile" size={20} color={NB.primary} style={{ marginBottom: 8 }} />
          <Text style={styles.cardTitle}>อารมณ์/ความรู้สึก</Text>
          <Text style={styles.cardValue}>{summary.mood}</Text>
        </View>
      </View>

      {summary.notes ? (
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Feather name="file-text" size={20} color={NB.primary} />
            <Text style={styles.cardTitle}>โน้ตจากผู้สูบ</Text>
          </View>
          <Text style={styles.noteText}>{summary.notes}</Text>
        </View>
      ) : null}

      {/* Simple Bar Chart for recent 7 days */}
      {recentLogs.length > 0 && (
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Feather name="bar-chart-2" size={20} color={NB.amber} />
            <Text style={styles.cardTitle}>แนวโน้ม 7 วันล่าสุด (มวน)</Text>
          </View>
          <View style={styles.chartContainer}>
            {recentLogs.map((log, index) => {
              const maxVal = Math.max(...recentLogs.map(l => l.cigarettesSmoked), summary.targetCigarettes || 10, 1);
              const heightPct = Math.min((log.cigarettesSmoked / maxVal) * 100, 100);
              const dateObj = new Date(log.logDate);
              const dateStr = `${dateObj.getDate()}/${dateObj.getMonth() + 1}`;
              const isOverTarget = summary.targetCigarettes && log.cigarettesSmoked > summary.targetCigarettes;
              
              return (
                <View key={index} style={styles.barCol}>
                  <Text style={styles.barValue}>{log.cigarettesSmoked}</Text>
                  <View style={styles.barTrack}>
                    <View style={[styles.barFill, { height: `${heightPct}%`, backgroundColor: isOverTarget ? NB.danger : NB.primary }]} />
                  </View>
                  <Text style={styles.barDate}>{dateStr}</Text>
                </View>
              );
            })}
          </View>
        </View>
      )}

    </ScrollView>
      {/* Floating chat: fixed chrome over the list, so it lives outside the ScrollView */}
      <Pressable
        style={({ pressed }) => [styles.chatFloatingButton, pressed && { transform: [{ scale: 0.95 }] }]}
        onPress={() => router.push('/chat' as any)}
        accessibilityRole="button"
        accessibilityLabel="แชท"
      >
        <Feather name="message-circle" size={24} color={NB.onPrimary} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: NB.bg, overflow: "hidden" },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: NB.bg,
    overflow: "hidden",
    padding: 24,
  },
  errorText: { fontFamily: NB.body,
    color: NB.danger,
    fontSize: 16,
    textAlign: "center",
  },
  smokerList: {
    marginBottom: 16,
    flexDirection: 'row',
  },
  smokerChip: {
    backgroundColor: NB.dangerDim,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: NB.r.lg,
    marginRight: 8,
    borderWidth: 1,
    borderColor: NB.line,
  },
  smokerChipActive: {
    backgroundColor: NB.primary,
    borderColor: NB.primary,
  },
  smokerChipText: { fontFamily: NB.font,
    color: NB.primary,
    fontWeight: '600',
    fontSize: 14,
  },
  smokerChipTextActive: {
    color: NB.onPrimary,
  },
  container: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 28,
    paddingBottom: 140, // clears the tab bar's raised orb and the floating chat button
  },
  header: {
    marginBottom: 24,
  },
  title: { fontFamily: NB.font,
    fontSize: 32,
    lineHeight: 42,
    fontWeight: "800",
    color: NB.text,
    marginBottom: 4,
  },
  subtitle: { fontFamily: NB.body,
    fontSize: 14,
    color: NB.textDim,
  },
  card: {
    backgroundColor: NB.surface,
    borderRadius: NB.r.lg,
    padding: 20,
    marginBottom: 16, ...NB.shadow.md },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 12,
  },
  cardTitle: { fontFamily: NB.body,
    fontSize: 15,
    color: NB.textDim,
    fontWeight: "500",
  },
  bigValue: { fontFamily: NB.font,
    fontSize: 48,
    fontWeight: "800",
    color: NB.text,
  },
  targetText: { fontFamily: NB.font,
    fontSize: 20,
    color: NB.textDim,
    fontWeight: "600",
  },
  rowCards: {
    flexDirection: "row",
    gap: 16,
    marginBottom: 16,
  },
  halfCard: {
    flex: 1,
    marginBottom: 0,
  },
  cardValue: { fontFamily: NB.font,
    fontSize: 24,
    fontWeight: "700",
    color: NB.text,
  },
  noteText: { fontFamily: NB.body,
    fontSize: 16,
    color: NB.textDim,
    lineHeight: 24,
    fontStyle: "italic",
    backgroundColor: NB.bg2,
    padding: 16,
    borderRadius: 12,
  },
  chatFloatingButton: {
    position: "absolute",
    bottom: 24,
    right: 24,
    backgroundColor: NB.primary,
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: "center",
    alignItems: "center",
    elevation: 5,
    shadowColor: NB.primary,
    shadowOpacity: 0.35,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 0 },
  },
  chartContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingTop: 16,
    height: 180,
  },
  barCol: {
    alignItems: 'center',
    flex: 1,
  },
  barTrack: {
    height: 120,
    width: 20,
    backgroundColor: NB.bg2,
    borderRadius: 10,
    justifyContent: 'flex-end',
    overflow: 'hidden',
    marginVertical: 6,
  },
  barFill: {
    width: '100%',
    borderRadius: 10,
  },
  barValue: { fontFamily: NB.font,
    fontSize: 14,
    fontWeight: '700',
    color: NB.textDim,
  },
  barDate: { fontFamily: NB.body,
    fontSize: 13,
    color: NB.textMute,
    fontWeight: '500',
  },
  barWrapper: {
    alignItems: 'center',
    justifyContent: 'flex-end',
    height: '100%',
    width: 30,
  },
  bar: {
    width: 24,
    borderRadius: 6,
    marginTop: 4,
    marginBottom: 4,
  },
  barLabel: { fontFamily: NB.body,
    fontSize: 13,
    color: NB.textMute,
    marginTop: 4,
  }
});
