import React, { useState } from 'react';
import { NB } from "@/constants/theme";
import { View, Text, StyleSheet, Pressable, TextInput, Platform, ScrollView } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useGamification } from '@/contexts/GamificationContext';
import { useAlert } from "@/contexts/AlertContext";
import { api } from "@/lib/api";

const TRIGGERS = [
  'ความเครียด', 'หลังอาหาร', 'ดื่มแอลกอฮอล์', 
  'เห็นคนอื่นสูบ', 'เบื่อหน่าย', 'ตื่นนอนตอนเช้า', 'อื่นๆ'
];

export default function CravingJournal({ onLogComplete }: { onLogComplete?: () => void }) {
  const { addXP } = useGamification();
  const { showAlert } = useAlert();
  const [intensity, setIntensity] = useState<number>(5);
  const [selectedTrigger, setSelectedTrigger] = useState<string | null>(null);
  const [note, setNote] = useState('');

  const handleSave = async () => {
    if (!selectedTrigger) {
      showAlert({ 
        title: 'กรุณาเลือกสาเหตุ', 
        message: 'การรู้สาเหตุจะช่วยให้คุณรับมือกับความอยากในอนาคตได้ดีขึ้น', 
        type: 'warning' 
      });
      return;
    }
    
    try {
      const notes = `ความอยากระดับ ${intensity}/10, สาเหตุ: ${selectedTrigger}${note ? `\nเพิ่มเติม: ${note}` : ''}`;
      await api.postLog({
        cravingCount: 1,
        notes
      });
      
      api.postActionLog({
        action: "LOG_CRAVING",
        details: notes
      }).catch(() => {});
      
      await showAlert({
        title: 'บันทึกสำเร็จ',
        message: 'เก่งมากครับ! การที่คุณรับรู้และบันทึกความอยากได้แปลว่าคุณกำลังควบคุมมันอยู่',
        type: 'success'
      });
      addXP(10, 'บันทึกการเรียนรู้ตัวเองเยี่ยมมาก!');
      if (onLogComplete) onLogComplete();
    } catch (err) {
      showAlert({ title: "เกิดข้อผิดพลาด", message: "ไม่สามารถบันทึกข้อมูลได้", type: "error" });
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.headerTitle}>บันทึกความอยาก</Text>
      <Text style={styles.headerSubtitle}>บันทึกความรู้สึกของคุณเพื่อเรียนรู้และเอาชนะมันในครั้งหน้า</Text>

      {/* Intensity Slider */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>ความรุนแรงของความอยาก (1-10)</Text>
        <View style={styles.intensityRow}>
          {[1, 3, 5, 7, 10].map((val) => (
            <Pressable
              key={val}
              style={[
                styles.intensityBtn,
                intensity === val && styles.intensityBtnActive
              ]}
              onPress={() => setIntensity(val)}
              accessibilityRole="button"
              accessibilityLabel={`ระดับ ${val}`}
              accessibilityState={{ selected: intensity === val }}
            >
              <Text style={[
                styles.intensityText,
                intensity === val && styles.intensityTextActive
              ]}>{val}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={styles.intensityDesc}>
          {intensity <= 3 ? 'ความอยากระดับเบาบาง จัดการได้ง่าย' : 
           intensity <= 6 ? 'ความอยากระดับปานกลาง ต้องใช้สมาธิ' : 
           'ความอยากระดับรุนแรง คุณเก่งมากที่อดทนผ่านมันมาได้!'}
        </Text>
      </View>

      {/* Triggers */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>อะไรคือตัวกระตุ้น?</Text>
        <View style={styles.triggerGrid}>
          {TRIGGERS.map((trigger) => (
            <Pressable
              key={trigger}
              style={[
                styles.triggerBtn,
                selectedTrigger === trigger && styles.triggerBtnActive
              ]}
              onPress={() => setSelectedTrigger(trigger)}
              accessibilityRole="button"
              accessibilityState={{ selected: selectedTrigger === trigger }}
            >
              <Text style={[
                styles.triggerText,
                selectedTrigger === trigger && styles.triggerTextActive
              ]}>{trigger}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      {/* Notes */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>บันทึกเพิ่มเติม (ไม่บังคับ)</Text>
        <TextInput
          style={styles.textInput}
          placeholder="ความรู้สึก ความคิด หรือวิธีที่คุณใช้จัดการมัน..."
          placeholderTextColor={NB.textMute}
          multiline
          numberOfLines={3}
          value={note}
          onChangeText={setNote}
        />
      </View>

      <Pressable style={({ pressed }) => [styles.saveButton, pressed && { transform: [{ scale: 0.97 }] }]} onPress={handleSave} accessibilityRole="button">
        <Feather name="save" size={20} color={NB.onPrimary} />
        <Text style={styles.saveButtonText}>บันทึกข้อมูล</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: 24, paddingTop: 16, paddingBottom: 24 },
  headerTitle: { fontFamily: NB.font, fontSize: 28, lineHeight: 38, fontWeight: '800', color: NB.text },
  headerSubtitle: { fontFamily: NB.body, fontSize: 16, color: NB.textDim, marginTop: 4, marginBottom: 22, lineHeight: 25 },
  section: { marginBottom: 16, padding: 18, borderRadius: NB.r.lg, backgroundColor: NB.surface, ...NB.shadow.md },
  sectionTitle: { fontFamily: NB.font, fontSize: 17, lineHeight: 25, fontWeight: '700', color: NB.text, marginBottom: 14 },
  intensityRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  intensityBtn: { width: 52, height: 52, borderRadius: 26, backgroundColor: NB.surface, borderWidth: 1.5, borderColor: NB.lineStrong, justifyContent: 'center', alignItems: 'center' },
  intensityBtnActive: { backgroundColor: NB.danger, borderColor: NB.danger },
  intensityText: { fontFamily: NB.font, color: NB.textDim, fontWeight: '700', fontSize: 18 },
  intensityTextActive: { color: NB.onDanger },
  intensityDesc: { fontFamily: NB.body, fontSize: 15, color: NB.danger, textAlign: 'center', marginTop: 8 },
  triggerGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  triggerBtn: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 16, borderRadius: NB.r.pill, backgroundColor: NB.surface, borderWidth: 1, borderColor: NB.line, ...NB.shadow.sm },
  triggerBtnActive: { backgroundColor: NB.primary, borderColor: NB.primary },
  triggerText: { fontFamily: NB.font, color: NB.textDim, fontSize: 15, fontWeight: '600' },
  triggerTextActive: { color: NB.onPrimary },
  textInput: { fontFamily: NB.body, backgroundColor: NB.bg, borderWidth: 1, borderColor: NB.lineStrong, borderRadius: NB.r.sm, padding: 14, fontSize: 16, color: NB.text, minHeight: 110, textAlignVertical: 'top' },
  saveButton: { flexDirection: 'row', backgroundColor: NB.primary, minHeight: 56, borderRadius: NB.r.pill, justifyContent: 'center', alignItems: 'center', gap: 8, marginTop: 8, ...NB.shadow.md, shadowColor: NB.primary, shadowOpacity: 0.32 },
  saveButtonText: { fontFamily: NB.font, color: NB.onPrimary, fontSize: 17, fontWeight: '800' },
});
