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

**Light mode is the live app's look and must stay exactly that**: a green hero (`#143D2B → #1B4332 → #2D6A4F`),
a cream page (`#FEFCF9`), white cards and `#F5F1EB` wells, with the gold accent. It was sampled from the Play
Store screenshots (2026-12-27) and `__tests__/brandTokens.test.ts` pins the values. **Dark mode** is a true-black
page with charcoal cards, mint and one soft gold, under a deep emerald-black header. `BRAND` (forest, cream,
terracotta, sage) is the logo's own palette: the splash, the notification colour and the dark warm accents use it.
Contrast is guarded by `__tests__/themeContrast.test.ts`. History and measurements: `docs/design/brand-theme-pass.md`.

| Token | Light | Dark | Use |
|---|---|---|---|
| `primary` | `#143D2B` forest | `#6DBF98` mint | Brand, active states, CTAs; in dark it works as text, icon and fill |
| `primaryLight` / `primaryMuted` | `#2D6A4F` / `#2F7A55` | `#8AD2B0` / `#5FB38C` | Gradients, secondary emphasis; `primaryMuted` carries chip labels (>= 4.5:1 on every surface) |
| `secondary` / `accent` | `#2D6A4F` / `#3A7D5C` | `#5FB38C` / `#6DBF98` | Highlights |
| `accentWarm` | `#D4AF37` gold | `#E2C37A` soft gold | Warm icons and marks on theme surfaces: streaks, bookmarks, ornaments. In light it is an accent, not a text colour (about 2:1 on white) |
| `onHeroWarm` | `#D4AF37` gold | `#EFD7B3` cream | Warm marks and ornaments on the header and on action tiles |
| `background` / `surface` | `#FEFCF9` / `#FEFCF9` | `#000000` / `#000000` | Pages (the tab screens paint `surface`, the rest `background`: one colour) |
| `surfaceElevated` | `#FFFFFF` | `#1C1F1D` | Cards (1.26:1 on the black page, plus a hairline border) |
| `surfaceMuted` | `#F5F1EB` | `#272B28` | Chips, wells |
| `text` / `textSecondary` / `textTertiary` | `#1A1A1A` / `#6B6B6B` / `#737373` | `#F5F5F2` / `#B5BBB7` / `#8C938F` | Copy hierarchy (>= 4.5:1; light tertiary 4.2:1 on the chip well) |
| `textOnPrimary` | `#FFFFFF` | `#08130E` | Foreground on any `primary`-family fill (rule R2) |
| `textOnDark` / `textOnDarkMuted` | `#FFFFFF` / 78 % white | `#F5F5F2` / 78 % | Foreground on the header |
| `border` | `rgba(0,0,0,0.06)` | `rgba(255,255,255,0.10)` | Hairlines |
| `success/error/warning/info` | `#059669` / `#DC3545` / `#D97706` / `#0284C7` | `#6BCB8B` / `#F87171` / `#FBBF24` / `#38BDF8` | Status |
| `tabBarBg` / `tabBarBorder` / `tabBarActive` / `tabBarInactive` / `tabBarPill` | see theme.ts | see theme.ts | Tab bar (tokens only, no per-mode literals) |

Rules that matter day to day:

- Colour tokens that get an alpha suffix in code (`${theme.primary}14`, `theme.primaryMuted + '18'`) stay 6-digit `#RRGGBB` (guard test).
- Foreground on a `primary` / `primaryLight` / `primaryMuted` / `accent` / `secondary` fill, including `[primaryLight, primary]` gradients, is `theme.textOnPrimary`, never hard-coded white: in dark those fills are light mint.
- Foreground on the header or an `actionGradient` tile (green in both modes) stays `textOnDark`.
- Warm marks: `onHeroWarm` on the header, `accentWarm` on surfaces.
- Never hard-code the old greens or golds in a screen; use the tokens (`__tests__/noRetiredPalette.test.ts`).
- Emotion, per-prayer, mushaf/page, reciter and share-card colours are semantic or designed artwork and stay as they are.

Signature gradients (rendered with `expo-linear-gradient`): `headerGradient` (light `#143D2B → #1B4332 → #2D6A4F`; dark `#0D2017 → #112B1E → #163826`, a deep emerald-black that belongs to the black page), `actionGradient1..4` and `accentGradient` (light `#143D2B → #2D6A4F`; dark `#1B6B4B → #237A56`, one step brighter so a button or tile reads on a charcoal card), `cardGradient` (white to near-white in light, `#1C1F1D → #171A18` in dark).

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
- **Home in dark** (`app/(tabs)/index.tsx`, every change gated by `isDark` so light stays the owner's reference): no outer card around the search (a box inside a box inside the hero read heavy), so the field is a ghost panel (8 % white, hairline) with the button directly under it; the button is a quiet ghost while the field is empty and turns mint (`primaryLight -> primary`, `textOnPrimary` label) once there is text; the icon wells carry a stronger tint (about 16-20 %) so the colours read on charcoal; the Daily Ayah and closing-verse cards reuse the header's colours lit from the top-left (reversed `headerGradient`) with a `border` hairline so they read on the black page; the stats strip gets the same hairline as the other cards.
- **Cards:** `surfaceElevated` background, `RADIUS.lg+`, hairline border, `SHADOWS.md`.
- **Headers:** one `Hero` (`components/Hero.tsx`): `headerGradient`, 24 pt bottom corners, one 36 pt button tile (`HeroIconButton` / `HeroBackButton`), one ornament. The five tabs share the Home header: Library, Saved, More and Settings use `TabHero` (`components/TabHero.tsx`): 22 pt sides, `insets.top + 16` above, a 36 pt tile row, the 28 / 700 title and the 14.5 subtitle, no decorative circles (guard: `__tests__/tabHeader.test.ts`).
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
