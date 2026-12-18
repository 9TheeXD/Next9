import React from "react";
import { Tabs, Redirect } from "expo-router";
import { View, StyleSheet, Platform, ActivityIndicator, DeviceEventEmitter } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useAuth } from "@/contexts/AuthContext";
import { useAppSounds } from "@/hooks/useAppSounds";
import PinLock from "@/components/PinLock";
import { NB } from "@/constants/theme";
import { GlassSurface } from "@/components/Sky";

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
        tabBarStyle: TAB_BAR,
        tabBarBackground: () => <GlassSurface style={styles.tabBarGlass} />,
        sceneStyle: { backgroundColor: NB.bg },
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
                <Feather name={family || explorer ? "home" : "activity"} size={28} color={NB.onPrimary} />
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

/** The floating glass tab bar. Exported so screens that toggle it (sos.tsx) reuse the same look. */
export const TAB_BAR = {
  position: "relative" as const,
  backgroundColor: "transparent",
  borderTopWidth: 0,
  elevation: 0,
  height: 68,
  marginHorizontal: 16,
  // Clear the iPhone home indicator in the installed PWA.
  marginBottom: (Platform.OS === "web" ? "max(12px, env(safe-area-inset-bottom))" : 8) as any,
  paddingBottom: 8,
  paddingTop: 8,
  borderRadius: 28,
};

const styles = StyleSheet.create({
  loadingContainer: { flex: 1, backgroundColor: NB.bg, alignItems: "center", justifyContent: "center" },
  tabBarGlass: { ...StyleSheet.absoluteFillObject, borderRadius: 28 },
  tabBarLabel: { fontSize: 12, fontWeight: "600", fontFamily: NB.font },
  tabIcon: { fontSize: 20 },
  fabContainer: {
    top: Platform.OS === "ios" ? -18 : -22,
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
    borderWidth: 4,
    borderColor: NB.surface,
    shadowColor: NB.primary,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.4,
    shadowRadius: 18,
    elevation: 8,
  },
  fabFocused: { backgroundColor: NB.primaryDeep, transform: [{ scale: 1.06 }] },
});
