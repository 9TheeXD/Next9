import React from "react";
import { Tabs, Redirect } from "expo-router";
import { View, StyleSheet, Platform, ActivityIndicator, DeviceEventEmitter } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useAuth } from "@/contexts/AuthContext";
import { useAppSounds } from "@/hooks/useAppSounds";
import PinLock from "@/components/PinLock";

export default function TabsLayout() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const { playNav } = useAppSounds();

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#D9482B" />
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
        tabBarActiveTintColor: "#B33A20",
        tabBarInactiveTintColor: "rgba(28,43,38,0.55)",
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
                <Feather name={family || explorer ? "home" : "activity"} size={32} color="#ffffff" />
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
  loadingContainer: {
    flex: 1,
    backgroundColor: '#F6F0E4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabBar: {
    backgroundColor: "#F6F0E4",
    borderTopColor: "rgba(0,0,0,0.04)",
    borderTopWidth: 1,
    height: 65,
    paddingBottom: 8,
    paddingTop: 6,
  },
  tabBarLabel: {
    fontSize: 10,
    fontWeight: "600",
  },
  tabIcon: {
    fontSize: 20,
  },
  fabContainer: {
    top: Platform.OS === 'ios' ? -20 : -30,
    justifyContent: 'center',
    alignItems: 'center',
  },
  fab: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#D9482B',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#D9482B',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.5,
    shadowRadius: 10,
    elevation: 10,
    borderWidth: 5,
    borderColor: '#F6F0E4', // Match app background
  },
  fabFocused: {
    backgroundColor: '#D9482B',
  },
});
