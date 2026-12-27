# Brand theme pass — design spec

Status (2026-12-28): **merged to `main`** as 45f4309 (commits 82d27f9, 7a97362, ae66877, 44ae8d6). Part A (sections 1–7) describes the theme as shipped and is the reference. `constants/theme.ts` is the source of truth, and `docs/design-system.md` is the day-to-day summary. Part B (section 8) is the designer's screen-by-screen audit of the pre-pass app (7b9557f). It is kept as the record and as the list of what is still open (§7.2). The first palette the pass shipped (logo greens, gold retired, forest-tinted dark mode; 82d27f9) was replaced on the owner's direction on 2026-12-27. Its values are in Appendix A, because Part B and the colour notes quote them.
Audience: engineers and QA working on the theme, and the owner reviewing it.
Related: `brand-theme-pass-colour-notes.md` (colour half, 82d27f9), `brand-theme-pass-hero-notes.md` (hero, chevrons, status bar, 7a97362), and the screenshot harness in `docs/qa/evidence/theme-audit/`.

## 1. Why

The logo changed on 2026-11-26: forest green `#1F3621`, cream, terracotta and sage, no bright gold. The app theme never followed, and the dark theme looked odd.

| Gap (measured on 7b9557f) | Number |
|---|---|
| App greens vs logo green | hue 150–154° (teal-leaning) vs 125° |
| Bright gold `#D4AF37` / `#F6E27A` | 101 `theme.gold` uses in 15 files, 10 `goldLight` in 6 files |
| Dark card vs page background | 1.13:1 (cards nearly vanish) |
| Dark card vs surface, tab bar vs card | 1.08:1 each |
| Light `textTertiary`, `tabBarInactive` on white | 2.78:1 (fails 4.5:1) |
| Gold on a white card | 2.10:1 |
| Light `textOnDarkMuted` on the lightest header stop | 4.06:1 |
| Corner radii in use | 38 distinct values (the `RADIUS` scale has 6) |
| Hard-coded hex in `app/` `components/` `lib/` | about 360 (35 old greens, 5 golds; the rest is white and per-prayer/emotion colours) |

**How it ended.** The first answer moved the app to the logo: logo greens, terracotta instead of gold and a forest-tinted dark mode (82d27f9). On 2026-12-27 the owner compared it with the live app's Play Store screenshots and asked for light mode to be exactly that look. The dark drafts also failed: their forest-tinted greys sat about 20° (olive, hue 135) off the emerald hero (153), tan secondary text looked dirty on green, and a bright emerald header on a black page clashed. So light mode went back to the live app's colours with three readability fixes, and dark mode became a true-black page under a deep emerald-black header (ae66877). Kept from the first answer: the token structure (`accentWarm` / `onHeroWarm`, `textOnPrimary` on fills, `tabBarPill`, `BRAND`), the shared `Hero`, RTL chevrons, per-screen status bars and the guard tests.

## 2. Owner decisions (do not revisit)

The first two bullets replace "accents are logo-true, bright gold is retired" and "dark theme is forest-tinted", which the owner reversed on 2026-12-27.

- **Light mode is exactly the live app's look** (two Play Store screenshots: "that's my theme, light must be exact same"). That means forest `#143D2B`, the hero `#143D2B → #1B4332 → #2D6A4F`, a cream page `#FEFCF9`, white cards, `#F5F1EB` wells, neutral greys and the gold accent `#D4AF37` (the streak tile and flame are gold in the screenshots). `__tests__/brandTokens.test.ts` pins it. Only readability fixes may differ from the live app; they are marked in §4.
- **Dark mode is a true-black page** ("use main black color"), with charcoal cards `#1C1F1D`, mint `#6DBF98`, one soft gold `#E2C37A`, cream on the header and a deep emerald-black header `#0D2017 → #112B1E → #163826` (the owner: the header must match the dark theme). In the owner's words: professional, simple, eye-catching, not irritating.
- **`BRAND`** (§3) is the logo's own palette, used for the splash, the Android notification light, the Qibla marker and dark mode's cream highlights. It is not the light-mode primary.
- **One tab header.** Library, Saved, More and Settings use `components/TabHero.tsx`, which is the Home header (`__tests__/tabHeader.test.ts`). Every other screen uses `components/Hero.tsx`.
- **Home in dark** looked odd; the other dark screens were judged fine. Home's dark polish (`docs/design-system.md`, "Home in dark") is gated by `isDark`, so light stays exact. Don't restyle the other dark screens without a new reason.
- Default stays Light with a manual toggle. No "System" option.
- The hard-coded English labels are NOT translated (the owner said it twice).
- Fonts stay as they are. The only size change is the four tab subtitles (13 / 15 → 14.5) to match Home.
- No layout redesign. Prayer screens keep the Salah Tracker layout (only colour and radius may change). No coloured side line on cards. Logo, icon and splash artwork are not touched. No new settings.
- Share-card palettes (`lib/shareCard.ts`) are designed artwork pinned by `__tests__/shareCard.test.ts`: not part of this pass.

## 3. Brand constants

These equal the logo (sampled from `assets/brand/sukoon-logo.png`). `brandTokens.test.ts` asserts the values and that the artwork still contains them.

| Name | Value | Where it is used |
|---|---|---|
| `BRAND.forest` | `#1F3621` | splash background, the Settings logo tile, the Listen player's spinner and play glyph on white, the Kaaba glyph |
| `BRAND.cream` | `#EFD7B3` | dark `onHeroWarm` and `tabBarActive`, the splash wordmark, a few cream tints (35 % fills, 85 % text), the Android notification light |
| `BRAND.terracotta` | `#B87848` | the Qibla Kaaba marker (cream → terracotta) |
| `BRAND.sage` | `#909870` | the Android notification light; decoration only (fails 4.5:1 as text) |

`components/SukoonSplash.tsx` reads its `BACKGROUND` / `CREAM` from `BRAND` (same values, no visual change).

## 4. Token table (as shipped, 45f4309)

All colour tokens listed as `#RRGGBB` MUST stay 6-digit hex: the code appends alpha digits (`${theme.primary}14`, `theme.primaryMuted + '18'`). "Live" means the value of the live app (7b9557f). The four light-mode values that differ from it are readability fixes, marked **fix**.

| Token | Light | Dark | Notes |
|---|---|---|---|
| `primary` | `#143D2B` | `#6DBF98` | light: the live forest; dark: mint, which works as text, icon and fill |
| `primaryLight` | `#2D6A4F` | `#8AD2B0` | |
| `primaryMuted` | `#2F7A55` | `#5FB38C` | **fix** (live `#40916C`, 3.40:1 on the well); it carries chip labels, so ≥ 4.5:1 on all four surfaces |
| `secondary` | `#2D6A4F` | `#5FB38C` | |
| `accent` | `#3A7D5C` | `#6DBF98` | |
| `accentWarm` (new) | `#D4AF37` | `#E2C37A` | warm marks on theme surfaces (replaces `gold` there); light gold is an accent at 2.10:1 on white: icons, flames, dots, never text |
| `onHeroWarm` (new) | `#D4AF37` | `#EFD7B3` | warm marks on the header and action tiles (replaces `gold` there); dark is `BRAND.cream` |
| `background` | `#FEFCF9` | `#000000` | equals `surface`, so every page is one colour (live light `#F8F9FA` was a cool grey on the Listen screens) |
| `backgroundAlt` | `#F5F1EB` | `#0A0A0A` | |
| `surface` | `#FEFCF9` | `#000000` | the tab pages |
| `surfaceElevated` | `#FFFFFF` | `#1C1F1D` | cards |
| `surfaceMuted` | `#F5F1EB` | `#272B28` | chips, wells |
| `surfaceWarm` | `#FAF6F0` | `#1C1F1D` | |
| `text` | `#1A1A1A` | `#F5F5F2` | |
| `textSecondary` | `#6B6B6B` | `#B5BBB7` | |
| `textTertiary` | `#737373` | `#8C938F` | **fix** (live `#9B9B9B`, 2.78:1 on white) |
| `textOnPrimary` | `#FFFFFF` | `#08130E` | foreground on any `primary`-family fill (R2) |
| `textOnDark` | `#FFFFFF` | `#F5F5F2` | foreground on the header and action tiles |
| `textOnDarkMuted` | `rgba(255,255,255,0.78)` | `rgba(245,245,242,0.78)` | **fix** (live 0.70, 4.06:1 on the lightest header stop) |
| `border` | `rgba(0,0,0,0.06)` | `rgba(255,255,255,0.10)` | hairlines |
| `borderLight` | `#F0F2F5` | `#272B28` | |
| `success` | `#059669` | `#6BCB8B` | |
| `error` | `#DC3545` | `#F87171` | |
| `warning` | `#D97706` | `#FBBF24` | |
| `info` | `#0284C7` | `#38BDF8` | |
| `shadowColor` | `rgba(20,61,43,0.10)` | `rgba(0,0,0,0.5)` | |
| `tabBarBg` | `#FFFFFF` | `#141715` | |
| `tabBarBorder` | `#E5E7EB` | `#262A27` | |
| `tabBarActive` | `#143D2B` | `#EFD7B3` | dark is `BRAND.cream` |
| `tabBarInactive` | `#737373` | `#8C938F` | **fix**, as `textTertiary` |
| `tabBarPill` (new) | `rgba(20,61,43,0.08)` | `rgba(239,215,179,0.12)` | replaces literals in `app/(tabs)/_layout.tsx` |
| `arabicText` | `#143D2B` | `#F5F5F2` | |
| `ayahHighlight` | `rgba(212,175,55,0.08)` | `rgba(226,195,122,0.10)` | |
| `verseCard` | `#FFFFFF` | `#1C1F1D` | |
| `emotion*` (6) | unchanged | unchanged | semantic category colours |
| `headerGradient` | `#143D2B → #1B4332 → #2D6A4F` | `#0D2017 → #112B1E → #163826` | dark: a deep emerald-black that belongs to the black page |
| `actionGradient1..4`, `accentGradient` | `#143D2B → #2D6A4F` | `#1B6B4B → #237A56` | dark is one step brighter, so a tile reads on a charcoal card and still carries a light label |
| `cardGradient` | `#FFFFFF → #FAFBFC` | `#1C1F1D → #171A18` | |

Retired and deleted from the theme: `gold`, `goldLight`, `goldGradient`, `textOnGold`, and the unused `COLORS` scales (`emerald`, `teal`, `gold`, `neutral`). Removing the names makes `tsc` list any use that comes back.

## 5. Measured result (WCAG 2.x relative luminance, alpha composited on the surface)

| Pair | 7b9557f | 45f4309 | Bar |
|---|---|---|---|
| Light `textTertiary` on white | 2.78 | 4.74 | 4.5 |
| Light `textTertiary` on the page | 2.71 | 4.63 | 4.5 |
| Light `textTertiary` on `surfaceMuted` (chip well) | 2.47 | 4.21 | 4.0, an accepted exception (test) |
| Light `tabBarInactive` on the tab bar | 2.78 | 4.74 | 4.5 |
| Light `primaryMuted` on white / on `surfaceMuted` | 3.83 / 3.40 | 5.20 / 4.62 | 4.5 |
| Light `textOnDarkMuted` on the lightest header stop | 4.06 | 4.62 | 4.5 |
| Light gold (`accentWarm`) on white | 2.10 | 2.10 | none: accent marks only, the owner keeps the live gold |
| Light gold (`onHeroWarm`) on the lightest header stop | 3.04 | 3.04 | 3.0 (icons, ornaments) |
| Dark card vs background | 1.13 | 1.26 | ≥ 1.25 |
| Dark card vs surface | 1.08 | 1.26 | ≥ 1.10 |
| Dark tab bar vs background | 1.05 | 1.16 | ≥ 1.15 |
| Dark tab bar vs the tab pages (`surface`) | 1.00 | 1.16 | ≥ 1.15 |
| Dark border seen on a card | 1.21 | 1.35 | ≥ 1.12 |
| Dark header start vs page | 1.62 | 1.24 | ≥ 1.20 (deliberately deep) |
| Dark `textOnPrimary` on `primary` / `primaryLight` | 3.83 / 2.47 (white) | 8.61 / 10.75 | 4.5 |
| Dark `primaryMuted` on `surfaceMuted` | 2.48 | 5.68 | 4.5 |
| Dark warm accent on a card (`gold` → `accentWarm`) | 11.54 | 9.75 | 4.5 |
| Dark `textOnDark` / `onHeroWarm` on the lighter action-tile stop | 5.86 / 4.25 | 4.82 / 3.77 | 4.5 / 3.0 |
| Dark action tile vs card | 1.43 | 2.57 | none |

Light-mode cards separate by hairline plus shadow, not luminance (the border is 1.14:1 seen on the page), so the dark elevation bars do not apply to light.

## 6. Rules

**R1 — hex only.** Tokens that get an alpha suffix stay `#RRGGBB` (see section 4). A test asserts it.

**R2 — foreground on a fill.** In dark mode `primary`, `primaryLight` and `primaryMuted` are light mints. Hard-coded white on them is 2.20:1 / 1.76:1 / 2.53:1 and reads as faded. Any icon or text drawn on a `primary`, `primaryLight`, `primaryMuted`, `accent` or `secondary` fill uses `theme.textOnPrimary` (8.61 / 10.75 / 7.49:1 in dark). That includes `LinearGradient` fills made from them, such as the page badges and play buttons in `app/quran/[surah].tsx`. In light mode it is still white, so nothing changes there. Foreground on the header or the `actionGradient` tiles stays `textOnDark` / white, because those gradients are dark green in both modes. A gradient built from `primary` / `primaryLight` is a fill, never a hero: heroes, covers and the Kids header use `headerGradient` (cream on `#8AD2B0` is 1.26:1).

**R3 — the warm accent (what replaced `gold`).** Choose by what the element sits on:
- on the header, an `actionGradient` tile, or any dark gradient → `theme.onHeroWarm`;
- on a card, page, chip or other theme surface → `theme.accentWarm`;
- tinted backgrounds that were `${theme.gold}NN` → `${theme.accentWarm}NN` (same alpha), except on a hero, where they become `${theme.onHeroWarm}NN`;
- streak flames, stars, badges and similar "reward" marks → `accentWarm` on surfaces.
In light mode both tokens are the live gold `#D4AF37`, so the split only shows in dark (soft gold on surfaces, cream on the header). Light gold is 2.10:1 on white: use it for icons, flames, dots, tiles and ornaments, never for body text.

**R4 — radii.** Corner radii come from `RADIUS` (8 / 12 / 16 / 20 / 24 / full), plus literal 0–6 for dots, bars, ticks and hairline-scale shapes. Off-scale literals map by default as follows: 7–9 → 8; 10–14 → 12; 15–17 → 16; 18–22 → 20; 23–32 → 24; 999 and any value ≥ 33 → `RADIUS.full`. One exception matters: if a radius equals half the element's width or height (a circle or pill), use `RADIUS.full` instead of mapping it, or the circle turns into a rounded square. Non-literal expressions (`MIN_TOUCH / 2`, `size / 2`) are fine. Three card classes override the default, so a class is never split (B7 G4): section card `RADIUS.xl` (20), list row / tile `RADIUS.lg` (16), chip / well / icon tile / button `RADIUS.md` (12). Sheet tops and closing cards use `RADIUS['2xl']` (24). Every hero has one bottom corner radius, `RADIUS['2xl']`. **Status:** only the hero and the hero button follow this so far; the rest is part 2 (§7.2).

**R5 — hero header (done).** One `Hero` (`components/Hero.tsx`) replaces `ToolHero` and `PrayerHeader`. Every hero has a 24 pt bottom corner (it used to be 0 / 24 / 28 / 32), one 36 pt button tile with `hitSlop` 4 (44 pt target) and one ornament. The Salah family keeps its layout and takes only the shared radius (B3). The four non-Home tabs use `TabHero`, which is built on `Hero` and keeps Home's numbers.

**R6 — cards.** In light: `surfaceElevated`, a 1 px `theme.border` and `SHADOWS.sm`. In dark, the hairline and the elevation ladder do the work, because shadows are invisible on black. No side lines.

**R7 — tab bar and status bar (done).** The tab bar reads only from tokens (`tabBarBg`, `tabBarBorder`, `tabBarActive`, `tabBarInactive`, `tabBarPill`), with no `isDark` literals; the iOS shadow colour is `theme.shadowColor`. The global `<StatusBar style="light" />` stays. A screen whose top edge is not a hero in light mode mounts `<ScreenStatusBar overHero={false} />` for dark icons (hero notes, "Status bar").

**R8 — left alone on purpose.** Per-prayer gradients, emotion colours (`EMOTION_MAP`, `emotion*`), mushaf/page colours, reciter colours, share-card palettes, and pure white / black used for icons on photos or coloured circles. Most of these are not old-palette values, so the guard test needs no entry for them; the share card is allow-listed with a reason (section 7).

**R9 — never dim text with `opacity`.** A whole-row `opacity: 0.5` sinks `text` to about 3:1 and `textTertiary` to about 2:1. 0.7 is the floor for a de-emphasised row. **Status:** not applied yet; `components/prayer/PrayerRow.tsx` (`dim`) and the Salah Tracker's not-yet-due rows still use 0.5 (UX-12, §7.2).

## 7. Guard tests (in `__tests__/`, all green on 45f4309)

1. **Token contrast** (`themeContrast.test.ts`), run on both themes:
   - `text`, `textSecondary` and `textTertiary` ≥ 4.5:1 on all four surfaces. The exception: light `textTertiary` on the chip well is held to ≥ 4.0 (4.21).
   - Dark `accentWarm` ≥ 4.5:1 on all four surfaces. Light `accentWarm`, the live gold, is held to ≥ 1.8: an accent, not text.
   - `primaryMuted` ≥ 4.5:1 on all four surfaces, and the status colours ≥ 3:1 on the card.
   - `textOnPrimary` ≥ 4.5:1 on every primary-family fill.
   - Tab-bar labels ≥ 4.5:1 on the bar.
   - On every header stop: header text ≥ 4.5:1, and light gold `onHeroWarm` ≥ 3:1.
   - Action and accent tiles: white labels ≥ 4.5:1, warm icons ≥ 3:1.
   - The pill and border tokens are visible but quiet.
   - The dark ladder: card/bg ≥ 1.25, card/surface ≥ 1.10, tab bar/bg and tab bar/surface ≥ 1.15, border on card ≥ 1.12, hero/bg ≥ 1.20.
   - Both themes have the same keys and the same gradient stop counts, and the gold tokens are gone.
   - Every `#` token, and every token the source appends an alpha suffix to, is 6-digit hex.
2. **Brand** (`brandTokens.test.ts`):
   - `BRAND` equals the four logo colours, and the logo artwork still contains them.
   - Light mode is pinned to the live look: `primary`, `tabBarActive` and the header stops; `surface` = `background` = `#FEFCF9`; `surfaceMuted` `#F5F1EB`; white cards.
   - The dark header is deep but green.
   - Light keeps gold `onHeroWarm`; dark uses cream for `onHeroWarm` and `tabBarActive`.
   - The splash reads `BRAND` and pastes no brand hex.
3. **No retired palette** (`noRetiredPalette.test.ts`):
   - No hard-coded old greens or golds, as hex or `rgba()`, in `app/`, `components/` or `lib/`. The list is §7 of the first spec plus seven close variants.
   - No gold tokens and no `COLORS.` there either.
   - The allow-list has one file, `lib/shareCard.ts`, with its reason.
   - Several listed values are light tokens again (`#143D2B`, `#D4AF37`, …). The test is about literals: a screen writes `theme.primary`, never `'#143D2B'`.
4. **Radii** (planned): not written yet; it comes with part 2 (§7.2).
5. **One tab header** (`tabHeader.test.ts`): the four tabs open with `TabHero`, neither they nor Home draw decorative pattern circles, and `TabHero` keeps Home's numbers.
6. **RTL chevrons and one hero** (`rtlChevrons.test.ts`):
   - No `chevron-forward` / `chevron-back` outside `DirChevron.tsx`, and `DirChevron` reads `I18nManager.isRTL`.
   - `ToolHero` and `PrayerHeader` are gone and nothing imports them.
   - `Hero` uses Start/End radius props.
7. The existing `noSideLines`, `locales`, `routes` and `shareCard` tests stay green.

### 7.1 Amendments from Part B (B8) and decisions on its open questions

- **A1 tab bar:** the dark tab bar is measured against `surface`, because the tab pages paint `surface` (test: tab bar vs `surface` ≥ 1.15). B8's `#1C2B20` was for the first palette; the shipped value is `#141715` (1.16:1).
- **A2:** primary-family gradients are fills, never heroes (R2). `primaryMuted` carries text in about 23 places, so it clears 4.5:1 on every surface instead of a "never as text" rule. R9 was added for dimmed rows.
- **A3:** the guard test also lists `#B8941E`, `#E3C45A` and `#D4A373`, plus four more close variants. `#FFD7A0` (player hero ink) and `#F59E0B` (the REMINDER chip) were kept as semantic colours instead (colour notes §3), so UX-29 is still open.
- **A4:** the card classes are appended to R4 (not applied yet).
- **A5:** one `Hero` replaced `PrayerHeader` and `ToolHero` (B3).
- **Owner questions.** The orchestrator answered these, not the owner:
  - Q1: the Tracker calendar `marginTop: -10` is now `0`.
  - Q2: English labels in Urdu stay as they are; the owner has since confirmed that labels are not translated.
  - Q3: the tab-bar colour was settled by the palette change (`#141715`).
  - Q4: Listen recitation covers and the Kids header use `headerGradient`.
  - Q5: hero buttons are one shape.
  - Q6: `components/quran/AudioPlayer.tsx` (dead code) was NOT deleted.
  - Q7: tab-bar item geometry was NOT touched; it needs a look on a device first.

### 7.2 Still open

- **Part 2 of B7: radii.** Apply R4 and its card classes, then write guard test 4. A rough grep on 45f4309 still finds 38 distinct `borderRadius` literals, 25 of them off the scale.
- **B2 findings that neither half covered.** Checked against the code on 45f4309:
  - UX-12: rows are still dimmed with `opacity: 0.5` (R9).
  - UX-16: Home has no layout for widths under 360 px.
  - UX-19: the Invites error banner still uses the code pill's letter-spacing.
  - UX-20: emotion tag labels still use the emotion colour as text.
  - UX-26: the voice FAB is placed with `right`, so it does not mirror in RTL.
  - UX-29: the REMINDER chip is still `#F59E0B` on its own tint.
  - UX-27: the tab-bar label fit needs a look on a device first.
- **Not re-checked:** UX-13's non-hero targets (verse and page actions at 32–34 pt, Tracker month arrows at 30 pt, the mini-player at 38 pt) and UX-28 (the Library card title at 320 px).
- **Light-mode items need the owner's OK first**, because light must match the live app. UX-08 is one: Home's "Find Guidance" button is still a 0.4-opacity gradient while the field is empty in light.
- **UX-17 is resolved by the tokens:** `background` and `surface` are now one colour in both modes.
- **Independent QA of the merged pass** and a check on a real device are still to do.

## 8. Part B — visual audit and per-screen fixes

> **Read this with Part A as shipped.** Part B audits the pre-pass app (7b9557f) and was written for the first palette. Its colour values, and the after-pass contrast numbers it predicts, are the first palette's (Appendix A). The token names still hold, so take values from §4. Two of its premises changed. First, the header is no longer "forest in both modes": in dark it is the deep emerald-black `headerGradient`. Second, light keeps gold (`accentWarm` and `onHeroWarm` are both `#D4AF37`), so B4's surface/hero split only changes dark mode. What is done and what is open: §7.2.

Written against **HEAD `7b9557f`** (the pre-pass app). Every `file:line` below refers to that commit, read from a throw-away worktree, not from the working tree the developer is editing, so line numbers will drift as the pass lands. Part A was rewritten on 2026-12-28 to the shipped theme and folds B8 in (§7.1); the first-palette values Part B was checked against are in Appendix A.

**Method.** `expo export --platform web` of a detached worktree of HEAD, served from `127.0.0.1` only, driven by headless Chrome over raw CDP (390 × 844 @2×; taller viewport for the `-full` captures; 320 × 640 for the narrow set). The harness is the one in `docs/qa/evidence/shots.js` extended with: `@sukoon_theme` / `sukoon_locale` seeding, a fixed clock (Sun 27 Dec 2026 14:10, Asia/Karachi) and fixed location (Karachi), and localStorage fixtures for the Quran cache (surahs 109 and 112, a 49-entry surah list), saved verses and hadith, 14 days of Salah history, notifications and a hadith book. Every request to a non-loopback host is blocked at the CDP `Fetch` level (and Chrome runs with a dead proxy), so nothing left the machine. Contrast numbers are WCAG 2.x relative-luminance ratios computed by script, alpha colours composited on the surface they sit on.

**Web-render caveats (do not file these as bugs).** The export is react-native-web, not a device. Differences that are artefacts of the web renderer and were *not* counted as findings: (1) `Switch` draws a teal thumb/track and, in `dir=rtl`, the thumb drifts out of its track (native switches use `trackColor`/`thumbColor` and mirror correctly); (2) the bottom-tab labels are clipped to a 2 px box (see UX-27, which is a real tight-fit risk on device too but needs one look on a phone); (3) `expo-blur`, haptics, audio, compass and Firebase are absent, so Qibla shows "no compass sensor", Friends/Invites/Invite/Friend-detail show their offline error state and the Listen player shows its empty state; (4) RTL is emulated with `dir="rtl"` on `<html>` plus `sukoon_locale=ur`, which flips layout and tab order like `I18nManager.forceRTL` does, while Latin text keeps natural (left) alignment just as it does on device.

Screenshots were written to a session scratchpad and not kept; this doc is the durable record. The harness, fixtures and scenario list are kept in `docs/qa/evidence/theme-audit/` (see its README).

### B1. Coverage

All files were PNG at 2× (390 × 844 CSS px) in a session scratchpad (not kept; rerun the harness in `docs/qa/evidence/theme-audit/` to reproduce them). A `-full` sibling (same name + `-full`, viewport grown to the content height) exists for the 32 long captures. Totals: 32 screens × {light, dark} = 64, the five tabs in Urdu RTL × {light, dark} = 10, the five tabs at 320 × 640 in light = 5; 79 scenarios, 111 PNGs, 0 failures.

| Screen | Light | Dark | Notes |
|---|---|---|---|
| Home `/` | `tab-home-light.png` | `tab-home-dark.png` | fixture: Karachi, 6-day streak, last-seen Al-Kafirun; `-full` = whole scroll |
| Books / Library tab `/quran` | `tab-books-light.png` | `tab-books-dark.png` |  |
| Saved tab `/saved` | `tab-saved-light.png` | `tab-saved-dark.png` | 2 verses, 1 hadith |
| More tab `/others` | `tab-more-light.png` | `tab-more-dark.png` |  |
| Settings tab `/settings` | `tab-settings-light.png` | `tab-settings-dark.png` | Switch rendering is a web artefact |
| Prayer Times `/tools/prayer` | `prayer-light.png` | `prayer-dark.png` | clock 14:10, Asr next |
| Salah Tracker `/tools/salah-tracker` | `salah-tracker-light.png` | `salah-tracker-dark.png` | 14 days of history; today 2/5. The 5/5 ring state was not captured |
| Tracker Settings `/tools/salah-settings` | `salah-settings-light.png` | `salah-settings-dark.png` | `-full` = whole page |
| Qibla `/tools/qiblah` | `qiblah-light.png` | `qiblah-dark.png` | compass sensor absent on web: static dial |
| Tasbeeh `/tools/tasbeeh` | `tasbeeh-light.png` | `tasbeeh-dark.png` |  |
| Salah Friends tab `/tools/salah-friends` | `salah-friends-light.png` | `salah-friends-dark.png` | no Firebase on web: signed-out empty state |
| Salah Invites tab `/tools/salah-invites` | `salah-invites-light.png` | `salah-invites-dark.png` | invite creation fails offline: error state only |
| Surah list `/quran/surahs` | `quran-surahs-light.png` | `quran-surahs-dark.png` | fixture list has 49 surahs, not 114 |
| Parah list `/quran/parahs` | `quran-parahs-light.png` | `quran-parahs-dark.png` |  |
| Surah reader `/quran/109` | `quran-reader-light.png` | `quran-reader-dark.png` | cached Al-Kafirun; `-full` = whole page; no audio |
| Surah reader `/quran/112` | `quran-reader-112-light.png` | `quran-reader-112-dark.png` | cached Al-Ikhlas |
| Mushaf `/quran/mushaf` | `mushaf-light.png` | `mushaf-dark.png` | bundled layout, page 1 |
| Hadith index `/quran/hadith` | `hadith-index-light.png` | `hadith-index-dark.png` | cached book list |
| Hadith book `/quran/hadith/bukhari` | `hadith-book-light.png` | `hadith-book-dark.png` | cached chapter list |
| Hadith reader `/quran/hadith/reader` | `hadith-reader-light.png` | `hadith-reader-dark.png` | cached chapter 1, Urdu + Arabic |
| Listen home `/listen` | `listen-light.png` | `listen-dark.png` | bundled catalogue (7 books) |
| Listen search `/listen/search` | `listen-search-light.png` | `listen-search-dark.png` | empty query |
| Listen book `/listen/book/recitation-alafasy` | `listen-book-light.png` | `listen-book-dark.png` | chapters need network: "Couldn't load" row |
| Listen category `/listen/category/quran` | `listen-category-light.png` | `listen-category-dark.png` |  |
| Listen category `/listen/category/kids` | `listen-category-kids-light.png` | `listen-category-kids-dark.png` | kids header variant |
| Listen player `/listen/player` | `listen-player-light.png` | `listen-player-dark.png` | empty state only (no audio engine, no current book) |
| Insights `/insights` | `insights-light.png` | `insights-dark.png` |  |
| Notifications `/notifications` | `notifications-light.png` | `notifications-dark.png` | 4 seeded items |
| Emotion result, static `?staticEmotion=Peaceful` | `emotion-static-light.png` | `emotion-static-dark.png` | offline static data; `-full` = whole page |
| Emotion result, free text `?text=...` | `emotion-offline-light.png` | `emotion-offline-dark.png` | API blocked: "Offline guidance" fallback |
| Invite `/invite/ABC123` | `invite-light.png` | `invite-dark.png` | resolve fails offline: error state only |
| Friend detail `/friends/someuid` | `friend-light.png` | `friend-dark.png` | load fails offline: error state only |

**Five tabs, Urdu RTL and narrow.** Each also has a `-full` capture.

| Tab | Light RTL (`sukoon_locale=ur`) | Dark RTL | 320 × 640, light |
|---|---|---|---|
| Home | `tab-home-light-ur.png` (+`-full`) | `tab-home-dark-ur.png` (+`-full`) | `tab-home-light-w320.png` (+`-full`) |
| Books | `tab-books-light-ur.png` (+`-full`) | `tab-books-dark-ur.png` (+`-full`) | `tab-books-light-w320.png` (+`-full`) |
| Saved | `tab-saved-light-ur.png` (+`-full`) | `tab-saved-dark-ur.png` (+`-full`) | `tab-saved-light-w320.png` (+`-full`) |
| More | `tab-more-light-ur.png` (+`-full`) | `tab-more-dark-ur.png` (+`-full`) | `tab-more-light-w320.png` (+`-full`) |
| Settings | `tab-settings-light-ur.png` (+`-full`) | `tab-settings-dark-ur.png` (+`-full`) | `tab-settings-light-w320.png` (+`-full`) |

**Could not be shown, and why.**
- *Listen player* (`/listen/player`): only the empty state (a lone "Back" link), because the player needs a loaded audio book and the web export has no audio engine. Its hero, the cover, the sleep-timer sheet and the speed sheet were reviewed in code only.
- *Friends, Invites (tab and `/invite/[code]`), Friend detail*: Firebase is not reachable, so they show their offline/error states, not the populated lists. The populated rows (`components/friends/FriendListItem.tsx`) are covered by code review only.
- *Qibla* shows "This device has no compass sensor"; the live-heading state was not captured.
- *Salah Tracker* is captured at 2/5 for the day; the 5/5 state (`CompletionRing` "full") is analysed from code (UX-04).
- *Bottom sheets and modals* (ShareSheet, ShareStreakSheet, QuranVoiceModal, the reader's translation / audio / ayah-action panels, the Settings display-name modal, the Tracker Settings clock picker) need a user gesture that the scripted batch does not perform. They are covered in B5 by code line.
- *Surah list* shows the 49-surah fixture, so the "114" count and long-list scrolling were not exercised.

### B2. Findings

Severity: **Blocker** = text or a control is unreadable in a normal state of a shipped screen (or will be once Part A lands); **Major** = visible inconsistency, contrast < 4.5:1 on real text, a missed 44 pt target, or a broken layout at a supported width; **Minor** = polish. "Evidence" names files in `theme-audit/`. Contrast ratios are WCAG 2.x, computed. Findings marked *(code)* were derived from the source because the state could not be captured (B1).

#### Blockers

| ID | Screen(s) | What is wrong (observed) | Evidence | Fix | File(s) to change |
|---|---|---|---|---|---|
| UX-01 | Dark: Saved, Tracker, Tasbeeh, Listen book, Surah reader, all retry / CTA buttons | White icons and labels on the light-sage `primary` family. At HEAD white on `primary` `#40916C` is 3.83:1 and on `primaryLight` `#52B788` 2.47:1 (the segment, badges, "Share streak", selected chip, Play and play/pause buttons all read faded). Part A moves the fills to `#8DB58A` / `#A6C9A3`, so the same white drops to 2.31:1 / 1.83:1: it would be worse after the token change, not better. | `tab-saved-dark.png`, `salah-tracker-dark-full.png`, `tasbeeh-dark.png`, `listen-book-dark.png`, `quran-reader-dark.png` | R2: `theme.textOnPrimary` (8.12 / 10.25:1 in dark, white in light). The complete list is B5(a): about 45 lines in 25 files. | see B5(a) |
| UX-02 | Dark (and Part A dark): Listen covers, Kids header | The *recitation* cover and the Kids category header are built from `[primary, primaryLight]` instead of the forest hero gradient, with white / cream text on top. In dark at HEAD they are bright mint (white 2.47:1); with Part A tokens the gradient becomes `#8DB58A → #A6C9A3` and the cream author line / rules are 1.31:1, white 1.83:1, so the titles disappear. Light mode is fine (forest). The Kids header also has a bare chevron (no button tile) and an off-centre smiley, unlike every other hero. | `listen-dark-full.png`, `listen-book-dark.png`, `listen-category-kids-dark.png`, `listen-category-kids-light.png` | Recitation covers use `theme.headerGradient` like every other cover (the "Recitation" badge already tells them apart); the Kids header uses `Hero` with `headerGradient` and an `onHeroWarm` smiley. | `components/listen/BookCover.tsx:48–52`, `app/listen/category/[cat].tsx:39–41, 50–58` |
| UX-03 | Listen home carousel, Listen book hero, Listen player (light and dark) | `NarrationBadge` colours itself for a light surface (text `theme.primary`, fill 13 % of the same colour) but is drawn on the forest hero. "Human narration" is `#143D2B` on a 13 % tint of itself over `#1B4332`: **1.08:1** in light (illegible in the screenshot), 2.51:1 in dark; "Recitation" (`accent`) 2.01:1. | `listen-light-full.png` (carousel card, under the author line), `listen-book-light.png` (under the subtitle), `listen-dark-full.png` | Add `onDark?: boolean`: text `theme.onHeroWarm`, fill `rgba(255,255,255,0.12)`; pass it from the carousel and the two heroes. | `components/listen/NarrationBadge.tsx`, `components/listen/HeroCarousel.tsx:65`, `app/listen/book/[id].tsx:175`, `app/listen/player.tsx:131` |
| UX-04 *(code)* | Salah Tracker, "5/5" state (light and dark) | `CompletionRing` draws the finished state in `theme.primary` (dots at line 212, "5/5" text at 225) on the forest hero. In light that is `#143D2B` on `#143D2B…#1B4332`: **1.0–1.1:1**, so the best day of the streak is the one that shows nothing. The captured state (2/5) hides it. | not captured; see `salah-tracker-light.png` for the 2/5 ring | `full ? theme.onHeroWarm : theme.textOnDark`; ring track `${theme.onHeroWarm}25`; the in-progress dot `theme.onHeroWarm` (B4). | `app/tools/salah-tracker.tsx:197, 212, 225` |

#### Major

| ID | Screen(s) | What is wrong (observed) | Evidence | Fix | File(s) |
|---|---|---|---|---|---|
| UX-05 | 30 screens | **Hero radius is 0 / 24 / 28 / 32** (counts in B3): 10 screens at 32, 3 at 28, 4 at 24, 7 flat. Side by side the tabs (32) and Listen (24) read as different products; the flat Salah family is the only straight-edged set. | `tab-books-light.png` (32), `tab-home-light.png` (28), `listen-light.png` (24), `prayer-light.png` (0), `prayer-dark.png` | R5 + B3: one `Hero`, `RADIUS['2xl']` for every screen including the Salah family. | `components/Hero.tsx` (new, replaces `ToolHero.tsx` and `prayer/PrayerHeader.tsx`); per-screen list in B7 |
| UX-06 | Parahs, Hadith ×3, Kids, Listen book, Qibla/Tasbeeh vs Salah screens | Three header components and two back-button shapes: 44 pt **circle** (`ToolHero`, Listen), 36 pt **rounded square** (Salah family, Insights, Mushaf, reader…), a **bare chevron** with no tile (Listen book, Kids, Listen search). Parahs and the three Hadith heroes stack a second 40 pt icon tile under the back button, so two tiles sit above the title. The ornament is copy-pasted five times with two different alphas. | `quran-parahs-light.png`, `hadith-index-light.png`, `hadith-reader-light.png`, `listen-category-kids-light.png`, `qiblah-light.png` vs `prayer-light.png` | B3 primitive: 36 pt rounded-square button with `hitSlop` 4, one `HeroOrnament`; the second icon tile moves into the title row. | `quran/parahs.tsx:136–138`, `quran/hadith/index.tsx:204–205`, `hadith/[book].tsx:236–237`, `hadith/reader.tsx:350–351`, `listen/book/[id].tsx:364`, `listen/category/[cat].tsx:89` |
| UX-07 | Dark, every screen | The dark theme is a neutral grey-black with saturated green heroes: a "green patch on grey". Card `#1A1A1D` on page `#0B0B0C` is **1.13:1**; the tab bar (`tabBarBg` = `surface` = the scene colour) is **1.00:1** against the tab pages and its hairline is a literal `rgba(255,255,255,0.08)`. Inner wells (the verse's Arabic panel, `primaryMuted + '08'`) vanish into the card. The flat Salah hero meets the page in a ruler-straight forest-to-black edge. | `tab-home-dark-full.png`, `tab-books-dark.png`, `tab-saved-dark-full.png`, `prayer-dark.png` | Part A tokens + R6/R7. The tab bar needs more than Part A gives it, see B8 A1. | `constants/theme.ts`, `app/(tabs)/_layout.tsx:46–49, 59–63, 103–107` |
| UX-08 | Home | The primary CTA "Find Guidance" is a `0.4`-opacity forest gradient while the field is empty: white label on the composite is **1.87–2.24:1** and the button reads as a broken control, in the first thing a user sees. In dark it nearly vanishes. | `tab-home-light.png`, `tab-home-dark-full.png` | Disabled = `surfaceMuted` fill + `textTertiary` label (4.6:1 on `surfaceMuted` per Part A); enabled = `actionGradient1` + `textOnDark`. | `app/(tabs)/index.tsx:480–496` |
| UX-09 | Home, More, Notifications, Emotion, Tracker, Tracker Settings, Qibla, Tasbeeh, voice modal, Settings, Listen player | **Hard-coded colours bypass the theme** (not caught by `tsc`): old greens `#143D2B`/`#2D6A4F` gradients (`(tabs)/index.tsx:488`, `others.tsx:34,42,51,60,69`, `notifications.tsx:344`, `emotion-result.tsx:413,502`), the mint voice-dock gradient ending `#52B788` (`index.tsx:782`, `QuranVoiceModal.tsx:245`), `#40916C` status/row colours (`salah-tracker.tsx:66`, `salah-settings.tsx:798,925,1014`, `notifications.tsx:97`), the gold Kaaba marker and "aligned" label (`qibla/CompassDial.tsx:29,197`, `qiblah.tsx:431,473`), the tasbeeh gold pulse (`tasbeeh/CounterRing.tsx:20`), `#D4A373` (`settings.tsx:932`), `#FFD7A0` (`listen/player.tsx:141,443`), a shadow `#1B4332` (`index.tsx:1318`). All stay old-palette in both modes after the token change. | `tab-home-light.png` (FAB), `tab-more-light.png` (tiles), `qiblah-light.png` (gold marker) | B5(b) for the greens; golds per B4 (marker → `accentWarm` fill with `textOnPrimary`; "aligned" state → `onHeroWarm`; pulse → `onHeroWarm`). Add `#B8941E`, `#E3C45A`, `#D4A373`, `#FFD7A0` to the guard test (B8 A3). | files named in the cell |
| UX-10 | Light and dark: Insights, Tracker calendar, Home tips, Saved, Mushaf, Emotion | **Bright gold on light surfaces fails**: `#D4AF37` on white is 2.10:1 (the "Active days 8", "Books completed", the four calendar dots under each day, tip bullets, bookmarks), `goldLight` `#F6E27A` 1.31:1 (the 22 px divider in each verse card). In dark the Mushaf frame is `#E8D44D`, 11.5:1 neon yellow, 2.5 px thick. | `insights-light-full.png`, `salah-tracker-light.png`, `tab-home-light-full.png`, `emotion-static-light.png`, `mushaf-light.png`, `mushaf-dark.png` | R3 per B4 (`accentWarm` 5.79:1 on white, 5.79:1 on the dark card). | B4 |
| UX-11 | Light, every screen with captions | `textTertiary` `#9B9B9B` is 2.78:1 on white and 2.71:1 on the page: dates ("Saved Dec 26"), "Not Tracked", captions, section labels, the inactive tab icons. | `tab-saved-light-full.png`, `salah-tracker-light.png`, `tab-home-light.png` (tab bar) | Part A token (`#606B59`, 5.61:1). **Verify after the pass**: nothing else needed, but do not add `opacity` on top of it. | `constants/theme.ts` |
| UX-12 | Prayer Times, Tracker (past / future rows) | Past rows are dimmed with `opacity: 0.5` over the whole row, so the prayer name and time fall to **3.32:1** (3.07:1 with Part A's text colour) and the Arabic name to **1.59:1**. The Tracker's not-yet-due rows do the same. | `prayer-light.png` (Fajr, Sunrise, Dhuhr), `salah-tracker-light.png` (Asr–Isha), `prayer-dark.png` | `opacity: 0.7` (5.62:1 light, 6.61:1 dark) and draw the Arabic name in `textSecondary` when dimmed. | `components/prayer/PrayerRow.tsx:162`; Tracker `opacity: disabled ? 0.5 : 1` at `app/tools/salah-tracker.tsx:249` |
| UX-13 | All hero-bearing screens | **Touch targets under 44 pt**: 17 hero back / action buttons are 36 × 36 with no `hitSlop` (Home bell, Library theme button, Surahs, Parahs, Hadith ×3, Reader, Mushaf, Insights, Notifications, Emotion, Friend detail, Tracker, Tracker Settings, Friends, Invites); verse and page action buttons are 32–34 pt (`saved.tsx:249` 32, `emotion-result.tsx:424` 32, `quran/[surah].tsx` 362 / 460 / 562 / 696 / 1591), the Tracker month arrows 30 pt (`salah-tracker.tsx:843`), the Listen mini-player play button 38 pt. Only `PrayerHeader` and the share sheet add `hitSlop`. | `tab-books-light.png`, `quran-reader-light.png`, `salah-tracker-light.png` (arrows) | `Hero` buttons get `hitSlop` 4 (36 + 8 = 44). Other controls: `hitSlop={{top:6,bottom:6,left:6,right:6}}` (32 → 44) or `minWidth/minHeight: MIN_TOUCH`. Exact list in B7. | B7 |
| UX-14 | Light mode: Listen search, Invite, Friend error, Listen player (empty), Tracker error, Reader error | White status-bar icons on a cream page (the global `style="light"`): clock and battery are invisible. | `listen-search-light.png`, `invite-light.png`, `friend-light.png`, `listen-player-light.png` | `ScreenStatusBar` (B6, B7 F4). | B6 |
| UX-15 | Urdu RTL: Home, More, Settings, every hero | **Chevrons are not mirrored.** "Continue reading", every More row and every Settings row show `›` pointing the wrong way at the start edge; 39 of the 43 `chevron-forward` / `chevron-back` icons (the back buttons of ~20 screens, every row chevron) are hard-coded; only `ToolHero`, `PrayerHeader` and `listen/index.tsx` flip with `I18nManager.isRTL`. | `tab-more-light-ur-full.png`, `tab-settings-dark-ur-full.png`, `tab-home-light-ur.png` | One `DirChevron` (`name = forward ? (isRTL ? 'chevron-back' : 'chevron-forward') : …`) in a new `components/DirChevron.tsx`, used everywhere a chevron is drawn (lines per file in B7). | `(tabs)/index.tsx`, `others.tsx`, `settings.tsx`, `saved.tsx`, and the back buttons in B7 |
| UX-16 | Home at 390 and 320 px | The stats strip label "NEXT PRAYER" truncates to "NEXT PR…" at **390 px**; at **320 px** all three cells break mid-word ("QUR/AN", "STRE/AK", "Sura/hs", "NE…") because each cell spends 36 pt on an icon tile plus the 1 px divider, and the five Quick Access tiles truncate to "Tas…", "Qib…", "Pra…", "List…", "Insi…". | `tab-home-light.png`, `tab-home-light-w320-full.png` | Below 360 px drop the stat icon tiles (keep the text) and let Quick Access wrap to 3 + 2; no font change. | `app/(tabs)/index.tsx:951–1010, 1193–1220` |
| UX-17 | Listen (4 screens) | Page background is `theme.background` on the four Listen screens and `theme.surface` on every other screen. At HEAD that is a cool `#F8F9FA` next to cream `#FEFCF9`; after Part A it is `#F6F2EA` next to `#FBF8F2`, still a visible 1.05:1 step when you go Home → Listen. | `listen-search-light.png` vs `tab-saved-light.png` | `theme.surface` on all four (then `background` has no page users). | `listen/index.tsx:152`, `search.tsx:41`, `book/[id].tsx:294`, `category/[cat].tsx:44` |
| UX-18 | Cards and list rows, all screens | **Card radius is 12 / 14 / 16 / 18 / 20 / 24** with no pattern (Library 12, Notifications 14, Emotion verse 18, Saved verse 20, Settings group 18, Prayer row 16, More row 16, hint card 16, closing card 24). R4's default mapping collapses them to 12 / 12 / 16 / 20 / 20, which would put the Notification rows (14 → 12) a step below the equivalent rows elsewhere (16). | `tab-more-light-full.png`, `tab-saved-light-full.png`, `notifications-light.png`, `tab-books-light.png` | Three card classes, which override R4's default where it would split a class: **section card = `RADIUS.xl` (20)** (verse cards, Settings groups, Tracker sections, calendar, guidance card, emotion cards, closing cards 24 stay `2xl`); **list row = `RADIUS.lg` (16)** (prayer, tool, notification, surah, parah, hadith-chapter rows, stat strip, resume cards); **chip / well / icon tile = `RADIUS.md` (12)**. Mapping table in B7. | B7 |
| UX-19 | Salah Invites | The error banner re-uses the invite-code pill, which sets `letterSpacing: 4` on its text: "C o u l d n ' t  c r e a t e  y o u …" is spaced out, cut at two lines and truncated, with "R e t r y" tracked the same way. The user cannot read why it failed. | `salah-invites-light.png` | Give the banner its own style (no tracking, `numberOfLines` 3) or use `ToolStateCard`. | `app/tools/salah-invites.tsx:187–195` (uses `st.codePill`/`st.codeText`, def@255) |
| UX-20 | Emotion result | Tag labels use the emotion colour as *text* on a 14 % tint of itself: Peace `#52B788` **2.31:1**, Hope `#FFB703` 1.66:1, Anxiety `#D97706` 2.92:1, Gratitude `#E76F51` 2.86:1, Faith `#D4AF37` 2.00:1. (R8 leaves the emotion colours alone, which is right for fills and dots, not for 10 pt text.) | `emotion-static-light.png`, `emotion-offline-light.png` | Keep the tint and add a 6 pt dot in the emotion colour; write the label in `theme.textSecondary`. | `app/emotion-result.tsx:463–466` |
| UX-21 | Dark: Hadith reader, Tracker, Library, Saved | `primaryMuted` is used as **text** (23 `color:` uses): at HEAD dark `#2D6A4F` on the card is **2.72:1** ("Hadith 1" badge, "Prayed in Jamaah" pill, the Library "114 SURAHS" / "HADITH COLLECTIONS" captions). Part A raises it to `#6E9A6B`, which is **4.47:1** on the new card, still just under 4.5:1 for text. | `hadith-reader-dark.png`, `salah-tracker-dark.png`, `tab-books-dark.png` | Rule: `primaryMuted` is for icons and tints; text uses `theme.primary` (or `accent`). | the 23 `color: …primaryMuted` uses, listed by line in B7 F7 |

#### Minor

| ID | Screen(s) | What is wrong (observed) | Evidence | Fix | File(s) |
|---|---|---|---|---|---|
| UX-22 | Salah Tracker | The calendar card is pulled up by `marginTop: -10`, so it tucks under the bottom edge of the Today / Friends / Invites control (about 5 px of overlap at 1×). The screen is the owner's standard, so this is a one-number fix for the owner to approve. | `salah-tracker-light.png` | `marginTop: 0` (or 8). | `app/tools/salah-tracker.tsx:1038` |
| UX-23 | Tracker Settings | The title and ornament are stacked in one centred block (about 46 pt) next to a 36 pt button, so the title sits ~5 px above the button's centre line and touches the ornament; the whole hero is 62 px tall against 128–200 px for its siblings. | `salah-settings-light.png` | Put the ornament in `Hero`'s standard slot under the bar (B3) so the title row is `minHeight 44` and centred. | `app/tools/salah-settings.tsx:782–791` |
| UX-24 | Friend detail | The error state is a bare "Something went wrong" + "Cancel" button while Invite and the tools use a designed state (`ToolStateCard`): two error styles in one flow. | `friend-light.png` vs `invite-light.png` | Use `ToolStateCard`. | `app/friends/[uid].tsx:142–150` |
| UX-25 | Urdu RTL: Settings, More, Home tips | Hard-coded English labels stay left-aligned (natural Latin alignment) inside rows that mirror, so the label sits at the far end from its icon / bullet and the Settings `Switch` is on the wrong side of the text. This is a consequence of the owner's decision to keep the English labels, not a bug to fix by translating; reported for the record. | `tab-settings-dark-ur-full.png`, `tab-home-light-ur-full.png` (tips card) | None proposed (B8 Q2). | n/a |
| UX-26 | Home (LTR and RTL) | The voice FAB sits over the third column of the first emotion row at the first fold ("Lost" / "Sad" is half hidden) and does not mirror in RTL (stays right). | `tab-home-light.png`, `tab-home-dark-ur.png` | Position with `end` not `right`; give the scroll content `paddingBottom` for it (already has) and move the first fold's grid up 0 px: no layout change, just `end`. | `app/(tabs)/index.tsx:1308–1330` |
| UX-27 | Tab bar | In the web export the label box is squeezed to **2 px** and clipped (no tab shows its label). On a phone the geometry is tight but should draw: item height 50 − padding 4 + 4 = 42 px for a 34 px pill + 2 px gap + ~13 px label = 49 px, so the label overflows its item by ~7 px into the bar. Needs one look on a device. | `tab-home-light.png` (no labels) | Item height 56, pill 30 pt (or drop the item padding). | `app/(tabs)/_layout.tsx:56–63, 115–121` |
| UX-28 | Library tab at 320 px | The theme button at the top right is clipped by the screen edge; the Arabic card title wraps to two lines and makes the "Holy Quran" card taller than its sibling; "HADITH COLLECTIONS" touches the card edges. | `tab-books-light-w320.png` | `Hero` title row `flexShrink` + `paddingHorizontal 16` below 360 px; card label `numberOfLines={1}` with `adjustsFontSizeToFit`. | `app/(tabs)/quran.tsx:125–160, 205–225` |
| UX-29 | Notifications | The "REMINDER" chip is `#F59E0B` on a 12 % tint of itself: **1.95:1** (6.46:1 in dark). | `notifications-light.png` | `theme.warning` for the text (`#B45309`, 4.25:1 on its tint; use 18 % tint to reach 4.5). | `app/notifications.tsx:96–109` |
| UX-30 | Hero secondary text | Secondary hero text uses 18 literal `rgba(255,255,255,0.5–0.62)` values instead of `textOnDarkMuted`. On the lightest Part A hero stop: 0.55 → 3.65:1, 0.60 → 4.01:1, 0.62 → 4.16:1 (the Prayer Times authority line, tracker stat labels, Home date). In dark (cream tokens) 0.60 → 4.50:1. | `prayer-light.png` ("Times by Islamic Sciences, Karachi"), `salah-tracker-light.png` ("Prayer Streak", "This Month") | `theme.textOnDarkMuted` (5.57:1 light / 4.80:1 dark). | `PrayerHeader.tsx:197`, `salah-tracker.tsx:1034`, `index.tsx` (3), `[surah].tsx` (3), `surahs.tsx` (3), `emotion-result.tsx` (3), `insights.tsx` (2) |
| UX-31 | Surah reader, error state | The back button reuses `headerBtn` (12 % white tile) on a page-coloured screen, so the tile is invisible and only a `theme.text` chevron shows; the reader's populated hero is flat. | n/a (error branch, code) | Use `Hero` / `HeroIconButton` with `overHero={false}`. | `app/quran/[surah].tsx:1384–1390` |


### B3. Hero decision

**What exists at HEAD** (bottom corner radius of the forest header, measured from the code and confirmed in the screenshots):

| Radius | Screens |
|---|---|
| 32 | Settings, Library (Books tab), Saved, More, Surahs, Parahs, Hadith index, Hadith book, Hadith reader, Emotion result (10) |
| 28 | Home (`app/(tabs)/index.tsx:809`), `ToolHero` (Qibla, Tasbeeh), Mushaf (`mushaf.tsx:280`) |
| 24 | Notifications, Listen, Listen category, Listen book (4, `RADIUS['2xl']`) |
| 0 (flat) | Prayer Times (`PrayerHeader`), Salah Tracker (inline, `salah-tracker.tsx:797`), Tracker Settings (inline, `salah-settings.tsx:778`), Friends, Invites, Insights, Quran reader (`quran/[surah].tsx:135`) (7) |

Three different header *components* produce this: `ToolHero` (44 pt circular buttons, centred 18/700 title, no ornament, radius 28), `PrayerHeader` (36 pt rounded-square buttons with `hitSlop` to 44, centred 18/700 title, gold ornament, flat, `overflow: hidden`) and about twenty hand-rolled copies (every one of them re-declares a 36 × 36 / radius-12 / `rgba(255,255,255,0.12)` back button; the ornament is copy-pasted four times: `PrayerHeader.tsx:24`, `salah-tracker.tsx:179`, `salah-settings.tsx:91`, `insights.tsx:51`, plus a fifth variant in `quran/[surah].tsx:108` and `mushaf.tsx:266`). Seventeen of the hand-rolled hero buttons are 36 pt with no `hitSlop` (UX-13).

**Decision: the Salah family takes the shared 24 px bottom radius. Nothing else about its header changes.**

Why this is the least invasive option and still the right one:

1. R5 and the owner's rule already allow it: "Prayer screens keep the Salah Tracker layout (only colour and radius may change)". The change is two style properties (`borderBottomStartRadius`, `borderBottomEndRadius` = `RADIUS['2xl']`) on a header that keeps its height, padding, stat card, ornament, title and buttons. The Tracker is not redesigned.
2. Keeping flat would leave seven screens as the only straight-edged heroes in a 30-screen app, and in dark mode the straight edge is the hardest seam in the product: `prayer-dark.png` shows a forest block cut off by a ruler line against near-black, while every other hero curves away from the page.
3. There is room for it. The Tracker stat card sits 20 px in from each side and 22 px above the hero's bottom edge. A 24 px corner at x = 20 is only 0.34 px high (24 − √(24² − 4²)), so the card never meets the curve. The only requirement is `paddingBottom ≥ 16` (they are 22–24). Tracker Settings and Invites are 60–62 px tall heroes (back button, title, ornament): the curve starts 24 px above the bottom edge and the 36 pt button ends 20 px above it, so there is no collision there either.
4. The segmented control that sits under the Tracker/Friends/Invites heroes is 12–14 px below the hero edge, so the visible page-colour corner under the curve reads as a deliberate lip, not a gap.

**The single shared hero primitive** (new `components/Hero.tsx`, replacing `ToolHero` and `PrayerHeader`; `PrayerHeader`'s `AuthorityLine` stays where it is and is passed in as children):

- **Container.** `LinearGradient colors={theme.headerGradient} start={{x:0,y:0}} end={{x:1,y:1}}`; `borderBottomStartRadius` and `borderBottomEndRadius` = `RADIUS['2xl']` (24); `paddingTop = insets.top + 8`; `paddingHorizontal 20`; `paddingBottom 22` for the bar variant (tab heroes keep their own bottom padding, minimum 16); `overflow: 'hidden'`. Use `Start`/`End` radius props, not `Left`/`Right`.
- **Bar** (`variant="bar"`, used by Prayer, Tracker, Tracker Settings, Friends, Invites, Qibla, Tasbeeh, Insights, Mushaf, Reader): row, `minHeight 44`, `alignItems: 'center'`. Back button start-aligned, title centred, optional action end-aligned, a 36 pt spacer when there is no action so the title stays centred.
- **Icon button** (exported as `HeroIconButton`): 36 × 36, radius 12, fill `rgba(255,255,255,0.12)` (white-alpha on forest is allowed in both modes: the hero is forest in both), icon 20 pt `theme.textOnDark`, `hitSlop` 4 on every side so the touch target is 44 pt. This is the Salah Tracker's button and the app's dominant one, so it is the standard; `ToolHero`'s 44 pt circle goes away. Chevron flips with `I18nManager.isRTL`. `overHero={false}` draws it on a page-coloured screen (error branches): fill `theme.surfaceMuted`, icon `theme.text`.
- **Title.** Centred, one line, `textOnDark`, the existing 18/700 style (no typography change).
- **Ornament** (`HeroOrnament`, one copy, exported; `ornament` prop, default `false`, `true` for the Salah family and Insights): two 28 × 1 hairlines and a 7 × 7 diamond (radius 1, rotated 45°), `theme.onHeroWarm` at alpha `4D` for the lines and `80` for the diamond (the exact alphas `theme.gold` has today). The `quran/[surah].tsx` ornament takes an `onSurface` prop and draws with `theme.accentWarm` when it sits on the page (B4).
- **Tab heroes** (Home, Library, Saved, More, Settings) keep their own content (large left-aligned title, icon tile, decorative rings) and use only the container, so they gain the 24 px radius and nothing else.
- **Status bar.** The hero is forest in both modes, so icons stay light (the global `<StatusBar style="light" />`). Screens that do *not* begin with a hero are listed in B6.
- **Dark mode.** No change to the primitive: `headerGradient` is already forest in both modes (Part A), and the hero-to-page contrast (1.43:1) is what separates it from the page.


### B4. `theme.gold` / `theme.goldLight` decisions

Line numbers are HEAD. "Hero" = sits on `headerGradient`, an `actionGradient` tile or another forest gradient, so it becomes `theme.onHeroWarm`. "Surface" = sits on a card, the page, a chip or a well, so it becomes `theme.accentWarm`. Alpha suffixes are kept (`${theme.gold}4D` → `${theme.onHeroWarm}4D`). 21 files use it by my count (16 with `gold`, 5 more with only `goldLight`; Part A's "15 + 6" counts files differently, the set of uses is the same). The `COLORS` scale has no users. Comment-only mentions (`prayer.tsx:4`, `salah-tracker.tsx:11`, `qiblah.tsx:6`, `PrayerHeader.tsx:5`, `CompassDial.tsx:4,14`, `CounterRing.tsx:7`, `BookCover.tsx:42`) need only the wording changed.

| File | Lines | Sits on | → | Note |
|---|---|---|---|---|
| `components/prayer/PrayerHeader.tsx` | 28–30 | hero ornament | `onHeroWarm` | the one ornament copy; see B3 |
| `app/tools/salah-tracker.tsx` | 181–183 | hero ornament | `onHeroWarm` | delete the local copy, use `HeroOrnament` |
| | 197, 212 | completion ring inside the hero stat card | `onHeroWarm` | **also** the "full" colour `theme.primary` at 212/225 must become `onHeroWarm` (UX-04) |
| | 906 | calendar dots on the white card (unselected day) | `accentWarm` | the selected-day branch stays `rgba(255,255,255,.55)` → `textOnPrimary` at 55 % |
| | 938, 939 | "future day" notice on the card | `accentWarm` | tint `${accentWarm}14`, border `${accentWarm}25` |
| `app/tools/salah-settings.tsx` | 93–95 | hero ornament | `onHeroWarm` | delete the local copy |
| | 1040, 1041 | quick-reply icon box on a section card | `accentWarm` | |
| | 1120–1124 | "reset" button on a section card | `accentWarm` | |
| `app/tools/prayer.tsx` | 155 | location pin inside `PrayerHeader` | `onHeroWarm` | `goldLight` |
| `app/insights.tsx` | 55–57 | ornament, rendered inside the hero (229) | `onHeroWarm` | use `HeroOrnament` |
| | 133 | non-today bar in the weekly chart (card) | `accentWarm` | |
| | 277, 298 | `StatCard` icons on cards | `accentWarm` | |
| | 338, 362 | big "Active days" / "Books completed" numbers on a card | `accentWarm` | gold on white was 2.10:1 → 5.79:1 |
| | 369–371 | badge chip on a card | `accentWarm` | tint `${accentWarm}1A` |
| `app/(tabs)/index.tsx` | 392 | focus glow around the white search card, which sits **in the hero** | `onHeroWarm` | shadow colour |
| | 546, 547 | streak flame + its `goldLight + '30'` tint on the stat strip card | `accentWarm` | |
| | 641 | sparkle on the Daily Ayah gradient card | `onHeroWarm` (+`'80'`) | |
| | 652, 653 | reference pill on the Daily Ayah gradient card | `onHeroWarm` (+`'D9'` on the text) | |
| | 720, 722, 723, 733 | Tips card on `surfaceWarm` (border, icon tile, bulb, bullet dots) | `accentWarm` | |
| | 750, 757 | closing "﷽" and rule on the closing gradient card (744) | `onHeroWarm` | |
| `app/(tabs)/saved.tsx` | 201, 336 | bulb in the empty-state hint card (`surfaceWarm`) | `accentWarm` | |
| | 272, 407 | verse dividers inside cards | `accentWarm` | |
| | 307 | closing "﷽" on the gradient card (301) | `onHeroWarm` | |
| `app/(tabs)/settings.tsx` | 527, 528 | "Rate the App" icon on a row | `accentWarm` | **and** the literal `#D4A373` at 932 (closing "﷽" on the gradient) → `onHeroWarm` |
| `app/quran/surahs.tsx` | 368 | focus glow around the search bar, which sits in the hero | `onHeroWarm` | shadow colour |
| `app/quran/mushaf.tsx` | 109–112 | banner on `headerGradient` | `onHeroWarm` | border `+'66'`, ornaments `+'88'` |
| | 156, 157, 162 | "crown" on `headerGradient` | `onHeroWarm` | border `+'88'`, glyph solid |
| | 153–155, 164, 168, 183–185 (and the `Corners` / `Ornament` helpers at 254–271) | page frame, inner frame, corners and ornaments on the `surfaceElevated` page | `accentWarm` | the helper prop is named `gold`; rename it `tone` and pass the colour |
| `app/quran/[surah].tsx` | 110–116 | shared `Ornament`: used on the hero (146, 165) and the Bismillah card (253, 261) **and** on the page (1496, 1523) | add `onSurface?: boolean`; hero/card → `onHeroWarm`, page (`endWrap`) → `accentWarm` | the only genuinely two-surface component |
| | 232–242 | Bismillah in page mode, on the page | `accentWarm` | |
| | 257 | rule inside the Bismillah gradient card | `onHeroWarm` | |
| | 308, 311–313, 339, 362, 363, 377–383, 467, 481, 1701 | page frame, edge lines, selected tint, action pill, page-number pill, bookmark icon, verse rule, section dot — all on cards / the page | `accentWarm` | `${theme.gold}70` page-total text at 381 → `${accentWarm}B0` (≥ 4.5:1) |
| `app/listen/book/[id].tsx` | 233 | "in library" bookmark on a `surfaceElevated` button | `accentWarm` | |
| | 283 | sparkle in the "pending" box (`surfaceMuted`) | `accentWarm` | |
| `app/listen/category/[cat].tsx` | 55 | kids smiley on the header gradient | `onHeroWarm` | `goldLight` |
| `components/listen/HeroCarousel.tsx` | 53, 54 | "Handpicked" star + label on the carousel gradient | `onHeroWarm` | `goldLight` |
| `components/listen/BookCover.tsx` | 66, 71, 78, 83 | frame, rules and author line on the cover gradient | `onHeroWarm` | `goldLight`; but see UX-02: the recitation cover gradient must become forest first |
| `components/listen/NarrationBadge.tsx` | 19 | "ai" badge on a surface | `accentWarm` | the AI branch is unreachable today (`isOriginalNarration`); the *other two* badges need an `onDark` variant (UX-03) |
| `components/friends/FriendListItem.tsx` | 114 | milestone chip background on a list row | `accentWarm` | `${t.accentWarm}25` |
| `app/friends/[uid].tsx` | 207 | milestone chip on a card | `accentWarm` | background `25`, border `40` |
| | 233, 241 | calendar legend dots on a card | `accentWarm` | |
| `app/tools/salah-invites.tsx` | 163, 164, 170, 173 | name-warning box on the page (`surface`) | `accentWarm` | background `12`, border `55`, button `22` |
| `app/invite/[code].tsx` | 154 | halo border around the avatar on the page | `accentWarm` | `${accentWarm}40` |
| `app/emotion-result.tsx` | 450 | 22 px divider on a white verse card | `accentWarm` | `goldLight` was 1.31:1 on white |

**Genuinely ambiguous, decided.** (1) `index.tsx:392` and `surahs.tsx:368` are shadows, not strokes; they sit over the hero, so `onHeroWarm`. (2) `quran/[surah].tsx` `Ornament` is the only component used on both a gradient and the page; it gets a prop instead of a blanket swap. (3) `NarrationBadge` is the only component whose *foreground* tokens are not gold but `primary` / `accent`, and it is used on both surfaces and heroes; it gets an `onDark` prop (B2 UX-03). (4) Calendar dots in the Tracker use `accentWarm` unselected and a white-alpha when the day is the selected `primary` pill; they must not use `onHeroWarm` there because cream on a white card disappears (1.4:1). (5) Decorative strokes on surfaces (page frames, ornaments, dividers) use `accentWarm` at their existing alpha; no new "decoration" token is needed.


### B5. Rule R2 list: hard-coded white on a `primary`-family fill

Measured at HEAD in dark: white on `primary` `#40916C` is 3.83:1, on `primaryLight` `#52B788` 2.47:1; after Part A it is 2.31:1 on `primary` `#8DB58A`, 1.83:1 on `primaryLight` `#A6C9A3`, 3.23:1 on `primaryMuted` `#6E9A6B`. `theme.textOnPrimary` is `#0C140E` there (8.12:1 / 10.25:1) and `#FFFFFF` in light, so the switch changes nothing in light. HEAD already does it right in `app/listen/index.tsx:243`, `app/listen/book/[id].tsx:209,214`, `app/listen/player.tsx:372`, `components/listen/MiniPlayer.tsx:86,91`, `components/listen/CategoryChips.tsx`: **only 7 uses of `textOnPrimary` in the whole app**; the rest follow. Found by scanning every white (`#fff`, `#FFFFFF`, `'white'`, `textOnDark`) whose nearest JSX ancestor (or named style) paints a `primary` / `primaryLight` / `primaryMuted` / `accent` / `secondary` fill. In every row the **icon colour or text colour** becomes `theme.textOnPrimary`; where the colour lives in a `StyleSheet` entry ("def@") move it inline (`{ color: theme.textOnPrimary }`) because a StyleSheet cannot read the theme.

**(a) Foreground on a themed fill → `textOnPrimary`**

| File | Foreground lines (HEAD) | Fill | Element |
|---|---|---|---|
| `app/(tabs)/saved.tsx` | 166, 167, 174, 175 | `theme.primary` 164 / 172 | active Verses / Hadees segment (icon + label) |
| | 238 (def@636), 373 | `LinearGradient [primaryLight, primary]` 235 / 370 | verse `112:1` / hadith `#1` badge text |
| `app/(tabs)/settings.tsx` | 674, 675 | `primaryMuted` 650 | name-modal "Save" (spinner + label) |
| `app/emotion-result.tsx` | 344, 345 (def@558) | `primary` 341 | "Retry" in the notice bar |
| `app/friends/[uid].tsx` | 147 (def@335) | `primary` 146 | error-state button label |
| `app/insights.tsx` | 248, 249 (def@414) | `primary` 245 | "Begin reading" button |
| `app/invite/[code].tsx` | 175 (def@352), 228, 312 (def@396) | `primary` 173 / 224 / 286 | Accept, Retry, name "Save" |
| `app/quran/[surah].tsx` | 357 (def@1845) | gradient 356 | selected-ayah badge in the page-mode action bar |
| | 460, 468 (def@1869) | gradient 453 (when playing) | verse-number badge and play/pause glyph |
| | 544 | gradient 543 | "now playing" badge icon |
| | 579, 580 | gradient 576 | play/pause button + buffering spinner |
| | 702, 703 (def@1915) | gradient 701 | speed-control centre label and pause glyph |
| | 1405, 1406 (def@1770) | gradient 1404 | "Try again" |
| | 1548 | gradient 1547 | last-seen button icon |
| | 1641, 1690, 1739 | gradient 1640 / 1689 / 1738 | selected-row check in the three picker panels |
| | 1437, 1583, 1587 | `headerGradient` | **leave**: forest in both modes (R2 last sentence) |
| `app/quran/hadith/[book].tsx`, `index.tsx`, `reader.tsx` | 192 (def@275), 162 (def@285), 304 (def@384) | `primary` | "Retry" |
| `app/tools/salah-friends.tsx` | 166, 167 (def@250) | `primary` 164 | "Invite a friend" |
| `app/tools/salah-invites.tsx` | 208, 209 (def@261) | `primary` 206 | "Share invite link" |
| `app/tools/salah-settings.tsx` | 148 | `primary` 147 | selected reminder-offset pill |
| | 378 | `primary` 377 | selected AM / PM |
| | 426 | `primary` 424 | selected clock number |
| | 479, 482 (def@1298) | `primary` 478 | clock "next / done" button |
| | 823 | `primary` 821 | prayer-checkbox tick |
| | 881 | `primary` 878 | high-latitude radio tick |
| | 1092 | `primary` 1086 | "edit time" toggle glyph while open |
| `app/tools/salah-tracker.tsx` | 420 | `primary` 418 | "Go back" |
| | 897, 906 | `calSel` `primary` 890 | selected-day number; selected-day dots (`rgba(255,255,255,.55)` → `textOnPrimary` at 55 %) |
| | 903 | | selected-day "all five" dot (`rgba(255,255,255,.8)`) |
| | 967, 968 (def@1101) | `primary` 965 | "Share streak" |
| `app/tools/tasbeeh.tsx` | 246, 247 | `primary` 240 | selected dhikr chip: name `#FFFFFF`, target `rgba(255,255,255,.8)` |
| `components/QuranVoiceModal.tsx` | 278, 279 (def@297) | `primary` 275 | "Try again" / "Open settings" |
| `components/ToolStateCard.tsx` | 48 (def@73) | `primary` 45 | primary button |
| `components/friends/ShareStreakSheet.tsx` | 95 (def@123) | `primary` 90 | "Send" |
| `components/quran/LanguageToggle.tsx` | 57 | `primary` 44 | active tab label |
| `components/share/ShareSheet.tsx` | 339, 340, 344, 345 (def@460) | `primary` 331 | "Share image" button |
| | 387 | `primary` 392 | selected segment of the language switch |
| `components/listen/BookCover.tsx` | 74 (def@109) | `[primary, primaryLight]` 51 (recitation cover) | **do not just recolour; the gradient must become forest, see UX-02** |
| `app/listen/category/[cat].tsx` | 50, `headerTitle` def@95, `kidsSubtitle` def@101 | `[primaryLight, primary]` 40 (kids header) | **same: use `headerGradient`, see UX-02** |

**(b) Hard-coded green fills with a white foreground.** Forest in both modes, so the foreground may stay white (`textOnDark`), but the *fill* is a retired hex or a lighter-than-forest green and must move to a token (these are also in UX-09):

| File | Lines | Fill |
|---|---|---|
| `app/(tabs)/index.tsx` | 488 (+ white at 494, 496) | `['#143D2B', '#2D6A4F']` "Find Guidance" → `theme.actionGradient1` |
| | 782 (+ white mic at 787) | `['#1B4332', '#2D6A4F', '#52B788']` voice dock → `theme.actionGradient1` (the `#52B788` end is mint: white on it is 2.47:1 in light too) |
| `app/(tabs)/others.tsx` | 34, 42, 51, 60, 69 | five `['#143D2B', '#2D6A4F']` tool-tile gradients → `theme.actionGradient1..4` |
| `app/notifications.tsx` | 344 | enable button → `theme.actionGradient1` |
| `app/emotion-result.tsx` | 413, 502 | two `['#143D2B', '#2D6A4F']` buttons → `theme.actionGradient1`; 358 `#2D6A4F` "AI" label → `theme.primary` |
| `components/QuranVoiceModal.tsx` | 245 | `['#1B4332', '#2D6A4F', '#52B788']` listening orb → `theme.headerGradient` |
| `app/tools/salah-settings.tsx` | 798, 925, 1014 | row-icon tiles `bg="#40916C"` → `theme.accent` with `textOnPrimary` icon, or `theme.success` |
| `app/tools/salah-tracker.tsx` | 66 | status colour `#40916C` for "Prayed alone" → `theme.success` |

**(c) Left alone on purpose (R8).** White icons on per-prayer gradient tiles (`salah-tracker.tsx` 272, 345, 351; `salah-settings.tsx` 815, 125 and 996 on the purple row), on emotion-coloured circles, on photo covers, and the white `Switch` thumb (`settings.tsx` 254, 380, 406).

**Dead code.** `components/quran/AudioPlayer.tsx` is exported from `components/quran/index.ts` but imported nowhere; it hard-codes white borders and a white neumorphic shadow. Delete it, or exclude it from the guard test with a reason.


### B6. Status-bar icons (light mode)

`app/_layout.tsx:218` hard-codes `<StatusBar style="light" />` (white icons). That is right whenever the top edge is a forest hero, and always right in dark mode (the page is near-black). In **light mode** white icons on a cream page vanish (the clock and battery cannot be read; observed in `listen-search-light.png`, `invite-light.png`, `friend-light.png`, `listen-player-light.png`). Fix once, with a small component `<ScreenStatusBar overHero={false} />` (B7 F4) that renders `<StatusBar style={overHero || mode === 'dark' ? 'light' : 'dark'} />` (expo-status-bar's last-mounted instance wins); mount it with `overHero={false}` on these screens/branches and leave everything else on the global default.

| Screen / branch | File (HEAD) | Why it needs `dark` icons (light mode only) |
|---|---|---|
| Listen search | `app/listen/search.tsx:41` | no hero: back chevron + search field on the page, `paddingTop: insets.top + 8` |
| Invite (modal) | `app/invite/[code].tsx:135` | page-coloured top, close button only; every state (loading, resolved, error) |
| Friend detail, error / empty branch | `app/friends/[uid].tsx:144` | no hero in that branch (the resolved branch has one at 163) |
| Listen player, "nothing loaded" branch | `app/listen/player.tsx` (the `if (!book)` return at ~line 63) | bare "Back" link on the page; the populated player has a forest top |
| Listen book, "book not found" branch | `app/listen/book/[id].tsx:148–150` | text on the page, no hero |
| Salah Tracker, error fallback and loading branches | `app/tools/salah-tracker.tsx:410, 786` | centred message on the page |
| Surah reader, error / empty branch | `app/quran/[surah].tsx:1380–1392` | back button on the page (its icon is `theme.text`) |

Everything else (all five tabs, Prayer Times, Tracker, Tracker Settings, Friends, Invites, Qibla, Tasbeeh, Surahs, Parahs, Mushaf, the three Hadith screens, Listen home / book / category, Insights, Notifications, Emotion result, reader populated state) starts with a forest hero and keeps light icons. The Surah reader's skeleton has a forest top (`quran/[surah].tsx:1360`) and also stays light. Two existing quirks to fix with it: the reader's error-state back button is a white-alpha tile (`headerBtn`, 12 % white) on a page-coloured screen, so the tile is invisible and only the icon shows; and `QuranVoiceModal` opens over a forest gradient, so it stays light.


### B7. Per-screen fix list (priority order)

Order is visibility × severity: the shared foundation first (everything else imports it), then Home, the other tabs, the tab bar, Prayer Times, the Salah Tracker family, the Quran reader, Listen, and the rest. Every row is a mechanical edit: file, HEAD lines, change. Nothing here changes a layout, a font, a string or a setting. "→ G*n*" means the global transform below applies to that line.

**Global transforms** (apply to every file you touch; rows only list what these do not already say)

| | Transform |
|---|---|
| G1 | **Hero.** Replace the hand-rolled hero container, back button and ornament with `Hero` / `HeroIconButton` / `HeroOrnament` (B3). Tab heroes (Home, Library, Saved, More, Settings) keep their content and take only the container, so their bottom radius becomes `RADIUS['2xl']`. |
| G2 | **Gold** → by line in B4. |
| G3 | **Foreground on a fill** → by line in B5(a); fills in B5(b). |
| G4 | **Radii.** R4's default mapping, with the class overrides and circle exceptions in the table below. |
| G5 | **Touch targets.** Any hero button comes from `HeroIconButton` (36 + `hitSlop` 4). Other controls under 44: 32–34 pt → `hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}`; 30 pt → 7; 38 pt → 3; or `minWidth/minHeight: MIN_TOUCH`. Do not enlarge the visible shape. |
| G6 | **Chevrons.** Every `chevron-forward` / `chevron-back` becomes `<DirChevron dir="forward" \| "back" … />` (new, `components/DirChevron.tsx`; flips with `I18nManager.isRTL`). 43 draws at HEAD, 4 already flip (`ToolHero.tsx:71`, `PrayerHeader.tsx:100, 161`, `listen/index.tsx:171`), so 39 to convert; the lines are in each file's row below. |
| G7 | **Status bar.** `<ScreenStatusBar overHero={false} />` on the branches in B6. |
| G8 | **Hero secondary text.** Literal `rgba(255,255,255,0.3–0.62)` text/icon colours → `theme.textOnDarkMuted` (UX-30). Decorative white alphas on rings, pattern circles and button fills (`0.06–0.14`) stay. |

**G4 radius classes** (UX-18). R4's default mapping applies to every off-scale literal (see Part A); these are the overrides that keep a class together, and the circles R4 already carves out.

| Class | Value | Which elements | Override of R4's default |
|---|---|---|---|
| Section card | `RADIUS.xl` 20 | verse and hadith cards, Settings groups, Tracker stats row / calendar / sections, Insights cards, Emotion cards, guidance card, name and invite cards, Tasbeeh chip and card, empty-state icon wells (18–22) | none |
| List row / tile | `RADIUS.lg` 16 | prayer rows, tool tiles, notification rows, parah and chapter rows, Library and Hadith book tiles, Home emotion tiles, stats strip, resume cards | **14 → 16** for `notifications.tsx:489` `notifCard` and `(tabs)/index.tsx:1088` `emotionCard` (default gives 12); **12 → 16** for `(tabs)/quran.tsx:210` `card` and `hadith/index.tsx:229` `bookCard` (already on-scale, but a step below every other tile) |
| Chip / well / icon tile / button | `RADIUS.md` 12 | 40 pt icon wells (14), badges (13), segmented controls, action and CTA buttons (14), inputs | none (10–14 → 12) |
| Sheet top, closing card | `RADIUS['2xl']` 24 | bottom sheets (28), closing and ayah cards, icon wells ≥ 56 | none (23–32 → 24) |
| Circle / pill | `RADIUS.full` | any box whose radius ≥ half its size | R4 exception: do **not** map these |

Circle and pill exceptions found at HEAD (off-scale radius × 2 ≥ the box's height; on-scale ones such as `r16` on a 32 pt box are left alone): `(tabs)/index.tsx:1181` (34), `1314`/`1329` (62); `friends/[uid].tsx:286` (96); `invite/[code].tsx:330, 335, 357, 361` (132 / 116 / 100 / 80); `listen/index.tsx:312` (44); `listen/player.tsx:474` (14), `516` (78); `notifications.tsx:460` (pill, 20 pt); `quran/hadith/[book].tsx:267` and `quran/surahs.tsx:654` (22); `quran/[surah].tsx:1775, 1910, 1912, 1924` (44 / 44 / 36 / 44 pt pills), `1891, 1911, 1955`; `components/quran/LanguageToggle.tsx:29` (pill); `tools/salah-friends.tsx:233` (56); `tools/salah-settings.tsx:1208` (22); `tools/salah-tracker.tsx:1085` (14); `components/friends/FriendListItem.tsx:143`, `ShareStreakSheet.tsx:118` (44); `listen/MiniPlayer.tsx:158` (38); `QuranVoiceModal.tsx:294` (110); `ToolStateCard.tsx:62` (64); `VoiceInputButton.tsx:382` (36). Everything else off-scale follows the default, including the 56 / 80 / 100 pt rounded squares that look like circles (`[surah].tsx:1760` 18 → 20, `1765` 30 → 24, `notifications.tsx:565` 30 → 24, `emotion-result.tsx:575` 28 → 24). The per-file rows below spell out every line.

#### P0. Foundation (land first; the rest depends on it)

| # | File | Change |
|---|---|---|
| F1 | `constants/theme.ts` | Part A tokens. Add `accentWarm`, `onHeroWarm`, `tabBarPill`; delete `gold`, `goldLight`, `goldGradient`, `textOnGold`, `COLORS`. **Dark `tabBarBg` = `#1C2B20`, not `#182519`** (B8 A1). |
| F2 | `components/Hero.tsx` (new) | Container, bar variant, `HeroIconButton` (`overHero` prop, default true), `HeroOrnament` (`ornament` prop, `onSurface` for the reader) exactly as B3. Delete `components/ToolHero.tsx` and `components/prayer/PrayerHeader.tsx`; move `AuthorityLine` (`PrayerHeader.tsx:44`) to `components/prayer/AuthorityLine.tsx` unchanged. |
| F3 | `components/DirChevron.tsx` (new) | `forward` / `back` by `I18nManager.isRTL`; takes `size`, `color`. |
| F4 | `components/ScreenStatusBar.tsx` (new) | `<StatusBar style={overHero \|\| mode === 'dark' ? 'light' : 'dark'} backgroundColor="transparent" translucent />`. |
| F5 | `components/listen/NarrationBadge.tsx` | `onDark` prop (UX-03). |
| F6 | `components/ToolStateCard.tsx` | 48 (def@73) → `textOnPrimary`; 61 `22 → 20`; 62 `32 → full`; 68 `14 → 12`. |
| F7 | text colour sweep (`color: theme.primaryMuted`, 23 uses) | → `theme.primary` (UX-21): `quran/[surah].tsx` 343, 379, 644, 1497, 1526; `(tabs)/settings.tsx` 283, 338, 348, 554; `quran/surahs.tsx` 230, 245, 398; `listen/book/[id].tsx` 271, 332; `quran/mushaf.tsx:169`; `listen/player.tsx:68`; `(tabs)/quran.tsx:80`; `quran/hadith/reader.tsx:160`; `quran/hadith/index.tsx:106`; `emotion-result.tsx:367`; `listen/index.tsx:198`; `listen/CategoryChips.tsx:59` (unselected label); `components/listen/Shelf.tsx:73`. The 21 `color={…primaryMuted}` icon props stay. |
| F8 | `__tests__/` | guard test additions in B8 A1 and A3. |

#### P1. Home — `app/(tabs)/index.tsx`

| Lines | Change |
|---|---|
| 376, 830–838 | Bell: `heroIconBtn` (36, radius 18, 10 % white, no `hitSlop`) → `HeroIconButton` (UX-06, UX-13). |
| 392 | focus-glow shadow `gold` → `onHeroWarm` (B4). |
| 480–496, 488 | **Find Guidance** (UX-08): disabled = `surfaceMuted` fill + `textTertiary` label; enabled = `LinearGradient` `theme.actionGradient1` + `textOnDark`. Replace `['#143D2B','#2D6A4F']`. |
| 546, 547 | streak flame and tint → `accentWarm` (B4). |
| 593 | chevron → `DirChevron` (G6). |
| 641, 652, 653, 750, 757 | → `onHeroWarm` (B4: Daily Ayah and closing gradient cards). |
| 720, 722, 723, 733 | Tips card (`surfaceWarm`) → `accentWarm`. |
| 782, 787 | voice-dock gradient `['#1B4332','#2D6A4F','#52B788']` → `theme.actionGradient1`; mic stays `textOnDark`. |
| 809–810 | hero radius 28 → `RADIUS['2xl']` (container). Date and greeting literal alphas → G8. |
| 951–1010, 1193–1220 | UX-16: at width < 360 hide the three 36 pt stat icon tiles and the divider padding, let Quick Access wrap 3 + 2; **no font change**. |
| 1088, 1096, 1181, 1208, 1234, 1314, 1329 | radii: `1088` 14 → **16**, `1096` 14 → 12, `1181` → full, `1208` 14 → 12, `1234` 10 → 12, `1314`/`1329` → full. `872`, `888` 14 → 12; `833` goes away with the bell. |
| 1308–1330, 1318 | voice FAB `right: 18` → `end: 18`; iOS shadow `#1B4332` → `theme.shadowColor` (UX-26, UX-09). |

#### P2. The other four tabs

| File | Lines | Change |
|---|---|---|
| `app/(tabs)/quran.tsx` (Library) | 136, 197–203 | `themeBtn` → `HeroIconButton` (UX-13). |
| | 181–182, 191 | container 32 → 24; `headerIconWrap` 14 → 12; `patternCircle` 999 → full. |
| | 205–225 | card `210` 12 → **16** (G4); at < 360 px title row `flexShrink: 1`, card label `numberOfLines={1}` (UX-28). |
| `app/(tabs)/saved.tsx` | 166, 167, 174, 175, 238, 373 | R2 → `textOnPrimary` (B5a). |
| | 201, 336, 272, 407, 307 | gold: bulbs / dividers → `accentWarm`; closing "﷽" → `onHeroWarm` (B4). |
| | 249 | `verseActionBtn` 32 pt → `hitSlop` 6 (G5); radii: 449–450 → 24; 467 → 12; 509 14 → 12; 520 11 → 12; 568, 595, 653 10 → 12; 660 14 → 12; 459 → full. |
| `app/(tabs)/others.tsx` (More) | 34, 42, 51, 60, 69 | five `['#143D2B','#2D6A4F']` → `theme.actionGradient1..4`. |
| | 174 | chevron → `DirChevron`. |
| | 232–233, 242, 282, 303, 237 | container 32 → 24; 14 → 12; 14 → 12; 10 → 12; 999 → full. |
| `app/(tabs)/settings.tsx` | 674, 675 | R2 (name-modal Save). |
| | 437, 460, 482, 514, 536 | chevrons → `DirChevron`. |
| | 527, 528, 932 | "Rate the App" → `accentWarm`; closing "﷽" `#D4A373` → `onHeroWarm`. |
| | 698–699, 707, 740, 815, 824, 974 | container 32 → 24; 14 → 12; `group` 18 → 20; 10 → 12; 14 → 12; `modalCard` 18 → 20; 703 → full. |

#### P3. Tab bar — `app/(tabs)/_layout.tsx`

| Lines | Change |
|---|---|
| 38 | `sceneStyle` stays `theme.surface`. |
| 46–49 | literal `rgba(255,255,255,0.08)` / `rgba(0,0,0,0.06)` → `theme.tabBarBorder`. |
| 57 | iOS shadow `#000` → `theme.shadowColor`. |
| 59–63, 67–70, 115–121 | UX-27: item height 50 → 56 (bar `TAB_BAR_HEIGHT` 60 → 66) or pill height 34 → 30, label unchanged. Verify on a device. |
| 95–107 | pill literals `rgba(116,198,157,0.15)` / `rgba(27,67,50,0.08)` → `theme.tabBarPill`; no `isDark` left in the file (R7). |
| 133 | `iconContainerActive` radius 14 → 12. |

#### P4. Prayer Times — `app/tools/prayer.tsx` and `components/prayer/`

| File | Lines | Change |
|---|---|---|
| `prayer.tsx` | 37, 145–175 | `<PrayerHeader>` → `<Hero variant="bar" ornament>` with the same children (`AuthorityLine` imports from its new file); bottom radius 0 → 24 (B3). |
| | 155 | location pin `goldLight` → `onHeroWarm`. |
| `PrayerHeader.tsx` → `Hero.tsx` | 28–30, 100, 161, 197 | ornament → `HeroOrnament`; chevrons → `DirChevron`; the literal `rgba(255,255,255,…)` text at 197 → `textOnDarkMuted` (UX-30). |
| `PrayerRow.tsx` | 162, 163 | `dim: { opacity: 0.5 }` → `0.7`; when dimmed the Arabic name uses `textSecondary` (UX-12); `badge` 13 → 12. |
| `NextPrayerPanel.tsx` | 70 | `panel` 18 → 20. |

The layout, the panel, the row order, the authority line text and the ornament stay as they are.

#### P5. Salah Tracker (the standard: colour and radius only) and its family

| File | Lines | Change |
|---|---|---|
| `app/tools/salah-tracker.tsx` | 179–183, 797–808, 1021 | hero container → `Hero` container (flat → 24; `paddingBottom` stays 22); local ornament → `HeroOrnament`; `hdrBtn` 804 → `HeroIconButton`; chevron 805. |
| | 197, 212, 225 | **UX-04** ring: `full ? onHeroWarm : textOnDark`; track `${onHeroWarm}25`; in-progress dot `onHeroWarm`. |
| | 66 | `#40916C` → `theme.success`. |
| | 249 | `opacity: disabled ? 0.5 : 1` → `0.7` (UX-12). |
| | 410, 786 | `<ScreenStatusBar overHero={false} />` on the error and loading branches. |
| | 420, 897, 903, 906, 938–939, 967–968 | R2 and gold per B5(a) / B4. Unselected-day dots `accentWarm`, **not** `onHeroWarm`. |
| | 844, 853 | month-arrow chevrons → `DirChevron`; `calNavBtn` 843 (30 pt) → `hitSlop` 7. |
| | 1034 | stat labels literal alpha → `textOnDarkMuted` (G8). |
| | 1038 | `marginTop: -10` → `0` **(owner approves, Q1)**. |
| | 1026, 1040, 1043, 1051, 1052, 1069, 1077, 1085, 1095, 1108, 1114, 1117, 1121, 1122 | radii: `statsRow` 18 → 20; 1040, 1043, 1069, 1122 10 → 12; 1051, 1052, 1095, 1117, 1121 14 → 12; 1077 13 → 12; 1085 → full; 1108 9 → 8; 1114 28 → 24. (No calendar-cell is a circle: `calCell` is 46 pt wide, radius 14.) |
| `app/tools/salah-settings.tsx` | 91–95, 778–791 | local ornament → `HeroOrnament`; header → `Hero` bar (UX-23: title row `minHeight 44`, ornament under it); `hdrBack` 783 → `HeroIconButton`; chevrons 131, 784. |
| | 148, 378, 426, 479, 482, 823, 881, 1092 | R2 → `textOnPrimary`. |
| | 798, 925, 1014 | `bg="#40916C"` → `theme.accent`, glyph `textOnPrimary`. |
| | 1040, 1041, 1120–1124 | gold → `accentWarm`. |
| | 1208–1297 | radii: 1208 → full; 1215, 1222, 1230, 1234, 1246, 1251, 1295, 1297 10 → 12; 1241, 1243, 1254, 1257, 1283 7–9 → 8. |
| `app/tools/salah-friends.tsx` | 131, 138, 142 | `Hero` bar, `HeroIconButton`, `DirChevron`. |
| | 166, 167 | R2 "Invite a friend". |
| | 233, 244 | `headerRing` → full; `cta` 14 → 12. |
| `app/tools/salah-invites.tsx` | 139, 146, 150 | `Hero`, `HeroIconButton`, `DirChevron`. |
| | 163, 164, 170, 173 | gold → `accentWarm`. |
| | 187–195 | **UX-19**: error banner gets its own style (no `letterSpacing`, `numberOfLines={3}`), or `ToolStateCard`. |
| | 208, 209 | R2. 229, 243, 247, 252, 259, 265: `card` 18 → 20; the rest 14 / 10 → 12. |
| `app/invite/[code].tsx` | 135 | `<ScreenStatusBar overHero={false} />` (every state). |
| | 154, 175, 228, 312 | `accentWarm` halo; R2 on Accept, Retry, Save. |
| | 345, 373 | `primaryBtn` 14 → 12, `nameCard` 18 → 20 (330–361 circles). |
| `app/friends/[uid].tsx` | 142–150 | error state → `ToolStateCard` (UX-24); `ScreenStatusBar overHero={false}` on that branch. |
| | 168–169, 207, 233, 241 | `HeroIconButton` + `DirChevron`; milestone chip and legend dots → `accentWarm`. |
| `components/friends/` | `FriendListItem.tsx:114, 143`; `ShareStreakSheet.tsx:95, 118`; `SalahTopTabs.tsx:102, 114` | `accentWarm` chip; avatars → full; R2 "Send"; radii 14 → 12, 10 → 12. |

#### P6. Quran reader — `app/quran/[surah].tsx` (24 off-scale radii, 30+ gold uses, the densest file)

| Lines | Change |
|---|---|
| 108–116, 146, 165, 253, 261, 1496, 1523 | `Ornament` → `HeroOrnament`; the page-mode copies (`endWrap`, Bismillah on the page) pass `onSurface` → `accentWarm` (B4). |
| 135, 141–142 | flat hero → `Hero` container 24; `headerBtn` → `HeroIconButton`; chevron `DirChevron`. Literal alphas (3) → G8. |
| 232–242, 257, 308, 311–313, 339, 362–363, 377–383, 467, 481, 1701 | gold per B4 (381 → `${accentWarm}B0`). |
| 357, 460, 468, 544, 579–580, 702–703, 1405–1406, 1548, 1641, 1690, 1739 | R2 → `textOnPrimary` (B5a). 1437, 1583, 1587 stay. |
| 362, 460, 562, 642, 696, 713, 1591 | action buttons 32–36 pt → `hitSlop` (G5). |
| 1360 | skeleton keeps the forest top (light icons). |
| 1380–1392 | error branch (UX-31, B6): `ScreenStatusBar overHero={false}`; back button `HeroIconButton overHero={false}`; chevron 1389. |
| 1444 | chevron → `DirChevron`. |
| 1760–1955 | radii: 1760, 1805, 1865 18–22 → 20; 1765 30 → 24; 1775, 1891, 1910, 1911, 1912, 1924, 1955 → full (pills and circles); 1797, 1842, 1933, 1943, 1954 14 → 12; 1835, 1848, 1868, 1871, 1946 10 → 12; 1934 9 → 8; 1940 `tpSheet` top 28 → 24. |

#### P7. Listen (4 screens + shared)

| File | Lines | Change |
|---|---|---|
| `listen/index.tsx` | 152 | page `background` → `surface` (UX-17). |
| | 171, 198, 243, 288, 312 | chevron already flips; `Hero` bar with `HeroIconButton` search (replaces the 44 pt circle); 243 already `textOnPrimary`; hero 24 already. |
| `listen/search.tsx` | 41, 49, 99 | page `surface`; `ScreenStatusBar overHero={false}`; chevrons → `DirChevron`. |
| `listen/book/[id].tsx` | 148–150, 168, 175, 233, 283, 294, 361, 364 | not-found branch status bar; chevron; `NarrationBadge onDark`; bookmark and sparkle → `accentWarm`; page `surface`; hero → `Hero` container; bare back chevron → `HeroIconButton`. 209, 214 already correct. |
| `listen/category/[cat].tsx` | 39–41, 44, 50–58, 86, 89 | Kids header → `headerGradient`, `Hero`, smiley `onHeroWarm`, `HeroIconButton`; page `surface` (UX-02, UX-17). Title / subtitle `textOnDark`, no R2 needed after the gradient is forest. |
| `listen/player.tsx` | 63–68, 131, 141, 372, 443, 474, 516 | `!book` branch: `ScreenStatusBar overHero={false}`, page `background` → `surface`, link text `primaryMuted` → `primary` (F7); `NarrationBadge onDark`; `#FFD7A0` → `onHeroWarm` (141, 443); thumb 474 and play 516 → full. |
| `components/listen/BookCover.tsx` | 48–52, 66, 71, 74, 78, 83 | recitation gradient → `theme.headerGradient`; frame, rules and author line → `onHeroWarm`; 74 white → `textOnDark`. |
| `components/listen/HeroCarousel.tsx` | 53, 54, 65 | `onHeroWarm`; `NarrationBadge onDark`. |
| `components/listen/MiniPlayer.tsx` | 81, 158 | 38 pt play button `hitSlop` 3; radius 19 → full. |
| `components/listen/NarrationBadge.tsx` | 19 | AI branch → `accentWarm`; `onDark` variant (F5). |

#### P8. Everything else

| File | Lines | Change |
|---|---|---|
| `quran/surahs.tsx` | 254, 296, 301, 312, 368, 500–501, 578, 595, 624, 654, 787 | chevrons; both 36 pt buttons → `HeroIconButton`; glow → `onHeroWarm`; container 32 → 24; radii 14 → 12, 9 → 8, 11 → full (22 box), 18 → 20; literal alphas (3) → G8. |
| `quran/parahs.tsx` | 83, 102–103, 133–138, 155 | chevrons; `Hero`; the second 40 pt icon tile moves into the title row (UX-06); `numBadge` 13 → 12. |
| `quran/mushaf.tsx` | 109–112, 153–185, 211, 254–271, 280, 293, 318 | gold per B4 (frame and corners → `accentWarm`, banner and crown → `onHeroWarm`; rename helper prop `gold` → `tone`); `iconBtn` → `HeroIconButton`; container 28 → 24; radii 10 → 12, 14 → 12. |
| `quran/hadith/index.tsx` | 106, 133–134, 162, 191, 204–206, 229, 282 | `Hero` container 24; button → `HeroIconButton`; second tile into title row; R2 Retry; `bookCard` 12 → **16**; `emptyIconWrap` 18 → 20. |
| `quran/hadith/[book].tsx` | 108, 135–136, 192, 224, 236–238, 259, 267, 272, 281, 288, 296 | same pattern; `searchBar` 14 → 12; `clearBtn` → full; row `card` 16 stays; `badge` 13 → 12; `arrow` 10 → 12. |
| `quran/hadith/reader.tsx` | 160, 202, 244–245, 304, 338, 350–352, 376, 381, 390, 406, 430 | `Hero` + button; `actionBtn` 34 pt → `hitSlop` 5; R2 Retry; `card` 18 → 20; `numPill` 10 → 12; 9 → 8; 11 → 12. |
| `tools/qiblah.tsx` | 6, hero, 431, 473 | `ToolHero` → `Hero variant="bar"`; "aligned" label `onHeroWarm` (UX-09). |
| `components/qibla/CompassDial.tsx` | 29, 197 | Kaaba marker `['#E3C45A','#B8941E']` → `accentWarm` fill with a `textOnPrimary` glyph; any ring colour from `gold` → `onHeroWarm`. |
| `tools/tasbeeh.tsx` | 240, 246–247, 306, 314 | `Hero`; R2 on the selected chip; `chip` / `card` 22 → 20. |
| `components/tasbeeh/CounterRing.tsx` | 20 | gold pulse → `onHeroWarm`. |
| `insights.tsx` | 51–57, 133, 215–229, 248, 249, 277, 298, 338, 362, 369–371, 434–468 | `Hero` (flat → 24), `HeroOrnament`, `HeroIconButton`, chevron; gold per B4; R2 "Begin reading"; cards 18 → 20; `badgeChip` 999 → full; literal alphas (2) → G8. |
| `notifications.tsx` | 96, 97, 99, 109, 344, 366–367, 431, 442, 460, 489, 565, 581, 592 | amber `#F59E0B` → `theme.warning` (icons 96, 99 and chip 109; 18 % tint for 109, UX-29); `#40916C` at 97 → `theme.success`; enable button → `actionGradient1`; `headerBtn` → `HeroIconButton`; `Hero` container; `notifCard` 14 → **16**; `headerBadge` 460 → full; 581, 592 → 12; `emptyIcon` 565 30 → 24. |
| `emotion-result.tsx` | 301, 344–345, 358, 367, 413, 424, 450, 463–466, 502, 543–888 | `HeroIconButton`; R2 Retry; `#2D6A4F` "AI" → `theme.primary`; buttons → `actionGradient1`; 32 pt actions → `hitSlop` 6; divider → `accentWarm`; tag labels: dot in the emotion colour, text `textSecondary` (UX-20); radii 543 / 823 14 → 12; 556 / 644 / 732 / 816 10 → 12; 575 28 → 24; 595–596 → 24; 711 / 764 / 888 18 → 20. |
| `components/QuranVoiceModal.tsx` | 245, 278–279, 294–298 | orb gradient → `headerGradient`; R2; orb → full; buttons 14 → 12. |
| `components/share/ShareSheet.tsx` | 339–345, 387, 410–447 | R2; sheet 28 → 24, `close` 18 → 20, 14 → 12, `swatch` 15 → 16, segment 9 → 8. Share-card palettes are not touched. |
| `components/VoiceInputButton.tsx` | 382 | 18 → full. |
| `components/quran/` | `LanguageToggle.tsx:29, 57`; `AyahCard.tsx:63, 77`; `SurahHeader.tsx:24` | pill 25 → full; R2; 22 / 18 → 20; chevron → `DirChevron`. |
| `components/quran/AudioPlayer.tsx` | whole file | **delete** (exported, imported nowhere; B5 dead code). |
| `lib/notificationService.ts` | 232 | Android notification LED `#D4A373` → `BRAND.terracotta` (B8 A3). |

#### Done when

1. `rg "theme\.(gold|goldLight)|goldGradient|textOnGold|COLORS\."` and the retired hex list (Part A §7 plus B8 A3) return nothing outside the allow-list.
2. The radii guard test (Part A §7 test 4) is green; the only literals above 24 left are `RADIUS.full` circles.
3. No `name="chevron-` outside `DirChevron.tsx`; no `36`-pt hero button outside `HeroIconButton`.
4. `rg "rgba\(255,255,255,0\.[3-6]"` finds no text or icon colour.
5. `__tests__/themeContrast.test.ts` passes with the extra pairs in B8, and the harness re-run of the 79 scenarios shows no white-on-sage control in dark, no white status-bar icons on a cream page and a straight-edged hero nowhere.

### B8. Amendments to Part A, and open questions

When this was written Part A was not edited and the amendments lived here, with the evidence and the replacement text. They are now folded into Part A (§7.1), and the values below are the first palette's (Appendix A). All ratios are WCAG 2.x, computed.

#### A1. Dark tab bar is measured against the wrong page (§4 `tabBarBg`, §5, §7 test 1) — **change `#182519` → `#1C2B20`**

§5 measures the dark tab bar against `background` (`#0C140E`): 1.17:1, bar ≥ 1.15. But `background` is not what sits behind it. The tab scene colour is `surface` (`app/(tabs)/_layout.tsx:38`, `sceneStyle`) and the five tab screens paint `surface` too. Against that page:

| `tabBarBg` (dark) | vs `surface` `#131E16` | vs `background` | border `#2A3B2E` on the bar | active `#EFD7B3` on bar / on pill | inactive `#9AA392` on bar |
|---|---|---|---|---|---|
| `#182519` (Part A) | **1.08** | 1.17 | 1.34 | 11.42 / 8.47 | 6.09 |
| `#1A281D` | 1.11 | 1.22 | 1.29 | 11.02 / 8.11 | 5.88 |
| **`#1C2B20`** | **1.16** | 1.26 | 1.25 | 10.62 / 7.79 | 5.67 |
| `#1E2D22` (= card) | 1.19 | 1.30 | 1.21 | 10.35 / 7.65 | 5.52 |

At 1.08:1 the bar is the HEAD problem again (HEAD is 1.00:1) and only the hairline separates it. `#1C2B20` is the first value that clears the 1.15 intent against the real page, keeps every label ≥ 5.5:1, and leaves the border `#2A3B2E` at 1.25:1 against the bar (the 1.12 bar in §5 is for a border seen on a card). It is also 1.26:1 against `background`, so §5's own row still passes. Replace in §4: `tabBarBg` dark `#1C2B20`. Replace in §7 test 1: "dark tab bar vs `surface` ≥ 1.15 (and vs `background` ≥ 1.15)". Light is unchanged: white bar vs `#FBF8F2` is 1.06, carried by the 1.33 border `#E6DFCF` and the shadow.
Side note (no change): the dark hero start `#1F3621` is 1.43 vs `background` (§5) but **1.31 vs `surface`**, the page behind the hero on tab screens; both clear the ≥ 1.20 bar.

#### A2. R2 / R3 do not cover primary-family *gradients that act as heroes*, or `primaryMuted` as text

1. R3 says cream goes on "a forest/dark gradient". The Listen recitation covers and the Kids header are `[primary, primaryLight]` gradients: forest in light, but `#8DB58A → #A6C9A3` in dark. Cream on `#A6C9A3` is **1.31:1**, white **1.83:1** (UX-02). R2's "foreground on a primary fill = `textOnPrimary`" would make them readable but also turn a hero into a sage slab. **Add to R3:** "a gradient built from `primary`/`primaryLight` is a fill (R2), never a hero; heroes and covers use `headerGradient`."
2. §5/§7 only require `primaryMuted` ≥ 3:1 (icons and tints). The app uses it as **text** in 23 places (UX-21; F7). Measured with Part A tokens: dark on the card `#1E2D22` **4.47:1**, on `surfaceMuted` `#28392C` **3.80:1**; light on `surfaceMuted` `#EFE8DA` **4.07:1** (on white 4.97, on `surface` 4.68). **Add to R2 (or a new rule):** "`primaryMuted` is for icons, borders and tints; text uses `primary`." The alternative, lifting dark `primaryMuted` to `#80AB7D` (5.53 on the card, 4.70 on `surfaceMuted`) and darkening light to ≥ 4.5 on `surfaceMuted`, moves a token Part A already tuned; the rule is smaller.
3. **Dimmed rows.** Whole-row `opacity: 0.5` (UX-12) sinks Part A text to 3.07:1 (light) / 4.15:1 (dark) and `textTertiary` to 2.09 / 2.46. Add to §6: "never dim text with `opacity`; 0.7 is the floor for a de-emphasised row (5.62 light, 6.61 dark for `text`)".

#### A3. Guard test 3 misses five live old-palette values (§7 test 3)

The retired list (`#143D2B`, `#1B4332`, `#2D6A4F`, `#40916C`, `#52B788`, `#74C69D`, `#3A7D5C`, `#D4AF37`, `#F6E27A`, `#E8D44D`, `#C9A227`) lets these through at HEAD. I also grepped 24 other common gold, amber, emerald and mint hex values (`#FFD700`, `#DAA520`, `#B8860B`, `#059669`, `#34D399`, `#10B981`, `#D8F3DC`, …) in `app/`, `components/` and `lib/` and found none.

| Hex | Where (HEAD) | Decision |
|---|---|---|
| `#B8941E`, `#E3C45A` | `components/qibla/CompassDial.tsx:197` Kaaba marker gradient | add to the list; replace (B7 P8) |
| `#D4A373` | `app/(tabs)/settings.tsx:932`; `lib/notificationService.ts:232` (Android notification LED); comment at `salah-tracker.tsx:11` | add; `onHeroWarm`; the LED `lightColor` → `BRAND.terracotta`; reword the comment |
| `#FFD7A0` | `app/listen/player.tsx:141, 443` | add; `onHeroWarm` |
| `#F59E0B`, `#F59E0B20` | `app/notifications.tsx:96, 99, 109` (REMINDER icon and chip, 1.95:1) | add; `theme.warning` (UX-29) |
| `#1B4332` shadow | `(tabs)/index.tsx:1318` | already on the list; fix to `theme.shadowColor` |

Allow-list reasons that remain needed (R8): per-prayer gradients, `EMOTION_MAP` / `emotion*` (incl. `#FFB703` Hope), mushaf page colours, reciter colours, share-card palettes, white `Switch` thumbs.

#### A4. R4 needs the three card classes, or it splits the list rows (UX-18)

R4's default (10–14 → 12, 15–17 → 16, 18–22 → 20) is right for chips and wells but sends the 14 px notification rows and Home emotion tiles to 12 while Prayer, tool and parah rows sit at 16, and leaves Library and Hadith book tiles at 12. **Append to R4:** the section card / list row / chip table in B7 (G4) and "circle exceptions are `RADIUS.full`; the list is in B7". No `RADIUS` value changes.

#### A5. R5 and R7 are answered by Part B, no text change

R5: the Salah family takes the shared 24 px radius (B3). R7: `ScreenStatusBar` (B6, F4). One wording point: R5 says `PrayerHeader` and `ToolHero` "share primitives"; B3 replaces both with one `Hero`, and `ToolHero`'s 44 pt circle buttons go away (36 pt rounded square + `hitSlop` 4 is the Salah Tracker's, the app's dominant).

#### Open questions for the owner (each has a recommendation; none blocks the pass)

1. **Tracker calendar overlap (UX-22).** `salah-tracker.tsx:1038` pulls the calendar card up 10 px under the Today / Friends / Invites control. That screen is the standard. Change `marginTop: -10` → `0`? *Recommend yes; one number, ~5 px of overlap today.*
2. **English labels in Urdu (UX-25).** Left-aligned English labels inside mirrored rows put the text away from its icon and the Settings switch on the wrong side. This follows from "labels are not translated". Leave as is until translation? *Recommend leave.*
3. **Dark tab bar colour (A1).** `#1C2B20` (recommended) or `#1E2D22` (same as a card, 1.19:1 vs the page, border 1.21:1)?
4. **Listen covers and Kids header in dark (UX-02).** They become forest instead of mint, so recitation and Kids no longer have their own colour (the "Recitation" badge and the smiley carry the difference). *Recommend yes: cream or white text on `#A6C9A3` cannot be made to read.*
5. **Hero buttons become one shape (UX-06).** The Home bell and the Listen search button (circles) and the bare chevrons on Listen book / Kids join the Salah family's 36 pt rounded square. Accept? *Recommend yes; it is what the other 17 hero buttons already are.*
6. **Dead file.** Delete `components/quran/AudioPlayer.tsx` (exported, imported nowhere, white shadows)? *Recommend delete.*
7. **Tab labels (UX-27).** In the web capture they clip; on a phone the geometry is tight. Someone should look at the tab bar on a device once before the item height is touched.

## Appendix A. The first palette (82d27f9, superseded on 2026-12-27)

Kept for the record, because Part B and `brand-theme-pass-colour-notes.md` quote these values. Do not build with them: the shipped values are in §4. This palette moved light mode to the logo (forest `#1F3621`, terracotta instead of gold) and made dark mode forest-tinted. The owner replaced it with the live app's light look and a true-black dark mode (§1, "How it ended").

### A.1 Token table (first palette, with the B8 amendments)

All colour tokens listed as `#RRGGBB` MUST stay 6-digit hex: the code appends alpha digits (`${theme.primary}14`, `theme.primaryMuted + '18'`, 48 of them on `gold` alone).

| Token | Light | Dark | Notes |
|---|---|---|---|
| `primary` | `#1F3621` | `#8DB58A` | brand; in dark it is the light tonal sage (works as text, icon and fill) |
| `primaryLight` | `#335A38` | `#A6C9A3` | |
| `primaryMuted` | `#46704A` | `#80AA7D` | icons, tinted fills and chip labels; ≥ 4.5:1 on all four surfaces (the app uses it as text) |
| `secondary` | `#335A38` | `#80AA7D` | |
| `accent` | `#3F6B43` | `#8DB58A` | |
| `accentWarm` (new) | `#94562B` | `#D9955F` | terracotta ink: warm text/icons on the theme's own surfaces (replaces `gold` on surfaces) |
| `onHeroWarm` (new) | `#EFD7B3` | `#EFD7B3` | cream: warm text/ornament on forest or dark gradients (replaces `gold` on heroes) |
| `background` | `#F6F2EA` | `#0C140E` | |
| `backgroundAlt` | `#EFE8DA` | `#101A13` | |
| `surface` | `#FBF8F2` | `#131E16` | |
| `surfaceElevated` | `#FFFFFF` | `#1E2D22` | cards |
| `surfaceMuted` | `#EFE8DA` | `#28392C` | chips, wells |
| `surfaceWarm` | `#F8F3E8` | `#1E2D22` | |
| `text` | `#1C2A1E` | `#F2E8D5` | |
| `textSecondary` | `#4F5B4C` | `#C4BBA5` | |
| `textTertiary` | `#606B59` | `#9AA392` | ≥ 4.5:1 on all four surfaces |
| `textOnPrimary` | `#FFFFFF` | `#0C140E` | foreground on any `primary`-family fill |
| `textOnDark` | `#FFFFFF` | `#F2E8D5` | foreground on the forest hero |
| `textOnDarkMuted` | `rgba(255,255,255,0.78)` | `rgba(242,232,213,0.72)` | |
| `border` | `rgba(31,54,33,0.10)` | `rgba(239,215,179,0.12)` | hairlines |
| `borderLight` | `#EFE8DA` | `#28392C` | |
| `success` | `#2E7D4F` | `#6BCB8B` | was teal-leaning `#059669` / `#34D399` |
| `error` | `#DC3545` | `#F87171` | unchanged |
| `warning` | `#B45309` | `#FBBF24` | light was `#D97706` (3.19:1) |
| `info` | `#0284C7` | `#38BDF8` | unchanged |
| `shadowColor` | `rgba(31,54,33,0.10)` | `rgba(0,0,0,0.5)` | |
| `tabBarBg` | `#FFFFFF` | `#1C2B20` | |
| `tabBarBorder` | `#E6DFCF` | `#2A3B2E` | |
| `tabBarActive` | `#1F3621` | `#EFD7B3` | |
| `tabBarInactive` | `#606B59` | `#9AA392` | |
| `tabBarPill` (new) | `rgba(31,54,33,0.08)` | `rgba(239,215,179,0.12)` | replaces literals in `app/(tabs)/_layout.tsx` |
| `arabicText` | `#1F3621` | `#F2E8D5` | |
| `ayahHighlight` | `rgba(184,120,72,0.10)` | `rgba(239,215,179,0.10)` | was gold alpha |
| `verseCard` | `#FFFFFF` | `#1E2D22` | |
| `emotion*` (6) | unchanged | unchanged | semantic category colours |
| `headerGradient` | `['#1F3621','#26422A','#335A38']` | `['#1F3621','#26422A','#2E4F33']` | forest in both modes |
| `actionGradient1..4` | `['#1F3621','#3F6B43']` | `['#1F3621','#3F6B43']` | still one pair; no longer a dark-green patch on grey |
| `cardGradient` | `['#FFFFFF','#FBF8F2']` | `['#1E2D22','#1A281E']` | |
| `accentGradient` | `['#1F3621','#3F6B43']` | `['#1F3621','#3F6B43']` | |

Retired and deleted from the theme: `gold`, `goldLight`, `goldGradient`, `textOnGold` (the last two have 0 uses). The `COLORS` scales (`emerald`, `teal`, `gold`, `neutral`) have no use outside `constants/theme.ts` and are deleted with them. Removing the names makes `tsc` list every leftover use.

### A.2 Measured result (first palette)

| Pair | Before | After | Bar |
|---|---|---|---|
| Light `textTertiary` on white | 2.78 | 5.61 | 4.5 |
| Light `tabBarInactive` on tab bar | 2.78 | 5.61 | 4.5 |
| Light `textOnDarkMuted` on lightest header stop | 4.06 | 5.56 | 4.5 |
| Light `accentWarm` on white (replaces gold at 2.10) | n/a | 5.79 | 4.5 |
| Light `textTertiary` on `surfaceMuted` | 2.47 | 4.60 | 4.5 |
| Dark card vs background | 1.13 | 1.30 | ≥ 1.25 |
| Dark card vs surface | 1.08 | 1.19 | ≥ 1.10 |
| Dark tab bar vs background | 1.05 | 1.26 | ≥ 1.15 |
| Dark tab bar vs the tab pages (`surface`, what actually sits behind it) | 1.00 | 1.16 | ≥ 1.15 |
| Dark border seen on a card | 1.21 | 1.35 | ≥ 1.12 |
| Dark header start vs page | n/a | 1.43 | ≥ 1.20 |
| Dark `textOnPrimary` on `primary` | 3.83 (white) | 8.12 | 4.5 |
| Dark `accentWarm` on `surfaceMuted` | n/a | 4.92 | 4.5 |

Light-mode cards separate by hairline (1.20 seen on white) plus shadow, not luminance, so the dark elevation bars do not apply to light.
