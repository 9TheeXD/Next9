import React, { useCallback, useState } from "react";
import { NB } from "@/constants/theme";
import { LinearGradient } from "expo-linear-gradient";
import { Rise } from "@/components/Sky";
import { View, Text, Pressable, StyleSheet, TextInput, Linking } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { useAuth } from "@/contexts/AuthContext";
import {
  TRIGGERS, ACTIONS, SUGGESTED, REASON_IDEAS, loadPlan, updatePlan, insights, newId, triggerLabel, actionLabel, type QuitPlan,
} from "@/lib/quitPlan";

/**
 * "แผนของฉัน": the user's reasons, if-then plans and what their craving log shows, plus the
 * withdrawal timeline and where to get proven help (quitline, medication). Apps work best together
 * with medication and counselling (Guo et al., JMIR 2023), so the help section is not an afterthought.
 */
export default function QuitToolkit({ onStartRescue }: { onStartRescue?: () => void }) {
  const { user } = useAuth();
  const [plan, setPlan] = useState<QuitPlan | null>(null);
  const [reasonText, setReasonText] = useState("");
  const [adding, setAdding] = useState(false);
  const [newTrigger, setNewTrigger] = useState<string | null>(null);
  const [newAction, setNewAction] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      loadPlan(user?.id).then(setPlan);
    }, [user?.id])
  );

  const change = async (fn: (p: QuitPlan) => QuitPlan) => setPlan(await updatePlan(user?.id, fn));

  if (!plan) return null;
  const ins = insights(plan);
  const isPod = user?.smokingType === "POD";

  const addReason = (r: string) => {
    const v = r.trim();
    if (!v || plan.reasons.includes(v)) return;
    change((p) => ({ ...p, reasons: [...p.reasons, v] }));
    setReasonText("");
  };

  const savePlan = () => {
    if (!newTrigger || !newAction) return;
    change((p) => ({
      ...p,
      plans: [...p.plans.filter((x) => x.trigger !== newTrigger), { id: newId(), trigger: newTrigger, action: newAction, createdAt: new Date().toISOString() }],
    }));
    setAdding(false);
    setNewTrigger(null);
    setNewAction(null);
  };

  return (
    <View style={styles.wrap}>
      {/* What the craving log shows: the screen's one blue lead card */}
      <Rise i={0} style={styles.lead}>
        {/* The light end stays off-card so white body text keeps 4.5:1 */}
        <LinearGradient colors={[NB.primaryDeep, NB.primary, NB.primarySoft]} locations={[0, 0.5, 1]} start={{ x: 0, y: 0 }} end={{ x: 1.6, y: 1.6 }} style={StyleSheet.absoluteFill} />
        <View style={styles.leadSun} pointerEvents="none" />
        <View style={styles.cardHead}>
          <Feather name="bar-chart-2" size={20} color={NB.onPrimary} />
          <Text style={[styles.cardTitle, styles.onLead]}>สิ่งที่เรียนรู้จากความอยากของคุณ</Text>
        </View>
        {ins.total === 0 ? (
          <>
            <Text style={styles.leadText}>ทุกครั้งที่อยากสูบ กดปุ่ม "ฉันอยากสูบตอนนี้" แอปจะช่วยรับมือ แล้วสรุปให้ว่าอะไรกระตุ้นคุณบ่อย และวิธีไหนได้ผลกับคุณที่สุด</Text>
            {onStartRescue ? (
              <Pressable style={({ pressed }) => [styles.leadBtn, pressed && styles.pressed]} onPress={onStartRescue} accessibilityRole="button">
                <Feather name="life-buoy" size={18} color={NB.primary} />
                <Text style={styles.leadBtnText}>ลองตอนนี้</Text>
              </Pressable>
            ) : null}
          </>
        ) : (
          <>
            <View style={styles.statRow}>
              <Stat n={`${ins.resisted}`} label="ครั้งที่ผ่านไปได้" />
              <Stat n={ins.avgDrop !== null ? `−${ins.avgDrop.toFixed(1)}` : "–"} label="ความอยากลดลงเฉลี่ย" />
              <Stat n={`${ins.thisWeek}`} label="ครั้งในสัปดาห์นี้" />
            </View>
            {ins.topTriggers.length ? (
              <Text style={styles.leadLine}>
                ตัวกระตุ้นบ่อยที่สุด: <Text style={styles.leadBold}>{ins.topTriggers.map((t) => triggerLabel(t.id)).join(", ")}</Text>
              </Text>
            ) : null}
            {ins.busiestHour !== null ? (
              <Text style={styles.leadLine}>
                ช่วงเวลาเสี่ยง: <Text style={styles.leadBold}>{ins.busiestHour}:00–{ins.busiestHour + 1}:00 น.</Text> ลองวางแผนกิจกรรมอื่นไว้ช่วงนี้
              </Text>
            ) : null}
            {ins.bestTool ? (
              <Text style={styles.leadLine}>
                วิธีที่ได้ผลกับคุณที่สุด: <Text style={styles.leadBold}>{actionLabel(ins.bestTool) || ins.bestTool}</Text>
              </Text>
            ) : null}
          </>
        )}
      </Rise>

      {/* Reasons */}
      <Rise i={1} style={styles.card}>
        <View style={styles.cardHead}>
          <Feather name="heart" size={18} color={NB.danger} />
          <Text style={styles.cardTitle}>เหตุผลที่ฉันอยากเลิก</Text>
        </View>
        <Text style={styles.muted}>แอปจะยกเหตุผลเหล่านี้ขึ้นมาให้อ่านตอนที่คุณอยากสูบ</Text>
        {plan.reasons.map((r) => (
          <View key={r} style={styles.reason}>
            <Text style={styles.reasonText}>{r}</Text>
            <Pressable
              onPress={() => change((p) => ({ ...p, reasons: p.reasons.filter((x) => x !== r) }))}
              style={styles.iconBtn}
              accessibilityRole="button"
              accessibilityLabel={`ลบ ${r}`}
            >
              <Feather name="x" size={16} color={NB.textMute} />
            </Pressable>
          </View>
        ))}
        <View style={styles.addRow}>
          <TextInput
            value={reasonText}
            onChangeText={setReasonText}
            placeholder="เพิ่มเหตุผลของคุณ"
            placeholderTextColor={NB.textMute}
            style={styles.input}
            onSubmitEditing={() => addReason(reasonText)}
            maxLength={80}
          />
          <Pressable style={styles.addBtn} onPress={() => addReason(reasonText)} accessibilityRole="button" accessibilityLabel="เพิ่ม">
            <Feather name="plus" size={18} color={NB.onPrimary} />
          </Pressable>
        </View>
        <View style={styles.chips}>
          {REASON_IDEAS.filter((r) => !plan.reasons.includes(r))
            .slice(0, 5)
            .map((r) => (
              <Pressable key={r} style={styles.chip} onPress={() => addReason(r)} accessibilityRole="button">
                <Feather name="plus" size={13} color={NB.primary} />
                <Text style={styles.chipText}>{r}</Text>
              </Pressable>
            ))}
        </View>
      </Rise>

      {/* If-then plans */}
      <Rise i={2} style={styles.card}>
        <View style={styles.cardHead}>
          <Feather name="git-branch" size={18} color={NB.primary} />
          <Text style={styles.cardTitle}>แผน "ถ้า…ฉันจะ…"</Text>
        </View>
        <Text style={styles.muted}>คิดคำตอบไว้ก่อนเจอสถานการณ์เสี่ยง พอเจอจริงจะทำได้ทันทีโดยไม่ต้องสู้กับความอยาก งานวิจัยพบว่าแผนแบบนี้ช่วยให้เลิกได้มากขึ้น</Text>
        {plan.plans.map((p) => (
          <View key={p.id} style={styles.planRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.planText}>
                ถ้า<Text style={styles.bold}>{triggerLabel(p.trigger)}</Text>
              </Text>
              <Text style={styles.planThen}>→ ฉันจะ{actionLabel(p.action)}</Text>
            </View>
            <Pressable onPress={() => change((x) => ({ ...x, plans: x.plans.filter((y) => y.id !== p.id) }))} style={styles.iconBtn} accessibilityRole="button" accessibilityLabel="ลบแผน">
              <Feather name="trash-2" size={16} color={NB.textMute} />
            </Pressable>
          </View>
        ))}
        {adding ? (
          <View style={styles.builder}>
            <Text style={styles.builderLabel}>ถ้า…</Text>
            <View style={styles.chips}>
              {TRIGGERS.map((t) => (
                <Pressable
                  key={t.id}
                  style={[styles.chip, newTrigger === t.id && styles.chipOn]}
                  onPress={() => {
                    setNewTrigger(t.id);
                    if (!newAction) setNewAction(SUGGESTED[t.id] ?? null);
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: newTrigger === t.id }}
                >
                  <Text style={[styles.chipText, newTrigger === t.id && styles.chipTextOn]}>{t.label}</Text>
                </Pressable>
              ))}
            </View>
            <Text style={[styles.builderLabel, { marginTop: 12 }]}>ฉันจะ…</Text>
            <View style={styles.chips}>
              {ACTIONS.map((a) => (
                <Pressable
                  key={a.id}
                  style={[styles.chip, newAction === a.id && styles.chipOn]}
                  onPress={() => setNewAction(a.id)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: newAction === a.id }}
                >
                  <Text style={[styles.chipText, newAction === a.id && styles.chipTextOn]}>{a.label}</Text>
                </Pressable>
              ))}
            </View>
            <View style={{ flexDirection: "row", gap: 10, marginTop: 14 }}>
              <Pressable style={[styles.inlineBtn, { flex: 1, justifyContent: "center" }, (!newTrigger || !newAction) && { opacity: 0.4 }]} disabled={!newTrigger || !newAction} onPress={savePlan} accessibilityRole="button">
                <Text style={styles.inlineBtnText}>บันทึกแผน</Text>
              </Pressable>
              <Pressable style={styles.ghostBtn} onPress={() => setAdding(false)} accessibilityRole="button">
                <Text style={styles.ghostBtnText}>ยกเลิก</Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <Pressable style={styles.addPlan} onPress={() => setAdding(true)} accessibilityRole="button">
            <Feather name="plus-circle" size={18} color={NB.primary} />
            <Text style={styles.addPlanText}>เพิ่มแผน</Text>
          </Pressable>
        )}
      </Rise>

      {/* Withdrawal timeline */}
      <Rise i={3} style={styles.card}>
        <View style={styles.cardHead}>
          <Feather name="trending-down" size={18} color={NB.amber} />
          <Text style={styles.cardTitle}>อาการถอนนิโคตินที่ควรรู้</Text>
        </View>
        <Text style={styles.muted}>อาการเหล่านี้เป็นสัญญาณว่าร่างกายกำลังปรับตัว ไม่อันตราย และจะค่อยๆ ดีขึ้น</Text>
        <Phase when="ไม่กี่ชั่วโมงแรก" what="เริ่มอยากสูบ กระสับกระส่าย สมาธิสั้น" />
        <Phase when="วันที่ 2–3" what="ช่วงที่หนักที่สุด อาจหงุดหงิด ปวดหัว นอนไม่ค่อยหลับ ผ่านช่วงนี้ไปได้จะเบาลงชัดเจน" strong />
        <Phase when="สัปดาห์แรก" what="อาการทางกายเริ่มลดลง แต่ความอยากตามสถานการณ์ยังมา ช่วงสองสัปดาห์แรกคือช่วงที่คนกลับไปสูบมากที่สุด" />
        <Phase when="สัปดาห์ที่ 2–4" what="อาการส่วนใหญ่หายไป หายใจโล่งขึ้น รับรสและกลิ่นได้ดีขึ้น" />
        <Phase when="หลังจากนั้น" what="ความอยากยังโผล่มาเป็นครั้งคราว สั้นและเบากว่าเดิมมาก" last />
      </Rise>

      {/* Proven help */}
      <Rise i={4} style={styles.card}>
        <View style={styles.cardHead}>
          <Feather name="shield" size={18} color={NB.danger} />
          <Text style={styles.cardTitle}>ตัวช่วยที่ได้ผลจริง</Text>
        </View>
        <Text style={styles.muted}>แอปช่วยได้มากที่สุดเมื่อใช้ร่วมกับการปรึกษาผู้เชี่ยวชาญหรือยาช่วยเลิก</Text>
        <Pressable style={({ pressed }) => [styles.help, pressed && { opacity: 0.7 }]} onPress={() => Linking.openURL("tel:1600")} accessibilityRole="button">
          <View style={[styles.helpIcon, { backgroundColor: NB.danger }]}>
            <Feather name="phone-call" size={18} color={NB.onPrimary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.helpTitle}>สายเลิกบุหรี่ 1600</Text>
            <Text style={styles.helpText}>โทรฟรี ผู้ให้คำปรึกษาช่วยวางแผนเลิก และโทรติดตามให้ ใช้สิทธิบัตรทองได้</Text>
          </View>
          <Feather name="chevron-right" size={18} color={NB.textMute} />
        </Pressable>
        <View style={styles.help}>
          <View style={[styles.helpIcon, { backgroundColor: NB.primary }]}>
            <Feather name="plus-square" size={18} color={NB.onPrimary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.helpTitle}>ยาช่วยเลิก ปรึกษาเภสัชกรหรือแพทย์</Text>
            <Text style={styles.helpText}>
              • นิโคตินทดแทน (หมากฝรั่ง แผ่นแปะ) ช่วยลดอาการถอน ใช้ร่วมกันสองแบบได้ผลกว่าแบบเดียว{"\n"}• ไซทิซีน (ผลิตโดยองค์การเภสัชกรรม) มีที่ร้านยาที่มีเภสัชกร{"\n"}• วาเรนิคลีน และยาอื่นๆ ต้องให้แพทย์สั่ง
            </Text>
            <Text style={styles.helpNote}>ยาแต่ละตัวมีข้อห้ามต่างกัน เช่น ตั้งครรภ์ โรคหัวใจ ควรถามเภสัชกรหรือแพทย์ก่อนใช้</Text>
          </View>
        </View>
        <Pressable style={({ pressed }) => [styles.help, pressed && { opacity: 0.7 }]} onPress={() => Linking.openURL("tel:1323")} accessibilityRole="button">
          <View style={[styles.helpIcon, { backgroundColor: NB.sky }]}>
            <Feather name="heart" size={18} color={NB.onPrimary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.helpTitle}>สายด่วนสุขภาพจิต 1323</Text>
            <Text style={styles.helpText}>ถ้าช่วงเลิกทำให้เครียด เศร้า หรือรู้สึกไม่ไหว โทรคุยได้ฟรี</Text>
          </View>
          <Feather name="chevron-right" size={18} color={NB.textMute} />
        </Pressable>
        {isPod ? (
          <View style={styles.podNote}>
            <Feather name="alert-triangle" size={16} color={NB.amber} />
            <Text style={styles.podText}>บุหรี่ไฟฟ้าก็มีนิโคตินและทำให้ติดเหมือนกัน แผนและเครื่องมือทั้งหมดในแอปใช้กับการเลิกพอตได้เช่นเดียวกัน</Text>
          </View>
        ) : null}
      </Rise>
    </View>
  );
}

function Stat({ n, label }: { n: string; label: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statN}>{n}</Text>
      <Text style={styles.statL}>{label}</Text>
    </View>
  );
}

function Phase({ when, what, strong, last }: { when: string; what: string; strong?: boolean; last?: boolean }) {
  return (
    <View style={styles.phase}>
      <View style={styles.phaseRail}>
        <View style={[styles.phaseDot, strong && { backgroundColor: NB.amber, width: 14, height: 14, borderRadius: 7 }]} />
        {!last ? <View style={styles.phaseLine} /> : null}
      </View>
      <View style={{ flex: 1, paddingBottom: last ? 0 : 14 }}>
        <Text style={[styles.phaseWhen, strong && { color: NB.amber }]}>{when}</Text>
        <Text style={styles.phaseWhat}>{what}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 24, paddingTop: 22, gap: 16 },
  pressed: { transform: [{ scale: 0.96 }] },
  lead: { borderRadius: NB.r.xl, padding: 22, overflow: "hidden", ...NB.shadow.lg, shadowColor: NB.primary, shadowOpacity: 0.32 },
  leadSun: { position: "absolute", width: 180, height: 180, borderRadius: 90, right: -70, top: -70, backgroundColor: NB.glass, opacity: 0.25 },
  onLead: { color: NB.onPrimary },
  leadText: { fontFamily: NB.body, fontSize: 16, color: NB.onPrimary, lineHeight: 25, marginBottom: 14 },
  leadLine: { fontFamily: NB.body, fontSize: 15, color: NB.onPrimary, lineHeight: 23, marginTop: 8 },
  leadBold: { fontFamily: NB.font, fontWeight: "800", color: NB.onPrimary },
  leadBtn: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: NB.surface, paddingHorizontal: 20, minHeight: 48, borderRadius: NB.r.pill, alignSelf: "flex-start", ...NB.shadow.sm },
  leadBtnText: { fontFamily: NB.font, color: NB.primary, fontWeight: "800", fontSize: 16 },
  card: { backgroundColor: NB.surface, borderRadius: NB.r.lg, padding: 20, ...NB.shadow.md },
  cardHead: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 6 },
  cardTitle: { fontFamily: NB.font, flex: 1, fontSize: 18, lineHeight: 26, fontWeight: "800", color: NB.text },
  muted: { fontFamily: NB.body, fontSize: 15, color: NB.textMute, lineHeight: 22, marginBottom: 12 },
  line: { fontFamily: NB.body, fontSize: 15, color: NB.textDim, lineHeight: 23, marginTop: 6 },
  bold: { fontFamily: NB.font, fontWeight: "800", color: NB.text },
  statRow: { flexDirection: "row", gap: 8, marginVertical: 6 },
  stat: { flex: 1, paddingVertical: 6 },
  statN: { fontFamily: NB.font, fontSize: 26, lineHeight: 34, fontWeight: "800", color: NB.onPrimary },
  statL: { fontFamily: NB.body, fontSize: 14, color: NB.onPrimary, marginTop: 2, lineHeight: 18 },
  inlineBtn: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: NB.primary, paddingHorizontal: 20, minHeight: 48, borderRadius: NB.r.pill, alignSelf: "flex-start" },
  inlineBtnText: { fontFamily: NB.font, color: NB.onPrimary, fontWeight: "800", fontSize: 16 },
  ghostBtn: { paddingHorizontal: 20, minHeight: 48, borderRadius: NB.r.pill, borderWidth: 1, borderColor: NB.lineStrong, justifyContent: "center", backgroundColor: NB.surface },
  ghostBtnText: { fontFamily: NB.font, color: NB.textDim, fontWeight: "700", fontSize: 16 },
  iconBtn: { width: 44, height: 44, alignItems: "center", justifyContent: "center", marginRight: -8 },
  reason: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: NB.dangerDim, borderRadius: NB.r.sm, paddingLeft: 14, paddingRight: 8, minHeight: 52, marginBottom: 8 },
  reasonText: { fontFamily: NB.font, flex: 1, fontSize: 16, lineHeight: 23, color: NB.text, fontWeight: "600", paddingVertical: 8 },
  addRow: { flexDirection: "row", gap: 8, alignItems: "center", marginTop: 4 },
  input: { fontFamily: NB.body, flex: 1, backgroundColor: NB.bg, borderRadius: NB.r.sm, paddingHorizontal: 14, minHeight: 48, fontSize: 16, borderWidth: 1, borderColor: NB.line, color: NB.text },
  addBtn: { width: 48, height: 48, borderRadius: 24, backgroundColor: NB.primary, alignItems: "center", justifyContent: "center", ...NB.shadow.sm, shadowColor: NB.primary, shadowOpacity: 0.3 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 },
  chip: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, minHeight: 44, borderRadius: NB.r.pill, backgroundColor: NB.surface, borderWidth: 1, borderColor: NB.line },
  chipOn: { backgroundColor: NB.primary, borderColor: NB.primary },
  chipText: { fontFamily: NB.font, fontSize: 14, color: NB.textDim, fontWeight: "600" },
  chipTextOn: { color: NB.onPrimary },
  planRow: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: NB.primaryDim, borderRadius: NB.r.sm, paddingLeft: 14, paddingRight: 8, paddingVertical: 10, marginBottom: 8 },
  planText: { fontFamily: NB.body, fontSize: 15, color: NB.textDim, lineHeight: 22 },
  planThen: { fontFamily: NB.font, fontSize: 15, color: NB.primary, fontWeight: "700", marginTop: 2 },
  builder: { borderTopWidth: 1, borderTopColor: NB.line, paddingTop: 14, marginTop: 6 },
  builderLabel: { fontFamily: NB.font, fontSize: 15, fontWeight: "800", color: NB.text },
  addPlan: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 48, alignSelf: "flex-start" },
  addPlanText: { fontFamily: NB.font, color: NB.primary, fontWeight: "800", fontSize: 16 },
  phase: { flexDirection: "row", gap: 12 },
  phaseRail: { width: 14, alignItems: "center" },
  phaseDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: NB.sun, marginTop: 6 },
  phaseLine: { flex: 1, width: 2, backgroundColor: NB.amberDim, marginTop: 4 },
  phaseWhen: { fontFamily: NB.font, fontSize: 15, fontWeight: "800", color: NB.text },
  phaseWhat: { fontFamily: NB.body, fontSize: 15, color: NB.textDim, lineHeight: 22, marginTop: 2 },
  help: { flexDirection: "row", alignItems: "flex-start", gap: 14, paddingVertical: 14, borderTopWidth: 1, borderTopColor: NB.line },
  helpIcon: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  helpTitle: { fontFamily: NB.font, fontSize: 16, lineHeight: 24, fontWeight: "800", color: NB.text },
  helpText: { fontFamily: NB.body, fontSize: 15, color: NB.textDim, lineHeight: 22, marginTop: 2 },
  helpNote: { fontFamily: NB.body, fontSize: 14, color: NB.textMute, lineHeight: 20, marginTop: 6 },
  podNote: { flexDirection: "row", gap: 10, backgroundColor: NB.amberDim, padding: 14, borderRadius: NB.r.sm, marginTop: 6 },
  podText: { fontFamily: NB.body, flex: 1, fontSize: 14, color: NB.amber, lineHeight: 21 },
});
