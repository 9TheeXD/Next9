import React from "react";
import { View, Text, StyleSheet, ScrollView, SafeAreaView, Pressable } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { NB } from "@/constants/theme";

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
      <ScrollView showsVerticalScrollIndicator={false} style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        <View pointerEvents="none" style={styles.glow} />
        <View style={styles.header}>
          <Text style={styles.title}>คำแนะนำสำหรับผู้ติดตาม</Text>
          <Text style={styles.subtitle}>แนวทางในการดูแลและช่วยเหลือผู้ที่กำลังเลิกบุหรี่</Text>
        </View>

        <View style={styles.contentContainer}>
          {guidanceItems.map((item, index) => (
            <View key={index} style={styles.card}>
              <View style={[styles.iconContainer, { backgroundColor: NB.surfaceHi }]}>
                <Feather name={item.icon as any} size={28} color={item.color} />
              </View>
              <View style={styles.cardContent}>
                <Text style={styles.cardTitle}>{item.title}</Text>
                <Text style={styles.cardDesc}>{item.desc}</Text>
              </View>
            </View>
          ))}
        </View>

        <View style={styles.bottomSection}>
          <Text style={styles.bottomText}>
            ความอดทนและความเข้าใจจากคนรอบข้าง คือพลังสำคัญที่จะช่วยให้เขาเลิกบุหรี่ได้สำเร็จ!
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: NB.bg },
  glow: { position: "absolute", top: -140, right: -120, width: 360, height: 360, borderRadius: 180, backgroundColor: NB.primaryDim, opacity: 0.45 },
  scroll: { flex: 1 },
  scrollContent: { padding: 24, paddingBottom: 120 },
  header: { marginBottom: 28, marginTop: 8 },
  title: { fontSize: 34, fontWeight: "800", color: NB.text, marginBottom: 8, lineHeight: 44 },
  subtitle: { fontSize: 16, color: NB.textDim, lineHeight: 24 },
  contentContainer: { gap: 12 },
  card: {
    backgroundColor: NB.surface,
    borderRadius: NB.r.xl,
    borderWidth: 1,
    borderColor: NB.line,
    padding: 20,
    flexDirection: "row",
    gap: 16,
  },
  iconContainer: { width: 56, height: 56, borderRadius: 28, justifyContent: "center", alignItems: "center", borderWidth: 1, borderColor: NB.line },
  cardContent: { flex: 1 },
  cardTitle: { fontSize: 19, fontWeight: "800", color: NB.text, marginBottom: 6, lineHeight: 26 },
  cardDesc: { fontSize: 16, color: NB.textDim, lineHeight: 25 },
  bottomSection: {
    marginTop: 28,
    padding: 24,
    backgroundColor: NB.primaryDim,
    borderRadius: NB.r.xl,
    borderWidth: 1,
    borderColor: NB.primaryLine,
  },
  bottomText: { fontSize: 18, fontWeight: "700", color: NB.primary, lineHeight: 28 },
});
