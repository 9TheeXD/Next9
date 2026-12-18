import React, { useState, useEffect, useCallback } from "react";
import { View, Text, StyleSheet, ScrollView, SafeAreaView, Pressable, Platform, DeviceEventEmitter, BackHandler } from "react-native";
import { useRouter, useLocalSearchParams, useFocusEffect } from "expo-router";
import { Feather } from "@expo/vector-icons";
import QuizCard from "@/components/QuizCard";
import { QUIZ_BANK } from "@/utils/quizBank";
import { ACTION_STEPS, ARTICLES, RECOVERY_TIMELINE } from "@/utils/planContent";
import { useAppSounds } from "@/hooks/useAppSounds";
import QuitToolkit from "@/components/QuitToolkit";
import { NB } from "@/constants/theme";
import { SkyBackground, Rise, webData } from "@/components/Sky";

type PlanTab = "MINE" | "PLAN" | "QUIZ";
const PLAN_TABS: PlanTab[] = ["MINE", "PLAN", "QUIZ"];

export default function PlanDashboardScreen() {
  const params = useLocalSearchParams<{ tab?: string }>();
  const [activeTab, setActiveTab] = useState<PlanTab>(
    PLAN_TABS.includes(params.tab?.toUpperCase() as PlanTab) ? (params.tab!.toUpperCase() as PlanTab) : "MINE"
  );
  const router = useRouter();

  useEffect(() => {
    if (params.tab) {
      const t = params.tab.toUpperCase();
      if (PLAN_TABS.includes(t as PlanTab)) {
        setActiveTab(t as PlanTab);
      }
    }
  }, [params.tab]);

  const changeTab = (v: PlanTab) => {
    setActiveTab(v);
    router.setParams({ tab: v });
  };

  const { playClick } = useAppSounds();

  useEffect(() => {
    const sub = DeviceEventEmitter.addListener('reset_tab_knowledge', () => {
      if (activeTab !== "MINE") changeTab("MINE");
    });
    return () => sub.remove();
  }, [activeTab]);

  useFocusEffect(
    useCallback(() => {
      const onBackPress = () => {
        if (activeTab !== "MINE") {
          changeTab("MINE");
          return true;
        }
        return false;
      };
      const sub = BackHandler.addEventListener('hardwareBackPress', onBackPress);
      return () => sub.remove();
    }, [activeTab])
  );

  // Filter articles by category
  const truthArticles = ARTICLES.filter(a => a.category === "TRUTH" || a.category === "BRAIN_TRICKS" || a.category === "DANGER_TIMES");
  const storyArticles = ARTICLES.filter(a => a.category === "STORY");

  const renderActionSteps = () => (
    <Rise i={0} style={styles.section}>
      <Text style={styles.sectionTitle}>เริ่มยังไงดี</Text>
      <Text style={styles.sectionDesc}>ทำตาม 5 ขั้นตอนนี้เพื่อเตรียมพร้อมสำหรับชีวิตไร้ควัน</Text>
      
      <View style={styles.stepContainer}>
        {ACTION_STEPS.map((step, index) => (
          <Pressable
            key={step.id}
            style={({ pressed }) => [styles.stepCard, index < ACTION_STEPS.length - 1 && styles.stepLine, pressed && { backgroundColor: NB.surfaceHi }]}
            accessibilityRole="button"
            onPress={() => { playClick(); router.push(`/article/${step.id}` as any); }}
          >
            <View style={styles.stepNumberContainer}>
              <Text style={styles.stepNumber}>{step.stepNumber}</Text>
            </View>
            <View style={styles.stepContent}>
              <Text style={styles.stepTitle}>{step.title}</Text>
              <Text style={styles.stepShortDesc}>{step.shortDesc}</Text>
            </View>
            <Feather name="chevron-right" size={20} color={NB.textMute} />
          </Pressable>
        ))}
      </View>
    </Rise>
  );

  const renderTimeline = () => (
    <Rise i={2} style={styles.section}>
      <Text style={styles.sectionTitle}>ไทม์ไลน์ร่างกายของคุณ</Text>
      <Text style={styles.sectionDesc}>ดูว่าร่างกายคุณฟื้นฟูอย่างไรบ้างเมื่อเวลาผ่านไป</Text>
      
      <View style={styles.timelineContainer}>
        {RECOVERY_TIMELINE.map((event, index) => (
          <View key={event.id} style={styles.timelineEvent}>
            <View style={styles.timelineLine}>
              <View style={[styles.timelineDot, event.milestone && styles.timelineDotActive]} />
              {index < RECOVERY_TIMELINE.length - 1 && <View style={styles.timelineLineVertical} />}
            </View>
            <View style={styles.timelineEventContent}>
              <Text style={[styles.timelineTime, event.milestone && { color: NB.primary }]}>{event.time}</Text>
              <Text style={styles.timelineTitle}>{event.title}</Text>
              <Text style={styles.timelineDesc}>{event.description}</Text>
            </View>
          </View>
        ))}
      </View>
    </Rise>
  );

  const renderArticleList = (title: string, desc: string, articles: typeof ARTICLES, i: number) => (
    <Rise i={i} style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <Text style={styles.sectionDesc}>{desc}</Text>
      
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.horizontalScroll}>
        {articles.map(article => (
          <Pressable
            key={article.id}
            style={({ pressed }) => [styles.articleCard, pressed && { transform: [{ scale: 0.97 }] }]}
            accessibilityRole="button"
            {...webData({ nbPress: "1" })}
            onPress={() => { playClick(); router.push(`/article/${article.id}` as any); }}
          >
            <Feather name={article.icon as any} size={26} color={article.color} style={styles.articleIcon} />
            <Text style={styles.articleTitle} numberOfLines={2}>{article.title}</Text>
            <Text style={styles.articleExcerpt} numberOfLines={3}>{article.excerpt}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </Rise>
  );

  const renderQuiz = () => (
    <Rise i={0} style={styles.quizList}>
      <Text style={styles.sectionTitle}>แบบทดสอบความรู้</Text>
      <Text style={styles.sectionDesc}>ทดสอบความเข้าใจและรับเหรียญรางวัล</Text>
      <View style={styles.quizCards}>
      {QUIZ_BANK.map((topic) => (
        <QuizCard
          key={topic.id}
          id={topic.id}
          title={topic.title}
          description={topic.description}
          icon={topic.icon}
          color={topic.color}
          questionCount={topic.questions.length}
        />
      ))}
      </View>
    </Rise>
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <SkyBackground />
      <View style={styles.header}>
        <Text style={styles.title}>แผนลงมือทำ</Text>
        <Text style={styles.subtitle}>เหตุผล แผนรับมือ และความรู้ ที่ช่วยให้คุณเลิกได้จริง</Text>
        
        {/* Tab Switcher */}
        <View style={styles.tabContainer}>
          <Pressable
            style={[styles.tab, activeTab === "MINE" && styles.activeTab]}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === "MINE" }}
            onPress={() => { playClick(); changeTab("MINE"); }}
          >
            <Text style={[styles.tabText, activeTab === "MINE" && styles.activeTabText]}>แผนของฉัน</Text>
          </Pressable>
          <Pressable 
            style={[styles.tab, activeTab === "PLAN" && styles.activeTab]}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === "PLAN" }} 
            onPress={() => { playClick(); changeTab("PLAN"); }}
          >
            <Text style={[styles.tabText, activeTab === "PLAN" && styles.activeTabText]}>คู่มือ</Text>
          </Pressable>
          <Pressable 
            style={[styles.tab, activeTab === "QUIZ" && styles.activeTab]}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === "QUIZ" }} 
            onPress={() => { playClick(); changeTab("QUIZ"); }}
          >
            <Text style={[styles.tabText, activeTab === "QUIZ" && styles.activeTabText]}>แบบทดสอบ</Text>
          </Pressable>
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        <View style={styles.column}>
        {activeTab === "MINE" ? (
          <QuitToolkit onStartRescue={() => router.push("/sos?view=RESCUE" as any)} />
        ) : activeTab === "PLAN" ? (
          <>
            {renderActionSteps()}
            {renderArticleList("ความจริงที่คนไม่พูดถึง", "รู้ทันกลลวงของสมองและอันตรายที่มองไม่เห็น", truthArticles, 1)}
            {renderTimeline()}
            {renderArticleList("แรงบันดาลใจ", "เรื่องราวจากคนที่ทำสำเร็จ คุณไม่ได้สู้คนเดียว", storyArticles, 3)}
          </>
        ) : (
          renderQuiz()
        )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: NB.bg, overflow: "hidden" },
  header: { width: "100%", maxWidth: 608, alignSelf: "center", paddingHorizontal: 24, paddingTop: 28, paddingBottom: 8 },
  title: { fontFamily: NB.font, fontSize: 32, lineHeight: 42, fontWeight: "800", color: NB.text },
  subtitle: { fontFamily: NB.body, fontSize: 16, lineHeight: 25, color: NB.textDim, marginTop: 6 },
  tabContainer: { flexDirection: "row", backgroundColor: NB.surface, borderRadius: NB.r.pill, padding: 5, marginTop: 18, ...NB.shadow.md },
  tab: { flex: 1, minHeight: 48, justifyContent: "center", alignItems: "center", borderRadius: NB.r.pill },
  activeTab: { backgroundColor: NB.primary, ...NB.shadow.sm, shadowColor: NB.primary, shadowOpacity: 0.3 },
  tabText: { fontFamily: NB.font, fontSize: 15, fontWeight: "600", color: NB.textDim },
  activeTabText: { color: NB.onPrimary, fontWeight: "800" },
  scroll: { flex: 1 },
  scrollContent: { paddingBottom: 140, alignItems: "center" },
  column: { width: "100%", maxWidth: 608 },

  section: { paddingTop: 28 },
  sectionTitle: { fontFamily: NB.font, fontSize: 22, lineHeight: 30, fontWeight: "700", color: NB.text, paddingHorizontal: 24 },
  sectionDesc: { fontFamily: NB.body, fontSize: 15, lineHeight: 22, color: NB.textMute, paddingHorizontal: 24, marginTop: 2, marginBottom: 14 },

  stepContainer: { marginHorizontal: 24, backgroundColor: NB.surface, borderRadius: NB.r.lg, overflow: "hidden", ...NB.shadow.md },
  stepCard: { flexDirection: "row", alignItems: "center", paddingVertical: 16, paddingHorizontal: 18, minHeight: 76 },
  stepLine: { borderBottomWidth: 1, borderBottomColor: NB.line },
  stepNumberContainer: { width: 44, height: 44, borderRadius: 22, backgroundColor: NB.primary, justifyContent: "center", alignItems: "center", marginRight: 16 },
  stepNumber: { fontFamily: NB.font, fontSize: 18, fontWeight: "800", color: NB.onPrimary },
  stepContent: { flex: 1 },
  stepTitle: { fontFamily: NB.font, fontSize: 17, lineHeight: 25, fontWeight: "700", color: NB.text },
  stepShortDesc: { fontFamily: NB.body, fontSize: 15, lineHeight: 21, color: NB.textDim },

  horizontalScroll: { paddingHorizontal: 24, paddingTop: 2, paddingBottom: 22, gap: 14 },
  articleCard: { width: 248, backgroundColor: NB.surface, padding: 20, borderRadius: NB.r.lg, ...NB.shadow.md },
  articleIcon: { marginBottom: 14 },
  articleTitle: { fontFamily: NB.font, fontSize: 17, fontWeight: "700", color: NB.text, marginBottom: 6, lineHeight: 25 },
  articleExcerpt: { fontFamily: NB.body, fontSize: 15, color: NB.textDim, lineHeight: 22 },

  timelineContainer: { marginHorizontal: 24, paddingTop: 20, paddingHorizontal: 18, paddingBottom: 4, backgroundColor: NB.surface, borderRadius: NB.r.lg, ...NB.shadow.md },
  timelineEvent: { flexDirection: "row" },
  timelineLine: { width: 24, alignItems: "center" },
  timelineDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: NB.surfaceHi, borderWidth: 2, borderColor: NB.lineStrong, marginTop: 5 },
  timelineDotActive: { backgroundColor: NB.primary, borderColor: NB.primary },
  timelineLineVertical: { flex: 1, width: 2, backgroundColor: NB.line, marginVertical: 4 },
  timelineEventContent: { flex: 1, paddingLeft: 8, paddingBottom: 20 },
  timelineTime: { fontFamily: NB.font, fontSize: 14, fontWeight: "700", color: NB.textDim, marginBottom: 2 },
  timelineTitle: { fontFamily: NB.font, fontSize: 17, lineHeight: 25, fontWeight: "700", color: NB.text, marginBottom: 2 },
  timelineDesc: { fontFamily: NB.body, fontSize: 15, color: NB.textDim, lineHeight: 22 },

  quizList: { paddingTop: 28 },
  quizCards: { paddingHorizontal: 24, gap: 12 },
});
