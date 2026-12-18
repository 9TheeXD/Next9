import React, { useEffect, useState } from "react";
import { View, Text, Pressable, StyleSheet, ImageBackground, ImageSourcePropType, ScrollView, Platform, useWindowDimensions } from "react-native";
import { Feather } from "@expo/vector-icons";
import { GAMES, type GameDefinition } from "@/games";
import type { GameCategory } from "@/games/engine/types";
import { shopScreen } from "@/games/shop";
import { wallet } from "@/games/engine/economy";
import XpExchange from "@/components/XpExchange";
import { NB } from "@/constants/theme";
import { webData } from "@/components/Sky";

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
          {...webData({ nbPress: "1" })}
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
  const coverRatio = big ? (width >= 640 ? 2.6 : 1.9) : 1.5;
  return (
    <Pressable
      onPress={() => onPlay(game)}
      style={({ pressed }) => [styles.card, big ? styles.cardBig : [styles.cardSmall, { width: smallWidth }], pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`เล่น ${game.title}`}
      {...webData({ nbPress: "1" })}
    >
      <ImageBackground source={COVERS[game.id]} style={[styles.cover, { aspectRatio: coverRatio }]} imageStyle={styles.coverImage} resizeMode="cover">
        {badge ? (
          <View style={styles.badge}>
            <Feather name="star" size={12} color={NB.onAmber} />
            <Text style={styles.badgeText}>{badge}</Text>
          </View>
        ) : null}
        <View style={styles.minutes}>
          <Feather name="clock" size={12} color={NB.text} />
          <Text style={styles.minutesText}>{game.minutes}</Text>
        </View>
      </ImageBackground>
      {/* Caption on white under the art: dark ink stays readable on every cover */}
      <View style={[styles.info, big && styles.infoBig]}>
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
          <Feather name="play" size={big ? 20 : 15} color={NB.onPrimary} style={{ marginLeft: 2 }} />
        </View>
      </View>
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
  shop: { flexDirection: "row", alignItems: "center", gap: 14, padding: 16, borderRadius: NB.r.lg, backgroundColor: NB.surface, ...NB.shadow.md },
  shopCoin: { width: 48, height: 48, borderRadius: 24, backgroundColor: NB.amber, alignItems: "center", justifyContent: "center" },
  shopTitle: { fontFamily: NB.font, color: NB.text, fontSize: 17, lineHeight: 25, fontWeight: "800" },
  shopText: { fontFamily: NB.body, color: NB.textDim, fontSize: 14, marginTop: 2, lineHeight: 20 },
  shelves: { gap: 8, paddingVertical: 6, paddingHorizontal: 2 },
  shelf: { flexDirection: "row", alignItems: "center", gap: 7, paddingHorizontal: 16, minHeight: 44, borderRadius: NB.r.pill, backgroundColor: NB.surface, borderWidth: 1, borderColor: NB.line, ...NB.shadow.sm },
  shelfOn: { backgroundColor: NB.primary, borderColor: NB.primary },
  shelfText: { fontFamily: NB.font, fontSize: 15, fontWeight: "700", color: NB.textDim },
  shelfTextOn: { color: NB.onPrimary },
  grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "flex-start", rowGap: 12, columnGap: 10 },
  card: { borderRadius: NB.r.lg, overflow: "hidden", backgroundColor: NB.surface, ...NB.shadow.md },
  cardBig: { width: "100%" },
  cardSmall: { width: "48.5%" },
  pressed: { transform: [{ scale: 0.97 }] },
  cover: { width: "100%", aspectRatio: 1.5, backgroundColor: NB.surfaceHi, overflow: "hidden" },
  // RN-web sizes the inner image from the file unless height is set: pin it to the cover box
  coverImage: { width: "100%", height: "100%" },
  info: { flexDirection: "row", alignItems: "center", paddingVertical: 10, paddingHorizontal: 12, gap: 8 },
  infoBig: { paddingVertical: 14, paddingHorizontal: 16, gap: 12 },
  title: { fontFamily: NB.font, color: NB.text, fontSize: 15, lineHeight: 21, fontWeight: "700" },
  titleBig: { fontSize: 22, lineHeight: 30, fontWeight: "800" },
  tagline: { fontFamily: NB.body, color: NB.textDim, fontSize: 14, marginTop: 2, lineHeight: 20 },
  play: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center", backgroundColor: NB.primary, ...NB.shadow.sm, shadowColor: NB.primary, shadowOpacity: 0.3 },
  playSmall: { width: 36, height: 36, borderRadius: 18 },
  badge: { position: "absolute", top: 12, left: 12, flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: NB.amber, paddingHorizontal: 11, paddingVertical: 5, borderRadius: NB.r.pill },
  badgeText: { fontFamily: NB.font, fontSize: 13, fontWeight: "800", color: NB.onAmber },
  minutes: { position: "absolute", top: 12, right: 12, flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: NB.surface, paddingHorizontal: 9, paddingVertical: 4, borderRadius: NB.r.pill },
  minutesText: { fontFamily: NB.font, color: NB.text, fontSize: 12, fontWeight: "700" },
  why: { flexDirection: "row", gap: 8, paddingHorizontal: 16, paddingBottom: 14, paddingTop: 10, borderTopWidth: 1, borderTopColor: NB.line },
  whyText: { fontFamily: NB.body, flex: 1, fontSize: 14, lineHeight: 21, color: NB.textDim },
});
