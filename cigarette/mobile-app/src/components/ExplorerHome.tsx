import React, { useEffect, useState } from "react";
import { View, Text, ScrollView, Pressable, StyleSheet, Platform, SafeAreaView } from "react-native";
import { useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useAuth } from "@/contexts/AuthContext";
import { wallet } from "@/games/engine/economy";
import { NB } from "@/constants/theme";

const font = (web: string, native: string) => Platform.select({ web, default: native });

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
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.wrap}>
          <Text style={styles.hello}>ยินดีต้อนรับ</Text>
          <Text style={styles.sub}>
            คุณกำลังลองใช้งาน{user?.displayId ? ` · รหัส ${user.displayId}` : ""} ไม่ต้องตอบคำถามอะไรทั้งสิ้น
          </Text>

          <Pressable style={styles.hero} onPress={() => router.push("/(tabs)/games" as any)} accessibilityRole="button">
            <View style={styles.heroIcon}>
              <Feather name="play" size={28} color={NB.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroTitle}>เล่นเกมผ่อนคลาย</Text>
              <Text style={styles.heroText}>เกมไขปริศนา หมากรุก เกมกับเพื่อน และอื่นๆ อีกหลายสิบเกม เล่นกับบอทหรือเพื่อนในเครื่องเดียวกันก็ได้</Text>
              {Platform.OS === "web" ? <Text style={styles.coins}>เหรียญของคุณ {coins.toLocaleString()}</Text> : null}
            </View>
            <Feather name="chevron-right" size={22} color={NB.primary} />
          </Pressable>

          <Text style={styles.label}>พร้อมแล้วค่อยเลือก ไม่ต้องรีบ</Text>

          <Pressable
            style={styles.row}
            onPress={() => router.push({ pathname: "/onboarding", params: { as: "smoker" } } as any)}
            accessibilityRole="button"
          >
            <View style={[styles.rowIcon, { backgroundColor: NB.primaryDim }]}>
              <Feather name="wind" size={22} color={NB.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>อยากเริ่มเลิกสูบ</Text>
              <Text style={styles.rowText}>ตั้งแผนและติดตามวันที่ไม่สูบ เหรียญและความคืบหน้าที่มีอยู่จะอยู่ต่อ</Text>
            </View>
            <Feather name="chevron-right" size={20} color={NB.textMute} />
          </Pressable>

          <Pressable
            style={styles.row}
            onPress={() => router.push({ pathname: "/onboarding", params: { as: "follower" } } as any)}
            accessibilityRole="button"
          >
            <View style={[styles.rowIcon, { backgroundColor: NB.dangerDim }]}>
              <Feather name="heart" size={22} color={NB.danger} />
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
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: NB.bg },
  scroll: { alignItems: "center", paddingHorizontal: 22, paddingTop: 72, paddingBottom: 140 },
  wrap: { width: "100%", maxWidth: 520 },
  hello: { fontFamily: font("'Kanit', sans-serif", "Kanit"), fontSize: 40, lineHeight: 50, fontWeight: "800", color: NB.text },
  sub: { fontFamily: font("'Prompt', sans-serif", "Prompt"), fontSize: 16, color: NB.textDim, marginTop: 8, marginBottom: 26, lineHeight: 24 },
  hero: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    backgroundColor: NB.primaryDim,
    borderWidth: 1,
    borderColor: NB.primaryLine,
    borderRadius: NB.r.xl,
    padding: 22,
    marginBottom: 32,
  },
  heroIcon: { width: 60, height: 60, borderRadius: 30, backgroundColor: NB.bg, alignItems: "center", justifyContent: "center" },
  heroTitle: { fontFamily: font("'Kanit', sans-serif", "Kanit"), fontSize: 22, fontWeight: "800", color: NB.primary },
  heroText: { fontFamily: font("'Prompt', sans-serif", "Prompt"), fontSize: 15, color: NB.text, marginTop: 4, lineHeight: 22 },
  coins: { fontFamily: font("'Prompt', sans-serif", "Prompt"), fontSize: 15, fontWeight: "700", color: NB.amber, marginTop: 8 },
  label: { fontFamily: font("'Prompt', sans-serif", "Prompt"), fontSize: 15, fontWeight: "600", color: NB.textMute, marginBottom: 12 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    backgroundColor: NB.surface,
    borderRadius: NB.r.lg,
    padding: 18,
    marginBottom: 12,
    minHeight: 80,
    borderWidth: 1,
    borderColor: NB.line,
  },
  rowIcon: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center" },
  rowTitle: { fontFamily: font("'Kanit', sans-serif", "Kanit"), fontSize: 17, fontWeight: "700", color: NB.text },
  rowText: { fontFamily: font("'Prompt', sans-serif", "Prompt"), fontSize: 15, color: NB.textDim, marginTop: 2, lineHeight: 22 },
  note: { flexDirection: "row", gap: 10, backgroundColor: NB.bg2, borderWidth: 1, borderColor: NB.line, borderRadius: NB.r.md, padding: 16, marginTop: 12 },
  noteText: { flex: 1, fontFamily: font("'Prompt', sans-serif", "Prompt"), fontSize: 15, lineHeight: 22, color: NB.textDim },
});
