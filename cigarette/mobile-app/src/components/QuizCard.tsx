import React from "react";
import { View, Text, StyleSheet, Pressable } from "react-native";
import { Link } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { NB } from "@/constants/theme";

interface QuizCardProps {
  id: string;
  title: string;
  description: string;
  icon: string;
  color: string;
  questionCount: number;
}

/** One quiz topic in the knowledge tab. Rows sit in a white card; colour stays Clear Sky blue (the data's own `color` is ignored). */
export default function QuizCard({ id, title, description, icon, questionCount }: QuizCardProps) {
  return (
    <Link href={`/quiz/${id}`} asChild>
      <Pressable style={({ pressed }) => [styles.card, pressed && styles.pressed]} accessibilityRole="link" accessibilityLabel={`${title}, ${questionCount} คำถาม`}>
        <View style={styles.iconContainer}>
          <Feather name={icon as any} size={22} color={NB.onPrimary} />
        </View>
        <View style={styles.content}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.description} numberOfLines={2}>
            {description}
          </Text>
          <Text style={styles.footerText}>{questionCount} คำถาม</Text>
        </View>
        <Feather name="chevron-right" size={22} color={NB.textMute} />
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: "row", alignItems: "center", gap: 16, padding: 18, minHeight: 96, borderRadius: NB.r.lg, backgroundColor: NB.surface, marginBottom: 12, ...NB.shadow.md },
  pressed: { transform: [{ scale: 0.98 }] },
  iconContainer: { width: 48, height: 48, borderRadius: 24, backgroundColor: NB.primary, alignItems: "center", justifyContent: "center" },
  content: { flex: 1 },
  title: { fontFamily: NB.font, fontSize: 18, lineHeight: 26, fontWeight: "700", color: NB.text },
  description: { fontFamily: NB.body, fontSize: 15, color: NB.textDim, lineHeight: 22, marginTop: 2 },
  footerText: { fontFamily: NB.font, fontSize: 14, lineHeight: 21, fontWeight: "600", color: NB.primary, marginTop: 6 },
});
