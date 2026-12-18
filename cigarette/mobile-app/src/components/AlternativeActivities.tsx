import React from 'react';
import { NB } from "@/constants/theme";
import { View, Text, StyleSheet, Pressable, ScrollView } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useGamification } from '@/contexts/GamificationContext';
import { Rise } from "@/components/Sky";

const ACTIVITIES = [
  { id: 1, title: 'ดื่มน้ำเย็น 1 แก้ว', icon: 'droplet', color: NB.primary, duration: '1 นาที' },
  { id: 2, title: 'ลุกขึ้นเดินยืดเส้นยืดสาย', icon: 'activity', color: NB.primary, duration: '5 นาที' },
  { id: 3, title: 'เคี้ยวหมากฝรั่ง', icon: 'smile', color: NB.amber, duration: '10 นาที' },
  { id: 4, title: 'โทรหาเพื่อนสนิท', icon: 'phone-call', color: NB.sky, duration: '15 นาที' },
  { id: 5, title: 'ล้างหน้าให้สดชื่น', icon: 'wind', color: NB.sky, duration: '2 นาที' },
];

export default function AlternativeActivities({ onClose }: { onClose: () => void }) {
  const { addXP } = useGamification();

  const handleActivitySelect = (activity: typeof ACTIVITIES[0]) => {
    addXP(10, `เลือกกิจกรรม: ${activity.title}`);
    onClose();
  };

  return (
    <ScrollView showsVerticalScrollIndicator={false} showsHorizontalScrollIndicator={false} contentContainerStyle={styles.container}>
      <Text style={styles.title}>กิจกรรมเบี่ยงเบนความสนใจ</Text>
      <Text style={styles.subtitle}>หากการเล่นเกมยังไม่ช่วย ลองทำกิจกรรมเหล่านี้ดูสิ แตะเมื่อทำแล้วรับ 10 XP</Text>

      <View style={styles.grid}>
        {ACTIVITIES.map((activity, i) => (
          <Rise key={activity.id} i={i + 1} style={styles.cell}>
          <Pressable
            style={({ pressed }) => [styles.card, pressed && { transform: [{ scale: 0.96 }] }]}
            onPress={() => handleActivitySelect(activity)}
            accessibilityRole="button"
          >
            <View style={[styles.iconContainer, { backgroundColor: activity.color }]}>
              <Feather name={activity.icon as any} size={26} color={NB.onPrimary} />
            </View>
            <Text style={styles.activityTitle}>{activity.title}</Text>
            <Text style={styles.activityDuration}>{activity.duration}</Text>
          </Pressable>
          </Rise>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: 24, paddingTop: 16, paddingBottom: 48, width: '100%', maxWidth: 608, alignSelf: 'center' },
  title: { fontFamily: NB.font, fontSize: 28, lineHeight: 38, fontWeight: '800', color: NB.text },
  subtitle: { fontFamily: NB.body, fontSize: 16, lineHeight: 25, color: NB.textDim, marginTop: 4, marginBottom: 22 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 14 },
  cell: { width: '48%' },
  card: { flex: 1, backgroundColor: NB.surface, borderRadius: NB.r.lg, paddingVertical: 20, paddingHorizontal: 14, alignItems: 'center', ...NB.shadow.md },
  iconContainer: { width: 56, height: 56, borderRadius: 28, justifyContent: 'center', alignItems: 'center', marginBottom: 12 },
  activityTitle: { fontFamily: NB.font, color: NB.text, fontSize: 16, lineHeight: 23, fontWeight: '700', textAlign: 'center', marginBottom: 4 },
  activityDuration: { fontFamily: NB.body, color: NB.textDim, fontSize: 14 },
});
