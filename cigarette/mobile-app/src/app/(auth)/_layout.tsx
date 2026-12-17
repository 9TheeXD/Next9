import React from "react";
import { Stack } from "expo-router";
import { NB } from "@/constants/theme";

export default function AuthLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: NB.bg },
        animation: "slide_from_right",
      }}
    />
  );
}
