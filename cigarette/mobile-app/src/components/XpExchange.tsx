import React, { useEffect, useState } from "react";
import { View, Text, Pressable, StyleSheet, Platform } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useAuth } from "@/contexts/AuthContext";
import { useGamification, XP_BUY_COST, XP_SELL_PER_COIN } from "@/contexts/GamificationContext";
import { NB } from "@/constants/theme";
import { wallet } from "@/games/engine/economy";

const PACKS = [10, 50, 100];

/** Trade coins for XP and back. Only for people on the quit plan (the others have no XP). */
export default function XpExchange() {
  const { user } = useAuth();
  const { xp, buyXP, sellXP } = useGamification();
  const [open, setOpen] = useState(false);
  const [coins, setCoins] = useState(0);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    if (Platform.OS !== "web") return;
    setCoins(wallet.coins());
    return wallet.subscribe(setCoins);
  }, []);

  if (Platform.OS !== "web" || user?.role !== "SMOKER") return null;

  const buy = (n: number) => {
    setNote(buyXP(n) ? `ได้ ${n} XP แล้ว` : `เหรียญไม่พอ ต้องใช้ ${(n * XP_BUY_COST).toLocaleString()} เหรียญ`);
  };
  const sell = (n: number) => {
    const got = sellXP(n);
    setNote(got > 0 ? `ได้ ${got} เหรียญแล้ว` : `XP ไม่พอ ต้องมีอย่างน้อย ${n} XP`);
  };

  return (
    <View style={styles.card}>
      <Pressable style={styles.head} onPress={() => setOpen((o) => !o)} accessibilityRole="button" accessibilityState={{ expanded: open }}>
        <Feather name="repeat" size={18} color={NB.primary} />
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>แลกเหรียญ ⇄ XP</Text>
          <Text style={styles.sub}>
            มี {coins.toLocaleString()} เหรียญ · {xp.toLocaleString()} XP
          </Text>
        </View>
        <Feather name={open ? "chevron-up" : "chevron-down"} size={20} color={NB.textMute} />
      </Pressable>
      {open ? (
        <View style={{ marginTop: 10, gap: 10 }}>
          <Text style={styles.rate}>
            ซื้อ XP: {XP_BUY_COST} เหรียญต่อ 1 XP · ขาย XP: {XP_SELL_PER_COIN} XP ได้ 1 เหรียญ
          </Text>
          <View style={styles.row}>
            {PACKS.map((n) => (
              <Pressable key={`b${n}`} style={[styles.btn, styles.buy]} onPress={() => buy(n)} accessibilityRole="button">
                <Text style={styles.btnTop}>+{n} XP</Text>
                <Text style={styles.btnSub}>{(n * XP_BUY_COST).toLocaleString()} เหรียญ</Text>
              </Pressable>
            ))}
          </View>
          <View style={styles.row}>
            {PACKS.map((n) => (
              <Pressable key={`s${n * 2}`} style={[styles.btn, styles.sell]} onPress={() => sell(n * 2)} accessibilityRole="button">
                <Text style={[styles.btnTop, { color: NB.amber }]}>+{n} เหรียญ</Text>
                <Text style={[styles.btnSub, { color: NB.textDim }]}>ใช้ {(n * XP_SELL_PER_COIN).toLocaleString()} XP</Text>
              </Pressable>
            ))}
          </View>
          {note ? <Text style={styles.note}>{note}</Text> : null}
          <Text style={styles.hint}>XP บอกระดับความตั้งใจเลิกบุหรี่ ขาย XP แล้วระดับอาจลดลง</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: NB.surface, borderRadius: NB.r.lg, padding: 16, borderWidth: 1, borderColor: NB.line },
  head: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 44 },
  title: { fontFamily: NB.font, fontSize: 16, fontWeight: "800", color: NB.text },
  sub: { fontFamily: NB.font, fontSize: 13, color: NB.textMute, marginTop: 2 },
  rate: { fontFamily: NB.font, fontSize: 13, color: NB.textDim },
  row: { flexDirection: "row", gap: 8 },
  btn: { flex: 1, borderRadius: NB.r.md, paddingVertical: 12, alignItems: "center", minHeight: 52 },
  buy: { backgroundColor: NB.primaryDim, borderWidth: 1, borderColor: NB.primaryLine },
  sell: { backgroundColor: NB.amberDim, borderWidth: 1, borderColor: "rgba(255,179,71,0.35)" },
  btnTop: { fontFamily: NB.font, fontSize: 15, fontWeight: "800", color: NB.primary },
  btnSub: { fontFamily: NB.font, fontSize: 12, color: NB.textDim, marginTop: 2 },
  note: { fontFamily: NB.font, fontSize: 14, fontWeight: "700", color: NB.primary, textAlign: "center" },
  hint: { fontFamily: NB.font, fontSize: 12, color: NB.textMute, textAlign: "center" },
});
