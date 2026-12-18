import { rememberPin } from "@/components/PinLock";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { View, Text, Pressable, Switch, TextInput, StyleSheet, Linking } from "react-native";
import { Feather } from "@expo/vector-icons";
import { api } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import * as Clipboard from "expo-clipboard";
import { NB } from "@/constants/theme";

const OA_URL = "https://lin.ee/xwrSHNg";
const GREEN = "#06C755";

type S = Record<string, any>;

function Stepper({ label, value, min, max, step = 1, fmt, onChange }: { label: string; value: number; min: number; max: number; step?: number; fmt?: (v: number) => string; onChange: (v: number) => void }) {
  const set = (d: number) => onChange(Math.min(max, Math.max(min, value + d)));
  return (
    <View style={st.row}>
      <Text style={st.label}>{label}</Text>
      <View style={st.stepper}>
        <Pressable accessibilityRole="button" accessibilityLabel={`ลด${label}`} style={st.stepBtn} onPress={() => set(-step)}><Feather name="minus" size={16} color={NB.text} /></Pressable>
        <Text style={st.stepVal}>{fmt ? fmt(value) : value}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={`เพิ่ม${label}`} style={st.stepBtn} onPress={() => set(step)}><Feather name="plus" size={16} color={NB.text} /></Pressable>
      </View>
    </View>
  );
}

const hh = (h: number) => `${String(h).padStart(2, "0")}:00`;

/** LINE: link code, reminder settings, and the 4-digit PIN. Drop it into the profile screen. */
export default function LineSettings() {
  const [data, setData] = useState<{ linked: boolean; settings: S | null; hasPin: boolean } | null>(null);
  const { user } = useAuth();
  const myId = user?.displayId || "";
  const [msg, setMsg] = useState("");
  const [pending, setPending] = useState<{ lineName: string | null; expiresAt: string } | null>(null);
  const [pin, setPin] = useState("");
  const [curPin, setCurPin] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async () => {
    try {
      const r = await api.lineGetSettings();
      if (r.data) setData(r.data);
      if (r.data && !r.data.linked) setPending((await api.linePending()).data ?? null);
      else setPending(null);
    } catch {
      /* offline: keep what is shown */
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  // Until the account is linked, look for the link every 4 seconds (the user is in the LINE chat meanwhile).
  useEffect(() => {
    if (!data || data.linked) return;
    const poll = setInterval(load, 4000);
    return () => clearInterval(poll);
  }, [data, load]);

  const say = (t: string) => {
    setMsg(t);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setMsg(""), 3000);
  };

  const copyId = async () => {
    try {
      await Clipboard.setStringAsync(myId);
      say("คัดลอกรหัสแล้ว");
    } catch {
      say("คัดลอกไม่ได้ จดรหัสไว้แทนนะ");
    }
  };

  const save = async (patch: S) => {
    setData((d) => (d && d.settings ? { ...d, settings: { ...d.settings, ...patch } } : d));
    try {
      await api.linePutSettings(patch);
    } catch {
      say("บันทึกไม่สำเร็จ");
      void load();
    }
  };

  const unlink = async () => {
    try {
      await api.lineUnlink();
      void load();
      say("ยกเลิกการเชื่อมต่อแล้ว");
    } catch {
      say("ทำไม่สำเร็จ");
    }
  };

  const savePin = async (next: string | null) => {
    if (next !== null && !/^\d{4}$/.test(next)) return say("รหัสต้องเป็นตัวเลข 4 หลัก");
    try {
      await api.linePinSet(next, curPin || undefined);
      await rememberPin(next);
      setPin("");
      setCurPin("");
      void load();
      say(next === null ? "ปิดรหัสแล้ว" : "ตั้งรหัสแล้ว");
    } catch (e: any) {
      say(String(e?.message || "").startsWith("429") ? "ใส่ผิดหลายครั้ง รอสักครู่" : "รหัสเดิมไม่ถูกต้อง");
    }
  };

  const respond = async (approve: boolean) => {
    setPending(null);
    try {
      await api.lineRespond(approve);
      say(approve ? "เชื่อม LINE แล้ว" : "ปฏิเสธคำขอแล้ว");
    } catch {
      say("คำขอหมดอายุหรือทำไม่สำเร็จ");
    }
    void load();
  };
  const minsLeft = pending ? Math.max(1, Math.ceil((new Date(pending.expiresAt).getTime() - Date.now()) / 60000)) : 0;

  const s = data?.settings;

  return (
    <View style={st.card}>
      <View style={st.head}>
        <View style={st.icon}><Feather name="message-circle" size={20} color={NB.onPrimary} /></View>
        <View style={{ flex: 1 }}>
          <Text style={st.title}>เชื่อมต่อ LINE</Text>
          <Text style={[st.sub, st.left]}>{data?.linked ? "เชื่อมแล้ว · รับการแจ้งเตือนทาง LINE" : "รับการเตือนและบันทึกผ่านแชท LINE ได้"}</Text>
        </View>
      </View>

      {data && !data.linked && pending && (
        <View style={st.reqBox} accessibilityLiveRegion="polite">
          <Text style={st.reqTitle}>มีคำขอเชื่อม LINE</Text>
          <Text style={[st.sub, st.left]}>จาก LINE: {pending.lineName || "ไม่ทราบชื่อ"} · หมดอายุใน {minsLeft} นาที</Text>
          <Text style={[st.sub, st.left]}>ถ้าไม่ใช่คุณที่ส่งรหัสในแชท LINE ให้กดปฏิเสธ</Text>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <Pressable style={[st.ghostBtn, { flex: 1 }]} onPress={() => respond(false)} accessibilityRole="button"><Text style={[st.ghostText, { color: NB.danger }]}>ปฏิเสธ</Text></Pressable>
            <Pressable style={[st.greenBtn, { flex: 1, marginTop: 8 }]} onPress={() => respond(true)} accessibilityRole="button"><Text style={st.greenText}>ยืนยัน</Text></Pressable>
          </View>
        </View>
      )}

      {data && !data.linked && (
        <>
          <View style={st.codeBox}>
            <Text style={st.code} accessibilityLabel={`รหัสของคุณ ${myId.split("").join(" ")}`}>{myId || "----"}</Text>
            <Text style={st.sub}>ส่งรหัสนี้ให้บอท LINE เพื่อผูกบัญชี</Text>
            <Text style={st.sub}>เพิ่มเพื่อน LINE OA ก่อน แล้วพิมพ์รหัสนี้ในแชท{data.hasPin ? " จากนั้นบอทจะขอ PIN ของคุณ" : " แล้วกลับมากดยืนยันที่นี่"}</Text>
            <View style={{ flexDirection: "row", gap: 10, alignSelf: "stretch" }}>
              <Pressable style={[st.ghostBtn, { flex: 1 }]} onPress={copyId} accessibilityRole="button"><Text style={st.ghostText}>คัดลอกรหัส</Text></Pressable>
              <Pressable style={[st.greenBtn, { flex: 1 }]} onPress={() => Linking.openURL(OA_URL)} accessibilityRole="button"><Text style={st.greenText}>เปิด LINE OA</Text></Pressable>
            </View>
          </View>
        </>
      )}

      {data?.linked && s && (
        <>
          <View style={st.row}><Text style={st.label}>เปิดการแจ้งเตือน</Text><Switch value={!!s.enabled} onValueChange={(v) => save({ enabled: v })} trackColor={{ true: NB.primary }} /></View>
          {s.enabled && (
            <>
              <View style={st.row}><Text style={st.label}>เตือนเมื่อไม่ได้บันทึก</Text><Switch value={!!s.remindNoLog} onValueChange={(v) => save({ remindNoLog: v })} trackColor={{ true: NB.primary }} /></View>
              {s.remindNoLog && (
                <>
                  <Stepper label="หลังไม่บันทึก (วัน)" value={s.noLogDays} min={1} max={30} onChange={(v) => save({ noLogDays: v })} />
                  <Stepper label="เวลาเตือน" value={s.remindHour} min={0} max={23} fmt={(v) => `${hh(v).slice(0, 3)}${String(s.remindMinute).padStart(2, "0")}`} onChange={(v) => save({ remindHour: v })} />
                  <Stepper label="นาที" value={s.remindMinute} min={0} max={55} step={5} onChange={(v) => save({ remindMinute: v })} />
                </>
              )}
              <View style={st.row}><Text style={st.label}>เคล็ดลับช่วงอยากสูบ</Text><Switch value={!!s.remindCraving} onValueChange={(v) => save({ remindCraving: v })} trackColor={{ true: NB.primary }} /></View>
              {s.remindCraving && <Stepper label="เวลา" value={s.cravingHour} min={0} max={23} fmt={hh} onChange={(v) => save({ cravingHour: v })} />}
              <View style={st.row}><Text style={st.label}>กำลังใจรายวัน</Text><Switch value={!!s.remindQuote} onValueChange={(v) => save({ remindQuote: v })} trackColor={{ true: NB.primary }} /></View>
              {s.remindQuote && <Stepper label="เวลา" value={s.quoteHour} min={0} max={23} fmt={hh} onChange={(v) => save({ quoteHour: v })} />}
              <View style={st.row}><Text style={st.label}>แจ้งเมื่อครบหลักไมล์</Text><Switch value={!!s.remindMilestone} onValueChange={(v) => save({ remindMilestone: v })} trackColor={{ true: NB.primary }} /></View>
              <Stepper label="ห้ามรบกวน เริ่ม" value={s.quietStartHour} min={0} max={23} fmt={hh} onChange={(v) => save({ quietStartHour: v })} />
              <Stepper label="ห้ามรบกวน สิ้นสุด" value={s.quietEndHour} min={0} max={23} fmt={hh} onChange={(v) => save({ quietEndHour: v })} />
            </>
          )}
          <Pressable style={st.ghostBtn} onPress={unlink} accessibilityRole="button"><Text style={st.ghostText}>เลิกเชื่อมต่อ LINE</Text></Pressable>
        </>
      )}

      <View style={st.divider} />
      <Text style={st.label}>รหัส 4 หลัก (ใช้เข้าหน้าเว็บใน LINE){data?.hasPin ? " · ตั้งไว้แล้ว" : ""}</Text>
      {data?.hasPin && (
        <TextInput style={st.input} value={curPin} onChangeText={(t) => setCurPin(t.replace(/\D/g, ""))} placeholder="รหัสเดิม" placeholderTextColor={NB.textMute} keyboardType="number-pad" secureTextEntry maxLength={4} accessibilityLabel="รหัสเดิม" />
      )}
      <TextInput style={st.input} value={pin} onChangeText={(t) => setPin(t.replace(/\D/g, ""))} placeholder="รหัสใหม่ 4 หลัก" placeholderTextColor={NB.textMute} keyboardType="number-pad" secureTextEntry maxLength={4} accessibilityLabel="รหัสใหม่" />
      <View style={{ flexDirection: "row", gap: 10 }}>
        <Pressable style={[st.greenBtn, { flex: 1 }]} onPress={() => savePin(pin)} accessibilityRole="button"><Text style={st.greenText}>{data?.hasPin ? "เปลี่ยนรหัส" : "ตั้งรหัส"}</Text></Pressable>
        {data?.hasPin && <Pressable style={[st.ghostBtn, { flex: 1 }]} onPress={() => savePin(null)} accessibilityRole="button"><Text style={st.ghostText}>ปิดรหัส</Text></Pressable>}
      </View>
      {!!msg && <Text style={st.msg} accessibilityLiveRegion="polite">{msg}</Text>}
    </View>
  );
}

const st = StyleSheet.create({
  card: { padding: 20, borderRadius: NB.r.lg, backgroundColor: NB.surface, marginBottom: 16, ...NB.shadow.md },
  head: { flexDirection: "row", alignItems: "center", gap: 14, marginBottom: 14 },
  icon: { width: 48, height: 48, borderRadius: 24, backgroundColor: GREEN, alignItems: "center", justifyContent: "center" },
  title: { fontFamily: NB.font, fontSize: 19, lineHeight: 27, fontWeight: "800", color: NB.text },
  sub: { fontFamily: NB.body, fontSize: 15, lineHeight: 22, color: NB.textDim, marginTop: 2, textAlign: "center" },
  left: { textAlign: "left" },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", minHeight: 48 },
  label: { fontFamily: NB.body, fontSize: 15, color: NB.textDim, flexShrink: 1, paddingRight: 8 },
  stepper: { flexDirection: "row", alignItems: "center", gap: 8 },
  stepBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: NB.surfaceHi, alignItems: "center", justifyContent: "center" },
  stepVal: { fontFamily: NB.font, minWidth: 56, textAlign: "center", fontSize: 16, fontWeight: "700", color: NB.text },
  codeBox: { alignItems: "center", paddingVertical: 18, paddingHorizontal: 16, gap: 6, borderRadius: NB.r.md, backgroundColor: NB.surfaceHi },
  code: { fontFamily: NB.font, fontSize: 48, lineHeight: 60, fontWeight: "800", letterSpacing: 10, color: NB.primary }, // digits only, so tracking is safe
  greenBtn: { backgroundColor: NB.primary, borderRadius: NB.r.pill, minHeight: 48, justifyContent: "center", paddingHorizontal: 20, alignItems: "center", marginTop: 8, ...NB.shadow.sm, shadowColor: NB.primary, shadowOpacity: 0.3 },
  greenText: { fontFamily: NB.font, color: NB.onPrimary, fontWeight: "800", fontSize: 16 },
  ghostBtn: { borderRadius: NB.r.pill, minHeight: 48, justifyContent: "center", paddingHorizontal: 20, alignItems: "center", borderWidth: 1, borderColor: NB.lineStrong, backgroundColor: NB.surface, marginTop: 8 },
  ghostText: { fontFamily: NB.font, color: NB.textDim, fontWeight: "600", fontSize: 16 },
  reqBox: { padding: 16, borderRadius: NB.r.md, backgroundColor: NB.amberDim, marginBottom: 12, gap: 4 },
  reqTitle: { fontFamily: NB.font, fontSize: 17, fontWeight: "800", color: NB.text },
  divider: { height: 1, backgroundColor: NB.line, marginVertical: 16 },
  input: { fontFamily: NB.body, borderWidth: 1, borderColor: NB.line, backgroundColor: NB.bg, borderRadius: NB.r.md, paddingHorizontal: 14, minHeight: 52, fontSize: 17, marginVertical: 6, color: NB.text },
  msg: { fontFamily: NB.body, marginTop: 10, fontSize: 14, color: NB.textDim, textAlign: "center" },
});
