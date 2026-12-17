import React, { useEffect, useState } from "react";
import { View, Text, Pressable, StyleSheet, ImageBackground, ImageSourcePropType, ScrollView, Platform, useWindowDimensions } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Feather } from "@expo/vector-icons";
import { GAMES, type GameDefinition } from "@/games";
import type { GameCategory } from "@/games/engine/types";
import { shopScreen } from "@/games/shop";
import { wallet } from "@/games/engine/economy";
import XpExchange from "@/components/XpExchange";
import { NB } from "@/constants/theme";

const GRID_GAP = 10; // must match styles.grid columnGap

const COVERS: Record<string, ImageSourcePropType> = {
  blocks: require("../../assets/images/games/cover_blocks.jpg"),
  gems: require("../../assets/images/games/cover_gems.jpg"),
  stars: require("../../assets/images/games/cover_stars.jpg"),
  lantern: require("../../assets/images/games/cover_lantern.jpg"),
  blast: require("../../assets/images/games/cover_blast.jpg"),
  merge: require("../../assets/images/games/cover_merge.jpg"),
  tiles: require("../../assets/images/games/cover_tiles.jpg"),
  slice: require("../../assets/images/games/cover_slice.jpg"),
  bubbles: require("../../assets/images/games/cover_bubbles.jpg"),
  sudoku: require("../../assets/images/games/cover_sudoku.jpg"),
  shooter: require("../../assets/images/games/cover_shooter.jpg"),
  pulse: require("../../assets/images/games/cover_pulse.jpg"),
  snake: require("../../assets/images/games/cover_snake.jpg"),
  defense: require("../../assets/images/games/cover_defense.jpg"),
  party: require("../../assets/images/games/cover_party.jpg"),
  hockey: require("../../assets/images/games/cover_hockey.jpg"),
  dots: require("../../assets/images/games/cover_dots.jpg"),
  chess: require("../../assets/images/games/cover_chess.jpg"),
  xo: require("../../assets/images/games/cover_xo.jpg"),
  connect4: require("../../assets/images/games/cover_connect4.jpg"),
  checkers: require("../../assets/images/games/cover_checkers.jpg"),
  othello: require("../../assets/images/games/cover_othello.jpg"),
};

const SHELVES: { id: GameCategory | "all"; label: string; icon: string }[] = [
  { id: "all", label: "ทั้งหมด", icon: "grid" },
  { id: "puzzle", label: "ปริศนา", icon: "box" },
  { id: "action", label: "แอ็กชัน", icon: "zap" },
  { id: "duel", label: "สู้บอท/เพื่อน", icon: "users" },
  { id: "party", label: "ปาร์ตี้หลายคน", icon: "smile" },
  { id: "brain", label: "ฝึกสมอง", icon: "cpu" },
  { id: "calm", label: "ผ่อนคลาย", icon: "wind" },
];

interface Props {
  onPlay: (game: GameDefinition) => void;
  /** Show the "why it helps" line on every card (the SOS hub does; the family tab does not). */
  showWhy?: boolean;
  /** Game ids to show; defaults to all. */
  only?: string[];
}

export default function GameLibrary({ onPlay, showWhy = true, only }: Props) {
  const [shelf, setShelf] = useState<GameCategory | "all">("all");
  const pool = only ? GAMES.filter((g) => only.includes(g.id)) : GAMES;
  const games = shelf === "all" ? pool : pool.filter((g) => g.category === shelf);
  const [featured, ...rest] = games;
  const [coins, setCoins] = useState(0);
  useEffect(() => {
    if (Platform.OS !== "web") return;
    setCoins(wallet.coins());
    return wallet.subscribe(setCoins);
  }, []);
  return (
    <View style={styles.wrap}>
      {Platform.OS === "web" ? (
        <Pressable
          onPress={() => onPlay(shopScreen)}
          style={({ pressed }) => [styles.shop, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={`ร้านค้าเหรียญ มี ${coins} เหรียญ`}
        >
          <View style={styles.shopCoin}>
            <Feather name="star" size={18} color={NB.onAmber} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.shopTitle}>ร้านค้า · {coins.toLocaleString()} เหรียญ</Text>
            <Text style={styles.shopText}>สกิน ตัวช่วย อัปเกรดตัวละครไม่จำกัด · ได้เหรียญจากเกม และได้มากกว่าจากภารกิจกับวันที่ไม่สูบ</Text>
          </View>
          <Feather name="shopping-bag" size={22} color={NB.amber} />
        </Pressable>
      ) : null}
      <XpExchange />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.shelves}>
        {SHELVES.filter((s) => s.id === "all" || pool.some((g) => g.category === s.id)).map((s) => {
          const on = shelf === s.id;
          return (
            <Pressable
              key={s.id}
              onPress={() => setShelf(s.id)}
              style={[styles.shelf, on && styles.shelfOn]}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
            >
              <Feather name={s.icon as any} size={13} color={on ? NB.onPrimary : NB.textDim} />
              <Text style={[styles.shelfText, on && styles.shelfTextOn]}>{s.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      {featured ? (
        <GameCard game={featured} onPlay={onPlay} showWhy={showWhy} big badge={shelf === "all" ? "แนะนำตอนอยากสูบ" : undefined} />
      ) : null}
      <View style={styles.grid}>
        {rest.map((g) => (
          <GameCard key={g.id} game={g} onPlay={onPlay} showWhy={false} />
        ))}
      </View>
    </View>
  );
}

function GameCard({
  game,
  onPlay,
  showWhy,
  big,
  badge,
}: {
  game: GameDefinition;
  onPlay: (g: GameDefinition) => void;
  showWhy: boolean;
  big?: boolean;
  badge?: string;
}) {
  // Tablets and desktop: more columns and a wide, short featured card, so the cover art fills the
  // card instead of a tall card that is mostly the dark caption gradient.
  const { width } = useWindowDimensions();
  const cols = width >= 1000 ? 4 : width >= 640 ? 3 : 2;
  const smallWidth: any =
    Platform.OS === "web"
      ? `calc(${100 / cols}% - ${((cols - 1) * GRID_GAP) / cols}px)`
      : cols === 4 ? "23.5%" : cols === 3 ? "31.8%" : "48.5%";
  const coverRatio = big ? (width >= 640 ? 2.4 : 1.5) : 1.5;
  return (
    <Pressable
      onPress={() => onPlay(game)}
      style={({ pressed }) => [styles.card, big ? styles.cardBig : [styles.cardSmall, { width: smallWidth }], pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`เล่น ${game.title}`}
    >
      <ImageBackground source={COVERS[game.id]} style={[styles.cover, { aspectRatio: coverRatio }]} imageStyle={styles.coverImage} resizeMode="cover">
        <LinearGradient
          colors={["rgba(10,26,34,0)", "rgba(10,26,34,0.25)", "rgba(10,26,34,0.92)"]}
          locations={[0, 0.55, 1]}
          style={StyleSheet.absoluteFill}
        />
        {badge ? (
          <View style={styles.badge}>
            <Feather name="star" size={11} color={NB.onAmber} />
            <Text style={styles.badgeText}>{badge}</Text>
          </View>
        ) : null}
        <View style={styles.minutes}>
          <Feather name="clock" size={11} color="#fff" />
          <Text style={styles.minutesText}>{game.minutes}</Text>
        </View>
        <View style={styles.info}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, big && styles.titleBig]} numberOfLines={big ? 1 : 2}>
              {game.title}
            </Text>
            {big ? (
              <Text style={styles.tagline} numberOfLines={2}>
                {game.tagline}
              </Text>
            ) : null}
          </View>
          <View style={[styles.play, !big && styles.playSmall]}>
            <Feather name="play" size={big ? 20 : 14} color={NB.onPrimary} style={{ marginLeft: 2 }} />
          </View>
        </View>
      </ImageBackground>
      {showWhy ? (
        <View style={styles.why}>
          <Feather name="info" size={13} color={NB.textMute} style={{ marginTop: 3 }} />
          <Text style={styles.whyText}>{game.why}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 14 },
  shop: { flexDirection: "row", alignItems: "center", gap: 14, padding: 16, borderRadius: NB.r.lg, backgroundColor: NB.amberDim, borderWidth: 1, borderColor: "rgba(255,179,71,0.35)" },
  shopCoin: { width: 44, height: 44, borderRadius: 22, backgroundColor: NB.amber, alignItems: "center", justifyContent: "center" },
  shopTitle: { fontFamily: NB.font, color: NB.text, fontSize: 17, fontWeight: "800" },
  shopText: { fontFamily: NB.font, color: NB.textDim, fontSize: 13, marginTop: 3, lineHeight: 19 },
  shelves: { gap: 8, paddingRight: 8 },
  shelf: { flexDirection: "row", alignItems: "center", gap: 7, paddingHorizontal: 16, minHeight: 44, borderRadius: NB.r.pill, backgroundColor: NB.surface, borderWidth: 1, borderColor: NB.line },
  shelfOn: { backgroundColor: NB.primary, borderColor: NB.primary },
  shelfText: { fontFamily: NB.font, fontSize: 14, fontWeight: "700", color: NB.textDim },
  shelfTextOn: { color: NB.onPrimary },
  grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "flex-start", rowGap: 12, columnGap: 10 },
  card: { borderRadius: NB.r.lg, overflow: "hidden", backgroundColor: NB.surface, borderWidth: 1, borderColor: NB.line },
  cardBig: { width: "100%" },
  cardSmall: { width: "48.5%" },
  pressed: { transform: [{ scale: 0.98 }], opacity: 0.95 },
  cover: { width: "100%", aspectRatio: 1.5, justifyContent: "flex-end" },
  coverImage: { borderTopLeftRadius: NB.r.lg, borderTopRightRadius: NB.r.lg },
  info: { flexDirection: "row", alignItems: "flex-end", padding: 14, gap: 10 },
  title: { fontFamily: NB.font, color: NB.text, fontSize: 16, fontWeight: "800" },
  titleBig: { fontSize: 24 },
  tagline: { fontFamily: NB.font, color: NB.textDim, fontSize: 13, marginTop: 3, lineHeight: 18 },
  play: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: NB.primary },
  playSmall: { width: 36, height: 36, borderRadius: 18 },
  badge: { position: "absolute", top: 12, left: 12, flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: NB.amber, paddingHorizontal: 11, paddingVertical: 5, borderRadius: NB.r.pill },
  badgeText: { fontFamily: NB.font, fontSize: 12, fontWeight: "800", color: NB.onAmber },
  minutes: { position: "absolute", top: 12, right: 12, flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: "rgba(10,26,34,0.7)", paddingHorizontal: 9, paddingVertical: 4, borderRadius: NB.r.pill },
  minutesText: { fontFamily: NB.font, color: NB.text, fontSize: 12, fontWeight: "600" },
  why: { flexDirection: "row", gap: 8, padding: 14, backgroundColor: NB.surface },
  whyText: { fontFamily: NB.font, flex: 1, fontSize: 13, lineHeight: 20, color: NB.textDim },
});
