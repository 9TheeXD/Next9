import React from "react";
import { Pressable, Text, StyleSheet, ViewStyle, TextStyle } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
} from "react-native-reanimated";
import { NB } from "@/constants/theme";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface AnimatedButtonProps {
  onPress: () => void;
  title: string;
  variant?: "primary" | "secondary" | "outline" | "line";
  disabled?: boolean;
  style?: ViewStyle;
  textStyle?: TextStyle;
  icon?: React.ReactNode;
}

/**
 * Pill button with a press scale. Primary is the single mint action colour.
 */
export default function AnimatedButton({
  onPress,
  title,
  variant = "primary",
  disabled = false,
  style,
  textStyle,
  icon,
}: AnimatedButtonProps) {
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = () => {
    scale.value = withSpring(0.95, { damping: 15, stiffness: 300 });
  };

  const handlePressOut = () => {
    scale.value = withSpring(1, { damping: 15, stiffness: 300 });
  };

  const getButtonStyle = () => {
    switch (variant) {
      case "secondary":
        return styles.secondary;
      case "outline":
        return styles.outline;
      case "line":
        return styles.line;
      default:
        return styles.primary;
    }
  };

  const getTextStyle = () => {
    switch (variant) {
      case "secondary":
        return styles.secondaryText;
      case "outline":
        return styles.outlineText;
      case "line":
        return styles.lineText;
      default:
        return styles.primaryText;
    }
  };

  return (
    <AnimatedPressable
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      disabled={disabled}
      style={[animatedStyle, styles.base, getButtonStyle(), style, disabled && { opacity: 0.5 }]}
    >
      {icon}
      <Text style={[getTextStyle(), textStyle]}>{title}</Text>
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 56,
    paddingVertical: 14,
    paddingHorizontal: 28,
    borderRadius: NB.r.pill,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 10,
  },
  primary: { backgroundColor: NB.primary },
  primaryText: { color: NB.onPrimary, fontFamily: NB.font, fontSize: 17, fontWeight: "800" },
  secondary: { backgroundColor: NB.primaryDim, borderWidth: 1, borderColor: NB.primaryLine },
  secondaryText: { color: NB.primary, fontFamily: NB.font, fontSize: 17, fontWeight: "700" },
  outline: { backgroundColor: "transparent", borderWidth: 1.5, borderColor: NB.lineStrong },
  outlineText: { color: NB.text, fontFamily: NB.font, fontSize: 17, fontWeight: "600" },
  line: { backgroundColor: "#06C755" }, // LINE's own brand green, kept so the button is recognisable
  lineText: { color: "#ffffff", fontFamily: NB.font, fontSize: 17, fontWeight: "700" },
});
