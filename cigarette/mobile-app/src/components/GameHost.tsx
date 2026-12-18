import React, { useCallback, useEffect, useRef, useState } from "react";
import { NB_DARK as NB } from "@/constants/theme";
import { View, Text, Pressable, StyleSheet, Platform } from "react-native";
import { Feather } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { GameDefinition, GameEvent } from "@/games";
import { mountGame, type GameHandle } from "@/games/engine/runtime";
import { wallet } from "@/games/engine/economy";
import { useGamification } from "@/contexts/GamificationContext";
import { api } from "@/lib/api";
import GameGuide from "@/components/GameGuide";
import { guideFor } from "@/games/engine/guides";

const MUTE_KEY = "@nb_games_muted";
const GUIDE_KEY = "@nb_guide_seen_v2_"; // v2: step-by-step guides, shown once more to everyone

interface Props {
  game: GameDefinition;
  onExit: () => void;
  /** Called with every event the game sends (start, score, end). */
  onEvent?: (e: GameEvent) => void;
  /** Label of the exit button, e.g. "เสร็จแล้ว" inside the craving flow. */
  exitLabel?: string;
}

/**
 * Full-screen frame for one game: a top bar (back, title, sound, pause) and the canvas the game
 * draws into. Games run on the web build (the app is a PWA); native builds show a short note.
 */
export default function GameHost({ game, onExit, onEvent, exitLabel }: Props) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const handleRef = useRef<GameHandle | null>(null);
  const startedRef = useRef(false);
  const rewardsRef = useRef(0);
  const [muted, setMuted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [coins, setCoins] = useState(0);
  const [guideOpen, setGuideOpen] = useState(false);
  const guideWasPaused = useRef(false);

  useEffect(() => {
    if (Platform.OS !== "web") return;
    setCoins(wallet.coins());
    return wallet.subscribe(setCoins);
  }, []);
  const { addXP, completeDailyMission } = useGamification();
  const onEventRef = useRef(onEvent);

  // Context functions change identity between renders; keep the latest in a ref so the game is
  // mounted once and never restarted mid-round.
  const gamification = useRef({ addXP, completeDailyMission });
  useEffect(() => {
    onEventRef.current = onEvent;
    gamification.current = { addXP, completeDailyMission };
  });

  const handleEvent = useCallback(
    (e: GameEvent) => {
      const g = gamification.current;
      if (e.type === "start" && !startedRef.current) {
        startedRef.current = true;
        g.completeDailyMission("minigame");
        api.postLog({ gamesPlayed: 1 }).catch(() => {});
        api.postActionLog({ action: "GAME_PLAYED", details: `เล่นเกม${game.title}`, metadata: { gameId: game.id } }).catch(() => {});
      }
      if (e.type === "end") {
        wallet.add(e.coins ?? 10);
        // XP for the first three finished rounds per visit, so the game is rewarding but not farmable.
        if (rewardsRef.current < 3) {
          rewardsRef.current++;
          g.addXP(15, `เล่น${game.title}จบรอบ`);
        }
        api
          .postActionLog({
            action: "GAME_FINISHED",
            details: `${game.title}: ${e.summary}`,
            metadata: { gameId: game.id, score: e.score, best: e.best, ...(e.stats || {}) },
          })
          .catch(() => {});
      }
      onEventRef.current?.(e);
    },
    [game]
  );

  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(MUTE_KEY)
      .then((v) => {
        if (cancelled) return;
        const m = v === "1";
        setMuted(m);
        handleRef.current?.setMuted(m);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (Platform.OS !== "web" || !hostRef.current) return;
    const handle = mountGame(game, hostRef.current, {
      onEvent: handleEvent,
      onAutoPause: () => setPaused(true),
      muted,
    });
    handleRef.current = handle;
    return () => {
      handle.destroy();
      handleRef.current = null;
    };
    // Mount once per game; mute changes go through setMuted below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game, handleEvent]);

  // First visit to a game shows its guide; the "?" button reopens it. The game is frozen behind it.
  const showGuide = () => {
    const h = handleRef.current;
    guideWasPaused.current = !!h?.paused;
    h?.pause();
    setGuideOpen(true);
  };
  const closeGuide = () => {
    setGuideOpen(false);
    AsyncStorage.setItem(GUIDE_KEY + game.id, "1").catch(() => {});
    if (!guideWasPaused.current) handleRef.current?.resume();
  };
  useEffect(() => {
    if (Platform.OS !== "web" || !guideFor(game.id)) return;
    let cancelled = false;
    AsyncStorage.getItem(GUIDE_KEY + game.id)
      .then((v) => {
        if (!cancelled && v !== "1") showGuide();
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game.id]);

  const toggleMute = () => {
    const m = !muted;
    setMuted(m);
    handleRef.current?.setMuted(m);
    AsyncStorage.setItem(MUTE_KEY, m ? "1" : "0").catch(() => {});
  };

  const togglePause = () => {
    const h = handleRef.current;
    if (!h) return;
    if (h.paused) {
      h.resume();
      setPaused(false);
    } else {
      h.pause();
      setPaused(true);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: game.palette[0] }]}>
      <View style={styles.bar}>
        <Pressable onPress={onExit} style={styles.barBtn} accessibilityRole="button" accessibilityLabel="ออกจากเกม">
          <Feather name="chevron-left" size={22} color={NB.text} />
          <Text style={styles.barBtnText}>{exitLabel || "ออก"}</Text>
        </Pressable>
        <Text style={styles.title} numberOfLines={1}>
          {game.title}
        </Text>
        <View style={styles.barRight}>
          <View style={styles.coinPill} accessibilityLabel={`เหรียญ ${coins}`}>
            <View style={styles.coinDot} />
            <Text style={styles.coinText}>{coins.toLocaleString()}</Text>
          </View>
          {guideFor(game.id) && (
            <Pressable onPress={showGuide} style={styles.iconBtn} accessibilityRole="button" accessibilityLabel="วิธีเล่น">
              <Feather name="help-circle" size={19} color={NB.text} />
            </Pressable>
          )}
          <Pressable onPress={toggleMute} style={styles.iconBtn} accessibilityRole="button" accessibilityLabel={muted ? "เปิดเสียง" : "ปิดเสียง"}>
            <Feather name={muted ? "volume-x" : "volume-2"} size={19} color={NB.text} />
          </Pressable>
          <Pressable onPress={togglePause} style={styles.iconBtn} accessibilityRole="button" accessibilityLabel="พักเกม">
            <Feather name={paused ? "play" : "pause"} size={19} color={NB.text} />
          </Pressable>
        </View>
      </View>

      <View style={styles.stage}>
        {Platform.OS === "web" ? (
          React.createElement("div", {
            ref: hostRef,
            style: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, overflow: "hidden" },
          })
        ) : (
          <View style={styles.native}>
            <Feather name="monitor" size={40} color={NB.textDim} />
            <Text style={styles.nativeText}>เกมนี้เล่นได้ในแอปเวอร์ชันเว็บ (ติดตั้งจากเบราว์เซอร์)</Text>
          </View>
        )}

        {guideOpen && <GameGuide gameId={game.id} title={game.title} onClose={closeGuide} />}

        {paused && !guideOpen && (
          <View style={styles.pauseOverlay}>
            <Text style={styles.pauseTitle}>พักเกมไว้</Text>
            <Text style={styles.pauseText}>หายใจลึกๆ สักครั้ง แล้วกลับมาเล่นต่อ</Text>
            <Pressable style={styles.pausePrimary} onPress={togglePause} accessibilityRole="button">
              <Feather name="play" size={18} color={NB.onPrimary} />
              <Text style={styles.pausePrimaryText}>เล่นต่อ</Text>
            </Pressable>
            <Pressable style={styles.pauseSecondary} onPress={onExit} accessibilityRole="button">
              <Text style={styles.pauseSecondaryText}>{exitLabel || "ออกจากเกม"}</Text>
            </Pressable>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  bar: {
    height: 56,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    backgroundColor: "rgba(10,26,34,0.78)",
    borderBottomWidth: 1,
    borderBottomColor: NB.line,
  },
  barBtn: { flexDirection: "row", alignItems: "center", paddingVertical: 8, paddingRight: 10, minWidth: 64 },
  barBtnText: { color: NB.text, fontSize: 15, fontWeight: "600" },
  title: { flex: 1, textAlign: "center", color: NB.text, fontSize: 16, fontWeight: "700" },
  barRight: { flexDirection: "row", minWidth: 64, justifyContent: "flex-end" },
  coinPill: { flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: NB.amberDim, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, marginRight: 4 },
  coinDot: { width: 13, height: 13, borderRadius: 7, backgroundColor: NB.amber, borderWidth: 2, borderColor: NB.amber },
  coinText: { color: NB.amber, fontWeight: "800", fontSize: 13 },
  iconBtn: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  stage: { flex: 1, position: "relative", overflow: "hidden" },
  native: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32, gap: 12 },
  nativeText: { color: NB.textDim, textAlign: "center", fontSize: 15 },
  pauseOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: NB.scrim,
    alignItems: "center",
    justifyContent: "center",
    padding: 32,
  },
  pauseTitle: { color: NB.text, fontSize: 26, fontWeight: "800", marginBottom: 6 },
  pauseText: { color: NB.textDim, fontSize: 15, marginBottom: 28, textAlign: "center" },
  pausePrimary: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: NB.primary,
    paddingHorizontal: 36,
    minHeight: 52,
    borderRadius: 999,
    marginBottom: 12,
  },
  pausePrimaryText: { color: NB.onPrimary, fontSize: 17, fontWeight: "700" },
  pauseSecondary: { paddingVertical: 12, paddingHorizontal: 24 },
  pauseSecondaryText: { color: NB.textDim, fontSize: 15, fontWeight: "600" },
});
