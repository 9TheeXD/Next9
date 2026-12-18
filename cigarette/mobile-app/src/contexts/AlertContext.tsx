import { NB } from "@/constants/theme";
import React, { createContext, useContext, useState, ReactNode, useCallback } from "react";
import { Modal, View, Text, Pressable, StyleSheet, Dimensions, Platform } from "react-native";
import { Feather } from "@expo/vector-icons";

type AlertType = "info" | "success" | "error" | "warning";

interface AlertOptions {
  title?: string;
  message: string;
  type?: AlertType;
}

interface ConfirmOptions extends AlertOptions {
  confirmText?: string;
  cancelText?: string;
  isDanger?: boolean;
}

interface AlertContextType {
  showAlert: (options: AlertOptions | string) => Promise<void>;
  showConfirm: (options: ConfirmOptions) => Promise<boolean>;
}

const AlertContext = createContext<AlertContextType | undefined>(undefined);

export const useAlert = () => {
  const context = useContext(AlertContext);
  if (!context) {
    throw new Error("useAlert must be used within an AlertProvider");
  }
  return context;
};

export const AlertProvider = ({ children }: { children: ReactNode }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [config, setConfig] = useState<ConfirmOptions & { isConfirm: boolean } | null>(null);
  const [resolvePromise, setResolvePromise] = useState<((value: boolean) => void) | null>(null);

  const showAlert = useCallback((options: AlertOptions | string) => {
    return new Promise<void>((resolve) => {
      const opts = typeof options === "string" 
        ? { title: "ข้อความระบบ", message: options, type: "info" as AlertType } 
        : { ...options, type: options.type || "info" };
      setConfig({ ...opts, isConfirm: false });
      setResolvePromise(() => (val: boolean) => resolve());
      setIsOpen(true);
    });
  }, []);

  const showConfirm = useCallback((options: ConfirmOptions) => {
    return new Promise<boolean>((resolve) => {
      setConfig({ ...options, type: options.type || "warning", isConfirm: true });
      setResolvePromise(() => resolve);
      setIsOpen(true);
    });
  }, []);

  const handleClose = (result: boolean) => {
    setIsOpen(false);
    if (resolvePromise) {
      resolvePromise(result);
    }
  };

  const getIcon = () => {
    if (!config) return null;
    if (config.type === "error" || config.isDanger) return <Feather name="alert-circle" size={24} color={NB.danger} />;
    if (config.type === "success") return <Feather name="check-circle" size={24} color={NB.primary} />;
    if (config.type === "warning") return <Feather name="alert-triangle" size={24} color={NB.amber} />;
    return <Feather name="info" size={24} color={NB.sky} />;
  };

  return (
    <AlertContext.Provider value={{ showAlert, showConfirm }}>
      {children}
      
      <Modal
        visible={isOpen}
        transparent={true}
        animationType="fade"
        onRequestClose={() => handleClose(false)}
      >
        <View style={styles.overlay}>
          <View style={styles.alertBox}>
            <View style={styles.header}>
              <View style={styles.iconContainer}>
                {getIcon()}
              </View>
              <Text style={styles.title}>{config?.title || "ข้อความระบบ"}</Text>
            </View>
            
            <Text style={styles.message}>{config?.message}</Text>
            
            <View style={styles.actions}>
              {config?.isConfirm && (
                <Pressable 
                  style={[styles.button, styles.cancelButton]} 
                  onPress={() => handleClose(false)}
                >
                  <Text style={styles.cancelText}>{config?.cancelText || "ยกเลิก"}</Text>
                </Pressable>
              )}
              
              <Pressable 
                style={[
                  styles.button, 
                  config?.type === "error" || config?.isDanger ? styles.dangerButton : 
                  config?.type === "success" ? styles.successButton : 
                  styles.confirmButton
                ]} 
                onPress={() => handleClose(true)}
              >
                <Text style={styles.buttonText}>
                  {config?.isConfirm ? (config?.confirmText || "ยืนยัน") : "ตกลง"}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </AlertContext.Provider>
  );
};

const { width } = Dimensions.get('window');

const styles = StyleSheet.create({
  // No backdrop blur on the full-screen scrim: it repaints every frame behind the dialog on slow phones.
  overlay: { flex: 1, backgroundColor: NB.scrim, justifyContent: "center", alignItems: "center", padding: 20 },
  alertBox: { backgroundColor: NB.surface, borderRadius: NB.r.xl, width: "100%", maxWidth: 380, padding: 24, ...NB.shadow.lg },
  header: { flexDirection: "row", alignItems: "center", marginBottom: 12, gap: 14 },
  iconContainer: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center", backgroundColor: NB.bg2 },
  title: { fontSize: 20, lineHeight: 28, fontFamily: NB.font, fontWeight: "800", color: NB.text, flex: 1 },
  message: { fontSize: 16, fontFamily: NB.body, color: NB.textDim, lineHeight: 25, marginBottom: 24 },
  actions: { flexDirection: "row", justifyContent: "flex-end", flexWrap: "wrap", gap: 10 },
  button: { minHeight: 48, paddingHorizontal: 24, borderRadius: NB.r.pill, justifyContent: "center", alignItems: "center" },
  cancelButton: { backgroundColor: NB.surface, borderWidth: 1, borderColor: NB.lineStrong },
  confirmButton: { backgroundColor: NB.primary, ...NB.shadow.sm },
  dangerButton: { backgroundColor: NB.danger, ...NB.shadow.sm },
  successButton: { backgroundColor: NB.primary, ...NB.shadow.sm },
  buttonText: { color: NB.onPrimary, fontFamily: NB.font, fontWeight: "800", fontSize: 16 },
  cancelText: { color: NB.textDim, fontFamily: NB.font, fontWeight: "700", fontSize: 16 },
});
