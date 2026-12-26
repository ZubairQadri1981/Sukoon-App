# Sukoon Design System

Extracted from `constants/theme.ts`, `app/(tabs)/_layout.tsx`, and existing screens.
All new UI (including the Listen/audiobooks feature) must consume these tokens via
`useTheme()` — never hardcode colors.

## Stack context

- **Framework:** Expo SDK 54 / React Native 0.81 / TypeScript, file-based routing with `expo-router` v6.
- **Theming:** `contexts/ThemeContext.tsx` provides `{ theme, mode }` (light/dark). Themes defined in `constants/theme.ts` (`lightTheme` / `darkTheme`).
- **Fonts:** System font for UI; `AlQalamQuran` for Arabic; `JameelNooriNastaleeq` for Urdu text.
- **Localization:** in-house `lib/i18n.ts` (`t('key')`), flat keys in `lib/locales/en.json` + `ur.json`, RTL flag for Urdu.

## Color

The palette is the logo's: forest green, cream, terracotta and sage (`BRAND` in `constants/theme.ts`).
Light is warm paper with forest ink; dark is a forest-tinted green-black (no blue, no neutral grey).
Full token table, measured contrast and the rules behind it: `docs/design/brand-theme-pass.md`.

| Token | Light | Dark | Use |
|---|---|---|---|
| `primary` | `#1F3621` forest (`BRAND.forest`) | `#8DB58A` tonal sage | Brand, active states, CTAs; in dark it works as text, icon and fill |
| `primaryLight` / `primaryMuted` | `#335A38` / `#46704A` | `#A6C9A3` / `#80AA7D` | Gradients, secondary emphasis; `primaryMuted` for icons and tinted fills (≥ 3:1 on every surface) |
| `secondary` / `accent` | `#335A38` / `#3F6B43` | `#80AA7D` / `#8DB58A` | Highlights |
| `accentWarm` | `#94562B` terracotta ink | `#D9955F` | Warm text and icons on theme surfaces (cards, chips, pages): badges, streaks, bookmarks, ornaments |
| `onHeroWarm` | `#EFD7B3` cream | `#EFD7B3` | Warm text and ornaments on forest gradients (hero headers, action tiles). Never on a light surface (about 1.4:1) |
| `background` | `#F6F2EA` | `#0C140E` | Screen background |
| `surface` / `surfaceElevated` | `#FBF8F2` / `#FFFFFF` | `#131E16` / `#1E2D22` | Pages / cards |
| `surfaceMuted` | `#EFE8DA` | `#28392C` | Chips, wells |
| `text` / `textSecondary` / `textTertiary` | `#1C2A1E` / `#4F5B4C` / `#606B59` | `#F2E8D5` / `#C4BBA5` / `#9AA392` | Copy hierarchy (all ≥ 4.5:1 on the four surfaces) |
| `textOnPrimary` | `#FFFFFF` | `#0C140E` | Foreground on any `primary`-family fill (rule R2) |
| `textOnDark` / `textOnDarkMuted` | `#FFFFFF` / 78 % white | `#F2E8D5` / 72 % cream | Foreground on the forest hero |
| `border` | `rgba(31,54,33,0.10)` | `rgba(239,215,179,0.12)` | Hairlines |
| `success/error/warning/info` | `#2E7D4F` / `#DC3545` / `#B45309` / `#0284C7` | `#6BCB8B` / `#F87171` / `#FBBF24` / `#38BDF8` | Status |
| `tabBarBg` / `tabBarBorder` / `tabBarActive` / `tabBarInactive` / `tabBarPill` | see theme.ts | see theme.ts | Tab bar (tokens only, no per-mode literals) |

Rules that matter day to day:

- Colour tokens that get an alpha suffix in code (`${theme.primary}14`, `theme.primaryMuted + '18'`) stay 6-digit `#RRGGBB` (guard test).
- Foreground on a `primary` / `primaryLight` / `primaryMuted` / `accent` / `secondary` fill, including `[primaryLight, primary]` gradients, is `theme.textOnPrimary`, never hard-coded white: in dark those fills are light sage.
- Foreground on the forest hero or an `actionGradient` tile (forest in both modes) stays white / `textOnDark`.
- Warm marks: `onHeroWarm` on forest, `accentWarm` on surfaces. There is no gold.
- Emotion, per-prayer, mushaf/page, reciter and share-card colours are semantic or designed artwork and stay as they are.

Signature gradients (rendered with `expo-linear-gradient`): `headerGradient` (forest `#1F3621 → #26422A → #335A38` light, `→ #2E4F33` dark: forest in both modes), `actionGradient1..4` and `accentGradient` (`#1F3621 → #3F6B43`, forest in both modes, for action tiles and CTA buttons), `cardGradient` (white → paper in light, `#1E2D22 → #1A281E` in dark). Dark mode is deliberately **forest-tinted**: warm green-black surfaces derived from the logo green, with a luminance ladder (page → surface → card → chip) wide enough that cards read as cards.

## Typography (`TYPOGRAPHY`)

- Display: 36/28/24, weight 700–800, tight letter-spacing.
- Headline: 22/18/16, weight 600–700.
- Body: 16/14/12, weight 400.
- Label: 14/12/10, weight 600, +0.5 letter-spacing (used for chips, tab labels, badges).
- Arabic: 32/24/20 with generous line-height.

## Spacing & Shape

- `SPACING`: 4 / 8 / 12 / 16 / 20 / 24 / 32 / 40 / 48 / 64.
- `RADIUS`: sm 8, md 12, lg 16, xl 20, 2xl 24, full 9999. Cards typically `RADIUS.lg`–`2xl`; the floating Quran player uses 28.
- `SHADOWS`: sm/md/lg/xl presets + `glow(color)`. Android elevation baked in.

## Components & patterns

- **Bottom tab bar:** absolute, 60pt + safe-area, `theme.tabBarBg`, hairline top border in `theme.tabBarBorder`, iOS shadow in `theme.shadowColor`, active icon gets a soft pill background (`theme.tabBarPill`). All colours come from tokens. Icons are Ionicons, filled when focused / `-outline` otherwise, size 22, label 10pt/600.
- **Cards:** `surfaceElevated` background, `RADIUS.lg+`, hairline border, `SHADOWS.md`.
- **Headers:** LinearGradient `headerGradient` hero headers with white text and `onHeroWarm` ornaments (see Home / tools screens).
- **Chips:** pill (`RADIUS.full`), label typography, primary-tinted background when selected.
- **Player (Quran):** floating neumorphic card docked at the bottom (`components/quran/AudioPlayer.tsx`) — waveform, big circular play button, prev/next.
- **Entry animation:** staggered fade+slide (see `useStaggeredEntry` in `app/(tabs)/others.tsx`).
- **Icon families:** Ionicons primarily; FontAwesome6 (`kaaba`), MaterialCommunityIcons (`mosque`) where needed.

## Accessibility / RTL

- Minimum touch target 44pt (padding on small icon buttons).
- `accessibilityLabel`/`accessibilityRole` on controls.
- Urdu is RTL (`I18nManager`); use `flexDirection: 'row'` with logical start/end padding, avoid absolute left/right for text rows.

## Listen (audiobooks) feature adaptation

Chaptrs-inspired UX, Sukoon skin: hero carousel uses `headerGradient` cards with `onHeroWarm` (cream) accents (never orange/purple); narration badges use `accentWarm` (AI) / `primary` (human) / `accent` (recitation) tints (on the hero carousel they switch to `onHeroWarm` / `textOnDark` so they stay readable on forest); the kids header is a `[primaryLight, primary]` fill with `textOnPrimary` ink, still within this palette. Cover art fallback = gradient card with title + author in display type.
