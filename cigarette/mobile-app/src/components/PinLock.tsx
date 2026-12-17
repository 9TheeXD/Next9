import React, { useCallback, useEffect, useRef, useState } from "react";
import { View, Text, Pressable, StyleSheet, Platform, AppState } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Feather } from "@expo/vector-icons";
import { api } from "@/lib/api";
import { NB } from "@/constants/theme";
import BreathRing from "@/components/BreathRing";

const FLAG = "@nb_pin_hash"; // sha-256 of the PIN, kept on this device so the lock also works offline
const IDLE_MS = 2 * 60 * 1000; // ask again after the app was away for this long

async function sha(pin: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("nb:" + pin));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Called by the settings screen after the PIN was set (pin) or removed (null). */
export async function rememberPin(pin: string | null) {
  if (!pin) await AsyncStorage.removeItem(FLAG).catch(() => {});
  else await AsyncStorage.setItem(FLAG, await sha(pin)).catch(() => {});
}

/** Full-screen 4-digit lock. Shown only when the user set a PIN; checks the server, falls back to the device copy offline. */
export default function PinLock() {
  const [locked, setLocked] = useState(false);
  const [digits, setDigits] = useState("");
  const [msg, setMsg] = useState("");
  const away = useRef(0);

  useEffect(() => {
    let live = true;
    AsyncStorage.getItem(FLAG).then((h) => live && h && setLocked(true)).catch(() => {});
    // Learn about a PIN that was set on another device
    api.lineGetSettings().then((r: any) => {
      if (!live || !r?.data) return;
      if (r.data.hasPin) AsyncStorage.getItem(FLAG).then((h) => !h && setLocked(true));
      else AsyncStorage.removeItem(FLAG).catch(() => {});
    }).catch(() => {});
    const sub = AppState.addEventListener("change", (s) => {
      if (s !== "active") away.current = Date.now();
      else if (away.current && Date.now() - away.current > IDLE_MS) AsyncStorage.getItem(FLAG).then((h) => h && setLocked(true));
    });
    const vis = () => {
      if (document.hidden) away.current = Date.now();
      else if (away.current && Date.now() - away.current > IDLE_MS) AsyncStorage.getItem(FLAG).then((h) => h && setLocked(true));
    };
    if (Platform.OS === "web") document.addEventListener("visibilitychange", vis);
    return () => {
      live = false;
      sub.remove();
      if (Platform.OS === "web") document.removeEventListener("visibilitychange", vis);
    };
  }, []);

  const submit = useCallback(async (pin: string) => {
    try {
      await api.linePinCheck(pin);
      await rememberPin(pin);
      setLocked(false);
    } catch (e: any) {
      const text = String(e?.message || "");
      if (/Too many|429/.test(text)) setMsg("ใส่ผิดหลายครั้ง รอสักครู่แล้วลองใหม่");
      else if (/Wrong PIN|403/.test(text)) setMsg("รหัสไม่ถูกต้อง");
      else {
        // offline: compare with the copy on this device
        const h = await AsyncStorage.getItem(FLAG);
        if (h && h === (await sha(pin))) setLocked(false);
        else setMsg("รหัสไม่ถูกต้อง");
      }
    }
    setDigits("");
  }, []);

  const press = (d: string) => {
    if (digits.length >= 4) return;
    const next = digits + d;
    setMsg("");
    setDigits(next);
    if (next.length === 4) submit(next);
  };

  if (!locked) return null;
  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "⌫"];
  return (
    <View style={st.wrap} accessibilityViewIsModal>
      <View style={{ alignItems: "center", justifyContent: "center", width: 150, height: 150 }}>
        <BreathRing size={150} style={{ position: "absolute" }} />
        <Feather name="lock" size={28} color={NB.primary} />
      </View>
      <Text style={st.title}>ใส่รหัส 4 หลัก</Text>
      <View style={st.dots}>
        {[0, 1, 2, 3].map((i) => (
          <View key={i} style={[st.dot, i < digits.length && st.dotOn]} />
        ))}
      </View>
      <Text style={st.msg}>{msg || " "}</Text>
      <View style={st.pad}>
        {keys.map((k, i) =>
          k === "" ? (
            <View key={i} style={st.key} />
          ) : (
            <Pressable
              key={i}
              style={({ pressed }) => [st.key, st.keyBtn, pressed && { backgroundColor: "rgba(94,224,193,0.2)" }]}
              onPress={() => (k === "⌫" ? setDigits(digits.slice(0, -1)) : press(k))}
              accessibilityRole="button"
              accessibilityLabel={k === "⌫" ? "ลบ" : k}
            >
              <Text style={st.keyText}>{k}</Text>
            </Pressable>
          )
        )}
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  wrap: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, zIndex: 9999, backgroundColor: NB.bg, alignItems: "center", justifyContent: "center", gap: 14 },
  title: { fontFamily: NB.font, color: NB.text, fontSize: 26, fontWeight: "800" },
  dots: { flexDirection: "row", gap: 16, marginTop: 6 },
  dot: { width: 16, height: 16, borderRadius: 8, borderWidth: 2, borderColor: NB.primaryLine },
  dotOn: { backgroundColor: NB.primary, borderColor: NB.primary },
  msg: { color: NB.danger, fontSize: 14, minHeight: 20 },
  pad: { width: 270, flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 12 },
  key: { width: 80, height: 64, alignItems: "center", justifyContent: "center", borderRadius: 32 },
  keyBtn: { backgroundColor: NB.surface },
  keyText: { fontFamily: NB.font, color: NB.text, fontSize: 26, fontWeight: "700" },
});
