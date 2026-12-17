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

export default function QuizCard({ id, title, description, icon, color, questionCount }: QuizCardProps) {
  return (
    <Link href={`/quiz/${id}`} asChild>
      <Pressable style={styles.card}>
        <View style={[styles.iconContainer, { backgroundColor: `${color}25` }]}>
          <Feather name={icon as any} size={24} color={color} />
        </View>
        <View style={styles.content}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.description} numberOfLines={2}>
            {description}
          </Text>
          <View style={styles.footer}>
            <Text style={[styles.footerText, { color }]}>{questionCount} คำถาม</Text>
          </View>
        </View>
        <View style={styles.arrowContainer}>
          <Feather name="chevron-right" size={22} color={NB.textMute} />
        </View>
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    padding: 18,
    minHeight: 96,
    borderRadius: NB.r.lg,
    backgroundColor: NB.surface,
    borderWidth: 1,
    borderColor: NB.line,
    marginBottom: 12,
  },
  iconContainer: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: NB.primaryDim,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 16,
  },
  icon: {
    fontSize: 24,
  },
  content: {
    flex: 1,
  },
  title: {
    fontSize: 18,
    fontWeight: "700",
    color: NB.text,
    marginBottom: 4,
  },
  description: {
    fontSize: 14,
    color: NB.textDim,
    lineHeight: 20,
  },
  footer: {
    marginTop: 8,
  },
  footerText: {
    fontSize: 13,
    fontWeight: "600",
    color: NB.primary,
  },
  arrowContainer: {
    paddingLeft: 12,
  },
  arrow: {
    fontSize: 20,
    color: NB.textMute,
  },
});
