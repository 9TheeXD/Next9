import React, { useState } from "react";
import { View, Text, StyleSheet, ScrollView, SafeAreaView, Pressable, ActivityIndicator, RefreshControl } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useDailyLog } from "@/hooks/useDailyLog";
import { calculateStreak } from "@/utils/calculations";
import { useAuth } from "@/contexts/AuthContext";
import { api } from "@/lib/api";
import type { DailyLog } from "@/types";
import { LinearGradient } from "expo-linear-gradient";
import { NB } from "@/constants/theme";
import { SkyBackground } from "@/components/Sky";

interface TrendPoint {
  date: string;
  cigarettesSmoked: number;
  cravingCount: number;
}

interface FamilySummary {
  totalLoggedDays: number;
  totalCravings: number;
  totalArticlesRead: number;
  totalQuizzesDone: number;
  totalGamesPlayed: number;
  totalSoundsListened: number;
  xp: number;
  targetCigarettes: number | null;
  smokingType: string;
  totalAvoided: number;
  totalMoneySaved: number;
  currentStreak: number;
  badgesEarned: number;
}

function FamilyHistoryView() {
  const [logs, setLogs] = useState<DailyLog[]>([]);
  const [summary, setSummary] = useState<FamilySummary | null>(null);
  const [trend, setTrend] = useState<TrendPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [activeSection, setActiveSection] = useState<'summary' | 'timeline' | 'trend'>('summary');
  const limit = 50;

  const fetchHistory = async (pageNum: number, isRefresh = false) => {
    if (!isRefresh) setLoading(true);
    try {
      const skip = (pageNum - 1) * limit;
      const res = await api.getFamilyHistory(limit, skip) as any;
      if (res.success && res.data) {
        setLogs(prev => pageNum === 1 ? res.data!.logs : [...prev, ...res.data!.logs]);
        setHasMore((res.data.logs || []).length === limit);
        if (pageNum === 1 && res.data.summary) {
          setSummary(res.data.summary);
        }
        if (pageNum === 1 && res.data.trend) {
          setTrend(res.data.trend);
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      if (!isRefresh) setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = React.useCallback(() => {
    setRefreshing(true);
    setPage(1);
    fetchHistory(1, true);
    
    // Check for PWA updates when user manually refreshes
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.ready.then(reg => reg.update()).catch(console.error);
    }
  }, []);

  React.useEffect(() => {
    fetchHistory(page);
  }, [page]);

  if (loading && logs.length === 0) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={NB.primary} />
      </View>
    );
  }

  // Trend analysis
  const getTrendAnalysis = () => {
    if (trend.length < 2) return { text: 'ข้อมูลยังไม่เพียงพอ', color: NB.textMute, icon: 'minus' as const };
    const half = Math.floor(trend.length / 2);
    const firstHalf = trend.slice(0, half);
    const secondHalf = trend.slice(half);
    const firstAvg = firstHalf.reduce((sum, t) => sum + t.cigarettesSmoked, 0) / firstHalf.length;
    const secondAvg = secondHalf.reduce((sum, t) => sum + t.cigarettesSmoked, 0) / secondHalf.length;
    
    if (firstAvg === 0 && secondAvg === 0) return { text: 'ไม่มีข้อมูลการสูบ', color: NB.textMute, icon: 'minus' as const };
    
    const changePercent = firstAvg === 0 ? 100 : Math.round(((secondAvg - firstAvg) / firstAvg) * 100);
    
    if (changePercent < -5) return { text: `ลดลง ${Math.abs(changePercent)}%`, color: NB.primary, icon: 'trending-down' as const };
    if (changePercent > 5) return { text: `เพิ่มขึ้น ${Math.abs(changePercent)}%`, color: NB.danger, icon: 'trending-up' as const };
    return { text: 'คงที่', color: NB.amber, icon: 'minus' as const };
  };

  const trendAnalysis = getTrendAnalysis();
  const maxCig = trend.length > 0 ? Math.max(...trend.map(t => t.cigarettesSmoked), 1) : 1;

  const tabs = [
    { key: 'summary' as const, label: 'สรุป', icon: 'grid' as const },
    { key: 'timeline' as const, label: 'ประวัติ', icon: 'clock' as const },
    { key: 'trend' as const, label: 'แนวโน้ม', icon: 'trending-up' as const },
  ];

  return (
    <ScrollView 
      showsVerticalScrollIndicator={false} 
      style={styles.scroll} 
      contentContainerStyle={styles.scrollContent}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[NB.primary]} />
      }
    >
      <View style={styles.header}>
        <Text style={styles.title}>ประวัติผู้สูบ</Text>
        <Text style={styles.subtitle}>ข้อมูลและกิจกรรมทั้งหมดของผู้สูบ</Text>
      </View>

      {/* Tab Navigation */}
      <View style={familyStyles.tabBar}>
        {tabs.map((tab) => (
          <Pressable
            key={tab.key}
            style={[familyStyles.tab, activeSection === tab.key && familyStyles.tabActive]}
            onPress={() => setActiveSection(tab.key)}
          >
            <Feather name={tab.icon} size={16} color={activeSection === tab.key ? NB.primary : NB.textMute} />
            <Text style={[familyStyles.tabText, activeSection === tab.key && familyStyles.tabTextActive]}>
              {tab.label}
            </Text>
          </Pressable>
        ))}
      </View>

      {/* ======= พาร์ท 1: Summary Grid ======= */}
      {activeSection === 'summary' && summary && (
        <View>
          {/* XP Banner */}
          <LinearGradient
            colors={[NB.surfaceHi, NB.surface]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={familyStyles.xpBanner}
          >
            <View style={familyStyles.xpLeft}>
              <Feather name="award" size={28} color={NB.text} />
              <View>
                <Text style={[familyStyles.xpLabel, { color: NB.text, opacity: 0.8 }]}>XP สะสมทั้งหมด</Text>
                <Text style={[familyStyles.xpValue, { color: NB.text }]}>{summary.xp.toLocaleString()} XP</Text>
              </View>
            </View>
            <View style={[familyStyles.xpBadge, { backgroundColor: NB.line }]}>
              <Text style={[familyStyles.xpBadgeText, { color: NB.text }]}>Lv.{Math.floor(summary.xp / 100) + 1}</Text>
            </View>
          </LinearGradient>

          <Text style={styles.sectionHeader}>สรุปกิจกรรมทั้งหมด</Text>
          <View style={familyStyles.summaryGrid}>
            {[
              { icon: 'flame' as const, value: `${summary.currentStreak} วัน`, label: 'สตรีคปัจจุบัน', color: NB.amber, bg: NB.amberDim },
              { icon: 'minus-circle' as const, value: summary.totalAvoided.toLocaleString(), label: `ลดได้ (${summary.smokingType === 'POD' ? 'พัฟ' : 'มวน'})`, color: NB.primary, bg: NB.primaryDim },
              { icon: 'dollar-sign' as const, value: `฿${summary.totalMoneySaved.toLocaleString()}`, label: 'ประหยัดเงิน', color: NB.amber, bg: NB.amberDim },
              { icon: 'award' as const, value: summary.badgesEarned, label: 'เหรียญตรา', color: NB.amber, bg: NB.bg2 },
              { icon: 'check-square' as const, value: summary.totalQuizzesDone, label: 'แบบทดสอบ', color: NB.primary, bg: NB.primaryDim },
              { icon: 'alert-triangle' as const, value: summary.totalCravings, label: 'ความอยาก', color: NB.danger, bg: NB.dangerDim },
              { icon: 'calendar' as const, value: summary.totalLoggedDays, label: 'กรอกบุหรี่ (วัน)', color: NB.textMute, bg: NB.bg2 },
              { icon: 'book-open' as const, value: summary.totalArticlesRead, label: 'อ่านคู่มือ', color: NB.primary, bg: NB.primaryDim },
              { icon: 'play-circle' as const, value: summary.totalGamesPlayed, label: 'เล่นเกม', color: NB.danger, bg: NB.primaryDim },
              { icon: 'mic' as const, value: summary.totalSoundsListened, label: 'ฟังเสียง', color: NB.sky, bg: NB.skyDim },
            ].map((item, i) => (
              <View key={i} style={[familyStyles.summaryBox, { backgroundColor: item.bg }]}>
                <View style={[familyStyles.summaryIconCircle, { backgroundColor: `${item.color}22` }]}>
                  <Feather name={item.icon as any} size={22} color={item.color} />
                </View>
                <Text style={familyStyles.summaryBoxValue}>{item.value}</Text>
                <Text style={familyStyles.summaryBoxLabel}>{item.label}</Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {/* ======= พาร์ท 2: Paginated Timeline ======= */}
      {activeSection === 'timeline' && (
        <View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <Text style={[styles.sectionHeader, { marginBottom: 0 }]}>รายการประวัติ</Text>
            <Text style={styles.pageText}>
              หน้า {page} ({(page - 1) * limit + 1}-{Math.min(page * limit, (page - 1) * limit + logs.length)})
            </Text>
          </View>

          {logs.length === 0 ? (
            <View style={familyStyles.emptyState}>
              <Feather name="inbox" size={48} color={NB.textMute} />
              <Text style={familyStyles.emptyText}>ยังไม่มีประวัติการบันทึก</Text>
            </View>
          ) : (
            logs.map((log) => (
              <View key={log.id} style={styles.logCard}>
                <View style={styles.logHeader}>
                  <Text style={styles.logDate}>
                    {new Date(log.logDate).toLocaleDateString("th-TH", {
                      year: "numeric", month: "short", day: "numeric"
                    })}
                  </Text>
                  {log.mood && <Text style={styles.logMood}>{log.mood}</Text>}
                </View>
                <View style={styles.logBody}>
                  <View style={styles.logStat}>
                    <Feather name="minus-circle" size={16} color={NB.danger} />
                    <Text style={styles.logStatText}>สูบไป {log.cigarettesSmoked} มวน</Text>
                  </View>
                  <View style={styles.logStat}>
                    <Feather name="activity" size={16} color={NB.amber} />
                    <Text style={styles.logStatText}>ความอยาก {log.cravingCount} ครั้ง</Text>
                  </View>
                </View>
                {log.notes ? (
                  <Text style={styles.logNotes}>{log.notes}</Text>
                ) : null}
                
                {(log.articlesRead > 0 || log.gamesPlayed > 0 || log.soundsListened > 0) && (
                  <View style={styles.activityBadges}>
                    {log.articlesRead > 0 && <Text style={styles.activityBadge}><Feather name="book-open" size={12}/> อ่านคู่มือ {log.articlesRead}</Text>}
                    {log.gamesPlayed > 0 && <Text style={styles.activityBadge}><Feather name="play-circle" size={12}/> เล่นเกม {log.gamesPlayed}</Text>}
                    {log.soundsListened > 0 && <Text style={styles.activityBadge}><Feather name="mic" size={12}/> ฟังเสียง {log.soundsListened}</Text>}
                  </View>
                )}
              </View>
            ))
          )}

          <View style={styles.paginationControls}>
            <Pressable 
              style={[styles.pageButton, page === 1 && styles.pageButtonDisabled]}
              onPress={() => setPage(p => Math.max(1, p - 1))}
              disabled={page === 1 || loading}
            >
              <Feather name="chevron-left" size={24} color={page === 1 ? NB.textMute : NB.primary} />
              <Text style={[styles.pageButtonText, page === 1 && {color: NB.textMute}]}>ก่อนหน้า</Text>
            </Pressable>
            
            {loading && <ActivityIndicator size="small" color={NB.primary} />}

            <Pressable 
              style={[styles.pageButton, !hasMore && styles.pageButtonDisabled]}
              onPress={() => setPage(p => p + 1)}
              disabled={!hasMore || loading}
            >
              <Text style={[styles.pageButtonText, !hasMore && {color: NB.textMute}]}>ถัดไป</Text>
              <Feather name="chevron-right" size={24} color={!hasMore ? NB.lineStrong : NB.primary} />
            </Pressable>
          </View>
        </View>
      )}

      {/* ======= พาร์ท 3: Trend Chart + XP ======= */}
      {activeSection === 'trend' && (
        <View>
          {/* Trend Status Card */}
          <View style={familyStyles.trendCard}>
            <View style={familyStyles.trendHeader}>
              <Feather name={trendAnalysis.icon} size={24} color={trendAnalysis.color} />
              <Text style={[familyStyles.trendStatus, { color: trendAnalysis.color }]}>{trendAnalysis.text}</Text>
            </View>
            <Text style={familyStyles.trendSubtext}>เปรียบเทียบครึ่งแรก vs ครึ่งหลังของ 30 วันล่าสุด</Text>
          </View>

          {/* Chart */}
          <View style={familyStyles.chartCard}>
            <Text style={familyStyles.chartTitle}>แนวโน้มการสูบ (30 วันล่าสุด)</Text>
            {trend.length === 0 ? (
              <View style={familyStyles.emptyState}>
                <Feather name="bar-chart" size={48} color={NB.textMute} />
                <Text style={familyStyles.emptyText}>ยังไม่มีข้อมูลสำหรับแสดงกราฟ</Text>
              </View>
            ) : (
              <View>
                {/* Y-axis labels */}
                <View style={familyStyles.yAxisLabels}>
                  <Text style={familyStyles.yLabel}>{maxCig}</Text>
                  <Text style={familyStyles.yLabel}>{Math.round(maxCig / 2)}</Text>
                  <Text style={familyStyles.yLabel}>0</Text>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={familyStyles.chartScroll}>
                  <View style={familyStyles.barsContainer}>
                    {trend.map((point, index) => {
                      const heightPct = Math.max((point.cigarettesSmoked / maxCig) * 100, 3);
                      const isOverTarget = summary?.targetCigarettes && point.cigarettesSmoked > summary.targetCigarettes;
                      const dayLabel = new Date(point.date).toLocaleDateString("th-TH", { day: 'numeric' });

                      return (
                        <View key={index} style={familyStyles.barCol}>
                          <Text style={familyStyles.barTopValue}>{point.cigarettesSmoked}</Text>
                          <View style={[
                            familyStyles.chartBar, 
                            { 
                              height: `${heightPct}%`,
                              backgroundColor: isOverTarget ? NB.danger : NB.primary,
                            }
                          ]} />
                          <Text style={familyStyles.barBottomLabel}>{dayLabel}</Text>
                        </View>
                      );
                    })}
                  </View>
                </ScrollView>
                {summary?.targetCigarettes && (
                  <View style={familyStyles.legendRow}>
                    <View style={[familyStyles.legendDot, { backgroundColor: NB.primary }]} />
                    <Text style={familyStyles.legendText}>ไม่เกินเป้า</Text>
                    <View style={[familyStyles.legendDot, { backgroundColor: NB.danger, marginLeft: 12 }]} />
                    <Text style={familyStyles.legendText}>เกินเป้า ({summary.targetCigarettes} มวน)</Text>
                  </View>
                )}
              </View>
            )}
          </View>

          {/* XP Summary */}
          {summary && (
            <LinearGradient
              colors={[NB.surfaceHi, NB.surface]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={familyStyles.xpSummaryCard}
            >
              <View style={familyStyles.xpSummaryTop}>
                <Feather name="award" size={32} color={NB.text} />
                <View style={{ marginLeft: 12 }}>
                  <Text style={familyStyles.xpSummaryLabel}>XP สะสม</Text>
                  <Text style={familyStyles.xpSummaryValue}>{summary.xp.toLocaleString()} XP</Text>
                </View>
              </View>
              <View style={familyStyles.xpProgressBar}>
                <View style={[familyStyles.xpProgressFill, { width: `${Math.min((summary.xp % 100), 100)}%` }]} />
              </View>
              <Text style={familyStyles.xpProgressText}>
                อีก {100 - (summary.xp % 100)} XP จะขึ้นเลเวล {Math.floor(summary.xp / 100) + 2}
              </Text>
            </LinearGradient>
          )}

          {/* Quick Stats */}
          {summary && (
            <View style={familyStyles.quickStats}>
              <View style={familyStyles.quickStatItem}>
                <Text style={familyStyles.quickStatValue}>
                  {trend.length > 0 ? (trend.reduce((s, t) => s + t.cigarettesSmoked, 0) / trend.length).toFixed(1) : '0'}
                </Text>
                <Text style={familyStyles.quickStatLabel}>เฉลี่ย/วัน</Text>
              </View>
              <View style={familyStyles.quickStatDivider} />
              <View style={familyStyles.quickStatItem}>
                <Text style={familyStyles.quickStatValue}>
                  {trend.length > 0 ? Math.min(...trend.map(t => t.cigarettesSmoked)) : 0}
                </Text>
                <Text style={familyStyles.quickStatLabel}>น้อยสุด</Text>
              </View>
              <View style={familyStyles.quickStatDivider} />
              <View style={familyStyles.quickStatItem}>
                <Text style={familyStyles.quickStatValue}>
                  {trend.length > 0 ? Math.max(...trend.map(t => t.cigarettesSmoked)) : 0}
                </Text>
                <Text style={familyStyles.quickStatLabel}>มากสุด</Text>
              </View>
              <View style={familyStyles.quickStatDivider} />
              <View style={familyStyles.quickStatItem}>
                <Text style={familyStyles.quickStatValue}>{trend.length}</Text>
                <Text style={familyStyles.quickStatLabel}>วันที่มีข้อมูล</Text>
              </View>
            </View>
          )}
        </View>
      )}
    </ScrollView>
  );
}

export default function HistoryScreen() {
  const { user } = useAuth();
  const { recentLogs, isLoading, hasMore, loadMoreLogs } = useDailyLog();
  const { currentStreak, longestStreak } = calculateStreak(recentLogs);

  if (user?.role === "FAMILY") {
    return (
      <SafeAreaView style={styles.safeArea}>
        <SkyBackground />
        <FamilyHistoryView />
      </SafeAreaView>
    );
  }

  if (isLoading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <SkyBackground />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={NB.primary} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
        <SkyBackground />
      <ScrollView showsVerticalScrollIndicator={false} style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        <View style={styles.header}>
          <Text style={styles.title}>ประวัติ</Text>
          <Text style={styles.subtitle}>ภาพรวมและการบันทึกประวัติ</Text>
        </View>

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

        <Text style={styles.sectionHeader}>ประวัติย้อนหลัง</Text>

        {recentLogs.map((log) => (
          <View key={log.id} style={styles.logCard}>
            <View style={styles.logHeader}>
              <Text style={styles.logDate}>
                {new Date(log.logDate).toLocaleDateString("th-TH", {
                  year: "numeric", month: "short", day: "numeric"
                })}
              </Text>
              {log.mood && <Text style={styles.logMood}>{log.mood}</Text>}
            </View>
            <View style={styles.logBody}>
              <View style={styles.logStat}>
                <Feather name="minus-circle" size={16} color={NB.danger} />
                <Text style={styles.logStatText}>สูบไป {log.cigarettesSmoked} มวน</Text>
              </View>
              <View style={styles.logStat}>
                <Feather name="activity" size={16} color={NB.amber} />
                <Text style={styles.logStatText}>ความอยาก {log.cravingCount} ครั้ง</Text>
              </View>
            </View>
            {log.notes ? (
              <Text style={styles.logNotes}>{log.notes}</Text>
            ) : null}
          </View>
        ))}

        {hasMore && (
          <Pressable 
            style={styles.nextButton}
            onPress={() => loadMoreLogs()}
          >
            <Text style={styles.nextButtonText}>โหลดเพิ่มเติม</Text>
          </Pressable>
        )}

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: NB.bg, overflow: "hidden" },
  scroll: { flex: 1 },
  scrollContent: { padding: 24, paddingTop: 44, paddingBottom: 140 },
  loadingContainer: { flex: 1, justifyContent: "center", alignItems: "center" },
  header: { marginBottom: 28 },
  title: { fontFamily: NB.font, fontSize: 32, lineHeight: 42, fontWeight: "800", color: NB.text },
  subtitle: { fontFamily: NB.font, fontSize: 16, color: NB.textDim, marginTop: 6, lineHeight: 24 },
  
  statsCard: { paddingVertical: 24, paddingHorizontal: 14, borderRadius: NB.r.xl, backgroundColor: NB.surface, marginBottom: 24, ...NB.shadow.md },
  statRow: { flexDirection: "row", alignItems: "center" },
  statItem: { flex: 1, alignItems: "center" },
  statValue: { fontFamily: NB.font, fontSize: 36, lineHeight: 44, fontWeight: "800", color: NB.primary },
  statLabel: { fontFamily: NB.font, fontSize: 13, color: NB.textDim, fontWeight: "500", marginTop: 2, textAlign: "center" },
  statDivider: { width: 1, height: 44, backgroundColor: NB.line },

  sectionHeader: { fontFamily: NB.font, fontSize: 24, fontWeight: "800", color: NB.text, marginBottom: 16 },
  logCard: { backgroundColor: NB.surface, padding: 18, borderRadius: NB.r.md, marginBottom: 12, ...NB.shadow.md },
  logHeader: { flexDirection: "row", justifyContent: "space-between", marginBottom: 12 },
  logDate: { fontFamily: NB.font, fontSize: 16, fontWeight: "700", color: NB.text },
  logMood: { fontFamily: NB.body, fontSize: 14 },
  logBody: { flexDirection: "row", gap: 16, marginBottom: 8 },
  logStat: { flexDirection: "row", alignItems: "center", gap: 6 },
  logStatText: { fontFamily: NB.font, fontSize: 15, color: NB.textDim },
  logNotes: { fontFamily: NB.font, fontSize: 14, color: NB.textMute, fontStyle: "italic", marginTop: 8 },
  
  nextButton: { minHeight: 52, justifyContent: "center", backgroundColor: NB.primaryDim, borderRadius: NB.r.pill, alignItems: "center", marginTop: 12, borderWidth: 1, borderColor: NB.primaryLine },
  nextButtonText: { fontFamily: NB.font, color: NB.primary, fontWeight: "700", fontSize: 16 },
  
  // Family view specific styles
  summaryGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between" },
  summaryItem: { width: "30%", alignItems: "center", marginBottom: 16 },
  summaryValue: { fontFamily: NB.font, fontSize: 22, fontWeight: "800", color: NB.text, marginTop: 4 },
  summaryLabel: { fontFamily: NB.body, fontSize: 13, color: NB.textMute, textAlign: "center", marginTop: 2 },
  pageText: { fontFamily: NB.font, fontSize: 13, color: NB.textMute, fontWeight: "600" },
  paginationControls: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 16, paddingHorizontal: 16 },
  pageButton: { flexDirection: "row", alignItems: "center", gap: 4, minHeight: 48, paddingHorizontal: 14, backgroundColor: NB.primaryDim, borderRadius: NB.r.pill },
  pageButtonDisabled: { backgroundColor: NB.bg2 },
  pageButtonText: { color: NB.primary, fontWeight: "600" },
  activityBadges: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: NB.line },
  activityBadge: { fontFamily: NB.body, backgroundColor: NB.bg2, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, fontSize: 13, color: NB.textDim, fontWeight: "500", overflow: "hidden" },
});

const familyStyles = StyleSheet.create({
  // Tab Navigation
  tabBar: {
    flexDirection: 'row',
    backgroundColor: NB.surface,
    borderRadius: NB.r.pill,
    padding: 4,
    marginBottom: 24, ...NB.shadow.md },
  tab: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    minHeight: 48,
    borderRadius: NB.r.pill,
  },
  tabActive: {
    backgroundColor: NB.primaryDim,
    borderWidth: 1,
    borderColor: NB.primaryLine,
  },
  tabText: { fontFamily: NB.font,
    fontSize: 15,
    fontWeight: '600',
    color: NB.textMute,
  },
  tabTextActive: {
    color: NB.primary,
  },

  // XP Banner
  xpBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderRadius: NB.r.lg,
    padding: 20,
    marginBottom: 20,
  },
  xpLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  xpLabel: { fontFamily: NB.body,
    fontSize: 12,
    color: NB.textMute,
    fontWeight: '500',
  },
  xpValue: { fontFamily: NB.font,
    fontSize: 22,
    fontWeight: '800',
    color: NB.amber,
  },
  xpBadge: {
    backgroundColor: NB.amberDim,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  xpBadgeText: { fontFamily: NB.font,
    color: NB.amber,
    fontWeight: '800',
    fontSize: 14,
  },

  // Summary Grid
  summaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  summaryBox: {
    width: '47%',
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
  },
  summaryIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  summaryBoxValue: { fontFamily: NB.font,
    fontSize: 24,
    fontWeight: '800',
    color: NB.text,
    marginBottom: 2,
  },
  summaryBoxLabel: { fontFamily: NB.body,
    fontSize: 12,
    color: NB.textDim,
    fontWeight: '500',
    textAlign: 'center',
  },

  // Empty State
  emptyState: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyText: { fontFamily: NB.body,
    marginTop: 12,
    color: NB.textMute,
    fontSize: 14,
  },

  // Trend Card
  trendCard: {
    backgroundColor: NB.surface,
    borderRadius: NB.r.lg,
    padding: 20,
    marginBottom: 16,
    alignItems: 'center', ...NB.shadow.md },
  trendHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  trendStatus: { fontFamily: NB.font,
    fontSize: 20,
    fontWeight: '800',
  },
  trendSubtext: { fontFamily: NB.body,
    fontSize: 12,
    color: NB.textMute,
  },

  // Chart
  chartCard: {
    backgroundColor: NB.surface,
    borderRadius: NB.r.lg,
    padding: 20,
    marginBottom: 16, ...NB.shadow.md },
  chartTitle: { fontFamily: NB.font,
    fontSize: 15,
    fontWeight: '700',
    color: NB.text,
    marginBottom: 16,
  },
  yAxisLabels: {
    position: 'absolute',
    left: 0,
    top: 40,
    bottom: 20,
    width: 24,
    justifyContent: 'space-between',
    zIndex: 1,
  },
  yLabel: { fontFamily: NB.body,
    fontSize: 11,
    color: NB.textMute,
    textAlign: 'right',
  },
  chartScroll: {
    marginLeft: 28,
  },
  barsContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    height: 160,
    gap: 4,
    paddingTop: 24,
  },
  barCol: {
    alignItems: 'center',
    justifyContent: 'flex-end',
    width: 28,
    height: '100%',
  },
  barTopValue: { fontFamily: NB.font,
    fontSize: 11,
    fontWeight: '700',
    color: NB.textDim,
    marginBottom: 2,
  },
  chartBar: {
    width: 20,
    borderRadius: 4,
    minHeight: 4,
  },
  barBottomLabel: { fontFamily: NB.body,
    fontSize: 11,
    color: NB.textMute,
    marginTop: 4,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 16,
    gap: 6,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendText: { fontFamily: NB.body,
    fontSize: 12,
    color: NB.textMute,
  },

  // XP Summary Card
  xpSummaryCard: {
    backgroundColor: NB.surfaceHi,
    borderRadius: NB.r.lg,
    padding: 20,
    marginBottom: 16,
  },
  xpSummaryTop: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  xpSummaryLabel: { fontFamily: NB.body,
    fontSize: 12,
    color: NB.text,
    opacity: 0.9,
  },
  xpSummaryValue: { fontFamily: NB.font,
    fontSize: 24,
    fontWeight: '800',
    color: NB.text,
  },
  xpProgressBar: {
    height: 8,
    backgroundColor: NB.lineStrong,
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 8,
  },
  xpProgressFill: {
    height: '100%',
    backgroundColor: NB.surface,
    borderRadius: 4,
  },
  xpProgressText: { fontFamily: NB.body,
    fontSize: 12,
    color: NB.text,
    opacity: 0.9,
    textAlign: 'center',
  },

  // Quick Stats
  quickStats: {
    flexDirection: 'row',
    backgroundColor: NB.surface,
    borderRadius: 20,
    padding: 18, ...NB.shadow.md },
  quickStatItem: {
    flex: 1,
    alignItems: 'center',
  },
  quickStatValue: { fontFamily: NB.font,
    fontSize: 20,
    fontWeight: '800',
    color: NB.text,
  },
  quickStatLabel: { fontFamily: NB.font,
    fontSize: 12,
    color: NB.textMute,
    fontWeight: '600',
    marginTop: 2,
  },
  quickStatDivider: {
    width: 1,
    height: 30,
    backgroundColor: NB.line,
    alignSelf: 'center',
  },
});
