import { rememberPin } from "@/components/PinLock";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { View, Text, Pressable, Switch, TextInput, StyleSheet, Linking } from "react-native";
import { Feather } from "@expo/vector-icons";
import { api } from "@/lib/api";

const OA_URL = "https://lin.ee/xwrSHNg";
const GREEN = "#06C755";

type S = Record<string, any>;

function Stepper({ label, value, min, max, step = 1, fmt, onChange }: { label: string; value: number; min: number; max: number; step?: number; fmt?: (v: number) => string; onChange: (v: number) => void }) {
  const set = (d: number) => onChange(Math.min(max, Math.max(min, value + d)));
  return (
    <View style={st.row}>
      <Text style={st.label}>{label}</Text>
      <View style={st.stepper}>
        <Pressable accessibilityRole="button" accessibilityLabel={`ลด${label}`} style={st.stepBtn} onPress={() => set(-step)}><Feather name="minus" size={16} color="#34433C" /></Pressable>
        <Text style={st.stepVal}>{fmt ? fmt(value) : value}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={`เพิ่ม${label}`} style={st.stepBtn} onPress={() => set(step)}><Feather name="plus" size={16} color="#34433C" /></Pressable>
      </View>
    </View>
  );
}

const hh = (h: number) => `${String(h).padStart(2, "0")}:00`;

/** LINE: link code, reminder settings, and the 4-digit PIN. Drop it into the profile screen. */
export default function LineSettings() {
  const [data, setData] = useState<{ linked: boolean; settings: S | null; hasPin: boolean } | null>(null);
  const [code, setCode] = useState<{ code: string; expiresAt: number } | null>(null);
  const [left, setLeft] = useState(0);
  const [msg, setMsg] = useState("");
  const [pin, setPin] = useState("");
  const [curPin, setCurPin] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async () => {
    try {
      const r = await api.lineGetSettings();
      if (r.data) setData(r.data);
    } catch {
      /* offline: keep what is shown */
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  // While a code is showing: count down, and look for the link every 4 seconds.
  useEffect(() => {
    if (!code || data?.linked) return;
    const id = setInterval(() => {
      const s = Math.max(0, Math.round((code.expiresAt - Date.now()) / 1000));
      setLeft(s);
      if (!s) setCode(null);
    }, 1000);
    const poll = setInterval(load, 4000);
    return () => { clearInterval(id); clearInterval(poll); };
  }, [code, data?.linked, load]);

  const say = (t: string) => {
    setMsg(t);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setMsg(""), 3000);
  };

  const getCode = async () => {
    try {
      const r = await api.lineLinkCode();
      if (r.data) {
        setCode({ code: r.data.code, expiresAt: new Date(r.data.expiresAt).getTime() });
        setLeft(600);
      }
    } catch {
      say("รับรหัสไม่ได้ ตรวจสอบอินเทอร์เน็ต");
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
      setCode(null);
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

  const s = data?.settings;
  const mmss = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;

  return (
    <View style={st.card}>
      <View style={st.head}>
        <View style={st.icon}><Feather name="message-circle" size={18} color="#fff" /></View>
        <View style={{ flex: 1 }}>
          <Text style={st.title}>เชื่อมต่อ LINE</Text>
          <Text style={st.sub}>{data?.linked ? "เชื่อมแล้ว · รับการแจ้งเตือนทาง LINE" : "รับการเตือนและบันทึกผ่านแชท LINE ได้"}</Text>
        </View>
      </View>

      {data && !data.linked && (
        <>
          {code ? (
            <View style={st.codeBox}>
              <Text style={st.code} accessibilityLabel={`รหัส ${code.code.split("").join(" ")}`}>{code.code}</Text>
              <Text style={st.sub}>พิมพ์รหัสนี้ส่งในแชท LINE OA · หมดอายุใน {mmss}</Text>
              <Pressable style={st.greenBtn} onPress={() => Linking.openURL(OA_URL)}><Text style={st.greenText}>เปิด LINE OA</Text></Pressable>
            </View>
          ) : (
            <Pressable style={st.greenBtn} onPress={getCode} accessibilityRole="button"><Text style={st.greenText}>รับรหัส 4 หลัก</Text></Pressable>
          )}
        </>
      )}

      {data?.linked && s && (
        <>
          <View style={st.row}><Text style={st.label}>เปิดการแจ้งเตือน</Text><Switch value={!!s.enabled} onValueChange={(v) => save({ enabled: v })} trackColor={{ true: GREEN }} /></View>
          {s.enabled && (
            <>
              <View style={st.row}><Text style={st.label}>เตือนเมื่อไม่ได้บันทึก</Text><Switch value={!!s.remindNoLog} onValueChange={(v) => save({ remindNoLog: v })} trackColor={{ true: GREEN }} /></View>
              {s.remindNoLog && (
                <>
                  <Stepper label="หลังไม่บันทึก (วัน)" value={s.noLogDays} min={1} max={30} onChange={(v) => save({ noLogDays: v })} />
                  <Stepper label="เวลาเตือน" value={s.remindHour} min={0} max={23} fmt={(v) => `${hh(v).slice(0, 3)}${String(s.remindMinute).padStart(2, "0")}`} onChange={(v) => save({ remindHour: v })} />
                  <Stepper label="นาที" value={s.remindMinute} min={0} max={55} step={5} onChange={(v) => save({ remindMinute: v })} />
                </>
              )}
              <View style={st.row}><Text style={st.label}>เคล็ดลับช่วงอยากสูบ</Text><Switch value={!!s.remindCraving} onValueChange={(v) => save({ remindCraving: v })} trackColor={{ true: GREEN }} /></View>
              {s.remindCraving && <Stepper label="เวลา" value={s.cravingHour} min={0} max={23} fmt={hh} onChange={(v) => save({ cravingHour: v })} />}
              <View style={st.row}><Text style={st.label}>กำลังใจรายวัน</Text><Switch value={!!s.remindQuote} onValueChange={(v) => save({ remindQuote: v })} trackColor={{ true: GREEN }} /></View>
              {s.remindQuote && <Stepper label="เวลา" value={s.quoteHour} min={0} max={23} fmt={hh} onChange={(v) => save({ quoteHour: v })} />}
              <View style={st.row}><Text style={st.label}>แจ้งเมื่อครบหลักไมล์</Text><Switch value={!!s.remindMilestone} onValueChange={(v) => save({ remindMilestone: v })} trackColor={{ true: GREEN }} /></View>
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
        <TextInput style={st.input} value={curPin} onChangeText={(t) => setCurPin(t.replace(/\D/g, ""))} placeholder="รหัสเดิม" keyboardType="number-pad" secureTextEntry maxLength={4} accessibilityLabel="รหัสเดิม" />
      )}
      <TextInput style={st.input} value={pin} onChangeText={(t) => setPin(t.replace(/\D/g, ""))} placeholder="รหัสใหม่ 4 หลัก" keyboardType="number-pad" secureTextEntry maxLength={4} accessibilityLabel="รหัสใหม่" />
      <View style={{ flexDirection: "row", gap: 10 }}>
        <Pressable style={[st.greenBtn, { flex: 1 }]} onPress={() => savePin(pin)} accessibilityRole="button"><Text style={st.greenText}>{data?.hasPin ? "เปลี่ยนรหัส" : "ตั้งรหัส"}</Text></Pressable>
        {data?.hasPin && <Pressable style={[st.ghostBtn, { flex: 1 }]} onPress={() => savePin(null)} accessibilityRole="button"><Text style={st.ghostText}>ปิดรหัส</Text></Pressable>}
      </View>
      {!!msg && <Text style={st.msg} accessibilityLiveRegion="polite">{msg}</Text>}
    </View>
  );
}

const st = StyleSheet.create({
  card: { padding: 18, borderRadius: 20, backgroundColor: "#ffffff", borderWidth: 1, borderColor: "rgba(0,0,0,0.08)", marginBottom: 20 },
  head: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 12 },
  icon: { width: 38, height: 38, borderRadius: 19, backgroundColor: GREEN, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 15, fontWeight: "700", color: "#1C2B26" },
  sub: { fontSize: 12, color: "#6B776F", marginTop: 2 },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 6 },
  label: { fontSize: 13, color: "#4E5B55", flexShrink: 1, paddingRight: 8 },
  stepper: { flexDirection: "row", alignItems: "center", gap: 6 },
  stepBtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: "#EFE8DA", alignItems: "center", justifyContent: "center" },
  stepVal: { minWidth: 48, textAlign: "center", fontSize: 14, fontWeight: "700", color: "#1C2B26" },
  codeBox: { alignItems: "center", paddingVertical: 8, gap: 8 },
  code: { fontSize: 44, fontWeight: "800", letterSpacing: 10, color: "#1C2B26" },
  greenBtn: { backgroundColor: GREEN, borderRadius: 14, paddingVertical: 12, paddingHorizontal: 18, alignItems: "center" },
  greenText: { color: "#fff", fontWeight: "700", fontSize: 14 },
  ghostBtn: { borderRadius: 14, paddingVertical: 12, paddingHorizontal: 18, alignItems: "center", borderWidth: 1, borderColor: "rgba(0,0,0,0.12)", marginTop: 8 },
  ghostText: { color: "#4E5B55", fontWeight: "600", fontSize: 14 },
  divider: { height: 1, backgroundColor: "rgba(0,0,0,0.06)", marginVertical: 14 },
  input: { borderWidth: 1, borderColor: "rgba(0,0,0,0.12)", borderRadius: 12, padding: 10, fontSize: 16, marginVertical: 6, color: "#1C2B26" },
  msg: { marginTop: 10, fontSize: 13, color: "#4E5B55", textAlign: "center" },
});
