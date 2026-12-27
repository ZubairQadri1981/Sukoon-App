# Brand theme pass — colour half: implementation notes

> **Status (2026-12-28):** these are the notes for commit 82d27f9, the first palette, merged to `main` in 45f4309. Commit ae66877 replaced that palette's values: light went back to the live app's look with its gold, and dark became true black. So the hex values, the contrast numbers and the "gold retired" wording below describe the first palette (`brand-theme-pass.md`, Appendix A). What still holds is the structure this commit built: the token split (`accentWarm` / `onHeroWarm`), `textOnPrimary` on fills (R2), `tabBarPill`, `BRAND`, `lib/color.ts`, the allow-list and the guard tests. In light mode `accentWarm` and `onHeroWarm` are both the gold `#D4AF37` again. Current values: `brand-theme-pass.md` §4.

Scope: tokens, gold migration, foreground-on-fill (R2), old-palette literals, guard tests, docs. Style/token only: no logic, copy, font, radius, spacing or layout change. Spec: `brand-theme-pass.md` §1–7 (implemented as written; deviations are listed in section 5).

## 1. What changed (counts)

| Item | Count |
|---|---|
| Files changed (tracked) | 43, plus 4 new files (`lib/color.ts`, 3 tests) and this notes file |
| `constants/theme.ts` | every token in both themes set to §4; `accentWarm`, `onHeroWarm`, `tabBarPill`, `BRAND` added; `gold`, `goldLight`, `goldGradient`, `textOnGold` and the `COLORS` scales deleted (grep: `COLORS` had no use outside the theme file; `QURAN_COLORS` is a different, unrelated export) |
| `theme.gold` / `goldLight` uses migrated | 115 (104 `theme.gold`, 10 `theme.goldLight`, 1 `t.gold` typed `any` in `FriendListItem`, which `tsc` cannot see) |
| ... mechanical, by what the element sits on | 106: **30 on a forest hero** → `onHeroWarm`, **76 on a surface** → `accentWarm` (same alpha suffix kept) |
| ... hand-migrated | 9: `[surah]` `Ornament` (4 tokens, now `onHero` prop: 4 call sites on the hero/bismillah banner, 2 on the page), `BookCover` (4), kids category header (1) |
| Foregrounds moved to `theme.textOnPrimary` (R2) | 71 occurrences in 22 files (`quran/[surah]` 14, `salah-settings` 8, `salah-tracker` 7, `saved` 6, `ShareSheet` 5, ...) |
| Old-palette literals replaced | 61 (hex and `rgba()` forms of `#143D2B #1B4332 #2D6A4F #40916C #52B788 #D4AF37 #F6E27A #D4A373 #E3C45A #B8941E #3D2E00 #1B6B3C` and the tan/forest/sage rgba) |
| Old-palette literals allow-listed | 4, all in `lib/shareCard.ts` (see §3) |
| Literals left that are not old palette (R8) | 81 coloured + 157 white + 13 black; see §3 |
| Tab bar (R7) | colours read only from tokens; `isDark` removed; no size/radius/spacing/label change |
| `SukoonSplash` | `BACKGROUND`/`CREAM`/the 0.62 cream come from `BRAND` (same values, no visual change) |
| New tests | 3 suites, 34 tests (`themeContrast` 24, `brandTokens` 6, `noRetiredPalette` 4) |

## 2. Gold decisions (rule R3), the non-obvious ones

Default was "what is the parent?": `LinearGradient` with `headerGradient`/`actionGradient` → `onHeroWarm`; any theme surface → `accentWarm`.

- **`[surah]` ornaments**: one component serves the hero (surah header, bismillah banner) and the page (end-of-surah mark). Added `onHero` prop; hero call sites pass it, the two end-of-surah call sites do not.
- **Mushaf**: surah banner and "crown" are `headerGradient` → `onHeroWarm`; page border, corners and flourishes sit on `surfaceElevated` → `accentWarm`. The `Corners`/`Ornament` props named `gold` are renamed `tint`.
- **Salah Tracker**: ornament, completion ring and its dots are on the hero → `onHeroWarm`. Calendar dot on an unselected day is on the surface → `accentWarm`; on the selected day (a `primary` fill) it becomes `${textOnPrimary}8C`. The "future date" notice is on the surface → `accentWarm`.
- **Insights**: ornament on the hero; stat cards, badges, last-audio tile on surfaces. Two non-gold `#F09846` streak oranges became `accentWarm` (they measured about 2.3:1 on a white card).
- **Home**: Daily Ayah card, closing verse and settings closing verse are `headerGradient` → `onHeroWarm`; flame wrap, tips card, focus shadows → `accentWarm`.
- **Listen**: hero carousel badge → `onHeroWarm` (its translucent fill was `rgba(212,175,55,.25)`, now `${onHeroWarm}40`). `BookCover`: header-gradient covers use `onHeroWarm`; **recitation covers are a `primary` fill** (light sage in dark), so their frame, rules, title and author use `textOnPrimary` instead (R2 beats R3). Kids category header is also a `[primaryLight, primary]` fill: back icon, title, subtitle and the "happy" icon use `textOnPrimary` (the icon was `goldLight`).
- **Qibla dial**: aligned ring, pointer and needle are on the card → `accentWarm`. The Kaaba marker was `#E3C45A → #B8941E` with `#3D2E00` ink; it is now `BRAND.cream → BRAND.terracotta` with `BRAND.forest` ink (brand-fixed in both modes; forest on the gradient midpoint measures about 6:1, on the terracotta end 3.6:1). Aligned status on the `ToolHero` → `onHeroWarm`.
- **Tasbeeh ring**: progress arc on the `headerGradient` disc → `onHeroWarm`.
- **Saved "empty hint"** card and **settings font-preview divider** sit on `surfaceWarm`/`surfaceMuted`: their tan `rgba(212,163,115,…)` now comes from `accentWarm` inline; the same tan on hero cards became `withAlpha(BRAND.cream, α)`.

## 3. Allow-list and R8 leftovers

Guard test allow-list (`__tests__/noRetiredPalette.test.ts`):

| File | Value | Reason |
|---|---|---|
| `lib/shareCard.ts` | `#143D2B` | share-card palette is designed artwork pinned by `shareCard.test.ts` (R8) |
| `lib/shareCard.ts` | `rgba(20,61,43,…)` (3 uses) | same palette: divider/pill/brand tints derived from that ink |

Other literals left on purpose (not in the retired list, so no allow-list entry is needed). Same-hue ones read fine in both themes:

- **Per-prayer gradients**: `components/prayer/prayerStyle.ts`, `PRAYERS` in `salah-tracker.tsx`, the matching `grad` set and per-row tile colours in `salah-settings.tsx`. Category colours, white icon on a coloured tile.
- **Tracker status colours** `qasr #56A8E2`, `missed #D04040`, `none #AAA`: semantic. The two "prayed" greens (`#40916C`, `#1B6B3C`) are now theme tokens (`statusInfo(theme)`: prayed → `primaryMuted`, jamaah → `primary`; their dot check marks use `textOnPrimary`).
- **Notification type colours** (`#6366F1 #F59E0B #8B5CF6 #64748B`, the red unread badge) in `app/notifications.tsx`: semantic category colours. The one green (tracker reminder) is now `theme.primaryMuted`.
- **Mushaf/page colours** `QURAN_COLORS` in `components/quran/index.ts` (sage/teal-leaning `#2D5A4A` family): nothing imports it (dead export). Left as is.
- **Misc semantic**: `#C0392B` stop button, `#9B2226/#BB3E03` voice-error orb, `#FFD7A0` warning ink on the player hero, `#7B6AAE` Medinan label, `#8B6BBF`/`#6366F1` settings icons, `#EF4444` unread badge.
- **Pure white/black**: icons on photos or coloured circles, `patternCircle` rings, thumb rings, `shadowColor: '#000'`, the platform `Switch` `thumbColor`.
- **`EMOTION_MAP`** (inside `constants/theme.ts`, outside the scanned dirs): still holds `#2D6A4F`, `#40916C`, `#52B788` and `#D4AF37` as per-emotion category colours (R8). See §6.

## 4. R2 decisions worth knowing

- **Disabled primary buttons** (settings "Save", invite "Continue"): the label was `#fff` on `surfaceMuted` while disabled (unreadable in light). Disabled now uses `textTertiary`, enabled `textOnPrimary`.
- **`salah-settings` `Row` tiles**: `bg="#40916C"` → `theme.accentGradient[1]` (`#3F6B43`, forest family in both modes), so the tile's white icon stays valid. (`primaryMuted` would have needed an icon colour switch inside `Row`.)
- **Quick-action tiles, voice dock, Quran voice orb, notification "Enable", emotion-result buttons**: `theme.actionGradient1` / `accentGradient`. The old tri-stop voice gradient `[#1B4332, #2D6A4F, #52B788]` became the two-stop forest pair: its light third stop would have turned into a light sage in dark and broken the white mic icon.
- **Hero narration badges**: `NarrationBadge` takes an optional `onHero` (hero carousel, player, book page): `textOnDark` for human/recitation, `onHeroWarm` for AI. In light mode `primary`/`accent` on the forest hero was invisible (pre-existing).
- **Listen player big play button** is a white circle in both modes; its glyph was `theme.primary` (sage on white, about 2.2:1 in dark) → `BRAND.forest`.
- **`CategoryChips`** unselected tint is `${primary}1A` (was two per-mode literals).
- **Salah Tracker completion ring**: when all five were done the number and dots were `theme.primary` on the forest hero (forest on forest in light, pre-existing). Now `onHeroWarm`; unfilled dots use `${textOnDark}30` instead of `${textTertiary}30`.
- **`notificationService`** Android LED `lightColor`: `BRAND.sage` (was `#2D6A4F`) and `BRAND.cream` (was `#D4A373`); forest would be too dark for an LED. Imports `../constants/theme` (pure, no RN).

## 5. Deviations from, and measurements against, the spec

Every §4 value was set as written and the §5 numbers reproduce (light `textTertiary` 5.61, dark card/bg 1.30, card/surface 1.19, tab/bg 1.17, border-on-card 1.36 vs "1.35" in the spec (rounding), hero/bg 1.43, dark `textOnPrimary` on `primary` 8.12). Three things the designer should know:

1. **`onHeroWarm` on the lighter action-tile stop `#3F6B43` is 4.43:1** (spec R3 sends warm marks on tiles to `onHeroWarm`). Fine for icons and ornaments (3:1 bar); it must not carry text there. In dark, `textOnDarkMuted` on that stop is 3.48:1; the token has no use in code. So the contrast test applies the 4.5:1 text bar to every `headerGradient` stop (all three hero tokens pass: ≥ 4.81) and, on action/accent gradients, 4.5:1 for `textOnDark` and 3:1 for `onHeroWarm`.
2. **Light `primaryMuted` is 4.07:1 on `surfaceMuted`** (spec asks only ≥ 3:1 on the card). Used as a label colour on tinted chips (`CategoryChips`, `pageNum`): readable but under 4.5; flag for the designer if those chips get text-size checks.
3. Test ladder uses the spec bars; "border on card" is measured as the blended border colour against the card.

Additions beyond the letter of the spec (all colour-only): `lib/color.ts` has `withAlpha` (needed for static StyleSheets that want a brand colour with alpha); `onHero` props on `NarrationBadge` and `[surah]` `Ornament`; `getNotifIcon` takes the tracker colour as a third argument; `others.tsx` lost its per-tool `gradient` data field (always the same forest pair; now `theme.actionGradient1`); renamed `gold` props in mushaf to `tint`; stale comments that named gold/old hex were reworded so the guard test has no false positives.

## 6. Noticed but left alone

- **`EMOTION_MAP` still has gold and old greens** (`faith`/`devotion` `#D4AF37`, `patience`/`humility`/`submission` `#2D6A4F`, `mercy`/`forgiveness` `#40916C`, several `#52B788`). Spec R8 says keep them. Two observations for the owner/designer: the gold is in the retired list but not enforced there (the test scans `app/ components/ lib/`, not `constants/`); `#2D6A4F` on a dark card measures 2.26:1 where those colours are drawn as icons/text.
- Salah Tracker prayer cards render at 0.5 opacity before the prayer time (behaviour, not colour); the web `Switch` draws a teal thumb (react-native-web default; native uses `thumbColor`).
- Static `color: '#fff'` entries in several `StyleSheet`s (retry/CTA texts) remain; inline `textOnPrimary` overrides win. Safe to tidy when the shape developer touches those blocks.
- Status bar (`app/_layout.tsx` hard-codes `style="light"`) and hero radius/flat edges are the designer's/shape developer's (R5, R7 second half).
- `.env.example` is modified in the working tree from before this pass and was not touched, staged or printed.

## 7. Visual self-check

Web export (`expo export --platform web`), headless Chrome over CDP, light and dark, seeded `@sukoon_theme` / location / sample data. Looked at: Home, Prayer Times, Salah Tracker (empty and with statuses), Quran surah reader (page and card mode), Listen home / book / player / Kids category, Insights (empty and with data), Saved (empty and with verses), Settings, More, Tasbeeh, Qibla, Tracker Settings, Notifications, Mushaf, Hadith, Surah list.

Found and fixed from screenshots: recitation/AI/human narration badge invisible on the player and book heroes in light mode; Listen player play glyph faded in dark; Insights streak orange faint on the white card. Everything else read correctly: sage fills carry dark ink in dark mode (page badges, play buttons, selected calendar day, tabs), cream ornaments sit only on forest, terracotta ink only on cards. Export folder, Chrome profile and servers were removed afterwards.
