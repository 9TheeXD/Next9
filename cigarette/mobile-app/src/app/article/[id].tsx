import React, { useEffect } from "react";
import { View, Text, StyleSheet, ScrollView, SafeAreaView, Pressable } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { ARTICLES, ACTION_STEPS } from "@/utils/planContent";
import { useGamification } from "@/contexts/GamificationContext";
import { api } from "@/lib/api";
import { NB } from "@/constants/theme";
import { SkyBackground, GlassSurface, Rise } from "@/components/Sky";

export default function ArticleScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { completeDailyMission, addXP } = useGamification();

  // Find either an article or an action step
  const articleData = ARTICLES.find((a) => a.id === id);
  const stepData = ACTION_STEPS.find((s) => s.id === id);

  const title = articleData ? articleData.title : (stepData ? `ขั้นที่ ${stepData.stepNumber}: ${stepData.title}` : "ไม่พบเนื้อหา");
  const content = articleData ? articleData.content : (stepData ? stepData.content : "");

  // Grant XP for reading an article
  useEffect(() => {
    if (articleData || stepData) {
      completeDailyMission('article');
      addXP(5, `อ่านบทความ: ${(articleData?.title || stepData?.title || '').substring(0, 20)}...`);
      api.postLog({ articlesRead: 1 }).catch(() => {});
      api.postActionLog({ action: "READ_ARTICLE", details: `อ่านบทความ/คำแนะนำ: ${articleData?.title || stepData?.title}` }).catch(() => {});
    }
  }, [id]);

  // Simple Markdown-like renderer for the content
  const renderContent = (text: string) => {
    if (!text) return null;
    
    return text.split('\n').map((line, index) => {
      // Bold text (e.g., **text**)
      const parts = line.split(/(\*\*.*?\*\*)/g);
      
      return (
        <Text key={index} style={[styles.paragraph, line.startsWith('-') ? styles.listItem : null]}>
          {parts.map((part, i) => {
            if (part.startsWith('**') && part.endsWith('**')) {
              return <Text key={i} style={styles.boldText}>{part.slice(2, -2)}</Text>;
            }
            return <Text key={i}>{part}</Text>;
          })}
        </Text>
      );
    });
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <SkyBackground variant="calm" />
      <ScrollView showsVerticalScrollIndicator={false} style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        <Rise i={0}>
          <View style={styles.hero}>
            <View style={styles.headerIconContainer}>
              <Feather name={(articleData?.icon || stepData?.icon || "file-text") as any} size={30} color={NB.onPrimary} />
            </View>
            <Text style={styles.title} accessibilityRole="header">{title}</Text>
          </View>
        </Rise>
        {content ? (
          <Rise i={1}>
            <View style={styles.contentContainer}>{renderContent(content)}</View>
          </Rise>
        ) : null}
      </ScrollView>
      {/* Floating glass back button: fixed chrome over the scrolling article. */}
      <GlassSurface style={styles.backGlass}>
        <Pressable onPress={() => router.replace('/(tabs)/knowledge')} style={styles.backButton} accessibilityRole="button" accessibilityLabel="กลับไปหน้าความรู้">
          <Feather name="arrow-left" size={22} color={NB.text} />
        </Pressable>
      </GlassSurface>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: NB.bg, overflow: "hidden" },
  backGlass: { position: "absolute", top: 14, left: 16, width: 48, height: 48, borderRadius: 24, zIndex: 5 },
  backButton: { width: 48, height: 48, justifyContent: "center", alignItems: "center" },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 24, paddingTop: 80, paddingBottom: 80, width: "100%", maxWidth: 680, alignSelf: "center" },
  hero: { marginBottom: 20 },
  headerIconContainer: { width: 64, height: 64, borderRadius: 32, backgroundColor: NB.primary, justifyContent: "center", alignItems: "center", marginBottom: 18, ...NB.shadow.md, shadowColor: NB.primary, shadowOpacity: 0.3 },
  title: { fontFamily: NB.font, fontSize: 30, fontWeight: "800", color: NB.text, lineHeight: 42 },
  contentContainer: { backgroundColor: NB.surface, borderRadius: NB.r.lg, paddingHorizontal: 22, paddingTop: 22, paddingBottom: 8, ...NB.shadow.md },
  paragraph: { fontFamily: NB.body, fontSize: 17, color: NB.textDim, lineHeight: 30, marginBottom: 14 },
  listItem: { paddingLeft: 12, marginLeft: 8 },
  boldText: { fontWeight: "700", color: NB.text },
});
