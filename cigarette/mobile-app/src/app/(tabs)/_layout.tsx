import React from "react";
import { Tabs, Redirect } from "expo-router";
import { View, StyleSheet, Platform, ActivityIndicator, DeviceEventEmitter } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useAuth } from "@/contexts/AuthContext";
import { useAppSounds } from "@/hooks/useAppSounds";
import PinLock from "@/components/PinLock";
import { NB } from "@/constants/theme";

export default function TabsLayout() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const { playNav } = useAppSounds();

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={NB.primary} />
      </View>
    );
  }

  if (!isAuthenticated) {
    return <Redirect href="/(auth)/login" />;
  }

  const explorer = user?.role === "EXPLORER";
  const family = user?.role === "FAMILY";

  return (
    <View style={{ flex: 1 }}>
    <Tabs
      backBehavior="initialRoute"
      screenOptions={{
        headerShown: false,
        tabBarStyle: styles.tabBar,
        tabBarActiveTintColor: NB.primary,
        tabBarInactiveTintColor: NB.textMute,
        tabBarLabelStyle: styles.tabBarLabel,
      }}
      screenListeners={{
        tabPress: (e) => {
          playNav();
          if (e.target) {
            const routeName = e.target.split('-')[0];
            DeviceEventEmitter.emit(`reset_tab_${routeName}`);
          }
        },
      }}
    >
      {/* SMOKER ONLY */}
      <Tabs.Screen
        name="health"
        options={{
          title: "สุขภาพ",
          href: (family || explorer ? null : "/(tabs)/health") as any,
          tabBarIcon: ({ color }) => <Feather name="heart" size={20} color={color} />,
        }}
      />
      <Tabs.Screen
        name="sos"
        options={{
          title: "SOS",
          href: (family || explorer ? null : "/(tabs)/sos") as any,
          tabBarIcon: ({ color }) => <Feather name="alert-circle" size={20} color={color} />,
        }}
      />

      {/* FAMILY ONLY */}
      <Tabs.Screen
        name="games"
        options={{
          title: "เกม",
          href: (!family && !explorer ? null : "/(tabs)/games") as any,
          tabBarIcon: ({ color }) => <Feather name="play" size={20} color={color} />,
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          title: "ประวัติ",
          href: (!family ? null : "/(tabs)/history") as any,
          tabBarIcon: ({ color }) => <Feather name="clock" size={20} color={color} />,
        }}
      />

      {/* COMMON (index) */}
      <Tabs.Screen
        name="index"
        options={{
          title: family || explorer ? "หน้าหลัก" : "ติดตาม",
          tabBarLabel: () => null, // Hide text
          tabBarIcon: ({ focused }) => (
            <View style={styles.fabContainer}>
              <View style={[styles.fab, focused && styles.fabFocused]}>
                <Feather name={family || explorer ? "home" : "activity"} size={32} color={NB.onPrimary} />
              </View>
            </View>
          ),
        }}
      />

      {/* SMOKER ONLY */}
      <Tabs.Screen
        name="knowledge"
        options={{
          title: "แผนเลิก",
          href: (family || explorer ? null : "/(tabs)/knowledge") as any,
          tabBarIcon: ({ color }) => <Feather name="compass" size={20} color={color} />,
        }}
      />

      {/* FAMILY ONLY */}
      <Tabs.Screen
        name="guidance"
        options={{
          title: "คำแนะนำ",
          href: (!family ? null : "/(tabs)/guidance") as any,
          tabBarIcon: ({ color }) => <Feather name="info" size={20} color={color} />,
        }}
      />

      {/* COMMON (profile) */}
      <Tabs.Screen
        name="profile"
        options={{
          title: "โปรไฟล์",
          tabBarIcon: ({ color }) => <Feather name="user" size={20} color={color} />,
        }}
      />
    </Tabs>
    <PinLock />
    </View>
  );
}

const styles = StyleSheet.create({
  loadingContainer: { flex: 1, backgroundColor: NB.bg, alignItems: "center", justifyContent: "center" },
  tabBar: {
    backgroundColor: NB.bg2,
    borderTopColor: NB.line,
    borderTopWidth: 1,
    height: 68,
    paddingBottom: 10,
    paddingTop: 8,
  },
  tabBarLabel: { fontSize: 11, fontWeight: "600", fontFamily: NB.font },
  tabIcon: { fontSize: 20 },
  fabContainer: {
    top: Platform.OS === "ios" ? -20 : -28,
    justifyContent: "center",
    alignItems: "center",
  },
  fab: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: NB.primary,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 5,
    borderColor: NB.bg,
    shadowColor: NB.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.45,
    shadowRadius: 16,
    elevation: 8,
  },
  fabFocused: { backgroundColor: NB.primary, transform: [{ scale: 1.06 }] },
});
