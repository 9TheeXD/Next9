import { Redirect } from "expo-router";
import { takeLiffTarget } from "@/lib/liff";

export default function Index() {
  // A LINE rich-menu link can ask for the LINE settings card (to=line-settings).
  return <Redirect href={takeLiffTarget() === "line-settings" ? "/(tabs)/profile?focus=line" : "/(tabs)"} />;
}
