import React, { useEffect, useState } from "react";
import { View, Text, ScrollView, Pressable, StyleSheet, Platform, SafeAreaView } from "react-native";
import { useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useAuth } from "@/contexts/AuthContext";
import { wallet } from "@/games/engine/economy";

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
              <Feather name="play" size={28} color="#1F4D3F" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroTitle}>เล่นเกมผ่อนคลาย</Text>
              <Text style={styles.heroText}>เกมไขปริศนา หมากรุก เกมกับเพื่อน และอื่นๆ อีกหลายสิบเกม เล่นกับบอทหรือเพื่อนในเครื่องเดียวกันก็ได้</Text>
              {Platform.OS === "web" ? <Text style={styles.coins}>เหรียญของคุณ {coins.toLocaleString()}</Text> : null}
            </View>
            <Feather name="chevron-right" size={22} color="#1F4D3F" />
          </Pressable>

          <Text style={styles.label}>พร้อมแล้วค่อยเลือก ไม่ต้องรีบ</Text>

          <Pressable
            style={styles.row}
            onPress={() => router.push({ pathname: "/onboarding", params: { as: "smoker" } } as any)}
            accessibilityRole="button"
          >
            <View style={[styles.rowIcon, { backgroundColor: "#FBE3DA" }]}>
              <Feather name="wind" size={22} color="#8F2B17" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>อยากเริ่มเลิกสูบ</Text>
              <Text style={styles.rowText}>ตั้งแผนและติดตามวันที่ไม่สูบ เหรียญและความคืบหน้าที่มีอยู่จะอยู่ต่อ</Text>
            </View>
            <Feather name="chevron-right" size={20} color="#A3ACA5" />
          </Pressable>

          <Pressable
            style={styles.row}
            onPress={() => router.push({ pathname: "/onboarding", params: { as: "follower" } } as any)}
            accessibilityRole="button"
          >
            <View style={[styles.rowIcon, { backgroundColor: "#FBE3DA" }]}>
              <Feather name="heart" size={22} color="#be185d" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>อยากช่วยคนใกล้ตัว</Text>
              <Text style={styles.rowText}>ส่งกำลังใจให้คนที่คุณห่วงด้วยรหัส 4 หลักของเขา</Text>
            </View>
            <Feather name="chevron-right" size={20} color="#A3ACA5" />
          </Pressable>

          <View style={styles.note}>
            <Feather name="phone-call" size={18} color="#1F4D3F" style={{ marginTop: 2 }} />
            <Text style={styles.noteText}>ถ้าคนรอบตัวอยากเลิกบุหรี่ สายด่วนเลิกบุหรี่ 1600 โทรฟรี มีผู้ให้คำปรึกษา</Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F6F0E4" },
  scroll: { alignItems: "center", paddingHorizontal: 20, paddingTop: 28, paddingBottom: 110 },
  wrap: { width: "100%", maxWidth: 520 },
  hello: { fontFamily: font("'Kanit', sans-serif", "Kanit"), fontSize: 28, fontWeight: "800", color: "#10201B" },
  sub: { fontFamily: font("'Prompt', sans-serif", "Prompt"), fontSize: 14, color: "#6B776F", marginTop: 4, marginBottom: 18, lineHeight: 21 },
  hero: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    backgroundColor: "#DDE8D6",
    borderRadius: 20,
    padding: 18,
    marginBottom: 22,
  },
  heroIcon: { width: 56, height: 56, borderRadius: 18, backgroundColor: "#ffffff", alignItems: "center", justifyContent: "center" },
  heroTitle: { fontFamily: font("'Kanit', sans-serif", "Kanit"), fontSize: 20, fontWeight: "700", color: "#1F4D3F" },
  heroText: { fontFamily: font("'Prompt', sans-serif", "Prompt"), fontSize: 13, color: "#1F4D3F", marginTop: 2, lineHeight: 19 },
  coins: { fontFamily: font("'Prompt', sans-serif", "Prompt"), fontSize: 13, fontWeight: "700", color: "#1F4D3F", marginTop: 6 },
  label: { fontFamily: font("'Prompt', sans-serif", "Prompt"), fontSize: 14, fontWeight: "600", color: "#6B776F", marginBottom: 10 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#E6DFD0",
  },
  rowIcon: { width: 44, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  rowTitle: { fontFamily: font("'Kanit', sans-serif", "Kanit"), fontSize: 16, fontWeight: "700", color: "#10201B" },
  rowText: { fontFamily: font("'Prompt', sans-serif", "Prompt"), fontSize: 13, color: "#6B776F", marginTop: 1, lineHeight: 19 },
  note: { flexDirection: "row", gap: 10, backgroundColor: "rgba(15,118,110,0.08)", borderRadius: 14, padding: 14, marginTop: 8 },
  noteText: { flex: 1, fontFamily: font("'Prompt', sans-serif", "Prompt"), fontSize: 13, lineHeight: 20, color: "#1F4D3F" },
});
