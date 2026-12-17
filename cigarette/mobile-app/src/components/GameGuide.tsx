import React, { useEffect, useRef } from "react";
import { Animated, Easing, Pressable, StyleSheet, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { guideFor, type Guide } from "@/games/engine/guides";

const W = 232;
const H = 156;
const COLORS = ["#ff6b8b", "#5cc8ff", "#ffd166", "#7cf5c4"];

/** The stylised mini-board the finger moves over. Plain Views, nothing heavy. */
function Board({ g }: { g: Guide }) {
  const n = g.n ?? 6;
  if (g.board === "grid" || g.board === "checker") {
    const size = Math.min(W - 28, H - 14);
    const c = size / n;
    return (
      <View style={{ width: size, height: size, position: "absolute", left: (W - size) / 2, top: (H - size) / 2 }}>
        {Array.from({ length: n * n }, (_, i) => {
          const x = i % n;
          const y = Math.floor(i / n);
          const dark = (x + y) % 2 === 1;
          const bg = g.board === "checker" ? (dark ? "#3d4a7a" : "#8a96c4") : "rgba(255,255,255,0.06)";
          return (
            <View
              key={i}
              style={{ position: "absolute", left: x * c, top: y * c, width: c, height: c, backgroundColor: bg, borderWidth: g.board === "grid" ? 1 : 0, borderColor: "rgba(255,255,255,0.18)" }}
            >
              {g.board === "grid" && (x * 3 + y * 5) % 7 === 0 && (
                <View style={{ margin: c * 0.2, flex: 1, borderRadius: c * 0.25, backgroundColor: COLORS[(x + y) % 4] }} />
              )}
              {g.board === "checker" && y > n - 4 && dark && (
                <View style={{ margin: c * 0.15, flex: 1, borderRadius: c, backgroundColor: "#ffd166" }} />
              )}
              {g.board === "checker" && y < 3 && dark && (
                <View style={{ margin: c * 0.15, flex: 1, borderRadius: c, backgroundColor: "#ff6b8b" }} />
              )}
            </View>
          );
        })}
      </View>
    );
  }
  if (g.board === "cols") {
    const c = 22;
    return (
      <View style={{ position: "absolute", left: (W - c * 7) / 2, top: 8, width: c * 7, height: c * 6, backgroundColor: "#2b4aa8", borderRadius: 10 }}>
        {Array.from({ length: 42 }, (_, i) => (
          <View
            key={i}
            style={{ position: "absolute", left: (i % 7) * c + 3, top: Math.floor(i / 7) * c + 3, width: c - 6, height: c - 6, borderRadius: c, backgroundColor: i > 31 && i % 3 ? COLORS[i % 2] : "#0e1a44" }}
          />
        ))}
      </View>
    );
  }
  if (g.board === "dots") {
    const gap = 46;
    return (
      <View style={{ position: "absolute", left: (W - gap * 3) / 2, top: (H - gap * 3) / 2, width: gap * 3, height: gap * 3 }}>
        {Array.from({ length: 16 }, (_, i) => (
          <View key={i} style={{ position: "absolute", left: (i % 4) * gap - 3, top: Math.floor(i / 4) * gap - 3, width: 7, height: 7, borderRadius: 4, backgroundColor: "#fff" }} />
        ))}
      </View>
    );
  }
  if (g.board === "jar") {
    return (
      <View style={{ position: "absolute", left: W * 0.25, top: 22, width: W * 0.5, height: H - 30, borderWidth: 3, borderTopWidth: 0, borderColor: "rgba(255,255,255,0.5)", borderBottomLeftRadius: 14, borderBottomRightRadius: 14 }}>
        <View style={{ position: "absolute", left: 10, bottom: 4, width: 34, height: 34, borderRadius: 17, backgroundColor: "#ff6b8b" }} />
        <View style={{ position: "absolute", left: 50, bottom: 4, width: 26, height: 26, borderRadius: 13, backgroundColor: "#ffd166" }} />
      </View>
    );
  }
  // "sky" and "lane": a dark field with a few bright spots
  return (
    <>
      {[[0.15, 0.2], [0.8, 0.3], [0.45, 0.12], [0.65, 0.75], [0.25, 0.6]].map(([x, y], i) => (
        <View key={i} style={{ position: "absolute", left: x * W, top: y * H, width: g.board === "lane" ? 26 : 6, height: g.board === "lane" ? 26 : 6, borderRadius: 14, backgroundColor: g.board === "lane" ? COLORS[i % 4] : "rgba(255,255,255,0.7)" }} />
      ))}
    </>
  );
}

/** Looping demo: the finger rests, moves along the path, presses, then fades. */
function Demo({ g }: { g: Guide }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(t, { toValue: 1, duration: 2600, easing: Easing.linear, useNativeDriver: false }));
    loop.start();
    return () => loop.stop();
  }, [t]);

  const pts = g.path;
  const input = [0, 0.12];
  const xs = [pts[0][0] * W, pts[0][0] * W];
  const ys = [pts[0][1] * H, pts[0][1] * H];
  pts.slice(1).forEach(([x, y], i) => {
    input.push(0.12 + ((i + 1) / pts.length) * 0.66);
    xs.push(x * W);
    ys.push(y * H);
  });
  const last = pts[pts.length - 1];
  input.push(0.9, 1);
  xs.push(last[0] * W, last[0] * W);
  ys.push(last[1] * H, last[1] * H);
  const left = t.interpolate({ inputRange: input, outputRange: xs });
  const top = t.interpolate({ inputRange: input, outputRange: ys });
  const fade = t.interpolate({ inputRange: [0, 0.06, 0.9, 1], outputRange: [0, 1, 1, 0] });
  const press = t.interpolate({ inputRange: [0, 0.08, 0.14, 0.2, 1], outputRange: [1, 1, 0.78, 1, 1] });
  const ring = t.interpolate({ inputRange: [0.1, 0.4], outputRange: [0.3, 1.6], extrapolate: "clamp" });
  const ringOp = t.interpolate({ inputRange: [0.1, 0.4], outputRange: [0.7, 0], extrapolate: "clamp" });

  // "line": the drawn line grows from the first point to the second
  const trailW = t.interpolate({ inputRange: [0.12, 0.78, 1], outputRange: [0, Math.abs(last[0] - pts[0][0]) * W, Math.abs(last[0] - pts[0][0]) * W] });
  const showTrail = g.gesture === "line";

  return (
    <>
      {showTrail && (
        <Animated.View style={{ position: "absolute", left: pts[0][0] * W, top: pts[0][1] * H - 2, height: 4, width: trailW, borderRadius: 2, backgroundColor: "#5cc8ff", opacity: fade }} />
      )}
      <Animated.View
        style={{ position: "absolute", left: pts[0][0] * W - 16, top: pts[0][1] * H - 16, width: 32, height: 32, borderRadius: 16, borderWidth: 2, borderColor: "#fff", opacity: ringOp, transform: [{ scale: ring }] }}
      />
      {g.gesture === "hold" && (
        <Animated.View style={{ position: "absolute", left: pts[0][0] * W - 30, top: pts[0][1] * H - 30, width: 60, height: 60, borderRadius: 30, backgroundColor: "rgba(124,245,196,0.25)", transform: [{ scale: t.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.5, 1.2, 0.5] }) }] }} />
      )}
      <Animated.View style={{ position: "absolute", left, top, marginLeft: -6, marginTop: -4, opacity: fade, transform: [{ scale: press }] }}>
        <Feather name="mouse-pointer" size={30} color="#fff" style={{ textShadowColor: "#000", textShadowRadius: 4 }} />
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
  const g = guideFor(gameId);
  if (!g) return null;
  return (
    <View style={styles.backdrop}>
      <View style={styles.card} accessibilityViewIsModal>
        <Text style={styles.head}>วิธีเล่น</Text>
        <Text style={styles.title}>{title}</Text>
        <View style={styles.demo}>
          <Board g={g} />
          <Demo g={g} />
        </View>
        {g.steps.map((s, i) => (
          <View key={i} style={styles.stepRow}>
            <View style={styles.num}>
              <Text style={styles.numText}>{i + 1}</Text>
            </View>
            <Text style={styles.step}>{s}</Text>
          </View>
        ))}
        <Pressable style={styles.btn} onPress={onClose} accessibilityRole="button">
          <Text style={styles.btnText}>เข้าใจแล้ว เริ่มเล่น</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(5,7,28,0.86)", alignItems: "center", justifyContent: "center", padding: 16, zIndex: 20 },
  card: { width: "100%", maxWidth: 360, backgroundColor: "#151a44", borderRadius: 22, padding: 18, borderWidth: 1, borderColor: "rgba(255,255,255,0.12)" },
  head: { color: "#7cf5c4", fontSize: 13, fontWeight: "700", textAlign: "center" },
  title: { color: "#fff", fontSize: 20, fontWeight: "800", textAlign: "center", marginBottom: 12 },
  demo: { width: W, height: H, alignSelf: "center", backgroundColor: "#0b0f33", borderRadius: 14, overflow: "hidden", marginBottom: 14 },
  stepRow: { flexDirection: "row", alignItems: "flex-start", gap: 10, marginBottom: 8 },
  num: { width: 22, height: 22, borderRadius: 11, backgroundColor: "#7c5cff", alignItems: "center", justifyContent: "center", marginTop: 1 },
  numText: { color: "#fff", fontSize: 12, fontWeight: "800" },
  step: { flex: 1, color: "rgba(255,255,255,0.9)", fontSize: 14, lineHeight: 21 },
  btn: { marginTop: 8, backgroundColor: "#7c5cff", borderRadius: 999, paddingVertical: 13, alignItems: "center" },
  btnText: { color: "#fff", fontSize: 16, fontWeight: "700" },
});
