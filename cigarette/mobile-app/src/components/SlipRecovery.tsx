import React, { useEffect, useState } from "react";
import { NB } from "@/constants/theme";
import { View, Text, Pressable, StyleSheet, ScrollView, Linking } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useAuth } from "@/contexts/AuthContext";
import { api } from "@/lib/api";
import { TRIGGERS, ACTIONS, SUGGESTED, updatePlan, loadPlan, insights, newId, triggerLabel, actionLabel } from "@/lib/quitPlan";

/**
 * After a slip: no blame, find the trigger, make an if-then plan for next time, start again now.
 * Follows smokefree.gov guidance on slips: a slip is not failure and not back to square one,
 * restart right away, learn what triggered it.
 */
export default function SlipRecovery({ onDone, presetTrigger }: { onDone: () => void; presetTrigger?: string | null }) {
  const { user } = useAuth();
  const [step, setStep] = useState<0 | 1 | 2 | 3>(0);
  const [trigger, setTrigger] = useState<string | null>(presetTrigger ?? null);
  const [action, setAction] = useState<string | null>(presetTrigger ? SUGGESTED[presetTrigger] ?? null : null);
  const [resisted, setResisted] = useState(0);

  useEffect(() => {
    loadPlan(user?.id).then((p) => setResisted(insights(p).resisted));
  }, [user?.id]);

  const save = async () => {
    await updatePlan(user?.id, (p) => ({
      ...p,
      slips: [...p.slips, { at: new Date().toISOString(), trigger, plan: action }],
      plans:
        trigger && action && !p.plans.some((x) => x.trigger === trigger && x.action === action)
          ? [...p.plans, { id: newId(), trigger, action, createdAt: new Date().toISOString() }]
          : p.plans,
    }));
    api
      .postActionLog({
        action: "SLIP",
        details: `เผลอสูบ${trigger ? ` (${triggerLabel(trigger)})` : ""} · แผนครั้งหน้า: ${actionLabel(action) || "-"}`,
        metadata: { trigger, plan: action },
      })
      .catch(() => {});
    setStep(3);
  };

  return (
    <ScrollView contentContainerStyle={styles.wrap} showsVerticalScrollIndicator={false}>
      {step === 0 && (
        <View>
          <View style={styles.hug}>
            <Feather name="heart" size={34} color={NB.danger} />
          </View>
          <Text style={styles.h1}>{"เผลอสูบไป\nไม่ได้แปลว่าล้มเหลว"}</Text>
          <Text style={styles.p}>
            คนส่วนใหญ่ต้องลองหลายครั้งกว่าจะเลิกได้ การเผลอสูบหนึ่งสองมวนไม่ได้ทำให้คุณกลับไปเริ่มที่ศูนย์ และไม่ได้แปลว่าต้องกลับไปสูบเหมือนเดิม
          </Text>
          <Text style={styles.p}>
            สิ่งสำคัญคือเริ่มใหม่ทันที วันนี้เลย แล้วใช้ครั้งนี้เป็นบทเรียนว่าอะไรทำให้เผลอ
          </Text>
          {resisted > 0 ? (
            <View style={styles.stat}>
              <Feather name="award" size={18} color={NB.amber} />
              <Text style={styles.statText}>คุณเคยผ่านความอยากมาแล้ว {resisted} ครั้ง ความพยายามนั้นยังนับอยู่</Text>
            </View>
          ) : null}
          <Pressable style={styles.primary} onPress={() => setStep(1)} accessibilityRole="button">
            <Text style={styles.primaryText}>มาวางแผนกันใหม่</Text>
          </Pressable>
        </View>
      )}

      {step === 1 && (
        <View>
          <Text style={styles.h2}>อะไรทำให้เผลอสูบ?</Text>
          <Text style={styles.sub}>เลือกสถานการณ์ที่ใกล้ที่สุด</Text>
          <View style={styles.chips}>
            {TRIGGERS.map((t) => (
              <Pressable
                key={t.id}
                onPress={() => {
                  setTrigger(t.id);
                  setAction(SUGGESTED[t.id] ?? null);
                }}
                style={[styles.chip, trigger === t.id && styles.chipOn]}
                accessibilityRole="button"
                accessibilityState={{ selected: trigger === t.id }}
              >
                <Feather name={t.icon as any} size={14} color={trigger === t.id ? NB.onPrimary : NB.textDim} />
                <Text style={[styles.chipText, trigger === t.id && styles.chipTextOn]}>{t.label}</Text>
              </Pressable>
            ))}
          </View>
          <Pressable style={[styles.primary, !trigger && styles.disabled]} disabled={!trigger} onPress={() => setStep(2)} accessibilityRole="button">
            <Text style={styles.primaryText}>ต่อไป</Text>
          </Pressable>
        </View>
      )}

      {step === 2 && (
        <View>
          <Text style={styles.h2}>ครั้งหน้าถ้า{triggerLabel(trigger)} ฉันจะ…</Text>
          <Text style={styles.sub}>แผนแบบ "ถ้า…ฉันจะ…" ช่วยให้รับมือได้ทันทีโดยไม่ต้องคิดใหม่</Text>
          <View style={{ gap: 8, marginTop: 6 }}>
            {ACTIONS.map((a) => (
              <Pressable
                key={a.id}
                onPress={() => setAction(a.id)}
                style={[styles.option, action === a.id && styles.optionOn]}
                accessibilityRole="button"
                accessibilityState={{ selected: action === a.id }}
              >
                <Feather name={a.icon as any} size={18} color={action === a.id ? NB.primary : NB.textMute} />
                <Text style={styles.optionText}>{a.label}</Text>
                {action === a.id ? <Feather name="check-circle" size={18} color={NB.primary} /> : null}
              </Pressable>
            ))}
          </View>
          <Pressable style={[styles.primary, !action && styles.disabled]} disabled={!action} onPress={save} accessibilityRole="button">
            <Text style={styles.primaryText}>บันทึกแผนนี้</Text>
          </Pressable>
        </View>
      )}

      {step === 3 && (
        <View>
          <View style={[styles.hug, { backgroundColor: NB.primaryDim }]}>
            <Feather name="sunrise" size={34} color={NB.primary} />
          </View>
          <Text style={styles.h1}>เริ่มใหม่ตั้งแต่ตอนนี้</Text>
          {trigger && action ? (
            <View style={styles.planCard}>
              <Text style={styles.planLabel}>แผนใหม่ของคุณ</Text>
              <Text style={styles.planText}>
                ถ้า<Text style={styles.bold}>{triggerLabel(trigger)}</Text> ฉันจะ<Text style={styles.bold}>{actionLabel(action)}</Text>
              </Text>
            </View>
          ) : null}
          <View style={{ gap: 10, marginTop: 6 }}>
            <Tip icon="trash-2" text="ทิ้งบุหรี่ ไฟแช็ก หรือพอตที่เหลือ ไม่ให้อยู่ใกล้มือ" />
            <Tip icon="activity" text="ถ้าใช้หมากฝรั่งหรือแผ่นแปะนิโคตินอยู่ ใช้ต่อได้ ไม่ต้องหยุดเพราะเผลอสูบ" />
            <Tip icon="users" text="บอกคนที่ไว้ใจ ให้ช่วยดูแลในช่วงที่เสี่ยง" />
          </View>
          <Pressable style={styles.callCard} onPress={() => Linking.openURL("tel:1600")} accessibilityRole="button">
            <Feather name="phone-call" size={22} color={NB.danger} />
            <View style={{ flex: 1 }}>
              <Text style={styles.callTitle}>คุยกับผู้เชี่ยวชาญ โทร 1600</Text>
              <Text style={styles.callSub}>สายเลิกบุหรี่ ฟรี ช่วยวางแผนเลิกใหม่ได้</Text>
            </View>
          </Pressable>
          <Pressable style={styles.primary} onPress={onDone} accessibilityRole="button">
            <Text style={styles.primaryText}>ไปต่อ</Text>
          </Pressable>
        </View>
      )}
    </ScrollView>
  );
}

function Tip({ icon, text }: { icon: string; text: string }) {
  return (
    <View style={styles.tip}>
      <Feather name={icon as any} size={16} color={NB.sky} style={{ marginTop: 2 }} />
      <Text style={styles.tipText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 24, paddingTop: 12, paddingBottom: 48, width: "100%", maxWidth: 608, alignSelf: "center" },
  hug: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: NB.dangerDim,
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
    marginBottom: 18,
    marginTop: 8,
  },
  h1: { fontFamily: NB.font, color: NB.text, fontSize: 26, fontWeight: "800", textAlign: "center", marginBottom: 14, lineHeight: 36 },
  h2: { fontFamily: NB.font, color: NB.text, fontSize: 24, fontWeight: "800", lineHeight: 34 },
  sub: { fontFamily: NB.body, color: NB.textDim, fontSize: 16, marginTop: 4, marginBottom: 16, lineHeight: 24 },
  p: { fontFamily: NB.body, color: NB.textDim, fontSize: 16, lineHeight: 25, marginBottom: 12, textAlign: "center" },
  stat: { flexDirection: "row", gap: 10, alignItems: "center", backgroundColor: NB.amberDim, padding: 14, borderRadius: NB.r.md, marginVertical: 8 },
  statText: { fontFamily: NB.font, flex: 1, color: NB.amber, fontSize: 15, lineHeight: 22, fontWeight: "600" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, minHeight: 44, borderRadius: 999, backgroundColor: NB.surface, borderWidth: 1, borderColor: NB.line, ...NB.shadow.sm },
  chipOn: { backgroundColor: NB.primary, borderColor: NB.primary },
  chipText: { fontFamily: NB.font, color: NB.textDim, fontSize: 15, fontWeight: "600" },
  chipTextOn: { color: NB.onPrimary },
  option: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, minHeight: 56, borderRadius: NB.r.md, backgroundColor: NB.surface, borderWidth: 1.5, borderColor: NB.surface, ...NB.shadow.sm },
  optionOn: { borderColor: NB.primary, backgroundColor: NB.primaryDim },
  optionText: { fontFamily: NB.font, flex: 1, color: NB.text, fontSize: 16, fontWeight: "600" },
  primary: { backgroundColor: NB.primary, minHeight: 56, justifyContent: "center", borderRadius: 999, alignItems: "center", marginTop: 24, ...NB.shadow.md, shadowColor: NB.primary, shadowOpacity: 0.32 },
  primaryText: { fontFamily: NB.font, color: NB.onPrimary, fontSize: 17, fontWeight: "800" },
  disabled: { opacity: 0.4 },
  planCard: { backgroundColor: NB.surface, borderRadius: NB.r.lg, padding: 18, marginBottom: 16, ...NB.shadow.md },
  planLabel: { fontFamily: NB.font, color: NB.primary, fontSize: 14, fontWeight: "800", marginBottom: 4 },
  planText: { fontFamily: NB.body, color: NB.text, fontSize: 17, lineHeight: 26 },
  bold: { fontFamily: NB.font, fontWeight: "800" },
  tip: { flexDirection: "row", gap: 10 },
  tipText: { fontFamily: NB.body, flex: 1, color: NB.textDim, fontSize: 15, lineHeight: 22 },
  callCard: { flexDirection: "row", alignItems: "center", gap: 14, backgroundColor: NB.surface, padding: 18, minHeight: 76, borderRadius: NB.r.lg, marginTop: 20, borderWidth: 1.5, borderColor: NB.dangerDim, ...NB.shadow.md },
  callTitle: { fontFamily: NB.font, color: NB.text, fontSize: 17, lineHeight: 25, fontWeight: "800" },
  callSub: { fontFamily: NB.body, color: NB.textDim, fontSize: 14, marginTop: 2 },
});
