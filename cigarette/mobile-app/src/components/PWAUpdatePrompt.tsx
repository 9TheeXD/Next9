import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, Pressable, StyleSheet, Animated, ActivityIndicator, Platform } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { usePathname } from 'expo-router';
import { NB } from "@/constants/theme";
import { GlassSurface } from "@/components/Sky";

export default function PWAUpdatePrompt() {
  const [showPrompt, setShowPrompt] = useState(false);
  const [fadeAnim] = useState(new Animated.Value(0));
  const [isUpdating, setIsUpdating] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const pathname = usePathname();

  const triggerPrompt = useCallback(() => {
    const ignoredUntil = parseInt(localStorage.getItem('ciga_update_ignored_until') || '0', 10);
    if (Date.now() > ignoredUntil) {
      setShowPrompt(true);
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: Platform.OS !== 'web',
      }).start();
    }
  }, [fadeAnim]);

  const checkVersion = useCallback(async () => {
    if (typeof window === 'undefined') return;

    // 1. Check version.json mismatch
    try {
      const res = await fetch(`/version.json?t=${Date.now()}`, { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        const serverVersion = data.version;
        const localVersion = localStorage.getItem('ciga_app_version');

        if (!localVersion) {
          localStorage.setItem('ciga_app_version', serverVersion);
        } else if (localVersion !== serverVersion) {
          triggerPrompt();
          return;
        }
      }
    } catch {}

    // 2. Check ServiceWorker registration waiting state
    if ('serviceWorker' in navigator) {
      try {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg) {
          // Check if a worker is already waiting in background
          if (reg.waiting) {
            triggerPrompt();
            return;
          }
          // Request SW check for updates
          await reg.update().catch(() => {});
          if (reg.waiting) {
            triggerPrompt();
            return;
          }
        }
      } catch {}
    }
  }, [triggerPrompt]);

  // Check on mount, every minute, on focus, and on route change
  useEffect(() => {
    if (typeof window === 'undefined') return;

    checkVersion();
    // Once a minute is plenty; a 5 s poll (with a service-worker update check) caused hitches in games.
    const intervalId = setInterval(() => {
      if (document.visibilityState === 'visible') checkVersion();
    }, 60000);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') checkVersion();
    };
    const handleFocus = () => checkVersion();

    window.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', handleFocus);

    // Listen for new worker install state change
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistration().then((reg) => {
        if (!reg) return;
        reg.addEventListener('updatefound', () => {
          const newWorker = reg.installing;
          if (newWorker) {
            newWorker.addEventListener('statechange', () => {
              if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                triggerPrompt();
              }
            });
          }
        });
      }).catch(() => {});

      let refreshing = false;
      const handleControllerChange = () => {
        if (!refreshing) {
          refreshing = true;
          window.location.reload();
        }
      };
      navigator.serviceWorker.addEventListener('controllerchange', handleControllerChange);
    }

    return () => {
      window.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', handleFocus);
      clearInterval(intervalId);
    };
  }, [checkVersion, triggerPrompt]);

  // Check on every pathname transition
  useEffect(() => {
    checkVersion();
  }, [pathname, checkVersion]);

  const handleUpdate = async () => {
    if (pathname === '/onboarding' && !showConfirm) {
      setShowConfirm(true);
      return;
    }

    setShowConfirm(false);
    setIsUpdating(true);
    setShowPrompt(false);

    try {
      const res = await fetch(`/version.json?t=${Date.now()}`, { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        localStorage.setItem('ciga_app_version', data.version);
      }
    } catch {}

    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) {
        if (reg.waiting) {
          (reg.waiting as any).postMessage({ type: 'SKIP_WAITING' });
        } else {
          await reg.update();
          if (reg.waiting) {
            (reg.waiting as any).postMessage({ type: 'SKIP_WAITING' });
          } else if (reg.installing) {
            reg.installing.addEventListener('statechange', (e: any) => {
              if (e.target.state === 'installed') {
                e.target.postMessage({ type: 'SKIP_WAITING' });
              }
            });
          } else {
            window.location.reload();
          }
        }
      } else {
        window.location.reload();
      }
    } else {
      window.location.reload();
    }
  };

  if (!showPrompt && !isUpdating && !showConfirm) return null;

  return (
    <>
      {isUpdating && (
        <View style={styles.overlay}>
          <View style={styles.updatingCard} accessibilityLiveRegion="polite">
            <ActivityIndicator size="large" color={NB.primary} />
            <Text style={styles.updatingText}>กำลังอัปเดตแอป...</Text>
          </View>
        </View>
      )}

      {showConfirm && (
        <View style={styles.overlay}>
          <View style={styles.confirmCard} accessibilityViewIsModal>
            <View style={styles.confirmIcon}>
              <Feather name="alert-triangle" size={28} color={NB.amber} />
            </View>
            <Text style={styles.confirmTitle} accessibilityRole="header">อัปเดตตอนนี้เลยไหม?</Text>
            <Text style={styles.confirmDesc}>คุณกำลังตอบแบบสอบถามอยู่ ถ้าอัปเดตตอนนี้ คำตอบที่กรอกไว้จะหายทั้งหมด</Text>
            <View style={styles.confirmButtons}>
              <Pressable style={({ pressed }) => [styles.btn, styles.btnCancel, pressed && styles.pressed]} onPress={() => setShowConfirm(false)} accessibilityRole="button">
                <Text style={styles.btnCancelText}>ยกเลิก</Text>
              </Pressable>
              <Pressable style={({ pressed }) => [styles.btn, styles.btnConfirm, pressed && styles.pressed]} onPress={handleUpdate} accessibilityRole="button">
                <Text style={styles.btnConfirmText}>อัปเดตเลย</Text>
              </Pressable>
            </View>
          </View>
        </View>
      )}

      {showPrompt && !isUpdating && !showConfirm && (
        <Animated.View style={[styles.container, { opacity: fadeAnim }]} accessibilityLiveRegion="polite">
          <GlassSurface style={styles.card}>
            <View style={styles.row}>
              <View style={styles.iconContainer}>
                <Feather name="refresh-cw" size={20} color={NB.onPrimary} />
              </View>
              <View style={styles.textContainer}>
                <Text style={styles.title}>มีเวอร์ชันใหม่</Text>
                <Text style={styles.description}>อัปเดตเพื่อใช้ฟีเจอร์และการแก้ไขล่าสุด</Text>
              </View>
            </View>
            <View style={styles.row}>
              <Pressable
                style={({ pressed }) => [styles.button, styles.buttonGhost, pressed && styles.pressed]}
                accessibilityRole="button"
                onPress={() => {
                  setShowPrompt(false);
                  localStorage.setItem('ciga_update_ignored_until', (Date.now() + 5 * 60 * 1000).toString());
                }}
              >
                <Text style={[styles.buttonText, { color: NB.textDim }]}>ภายหลัง</Text>
              </Pressable>
              <Pressable style={({ pressed }) => [styles.button, pressed && styles.pressed]} onPress={handleUpdate} accessibilityRole="button">
                <Text style={styles.buttonText}>อัปเดตตอนนี้</Text>
              </Pressable>
            </View>
          </GlassSurface>
        </Animated.View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: Platform.OS === 'web' ? ('fixed' as any) : 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: NB.scrim,
    zIndex: 1000000,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  updatingCard: { backgroundColor: NB.surface, padding: 32, borderRadius: NB.r.xl, alignItems: 'center', ...NB.shadow.lg },
  updatingText: { marginTop: 16, fontFamily: NB.font, fontSize: 17, fontWeight: '700', color: NB.text },
  confirmCard: { backgroundColor: NB.surface, padding: 24, borderRadius: NB.r.xl, width: '100%', maxWidth: 400, alignItems: 'center', ...NB.shadow.lg },
  confirmIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: NB.amberDim, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  confirmTitle: { fontFamily: NB.font, fontSize: 22, lineHeight: 30, fontWeight: '800', color: NB.text, marginBottom: 8, textAlign: 'center' },
  confirmDesc: { fontFamily: NB.body, fontSize: 16, color: NB.textDim, textAlign: 'center', marginBottom: 24, lineHeight: 25 },
  confirmButtons: { flexDirection: 'row', gap: 12, width: '100%' },
  btn: { flex: 1, minHeight: 52, justifyContent: 'center', borderRadius: NB.r.pill, alignItems: 'center' },
  pressed: { transform: [{ scale: 0.96 }] },
  btnCancel: { backgroundColor: NB.surface, borderWidth: 1, borderColor: NB.lineStrong },
  btnCancelText: { fontFamily: NB.font, color: NB.textDim, fontWeight: '700', fontSize: 16 },
  btnConfirm: { backgroundColor: NB.primary, ...NB.shadow.sm },
  btnConfirmText: { fontFamily: NB.font, color: NB.onPrimary, fontWeight: '700', fontSize: 16 },
  container: {
    position: Platform.OS === 'web' ? ('fixed' as any) : 'absolute',
    bottom: 104, // clears the floating tab bar
    left: 16,
    right: 16,
    maxWidth: 500,
    alignSelf: 'center',
    marginHorizontal: 'auto',
    zIndex: 999999,
  },
  card: { borderRadius: NB.r.lg, padding: 16, gap: 14, ...NB.shadow.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconContainer: { width: 44, height: 44, borderRadius: 22, backgroundColor: NB.primary, alignItems: 'center', justifyContent: 'center' },
  textContainer: { flex: 1 },
  title: { fontFamily: NB.font, fontSize: 17, lineHeight: 25, fontWeight: '700', color: NB.text },
  description: { fontFamily: NB.body, fontSize: 15, color: NB.textDim, lineHeight: 22 },
  button: { flex: 1, backgroundColor: NB.primary, minHeight: 48, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 18, borderRadius: NB.r.pill },
  buttonGhost: { backgroundColor: NB.surface, borderWidth: 1, borderColor: NB.line },
  buttonText: { fontFamily: NB.font, color: NB.onPrimary, fontWeight: '700', fontSize: 16 },
});
