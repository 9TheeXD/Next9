import React from "react";
import { View, Text, StyleSheet, Animated } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useAuth } from "@/contexts/AuthContext";
import { NB } from "@/constants/theme";

export default function OfflineBanner() {
  const { isOfflineMode } = useAuth();

  if (!isOfflineMode) return null;

  return (
    <View style={styles.banner}>
      <Feather name="wifi-off" size={16} color={NB.amber} />
      <Text style={styles.text}>
        ไม่มีการเชื่อมต่ออินเทอร์เน็ต กำลังใช้งานแบบออฟไลน์
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    backgroundColor: NB.amberDim,
    paddingVertical: 8,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  text: {
    color: NB.amber,
    fontFamily: NB.font,
    fontSize: 13,
    fontWeight: "600",
  },
});
