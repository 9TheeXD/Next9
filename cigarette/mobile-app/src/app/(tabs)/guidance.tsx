import React from "react";
import { View, Text, StyleSheet, ScrollView, SafeAreaView, Pressable } from "react-native";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { NB } from "@/constants/theme";
import { SkyBackground, Rise } from "@/components/Sky";

export default function GuidanceScreen() {
  const router = useRouter();

  const guidanceItems = [
    {
      title: "ให้กำลังใจ ไม่จับผิด",
      desc: "การเลิกบุหรี่เป็นเรื่องยาก ผู้สูบมักจะมีความเครียดสูง ควรให้กำลังใจในวันที่เขาทำได้ดี และไม่ตำหนิในวันที่เขาพลาดสูบไปบ้าง ให้มองว่าเป็นการเริ่มต้นใหม่",
      icon: "heart",
      color: NB.danger
    },
    {
      title: "ชวนทำกิจกรรมเบี่ยงเบนความสนใจ",
      desc: "เมื่อผู้สูบมีอาการอยากบุหรี่ ให้ชวนไปทำกิจกรรมอื่น เช่น เดินเล่น ออกกำลังกาย ดื่มน้ำเย็น หรือชวนคุยเรื่องอื่นเพื่อดึงความสนใจออกจากความอยาก",
      icon: "activity",
      color: NB.primary
    },
    {
      title: "จัดสภาพแวดล้อมให้เหมาะสม",
      desc: "ช่วยเก็บอุปกรณ์การสูบบุหรี่ เช่น ที่เขี่ยบุหรี่ ไฟแช็ก ออกจากสายตา และพยายามหลีกเลี่ยงการพาไปในสถานที่ที่มีคนสูบบุหรี่เยอะๆ",
      icon: "home",
      color: NB.primary
    },
    {
      title: "รับฟังด้วยความเข้าใจ",
      desc: "บางครั้งผู้สูบอาจมีอารมณ์หงุดหงิดง่ายจากการขาดนิโคติน ให้พยายามรับฟังด้วยความใจเย็น ไม่โต้เถียง และเข้าใจว่าเป็นอาการชั่วคราว",
      icon: "headphones",
      color: NB.amber
    },
    {
      title: "ชื่นชมกับความสำเร็จเล็กๆ",
      desc: "เมื่อเขาสามารถลดจำนวนบุหรี่ลงได้ หรือไม่สูบเลยในแต่ละวัน ให้ชื่นชมและให้รางวัลเล็กๆ น้อยๆ เพื่อสร้างแรงจูงใจในการเลิกต่อไป",
      icon: "star",
      color: NB.amber
    }
  ];

  return (
    <SafeAreaView style={styles.safeArea}>
      <SkyBackground />
      <ScrollView showsVerticalScrollIndicator={false} style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        <View style={styles.column}>
        <Rise i={0} style={styles.header}>
          <Text style={styles.title}>คำแนะนำสำหรับผู้ติดตาม</Text>
          <Text style={styles.subtitle}>แนวทางในการดูแลและช่วยเหลือผู้ที่กำลังเลิกบุหรี่</Text>
        </Rise>

        <Rise i={1} style={styles.contentContainer}>
          {guidanceItems.map((item, index) => (
            <View key={index} style={[styles.card, index < guidanceItems.length - 1 && styles.cardLine]}>
              <Feather name={item.icon as any} size={24} color={item.color} style={styles.icon} />
              <View style={styles.cardContent}>
                <Text style={styles.cardTitle}>{item.title}</Text>
                <Text style={styles.cardDesc}>{item.desc}</Text>
              </View>
            </View>
          ))}
        </Rise>

        <Rise i={2} style={styles.bottomSection}>
          <LinearGradient colors={[NB.primaryDeep, NB.primary, NB.primarySoft]} locations={[0, 0.5, 1]} start={{ x: 0, y: 0 }} end={{ x: 1.6, y: 1.6 }} style={StyleSheet.absoluteFill} />
          <Feather name="heart" size={22} color={NB.onPrimary} />
          <Text style={styles.bottomText}>
            ความอดทนและความเข้าใจจากคนรอบข้าง คือพลังสำคัญที่จะช่วยให้เขาเลิกบุหรี่ได้สำเร็จ
          </Text>
        </Rise>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: NB.bg, overflow: "hidden" },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 24, paddingBottom: 140, alignItems: "center" },
  column: { width: "100%", maxWidth: 560 },
  header: { paddingTop: 28, marginBottom: 22 },
  title: { fontFamily: NB.font, fontSize: 32, fontWeight: "800", color: NB.text, lineHeight: 42 },
  subtitle: { fontFamily: NB.body, fontSize: 16, color: NB.textDim, lineHeight: 25, marginTop: 6 },
  contentContainer: { backgroundColor: NB.surface, borderRadius: NB.r.lg, paddingHorizontal: 20, ...NB.shadow.md },
  card: { flexDirection: "row", gap: 16, paddingVertical: 20 },
  cardLine: { borderBottomWidth: 1, borderBottomColor: NB.line },
  icon: { marginTop: 3, width: 26 },
  cardContent: { flex: 1 },
  cardTitle: { fontFamily: NB.font, fontSize: 18, fontWeight: "800", color: NB.text, marginBottom: 4, lineHeight: 26 },
  cardDesc: { fontFamily: NB.body, fontSize: 16, color: NB.textDim, lineHeight: 25 },
  bottomSection: { marginTop: 20, padding: 24, borderRadius: NB.r.xl, overflow: "hidden", gap: 10, ...NB.shadow.lg, shadowColor: NB.primary, shadowOpacity: 0.32 },
  bottomText: { fontFamily: NB.font, fontSize: 18, fontWeight: "700", color: NB.onPrimary, lineHeight: 28 },
});
