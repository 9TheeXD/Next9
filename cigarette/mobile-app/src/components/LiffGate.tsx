import React, { useCallback, useEffect, useState } from "react";
import { View, Text, TextInput, StyleSheet, ActivityIndicator, ScrollView } from "react-native";
import { Feather } from "@expo/vector-icons";
import { NB } from "@/constants/theme";
import { SkyBackground, Rise, Card } from "@/components/Sky";
import AnimatedButton from "@/components/AnimatedButton";
import { setToken } from "@/lib/api";
import { isLiff, liffIdToken } from "@/lib/liff";
import { pinJustChecked } from "@/components/PinLock";

const API = process.env.EXPO_PUBLIC_API_URL || "http://localhost:3000/api";

type Step = "loading" | "code" | "pin" | "lineFailed";

/** Inside LINE (LIFF) the app signs in with the LINE account before anything else mounts; elsewhere it renders children as is. */
export default function LiffGate({ children }: { children: React.ReactNode }) {
  const [step, setStep] = useState<Step | "ready">(isLiff ? "loading" : "ready");
  const [idToken, setIdToken] = useState("");
  const [value, setValue] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const send = useCallback(async (tk: string, extra: { code?: string; pin?: string }) => {
    setBusy(true);
    try {
      const res = await fetch(`${API}/line/session`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ idToken: tk, ...extra }) });
      const j = await res.json().catch(() => ({}));
      const d = j.data || {};
      if (d.step === "token" && d.token) {
        await setToken(d.token);
        pinJustChecked();
        setStep("ready");
        return;
      }
      setValue("");
      setStep(d.step === "needPin" ? "pin" : d.step === "notLinked" ? "code" : "lineFailed");
      setMsg(
        j.error === "locked" ? `ใส่รหัสผิดหลายครั้ง รออีก ${d.mins} นาทีแล้วลองใหม่`
        : j.error === "bad_code" ? "รหัสไม่ถูกต้อง ลองดูในแอปอีกครั้ง"
        : j.error === "wrong_pin" ? (d.wait ? `ใส่ผิดหลายครั้ง รออีก ${Math.ceil(d.wait / 60)} นาที` : "รหัส PIN ไม่ถูกต้อง")
        : j.error && d.step !== "lineFailed" ? "มีบางอย่างผิดพลาด ลองอีกครั้ง"
        : ""
      );
    } catch {
      setMsg("เชื่อมต่อไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่");
    } finally {
      setBusy(false);
    }
  }, []);

  const start = useCallback(async () => {
    setStep("loading");
    setMsg("");
    try {
      const tk = await liffIdToken();
      if (!tk) return setStep("lineFailed");
      setIdToken(tk);
      await send(tk, {});
    } catch {
      setStep("lineFailed");
    }
  }, [send]);

  useEffect(() => {
    if (isLiff) void start();
  }, [start]);

  if (step === "ready") return <>{children}</>;

  const isCode = step === "code";
  const clean = isCode ? value.replace(/\s/g, "").toLowerCase() : value;
  const valid = isCode ? /^[a-z]{2}\d{4}$/.test(clean) : /^\d{4}$/.test(clean);
  const submit = () => valid && !busy && send(idToken, isCode ? { code: clean } : { pin: clean });

  return (
    <View style={st.wrap}>
      <SkyBackground variant="calm" />
      <ScrollView contentContainerStyle={st.scroll} keyboardShouldPersistTaps="handled">
        {step === "loading" ? (
          <View style={st.center}>
            <ActivityIndicator size="large" color={NB.primary} />
            <Text style={st.sub}>กำลังเข้าสู่ระบบด้วย LINE...</Text>
          </View>
        ) : step === "lineFailed" ? (
          <Rise style={st.center}>
            <View style={[st.orb, { backgroundColor: NB.danger }]}><Feather name="wifi-off" size={28} color={NB.onPrimary} /></View>
            <Text style={st.title} accessibilityRole="header">เข้าสู่ระบบ LINE ไม่สำเร็จ</Text>
            <Text style={st.sub}>{msg || "ปิดหน้านี้แล้วเปิดใหม่จากเมนูใน LINE"}</Text>
            <AnimatedButton title="ลองอีกครั้ง" onPress={start} style={st.btn} />
          </Rise>
        ) : (
          <Rise style={st.center}>
            <View style={st.orb}><Feather name={isCode ? "link" : "lock"} size={28} color={NB.onPrimary} /></View>
            <Text style={st.title} accessibilityRole="header">{isCode ? "ใส่รหัสเชื่อม LINE จากแอป" : "ใส่รหัส PIN 4 หลัก"}</Text>
            {isCode ? (
              <Card style={st.card}>
                <Text style={st.stepText}><Text style={st.num}>1  </Text>เปิดแอป Next Breath แล้วไปที่ "โปรไฟล์"</Text>
                <View style={st.hair} />
                <Text style={st.stepText}><Text style={st.num}>2  </Text>ดูรหัสที่การ์ด "เชื่อมต่อ LINE" เช่น ab1234</Text>
              </Card>
            ) : (
              <Text style={st.sub}>รหัสเดียวกับที่ใช้เปิดแอป</Text>
            )}
            <TextInput
              value={value}
              onChangeText={(t) => {
                setMsg("");
                setValue(isCode ? t.replace(/[^a-zA-Z0-9]/g, "").slice(0, 6) : t.replace(/\D/g, "").slice(0, 4));
              }}
              onSubmitEditing={submit}
              placeholder={isCode ? "ab1234" : "••••"}
              placeholderTextColor={NB.textMute}
              autoCapitalize="none"
              autoCorrect={false}
              autoFocus
              secureTextEntry={!isCode}
              keyboardType={isCode ? "default" : "number-pad"}
              maxLength={isCode ? 6 : 4}
              style={st.input}
              accessibilityLabel={isCode ? "รหัสเชื่อม LINE" : "รหัส PIN"}
            />
            <Text style={st.msg} accessibilityLiveRegion="polite">{msg || " "}</Text>
            <AnimatedButton title={busy ? "กำลังตรวจ..." : isCode ? "เชื่อมเลย" : "เข้าสู่แอป"} onPress={submit} disabled={!valid || busy} style={st.btn} />
          </Rise>
        )}
      </ScrollView>
    </View>
  );
}

const st = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: NB.bg },
  scroll: { flexGrow: 1, justifyContent: "center", padding: 24 },
  center: { alignItems: "center", gap: 14, width: "100%", maxWidth: 420, alignSelf: "center" },
  orb: { width: 72, height: 72, borderRadius: 36, backgroundColor: NB.primary, alignItems: "center", justifyContent: "center", marginBottom: 6, ...NB.shadow.lg, shadowColor: NB.primary, shadowOpacity: 0.35 },
  title: { fontFamily: NB.font, color: NB.text, fontSize: 24, lineHeight: 34, fontWeight: "800", textAlign: "center" },
  sub: { fontFamily: NB.body, color: NB.textDim, fontSize: 16, lineHeight: 25, textAlign: "center" },
  card: { width: "100%", padding: 18, gap: 12 },
  stepText: { fontFamily: NB.body, color: NB.textDim, fontSize: 16, lineHeight: 25 },
  num: { fontFamily: NB.font, color: NB.primary, fontWeight: "800" },
  hair: { height: 1, backgroundColor: NB.line },
  input: { width: "100%", height: 64, borderRadius: NB.r.md, backgroundColor: NB.surface, borderWidth: 1, borderColor: NB.primaryLine, textAlign: "center", fontFamily: NB.font, fontSize: 28, fontWeight: "700", color: NB.text, letterSpacing: 6, ...NB.shadow.sm },
  msg: { fontFamily: NB.body, color: NB.danger, fontSize: 15, lineHeight: 22, minHeight: 22, textAlign: "center" },
  btn: { width: "100%" },
});
