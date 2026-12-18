import React, { useEffect, useState } from "react";
import { View, Text, ScrollView, Pressable, StyleSheet, Platform, SafeAreaView } from "react-native";
import { useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useAuth } from "@/contexts/AuthContext";
import { wallet } from "@/games/engine/economy";
import { NB } from "@/constants/theme";
import { LinearGradient } from "expo-linear-gradient";
import { SkyBackground, Rise, webData } from "@/components/Sky";

/** Home for "try the app" accounts: no quit data, just games and an easy way to pick a path later. */
export default function ExplorerHome() {
  const router = useRouter();
  const { user } = useAuth();
  const [coins, setCoins] = useState(0);

  useEffect(() => {
    if (Platform.OS !== "web") return;
    setCoins(wallet.coins());
    return wallet.subscribe(setCoins);
  }, []);

  return (
    <SafeAreaView style={styles.safe}>
      <SkyBackground />
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.wrap}>
          <Rise i={0}>
          <Text style={styles.hello}>ยินดีต้อนรับ</Text>
          <Text style={styles.sub}>
            คุณกำลังลองใช้งาน{user?.displayId ? ` · รหัส ${user.displayId}` : ""} ไม่ต้องตอบคำถามอะไรทั้งสิ้น
          </Text>
          </Rise>

          <Rise i={1}>
          <Pressable style={({ pressed }) => [styles.hero, pressed && styles.pressed]} onPress={() => router.push("/(tabs)/games" as any)} accessibilityRole="button" {...webData({ nbPress: "1" })}>
            <LinearGradient colors={[NB.primaryDeep, NB.primary, NB.primarySoft]} locations={[0, 0.5, 1]} start={{ x: 0, y: 0 }} end={{ x: 1.6, y: 1.6 }} style={StyleSheet.absoluteFill} />
            <View style={styles.heroIcon}>
              <Feather name="play" size={28} color={NB.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroTitle}>เล่นเกมผ่อนคลาย</Text>
              <Text style={styles.heroText}>เกมไขปริศนา หมากรุก เกมกับเพื่อน และอื่นๆ อีกหลายสิบเกม เล่นกับบอทหรือเพื่อนในเครื่องเดียวกันก็ได้</Text>
              {Platform.OS === "web" ? <Text style={styles.coins}>เหรียญของคุณ {coins.toLocaleString()}</Text> : null}
            </View>
            <Feather name="chevron-right" size={22} color={NB.onPrimary} />
          </Pressable>
          </Rise>

          <Rise i={2}>
          <Text style={styles.label}>พร้อมแล้วค่อยเลือก ไม่ต้องรีบ</Text>

          <Pressable
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            onPress={() => router.push({ pathname: "/onboarding", params: { as: "smoker" } } as any)}
            accessibilityRole="button"
          >
            <View style={[styles.rowIcon, { backgroundColor: NB.primary }]}>
              <Feather name="wind" size={22} color={NB.onPrimary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>อยากเริ่มเลิกสูบ</Text>
              <Text style={styles.rowText}>ตั้งแผนและติดตามวันที่ไม่สูบ เหรียญและความคืบหน้าที่มีอยู่จะอยู่ต่อ</Text>
            </View>
            <Feather name="chevron-right" size={20} color={NB.textMute} />
          </Pressable>

          <Pressable
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            onPress={() => router.push({ pathname: "/onboarding", params: { as: "follower" } } as any)}
            accessibilityRole="button"
          >
            <View style={[styles.rowIcon, { backgroundColor: NB.danger }]}>
              <Feather name="heart" size={22} color={NB.onDanger} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>อยากช่วยคนใกล้ตัว</Text>
              <Text style={styles.rowText}>ส่งกำลังใจให้คนที่คุณห่วงด้วยรหัส 4 หลักของเขา</Text>
            </View>
            <Feather name="chevron-right" size={20} color={NB.textMute} />
          </Pressable>

          <View style={styles.note}>
            <Feather name="phone-call" size={18} color={NB.primary} style={{ marginTop: 2 }} />
            <Text style={styles.noteText}>ถ้าคนรอบตัวอยากเลิกบุหรี่ สายด่วนเลิกบุหรี่ 1600 โทรฟรี มีผู้ให้คำปรึกษา</Text>
          </View>
          </Rise>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: NB.bg, overflow: "hidden" },
  scroll: { alignItems: "center", paddingHorizontal: 24, paddingTop: 56, paddingBottom: 140 },
  wrap: { width: "100%", maxWidth: 560 },
  pressed: { transform: [{ scale: 0.97 }] },
  hello: { fontFamily: NB.font, fontSize: 40, lineHeight: 52, fontWeight: "800", color: NB.text },
  sub: { fontFamily: NB.body, fontSize: 16, color: NB.textDim, marginTop: 6, marginBottom: 24, lineHeight: 25 },
  hero: { flexDirection: "row", alignItems: "center", gap: 14, borderRadius: NB.r.xl, padding: 22, marginBottom: 32, overflow: "hidden", ...NB.shadow.lg, shadowColor: NB.primary, shadowOpacity: 0.32 },
  heroIcon: { width: 60, height: 60, borderRadius: 30, backgroundColor: NB.surface, alignItems: "center", justifyContent: "center" },
  heroTitle: { fontFamily: NB.font, fontSize: 22, lineHeight: 30, fontWeight: "800", color: NB.onPrimary },
  heroText: { fontFamily: NB.body, fontSize: 15, color: NB.onPrimary, marginTop: 4, lineHeight: 22 },
  coins: { fontFamily: NB.font, fontSize: 15, fontWeight: "700", color: NB.onPrimary, marginTop: 8 },
  label: { fontFamily: NB.font, fontSize: 18, lineHeight: 26, fontWeight: "700", color: NB.text, marginBottom: 12 },
  row: { flexDirection: "row", alignItems: "center", gap: 14, backgroundColor: NB.surface, borderRadius: NB.r.lg, padding: 18, marginBottom: 12, minHeight: 80, ...NB.shadow.md },
  rowIcon: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center" },
  rowTitle: { fontFamily: NB.font, fontSize: 17, lineHeight: 25, fontWeight: "700", color: NB.text },
  rowText: { fontFamily: NB.body, fontSize: 15, color: NB.textDim, marginTop: 2, lineHeight: 22 },
  note: { flexDirection: "row", gap: 10, backgroundColor: NB.primaryDim, borderRadius: NB.r.md, padding: 16, marginTop: 12 },
  noteText: { flex: 1, fontFamily: NB.body, fontSize: 15, lineHeight: 22, color: NB.text },
});
