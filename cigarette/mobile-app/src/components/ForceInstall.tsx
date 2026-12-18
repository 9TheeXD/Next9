import { NB } from "@/constants/theme";
import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, Platform, Pressable, ActivityIndicator, Image, ScrollView } from "react-native";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useAlert } from "@/contexts/AlertContext";
import { usePathname } from "expo-router";
import { useAuth } from "@/contexts/AuthContext";
import BreathRing from "@/components/BreathRing";
import { Rise } from "@/components/Sky";
import { isLiff } from "@/lib/liff";

export default function ForceInstall({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { showAlert } = useAlert();
  const { isAuthenticated, isLoading } = useAuth();
  const [isWeb, setIsWeb] = useState(false);
  const [isStandalone, setIsStandalone] = useState(true); // Default to true to prevent flash
  const [isInAppBrowser, setIsInAppBrowser] = useState(false);
  const [os, setOs] = useState<"ios" | "android" | "other">("other");
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [installStatus, setInstallStatus] = useState<"idle" | "installing" | "installed">("idle");
  
  let showWelcome = !isAuthenticated;
  if (typeof window !== 'undefined' && window.location.search.includes('install=1')) {
    showWelcome = false;
  }

  useEffect(() => {
    if (Platform.OS === "web") {
      setIsWeb(true);

      // Listen for the native install prompt
      const handleBeforeInstallPrompt = (e: any) => {
        e.preventDefault();
        setDeferredPrompt(e);
        // We cannot auto-trigger e.prompt() here without user interaction (Browser security policy)
      };
      window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);

      // Listen for successful installation (Note: Chrome fires this immediately after acceptance)
      const handleAppInstalled = () => {
        console.log("appinstalled event fired (hand-off to OS)");
        setDeferredPrompt(null);
      };
      window.addEventListener("appinstalled", handleAppInstalled);

      // 1. Check for In-App Browser (Line, FB, IG, etc.)
      const ua = navigator.userAgent || navigator.vendor || (window as any).opera;
      const isLine = /Line/i.test(ua);
      const isFB = /FBAN|FBAV/i.test(ua);
      const isIG = /Instagram/i.test(ua);
      const isTwitter = /Twitter/i.test(ua);
      
      // Auto-open external browser for LINE
      if (isLiff) return;
      if (isLine && !window.location.search.includes("openExternalBrowser=1")) {
        const separator = window.location.href.includes("?") ? "&" : "?";
        window.location.href = window.location.href + separator + "openExternalBrowser=1";
        // Wait for redirect
        setIsInAppBrowser(true);
        return;
      }
      
      if (isLine || isFB || isIG || isTwitter) {
        setIsInAppBrowser(true);
      }

      // 2. Check for Standalone Mode (PWA Installed)
      const isIos = /iPad|iPhone|iPod/.test(ua) && !(window as any).MSStream;
      const isAndroid = /android/i.test(ua);
      
      if (isIos) setOs("ios");
      else if (isAndroid) setOs("android");

      const mediaQuery = window.matchMedia("(display-mode: standalone)");
      const iosStandalone = (navigator as any).standalone === true;
      
      const checkStandalone = (e: MediaQueryListEvent | MediaQueryList) => {
        if (e.matches || iosStandalone) {
          setIsStandalone(true);
        } else {
          setIsStandalone(false);
        }
      };

      checkStandalone(mediaQuery);

      // Listen for changes (e.g. when app is installed and immediately opens)
      mediaQuery.addEventListener("change", checkStandalone);

      return () => {
        window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
        window.removeEventListener("appinstalled", handleAppInstalled);
        mediaQuery.removeEventListener("change", checkStandalone);
      };
    }
  }, []);

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      try {
        deferredPrompt.prompt();
        const { outcome } = await deferredPrompt.userChoice;
        if (outcome === 'accepted') {
          console.log('User accepted the install prompt');
          setInstallStatus("installing");
          setDeferredPrompt(null);
          
          // In Android Chrome, WebAPK minting takes about 10-20 seconds.
          // The current browser tab will NEVER become 'standalone'.
          // So we simply wait 15 seconds to show the "Open App" button.
          setTimeout(() => {
            setInstallStatus("installed");
          }, 15000);
        } else {
          setInstallStatus("idle");
        }
      } catch (err) {
        setInstallStatus("idle");
        showAlert({ message: 'เกิดข้อผิดพลาดในการติดตั้ง', type: "error" });
      }
    } else if (os === "android") {
      showAlert({ message: "กรุณากดที่เมนู 3 จุด มุมขวาบน แล้วเลือก 'เพิ่มลงในหน้าจอหลัก' หรือ 'Install App'", type: "info" });
    }
  };

  const tryForceExternalBrowser = () => {
    if (os === "android") {
      // Android Intent trick to force open in Chrome
      const currentUrl = window.location.href.replace(/^https?:\/\//, "");
      const intentUrl = `intent://${currentUrl}#Intent;scheme=https;package=com.android.chrome;end;`;
      window.location.href = intentUrl;
    } else if (os === "ios") {
      showAlert({ message: "กรุณากดที่ไอคอนเข็มทิศมุมขวาล่าง หรือมุมขวาบน เพื่อเปิดใน Safari ปกติครับ", type: "info" });
    } else {
      showAlert({ message: "กรุณากดที่ไอคอน 3 จุดที่มุมจอ เพื่อเลือกเปิดในเบราว์เซอร์ปกติครับ", type: "info" });
    }
  };

  if (!isWeb || isLiff) return <>{children}</>; // inside LINE (LIFF) the app runs as is: no install screens, no jump to an external browser

  if (typeof window !== 'undefined') {
    const path = pathname || window.location.pathname;
    if (path === '/survey' || path === '/survey_follower' || path === '/login' || path === '/register' || path === '/(auth)/login' || path === '/(auth)/register' || path === '/onboarding') {
      return <>{children}</>;
    }
  }

  if (isLoading) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color={NB.primary} />
      </View>
    );
  }

  if (isInAppBrowser) {
    return (
      <View style={styles.container}>
        <View style={styles.card}>
          <View style={styles.iconCircleWarning}>
            <Feather name="alert-triangle" size={30} color={NB.onPrimary} />
          </View>
          <Text style={styles.title}>คุณกำลังเปิดผ่านโซเชียลแอป</Text>
          <Text style={styles.desc}>
            เพื่อการใช้งานที่สมบูรณ์และสามารถติดตั้งแอปลงเครื่องได้ กรุณาเปิดด้วยเบราว์เซอร์ปกติ
          </Text>
          
          <View style={styles.instructionBox}>
            <Text style={styles.instructionText}>
              1. กดที่ไอคอน <Text style={{fontWeight: 'bold'}}>จุด 3 จุด</Text> (หรือสัญลักษณ์แชร์) ที่มุมหน้าจอ
            </Text>
            <Text style={styles.instructionText}>
              2. เลือก <Text style={{fontWeight: 'bold'}}>"เปิดด้วยเบราว์เซอร์เริ่มต้น"</Text> หรือ <Text style={{fontWeight: 'bold'}}>"Open in Browser"</Text>
            </Text>
          </View>

          <Pressable style={({ pressed }) => [styles.actionButton, pressed && styles.pressed]} onPress={tryForceExternalBrowser} accessibilityRole="button">
            <Text style={styles.actionButtonText}>ลองเปิดเบราว์เซอร์อัตโนมัติ</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  if ((pathname === '/' || pathname === '') && showWelcome && !isStandalone) {
    // Static aurora (no SkyBackground: this sits above the navigator, where focus hooks are not available).
    return (
      <LinearGradient colors={[NB.auroraA, NB.bg, NB.auroraB]} locations={[0, 0.5, 1]} start={{ x: 0.9, y: 0 }} end={{ x: 0.1, y: 1 }} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.welcomeScroll} showsVerticalScrollIndicator={false}>
          <View style={styles.welcomeInner}>
            <View style={styles.welcomeOrb} pointerEvents="none">
              <BreathRing size={260} rings={3} />
              <LinearGradient colors={[NB.surface, NB.auroraA]} start={{ x: 0.2, y: 0 }} end={{ x: 0.9, y: 1 }} style={styles.welcomeSphere}>
                <Image source={require('../../assets/images/icon.png')} style={styles.welcomeIcon} />
              </LinearGradient>
              <View style={styles.welcomeSun} />
            </View>
            <Rise i={0}>
              <Text style={styles.welcomeKicker}>ยินดีต้อนรับสู่ Next Breath</Text>
            </Rise>
            <Rise i={1}>
              <Text style={styles.welcomeTitle} accessibilityRole="header">{"หายใจครั้งต่อไป\nที่ไร้ควัน"}</Text>
            </Rise>
            <Rise i={2}>
              <Text style={styles.welcomeLead}>
                แอปช่วยเลิกบุหรี่ ติดตามความก้าวหน้า เล่นเกมผ่อนคลาย และรับกำลังใจจากคนที่คุณรัก
              </Text>
            </Rise>
            <Rise i={3} style={{ width: '100%', alignItems: 'center' }}>
              <Pressable
                style={({ pressed }) => [styles.welcomeButton, pressed && { transform: [{ scale: 0.96 }] }]}
                onPress={() => (window.location.href = '/login')}
                accessibilityRole="button"
              >
                <Text style={styles.welcomeButtonText}>เริ่มต้น</Text>
                <Feather name="arrow-right" size={20} color={NB.onPrimary} />
              </Pressable>
            </Rise>
          </View>
        </ScrollView>
      </LinearGradient>
    );
  }

  if (!isStandalone) {
    return (
      <View style={styles.container}>
        <View style={styles.card}>
          <View style={styles.iconCirclePrimary}>
            <Feather name="download" size={30} color={NB.onPrimary} />
          </View>
          <Text style={styles.title}>กรุณาติดตั้งแอปลงเครื่อง</Text>
          <Text style={styles.desc}>
            คุณจำเป็นต้องติดตั้งแอปพลิเคชันนี้ลงบนหน้าจอหลักเพื่อเข้าใช้งาน
          </Text>

          {os === "ios" ? (
            <View style={styles.instructionBox}>
              <Text style={styles.instructionText}>
                1. แตะที่ไอคอน <Feather name="share" size={16} color={NB.primary} /> (แชร์) ด้านล่างของจอ
              </Text>
              <Text style={styles.instructionText}>
                2. เลื่อนหาและเลือก <Text style={{fontWeight: 'bold'}}>เพิ่มไปยังหน้าจอโฮม</Text> (Add to Home Screen)
              </Text>
              <Text style={styles.instructionText}>
                3. กด <Text style={{fontWeight: 'bold'}}>เพิ่ม</Text> (Add) ที่มุมขวาบน
              </Text>
              <Text style={styles.instructionText}>
                4. เข้าใช้งานแอปผ่านไอคอนบนหน้าจอหลัก
              </Text>
            </View>
          ) : (
            <View style={styles.instructionBox}>
              {installStatus === "installed" ? (
                <View style={{ alignItems: 'center', padding: 8 }}>
                  <View style={styles.successIcon}>
                    <Feather name="check-circle" size={44} color={NB.primary} />
                  </View>
                  <Text style={[styles.title, { marginTop: 16, fontSize: 20 }]}>ติดตั้งเสร็จสมบูรณ์!</Text>
                  <Text style={[styles.desc, { marginBottom: 20 }]}>
                    ไอคอนแอป Next Breath ถูกเพิ่มลงบนหน้าจอหลัก (Home Screen) ของมือถือคุณเรียบร้อยแล้ว
                  </Text>
                  <Text style={[styles.instructionText, { textAlign: 'center', color: NB.sky, fontSize: 15, marginBottom: 0 }]}>
                    <Text style={{fontWeight: 'bold'}}>วิธีเข้าใช้งาน:</Text> กดที่เมนูจุด 3 จุด (มุมขวาบน/ล่างของจอ) แล้วเลือก <Text style={{fontWeight: 'bold'}}>"เปิดในแอป"</Text> หรือกดเปิดแอป Next Breath จากหน้าจอหลักของคุณ
                  </Text>
                </View>
              ) : installStatus === "installing" ? (
                <View style={{ alignItems: 'center', padding: 16 }}>
                  <ActivityIndicator size="large" color={NB.primary} style={{ marginBottom: 20, transform: [{ scale: 1.5 }] }} />
                  <Text style={[styles.title, { fontSize: 20 }]}>กำลังติดตั้งแอปพลิเคชัน...</Text>
                  <Text style={[styles.desc, { marginBottom: 0 }]}>
                    ระบบกำลังดาวน์โหลดแอปพลิเคชันลงบนเครื่องของคุณ กรุณารอสักครู่ (ประมาณ 10-30 วินาที)
                  </Text>
                </View>
              ) : deferredPrompt ? (
                <View style={{ alignItems: 'center', padding: 8 }}>
                  <Text style={[styles.instructionText, { textAlign: 'center', marginBottom: 16 }]}>
                    คุณสามารถกดปุ่มด้านล่างเพื่อติดตั้งแอปพลิเคชันได้ทันที
                  </Text>
                  <Pressable
                    style={({ pressed }) => [styles.installButton, pressed && styles.pressed]}
                    onPress={handleInstallClick}
                    accessibilityRole="button"
                  >
                    <Feather name="download" size={18} color={NB.onPrimary} style={{ marginRight: 8 }} />
                    <Text style={styles.installButtonText}>ติดตั้งแอปพลิเคชัน</Text>
                  </Pressable>
                </View>
              ) : (
                <>
                  <Text style={styles.instructionText}>
                    1. แตะที่ไอคอน <Feather name="more-vertical" size={16} color={NB.primary} /> (จุด 3 จุด) ที่มุมขวาบน
                  </Text>
                  <Text style={styles.instructionText}>
                    2. เลือก <Text style={{fontWeight: 'bold'}}>เพิ่มลงในหน้าจอหลัก</Text> หรือ <Text style={{fontWeight: 'bold'}}>ติดตั้งแอป</Text> (Install App)
                  </Text>
                  <Text style={styles.instructionText}>
                    3. เข้าใช้งานแอปผ่านไอคอนบนหน้าจอหลัก
                  </Text>
                  
                  <Pressable style={({ pressed }) => [styles.actionButton, { marginTop: 12 }, pressed && styles.pressed]} onPress={handleInstallClick} accessibilityRole="button">
                    <Text style={styles.actionButtonText}>ลองกดเรียกหน้าจอติดตั้ง</Text>
                  </Pressable>
                </>
              )}
            </View>
          )}
        </View>
      </View>
    );
  }

  // If web and standalone (installed PWA), allow access!
  return <>{children}</>;
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: NB.bg, justifyContent: "center", alignItems: "center", padding: 24, height: "100%" },
  card: { backgroundColor: NB.surface, borderRadius: NB.r.xl, padding: 28, width: "100%", maxWidth: 420, alignItems: "center", ...NB.shadow.lg },
  iconCircleWarning: { width: 72, height: 72, borderRadius: 36, backgroundColor: NB.amber, justifyContent: "center", alignItems: "center", marginBottom: 20, ...NB.shadow.md },
  iconCirclePrimary: { width: 72, height: 72, borderRadius: 36, backgroundColor: NB.primary, justifyContent: "center", alignItems: "center", marginBottom: 20, ...NB.shadow.md, shadowColor: NB.primary, shadowOpacity: 0.3 },
  title: { fontSize: 24, lineHeight: 34, fontWeight: "800", color: NB.text, marginBottom: 10, textAlign: "center", fontFamily: NB.font },
  desc: { fontSize: 16, color: NB.textDim, textAlign: "center", lineHeight: 25, marginBottom: 24, fontFamily: NB.body },
  // A flat well inside the card (no border, no shadow): not a nested card.
  instructionBox: { backgroundColor: NB.bg2, borderRadius: NB.r.md, padding: 18, width: "100%" },
  instructionText: { fontSize: 16, color: NB.textDim, lineHeight: 25, marginBottom: 10, fontFamily: NB.body },
  successIcon: { width: 80, height: 80, borderRadius: 40, backgroundColor: NB.primaryDim, justifyContent: "center", alignItems: "center" },
  pressed: { transform: [{ scale: 0.96 }] },
  actionButton: { marginTop: 20, minHeight: 52, justifyContent: "center", paddingHorizontal: 24, backgroundColor: NB.primary, borderRadius: NB.r.pill, width: "100%", ...NB.shadow.sm },
  actionButtonText: { color: NB.onPrimary, fontWeight: "700", textAlign: "center", fontFamily: NB.font, fontSize: 16 },
  installButton: { flexDirection: "row", alignItems: "center", justifyContent: "center", backgroundColor: NB.primary, minHeight: 56, paddingHorizontal: 24, borderRadius: NB.r.pill, width: "100%", ...NB.shadow.md, shadowColor: NB.primary, shadowOpacity: 0.3 },
  installButtonText: { color: NB.onPrimary, fontSize: 17, fontWeight: "800", fontFamily: NB.font },
  welcomeScroll: { flexGrow: 1, justifyContent: "center", alignItems: "center", paddingHorizontal: 24, paddingVertical: 40 },
  welcomeInner: { width: "100%", maxWidth: 440, alignItems: "center" },
  welcomeOrb: { width: 260, height: 260, alignItems: "center", justifyContent: "center", marginBottom: 8 },
  welcomeSphere: { position: "absolute", width: 136, height: 136, borderRadius: 68, alignItems: "center", justifyContent: "center", borderWidth: 1.5, borderColor: NB.glassLine, ...NB.shadow.lg },
  welcomeIcon: { width: 80, height: 80, borderRadius: 22 },
  welcomeSun: { position: "absolute", top: 52, left: 58, width: 28, height: 28, borderRadius: 14, backgroundColor: NB.sun, ...NB.shadow.sm },
  welcomeKicker: { fontFamily: NB.font, fontSize: 17, lineHeight: 26, fontWeight: "700", color: NB.primary, textAlign: "center" },
  welcomeTitle: { fontFamily: NB.font, fontSize: 40, lineHeight: 54, fontWeight: "800", color: NB.text, textAlign: "center", marginTop: 6 },
  welcomeLead: { fontFamily: NB.body, fontSize: 17, lineHeight: 27, color: NB.textDim, textAlign: "center", marginTop: 14, maxWidth: 360 },
  welcomeButton: { flexDirection: "row", gap: 10, alignItems: "center", justifyContent: "center", backgroundColor: NB.primary, minHeight: 58, borderRadius: NB.r.pill, width: "100%", maxWidth: 320, marginTop: 32, ...NB.shadow.lg, shadowColor: NB.primary, shadowOpacity: 0.35 },
  welcomeButtonText: { fontFamily: NB.font, fontSize: 19, fontWeight: "800", color: NB.onPrimary },
});
