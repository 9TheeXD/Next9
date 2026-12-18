# Next Breath: "Clear Sky"

The design system for every screen of the app (and the admin-web public pages). Tokens live in `src/constants/theme.ts` (`NB`); primitives in `src/components/Sky.tsx`, `src/components/BreathRing.tsx` and `src/components/AnimatedButton.tsx`. Games (`src/games/*`, GameHost, GameGuide) stay dark and read `NB_DARK`.

## Concept

The first morning after the smoke clears. A light, airy sky: clean white surfaces floating over a soft moving aurora of sky blue, apricot and aqua, with one deep "clear sky" blue doing the work. It should feel like opening a window: bright, hopeful, a little playful, never clinical and never gloomy. The signature is the **breath**: a glass orb with rings that swell on a 4 s loop (home counter, landing hero, PIN lock, SOS).

Not: dark themes, red + green pairs, purple-to-blue gradients, neon, grey drop shadows, frosted blur everywhere.

## Palette (light only)

| Role | Token | Value | Use |
| --- | --- | --- | --- |
| Paper | `bg` / `bg2` | `#F4F8FD` / `#EAF2FB` | screen ground, recessed strips |
| Surface | `surface` / `surfaceHi` | `#FFFFFF` / `#EEF4FB` | cards / wells, inactive controls |
| Ink | `text` / `textDim` / `textMute` | `#0D2240` / `#3E5573` / `#5E728D` | all pass 4.5:1 on paper |
| Hero hue: clear sky | `primary` (+`primarySoft`, `primaryDeep`) | `#1767D2` (`#5AAEFF`, `#0F4FA8`) | actions, progress, links, focus. Text-safe. |
| Warm accent: apricot | `amber` (+`sun`) | `#AD5408` (`#FFB547`) | rewards, money, XP, streak fire. `amber` is text-safe; `sun` is decoration/fills only |
| SOS: raspberry | `danger` | `#D12E63` | SOS / craving rescue / destructive only. Blue + raspberry is not a Christmas pair |
| Fresh air: aqua | `sky` | `#0A7880` | secondary info, health |
| Aurora tints | `auroraA/B/C` | `#CFE6FF` / `#FFE3CC` / `#CBF1EA` | background blobs only, never behind running text at full strength |

Every `xxDim` is the hue at ~10% for chips and selected states; `xxLine` at ~28% for outlines. One gradient is allowed: `primary -> primarySoft` (blue to lighter blue) on the one lead card per screen.

## Type (Thai first)

- Display: `NB.font` = NBPrompt 700/800. Body: `NB.body` = NBSarabun 400/500/700.
- Scale (px / line-height): display 44/56 (wide 64/78), h1 32/42, h2 22/30, title 18/26, body 16/25, small 14/21, caption 13/19. Big numerals 56-96 in Prompt 800.
- Never negative letter-spacing on Thai (it crushes stacked vowels and tone marks). No tracked capitals, no eyebrows. Sentence case for Latin.
- One colour per heading.

## Shape and depth

- Radii: `r.sm 12` (chips, inputs) / `r.md 18` (inner) / `r.lg 26` (cards) / `r.xl 34` (lead card, sheets) / pill.
- Elevation (`NB.shadow.*`): every shadow is tinted navy-blue (`#1B4C8F`) and falls down from one sun: `sm` for chips and buttons, `md` for cards, `lg` for the one lead object. No grey shadows, no borders and shadows stacked on the same card unless the border is a 1px white inner highlight.
- Glass (`GlassSurface`): white at 70%, `backdrop-filter: blur(22px) saturate(160%)`, 1px white highlight. Only on fixed chrome: tab bar, floating buttons, sticky headers, sheets/modals. Never on scrolling lists and never over a game canvas (it costs frames on phones).
- Cards never nest inside cards. Group related rows inside one card with hairlines (`NB.line`).

## Motion

- Entrance: `Rise` (opacity 0 -> 1, translateY 14 -> 0, 520 ms, `cubic-bezier(.2,.8,.2,1)`), staggered 70 ms by index, max 8 steps. Runs as a CSS animation on web (compositor only), instant on native.
- Press: spring scale to 0.96 (damping 15, stiffness 300) on every pressable button.
- Ambient: aurora blobs drift 18-26 s; breath rings 4 s. Only `transform` and `opacity` animate. Never `transition: all`, never animate width/height/top/left or `filter`.
- Reduced motion (`prefers-reduced-motion` / RN accessibility): ambient loops stop, entrances render final state, presses keep only opacity feedback.

- **Games rule (flicker):** while GameHost is mounted, no `SkyBackground`, `Rise`, `GlassSurface`, blur, transform or opacity animation, or any `data-nb-*` element may sit behind, over or around the canvas. Unmount them (render GameHost instead of the menu); hiding is not enough. The tab bar is hidden (`display: none`) while a game runs. Game chrome uses `NB_DARK`.

## Component anatomy

- **Screen**: `SkyBackground` behind a ScrollView, 24 px side gutters, content max width 560 (wide layouts 1080).
- **Lead card**: one per screen, blue gradient, white text, `r.xl`, `shadow.lg`.
- **Card**: white, `r.lg`, `shadow.md`, 18-20 px padding.
- **Button** (`AnimatedButton`): primary (blue fill, white text, 56 px), secondary (blue tint), outline/ghost, line (LINE green kept for brand recognition only).
- **Chip**: 40-48 px tall pill, `surface` with hairline; selected = `primaryDim` + `primary` text.
- **SectionHeader**: title 22/30 Prompt 700 + optional one-line note in `textMute`; no eyebrow.
- **Tab bar**: floating glass pill, 16 px from the edges, centre action is a raised blue orb. Screens that toggle it import `TAB_BAR` from `src/app/(tabs)/_layout.tsx`.
- **Floating pills** (chat): `GlassSurface`, static (no looping animation under a blur). Anything that animates every frame gets a solid white surface instead of glass.

## Do / don't

- Do give each screen one idea set big (a number, the orb, the plan).
- Do keep every touch target >= 48 px and focus visible.
- Don't put an icon in a pastel square on every card; icons sit bare or in a solid circle on the one card that needs it.
- Don't invent metrics, testimonials or counts. Hide a stat when it is zero or failed to load.
- Don't use red with green, or purple with blue.
