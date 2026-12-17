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
    backgroundColor: NB.surfaceHi,
    borderBottomWidth: 1,
    borderBottomColor: NB.amberDim,
    paddingVertical: 8,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 9999,
  },
  text: {
    color: NB.amber,
    fontSize: 13,
    fontWeight: "600",
  },
});
