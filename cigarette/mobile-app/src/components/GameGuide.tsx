import React, { useEffect, useState } from "react";
import { Image, Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import Animated, {
  Easing,
  cancelAnimation,
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { NB } from "@/constants/theme";
import { guideFor, type GuideStep } from "@/games/engine/guides";

// Step-by-step first-play guide: a real screenshot of the game per step (public/guides, made by
// scripts/guide-shots.js) with a finger that shows the touch at the exact spot. The game is frozen
// behind it, so the scrim is solid and only the finger animates (transforms and colour).

const PRESS = "#1767D2";
const DOT = 34; // touch circle
const HAND = 46;
const TRAIL = [0.05, 0.1, 0.15, 0.2];

// Timeline of one loop (0..1): rest, press, act, release, rest.
const DOWN = 0.18;
const PRESSED = 0.26;
const UP = 0.78;

/** Finger position (px) along the path at loop time t. */
function at(t: number, xs: number[], ys: number[]) {
  "worklet";
  const n = xs.length;
  if (n === 1) return [xs[0], ys[0]];
  const k = Math.min(1, Math.max(0, (t - PRESSED) / (UP - 0.06 - PRESSED))) * (n - 1);
  const i = Math.min(n - 2, Math.floor(k));
  const f = k - i;
  const e = f < 0.5 ? 2 * f * f : 1 - Math.pow(-2 * f + 2, 2) / 2; // ease in-out per segment
  return [xs[i] + (xs[i + 1] - xs[i]) * e, ys[i] + (ys[i + 1] - ys[i]) * e];
}

/** 0 = up, 1 = pressed. A tap releases early; hold and drag stay down until UP. */
function pressAt(t: number, kind: GuideStep["kind"]) {
  "worklet";
  const up = kind === "tap" ? 0.42 : UP;
  if (t < DOWN || t > up + 0.06) return 0;
  if (t < PRESSED) return (t - DOWN) / (PRESSED - DOWN);
  if (t > up) return 1 - (t - up) / 0.06;
  return 1;
}

function Trail({ t, xs, ys, lag }: { t: SharedValue<number>; xs: number[]; ys: number[]; lag: number }) {
  const style = useAnimatedStyle(() => {
    const tt = t.value - lag;
    const [x, y] = at(tt, xs, ys);
    const on = tt > PRESSED && t.value < UP + 0.02 ? 1 : 0;
    return { transform: [{ translateX: x - 7 }, { translateY: y - 7 }, { scale: on * (1 - lag * 2.5) }] };
  });
  return <Animated.View pointerEvents="none" style={[styles.trail, style]} />;
}

function Finger({ step, w, h }: { step: GuideStep; w: number; h: number }) {
  const reduced = useReducedMotion();
  const t = useSharedValue(reduced ? 0.5 : 0);
  const xs = step.pts.map((p) => p[0] * w);
  const ys = step.pts.map((p) => p[1] * h);
  const kind = step.kind;

  useEffect(() => {
    if (reduced) return;
    t.value = withRepeat(withTiming(1, { duration: kind === "tap" ? 1900 : 2600, easing: Easing.linear }), -1);
    return () => cancelAnimation(t);
  }, [reduced, kind, t]);

  // Reduced motion: the finger rests pressed on the first point, a drag's path drawn as dots.
  const pos = (v: number) => {
    "worklet";
    return reduced ? [xs[0], ys[0]] : at(v, xs, ys);
  };
  const press = (v: number) => {
    "worklet";
    return reduced ? 1 : pressAt(v, kind);
  };

  const dot = useAnimatedStyle(() => {
    const [x, y] = pos(t.value);
    const p = press(t.value);
    return {
      backgroundColor: interpolateColor(p, [0, 1], ["rgba(255,255,255,0.55)", PRESS]),
      borderColor: interpolateColor(p, [0, 1], ["#FFFFFF", "#CFE6FF"]),
      transform: [{ translateX: x - DOT / 2 }, { translateY: y - DOT / 2 }, { scale: 1 - 0.22 * p }],
    };
  });
  const ripple = useAnimatedStyle(() => {
    const [x, y] = pos(t.value);
    // Ring grows out of the press, and keeps pulsing while a hold stays down.
    const since = reduced ? 0.6 : t.value - DOWN;
    const k = kind === "hold" ? (since % 0.25) / 0.25 : Math.min(1, since / 0.3);
    const show = press(t.value) > 0.5 && since >= 0 ? 1 : 0;
    return {
      transform: [{ translateX: x - DOT / 2 }, { translateY: y - DOT / 2 }, { scale: show * interpolate(k, [0, 1], [1, 2.3]) }],
      borderColor: `rgba(23,103,210,${show * (1 - k)})`,
    };
  });
  const hand = useAnimatedStyle(() => {
    const [x, y] = pos(t.value);
    const p = press(t.value);
    // The fingertip of the glyph sits about 30% in from the left at the top.
    return { transform: [{ translateX: x - HAND * 0.32 }, { translateY: y - HAND * 0.06 + 8 * (1 - p) }, { scale: 1 - 0.1 * p }] };
  });

  if (kind === "none" || !xs.length) return null;
  return (
    <>
      {kind === "drag" && reduced && step.pts.length > 1
        ? Array.from({ length: 6 }, (_, i) => {
            const [x, y] = [xs[0] + ((xs[xs.length - 1] - xs[0]) * (i + 1)) / 6, ys[0] + ((ys[ys.length - 1] - ys[0]) * (i + 1)) / 6];
            return <View key={i} pointerEvents="none" style={[styles.trail, { transform: [{ translateX: x - 7 }, { translateY: y - 7 }] }]} />;
          })
        : kind === "drag" && TRAIL.map((lag) => <Trail key={lag} t={t} xs={xs} ys={ys} lag={lag} />)}
      <Animated.View pointerEvents="none" style={[styles.ring, ripple]} />
      <Animated.View pointerEvents="none" style={[styles.dot, dot]} />
      <Animated.View pointerEvents="none" style={[styles.hand, hand]}>
        <MaterialCommunityIcons name="hand-pointing-up" size={HAND} color="#FFFFFF" style={styles.handGlyph} />
      </Animated.View>
    </>
  );
}

interface Props {
  gameId: string;
  title: string;
  onClose: () => void;
}

export default function GameGuide({ gameId, title, onClose }: Props) {
  const steps = guideFor(gameId);
  const [i, setI] = useState(0);
  const win = useWindowDimensions();
  if (!steps?.length) return null;
  const step = steps[i];
  const last = i === steps.length - 1;

  const cardW = Math.min(win.width - 24, 420);
  const maxW = cardW - 28;
  const maxH = Math.max(200, win.height - 330); // room for the text and buttons
  const imgW = Math.min(maxW, maxH * step.aspect);
  const imgH = imgW / step.aspect;
  const next = steps[i + 1];

  return (
    <View style={styles.backdrop}>
      <View style={[styles.card, { width: cardW }]} accessibilityViewIsModal>
        <View style={styles.head}>
          <Text style={styles.title} numberOfLines={1}>
            วิธีเล่น {title}
          </Text>
          <Pressable onPress={onClose} style={styles.skip} accessibilityRole="button" accessibilityLabel="ข้ามวิธีเล่น">
            <Text style={styles.skipText}>ข้าม</Text>
          </Pressable>
        </View>

        <View style={[styles.shot, { width: imgW, height: imgH }]}>
          <Image source={{ uri: "/guides/" + step.img }} style={{ width: imgW, height: imgH }} accessibilityIgnoresInvertColors />
          <Finger key={i} step={step} w={imgW} h={imgH} />
        </View>
        {/* Loads the next picture while this step is read. */}
        {next && <Image source={{ uri: "/guides/" + next.img }} style={styles.preload} />}

        <Text style={styles.text} accessibilityLiveRegion="polite">
          {step.text}
        </Text>

        <View style={styles.dots}>
          {steps.map((_, k) => (
            <View key={k} style={[styles.dotStep, k === i && styles.dotOn]} />
          ))}
        </View>

        <View style={styles.row}>
          {i > 0 ? (
            <Pressable onPress={() => setI(i - 1)} style={[styles.btn, styles.back]} accessibilityRole="button">
              <Text style={styles.backText}>ย้อนกลับ</Text>
            </Pressable>
          ) : null}
          <Pressable onPress={() => (last ? onClose() : setI(i + 1))} style={[styles.btn, styles.primary]} accessibilityRole="button">
            <Text style={styles.primaryText}>{last ? "เริ่มเล่น" : "ถัดไป"}</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(5,12,24,0.82)", alignItems: "center", justifyContent: "center", padding: 12, zIndex: 20 },
  card: { backgroundColor: NB.surface, borderRadius: NB.r.lg, padding: 14, paddingTop: 10 },
  head: { flexDirection: "row", alignItems: "center", marginBottom: 8, minHeight: 44 },
  title: { flex: 1, color: NB.text, fontFamily: NB.font, fontSize: 18, fontWeight: "700", paddingLeft: 4 },
  skip: { minHeight: 44, minWidth: 56, alignItems: "center", justifyContent: "center", paddingHorizontal: 10 },
  skipText: { color: NB.textMute, fontFamily: NB.font, fontSize: 15, fontWeight: "600" },
  shot: { alignSelf: "center", borderRadius: NB.r.sm, overflow: "hidden", backgroundColor: "#0A1A22" },
  preload: { position: "absolute", width: 1, height: 1, opacity: 0 },
  text: { color: NB.text, fontFamily: NB.body, fontSize: 17, lineHeight: 26, fontWeight: "500", textAlign: "center", marginTop: 12, minHeight: 52 },
  dots: { flexDirection: "row", justifyContent: "center", gap: 6, marginTop: 6 },
  dotStep: { width: 8, height: 8, borderRadius: 4, backgroundColor: NB.lineStrong },
  dotOn: { width: 22, backgroundColor: NB.primary },
  row: { flexDirection: "row", gap: 10, marginTop: 12 },
  btn: { flex: 1, minHeight: 52, borderRadius: NB.r.pill, alignItems: "center", justifyContent: "center" },
  back: { backgroundColor: NB.primaryDim },
  backText: { color: NB.primary, fontFamily: NB.font, fontSize: 16, fontWeight: "700" },
  primary: { backgroundColor: NB.primary },
  primaryText: { color: NB.onPrimary, fontFamily: NB.font, fontSize: 17, fontWeight: "700" },
  dot: { position: "absolute", left: 0, top: 0, width: DOT, height: DOT, borderRadius: DOT / 2, borderWidth: 3 },
  ring: { position: "absolute", left: 0, top: 0, width: DOT, height: DOT, borderRadius: DOT / 2, borderWidth: 3 },
  trail: { position: "absolute", left: 0, top: 0, width: 14, height: 14, borderRadius: 7, backgroundColor: "rgba(90,174,255,0.75)" },
  hand: { position: "absolute", left: 0, top: 0 },
  handGlyph: { textShadowColor: "rgba(5,12,24,0.9)", textShadowRadius: 3, textShadowOffset: { width: 0, height: 1 } },
});
