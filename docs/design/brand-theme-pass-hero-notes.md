# Brand theme pass — shape half, part 1: hero, chevrons, status bar

> **Status (2026-12-28):** these are the notes for commit 7a97362, merged to `main` in 45f4309, and they are still current. Commit ae66877 then built `components/TabHero.tsx` on top of `Hero`, for Library, Saved, More and Settings. Colour values quoted here are the first palette's. For example, in deviation 6 dark `textOnDark` is now `#F5F5F2`, not cream `#F2E8D5`, and the dark header is now the deep emerald-black `headerGradient`. Part 2 (radii, section 5) is still open: `brand-theme-pass.md` §7.2.

Scope: one shared hero header, direction-aware chevrons, per-screen status bar. Style and structure only: no logic, navigation, data, string, font or setting changes. The colour pass (`brand-theme-pass-colour-notes.md`) is not redone. The general radius scale, card/row/chip radii and the per-screen content fixes are part 2.

Spec: `brand-theme-pass.md` B2 (UX-02, 05, 06, 13, 14, 15, 22, 23, 24, 30, 31), B3, B6, B7 (G1, G5-G8, F2-F4). B7 line numbers were for the pre-colour-pass commit, so every edit was located by the code around it.

## 1. What was built

### `components/Hero.tsx`

| Export | What it is |
|---|---|
| default `Hero` | `LinearGradient` on `theme.headerGradient`, diagonal (`{0,0}` to `{1,1}`), `borderBottomStartRadius` / `borderBottomEndRadius` = `RADIUS['2xl']` (24, Start/End so RTL mirrors), `overflow: 'hidden'`. |
| `Hero variant="container"` (default) | The container only. The screen passes its own paddings in `style` (applied last) and keeps its own content. |
| `Hero variant="bar"` | Back button (start) · centred title (18/700, `textOnDark`, one line, `accessibilityRole="header"`) · optional `right` node (a 36 pt spacer when absent) · optional `ornament` · children. `paddingTop = insets.top + 8`, `paddingHorizontal 20`, `paddingBottom 22`, row `minHeight 44`. Props: `title`, `onBack`, `backLabel?` (default `t('common.back')`), `right?`, `ornament?`, `compact?`. |
| `HeroIconButton` | `icon` (Ionicons name), `label?`, `onPress`, `disabled?`, `overHero` (default true), `style?` (placement only), `testID?`. 36 x 36, radius 12 (`RADIUS.md`), fill `rgba(255,255,255,0.12)`, icon 20 pt `textOnDark`, `hitSlop` 4 (44 pt target), disabled = opacity 0.45. `overHero={false}`: fill `surfaceMuted`, icon `theme.text`. |
| `HeroBackButton` | Same tile with a `DirChevron` (so no screen names a chevron glyph). `label` defaults to `t('common.back')`. |
| `HeroOrnament` | Two 28 x 1 hairlines and a 7 x 7 diamond rotated 45, `onHeroWarm` at alpha `4D` (lines) / `80` (diamond); `onSurface` uses `accentWarm`; `importantForAccessibility="no-hide-descendants"`. |

### `components/DirChevron.tsx`
`<DirChevron dir="forward" | "back" … />`. Takes any Ionicons prop (`size`, `color`, `style`, `importantForAccessibility`). Picks `chevron-forward` / `chevron-back` from `I18nManager.isRTL`.

### `components/ScreenStatusBar.tsx`
`<ScreenStatusBar overHero?: boolean />` renders `<StatusBar style={overHero !== false || mode === 'dark' ? 'light' : 'dark'} backgroundColor="transparent" translucent />`. Default `overHero = true`. The global `<StatusBar style="light" />` in `app/_layout.tsx` is unchanged.

### `components/prayer/AuthorityLine.tsx`
Moved out of `PrayerHeader.tsx`. Every `testID`, accessibility prop and string is unchanged. Two edits that are not "move only": the pill chevron is a `DirChevron` (same direction logic as before) and the plain line's colour is `theme.textOnDarkMuted` (it was the literal `rgba(255,255,255,0.62)`, G8).

### Deleted
`components/ToolHero.tsx`, `components/prayer/PrayerHeader.tsx`. `components/quran/AudioPlayer.tsx` is untouched.

### Guard test
`__tests__/rtlChevrons.test.ts` (7 tests): no `chevron-forward` / `chevron-back` in any `app/` or `components/` `.ts`/`.tsx` outside `components/DirChevron.tsx` (the allow-list has that one file, with its reason, and a test that the exception is still needed); `DirChevron` reads `I18nManager.isRTL`; `ToolHero` and `PrayerHeader` are gone and nothing imports them; `Hero` uses the Start/End radius props and never Left/Right.

## 2. Adoption

26 screens, 29 `<Hero>` mounts (Qibla mounts it in its loading, error and live states; the Surah reader mounts it for the header and for its loading skeleton).

**Bar variant** (the hero is only back · title · action, with an optional ornament and a content block)

| Screen | Notes |
|---|---|
| Prayer Times | `compact` + `ornament`; the bell is a `HeroIconButton`. Children unchanged (location, date, `AuthorityLine`, next-prayer panel). |
| Qibla (3 mounts), Tasbeeh | Standard bar. `right` is the existing `HeroIconButton` (now the shared tile, 36 pt instead of the old 44 pt circle). |
| Tracker Settings | Standard bar + `ornament` (UX-23: 44 pt title row, ornament under it). |
| Invites | `compact`, `backLabel={t('common.cancel')}`, `style={{ paddingBottom: 18 }}`. |

**Container variant** (screen keeps its own title row, scale and paddings; buttons and ornament come from the primitives)

| Group | Screens |
|---|---|
| Salah family | Salah Tracker (own title row, stat card, `HeroOrnament`, back + settings `HeroIconButton`), Friends (own title row and stats row) |
| Tabs | Home (bell is a `HeroIconButton`), Library (theme toggle), Saved, More, Settings |
| Quran | Surahs (back + theme toggle), Parahs, Mushaf, Surah reader header + loading skeleton, Hadith index, Hadith book, Hadith reader |
| Other | Insights (`HeroOrnament`), Notifications (back, mark-all, clear-all), Emotion result, Friend detail |
| Listen | Listen home (back + search), Listen book, Listen category / Kids |

Every hero bottom corner is now 24 (`RADIUS['2xl']`); before it was 0 / 24 / 28 / 32.

**Buttons.** Every hero button is the one 36 pt tile with `hitSlop` 4. The 44 pt Listen circles, the Home bell circle, the bare chevrons on Listen book / Kids, and the 36 pt copies in 18 files are gone. The Mushaf's decorative end tile (a book icon, not a button) stays a local 36 pt tile style in `mushaf.tsx`.

**UX-06.** Parahs and the three Hadith heroes: the 40 pt icon tile moved into a title row beside the title and subtitle (a row of `[tile | title + subtitle]` under the back button). The icon is kept.

**Chevrons.** 35 hard-coded chevron draws converted (the spec's 39 counted differently; `git grep` at HEAD finds 39 lines with the two names, 35 of them hard-coded in screens). All the back buttons that already flipped (the old `ToolHero`, `PrayerHeader`, Listen home) and the Authority pill now go through `DirChevron` too. `grep -rn "chevron-forward\|chevron-back" app components` shows only `components/DirChevron.tsx`.

**Status bar** (`<ScreenStatusBar overHero={false} />`, all light-mode-only by construction): Listen search; Invite (every state); Friend detail error branch; Listen player `!book` branch; Listen book `!book` branch (spinner and "not found"); Salah Tracker error fallback and loading branch; Surah reader error branch.

**Other items**

| Item | Done |
|---|---|
| UX-02 | `BookCover`: every typographic cover is `headerGradient`, ink `onHeroWarm`, title `textOnDark` (recitation covers are no longer a sage slab). Kids header: `Hero` on `headerGradient`, smiley `onHeroWarm`, title `textOnDark`, subtitle `textOnDarkMuted`. |
| UX-22 | `salah-tracker.tsx` calendar `marginTop: -10` to `0`. |
| UX-24 | Friend detail error state is a `ToolStateCard` (`alert-circle-outline`, title `t('common.error')`, body the error message, one "Cancel" action that goes back, as before). |
| UX-31 | Surah reader error branch: `HeroBackButton overHero={false}` (surface-muted tile, text-coloured icon) + status bar. |
| G8 | Hero secondary text / icon colours `rgba(255,255,255,0.3-0.65)` became `theme.textOnDarkMuted`: Prayer date line, authority line, next-prayer labels, Tracker stat labels, Home date / subtitle / closing ref, Library sub, Saved and Settings closing ref, Surahs (sub, resume time, resume sub), Surah reader (meta icons, Bismillah translation), Emotion (loading sub, spinner, quote label), Insights (quote ref and icon), Kids subtitle. The static style entries lost their `color` (a `StyleSheet` cannot read the theme), the colour is inline. Ring, pattern-circle and button-fill alphas (0.06-0.14) stay. |
| F6 | `ToolStateCard` untouched: it has no chevron or hero, its radii are part 2. |

## 3. Deviations from B3 / B7, and why

1. **`compact` on `Hero` (bar variant).** B3 gives the bar `insets.top + 8` and a 44 pt row, B7 sends Prayer Times to that bar, and the owner decision says the Salah family changes nothing but its radius. Those disagree by 2 pt above the bar and 8 pt in the row (10 pt of height) and would have put Prayer Times' title off the Tracker's. `compact` keeps the old Salah metrics (`insets.top + 6`, 36 pt row, 8 pt gap under it when something follows). Used by Prayer Times and Invites only. Tracker Settings uses the standard bar because UX-23 asks for the 44 pt row.
2. **Most "bar" heroes in B3 are the container variant here** (Tracker, Friends, Insights, Mushaf, Surah reader). Each keeps its own title scale or content (Insights 20/800, Mushaf 19/700 with a subtitle, Friends and Tracker carry a stats block, the reader is a centred Arabic title block), and the rule was "keep content, order, text and paddings". They still get the shared container, button and ornament.
3. **`backLabel` and `HeroBackButton` (extra API).** Friends, Invites and Friend detail have always labelled their back arrow `t('common.cancel')`; the Quran screens use the literal `"Back"`; Listen uses `t('listen.back')`. All kept. Back buttons that had no label now carry `t('common.back')` (the default). Icon-only action buttons that had none still have none (`label` is optional, no new strings were invented). `HeroBackButton` exists so no screen has to name a chevron glyph for its back button; it is built on the same shell as `HeroIconButton`. The Surah reader error branch (UX-31) uses it with `overHero={false}`.
4. **`HeroOrnament` has `variant="dot"` and `style`.** The Surah reader's ornament has a dot variant and a 6 pt margin that B3 did not mention. Both are kept; page-mode uses `onSurface`.
5. **Bar title letter-spacing is none.** The two old headers differed (`PrayerHeader` -0.3, `ToolHero` none); the shared bar uses none. Prayer Times and Tracker Settings lose a 0.3 px tightening; the Tracker, Insights, Notifications keep their own title style.
6. **Bar title colour is `theme.textOnDark`** (it was `#FFFFFF`). In dark that is cream `#F2E8D5` instead of white. The other heroes still use a literal `#fff` for their own titles (colour pass left them); they were not touched.
7. **`DirChevron` also reads `<html dir>` on web.** react-native-web has no `I18nManager.isRTL` (the property is `undefined`, and a strict `!==` against a boolean flipped every LTR chevron in the first harness run). `DirChevron` now treats `Platform.OS === 'web'` with `document.documentElement.dir === 'rtl'` as RTL, so the web build and the harness mirror like a device. Native is unchanged.
8. **Listen gradients are now diagonal.** Listen home, book and category used the `LinearGradient` default (top to bottom); `Hero` uses the same diagonal as every other hero.
9. **Listen book back tile** sits 16 pt from the edge (the old bare chevron's centre was 26 pt in; the 36 pt tile at 16 keeps it close and matches Listen home and Kids). **Kids header:** the smiley is inset 8 pt and the subtitle's padding is 8 (was 12), so the tile, smiley and subtitle share a start edge (UX-02 mentioned an off-centre smiley).
10. **Surah reader loading skeleton** also uses `Hero`, so the placeholder has the same rounded edge as the header it stands in for.
11. **G8 reached beyond the designer's list** in two places: the next-prayer panel labels and the Surah reader / Home / Saved / Settings closing-card captions, which are the same literal on a forest surface.
12. **Status bar on the whole `!book` branch** of Listen book (spinner and "not found"), and on the Tracker loading branch, because both are a page-coloured screen with no hero.
13. **Library header at 320 px.** The text column next to the theme toggle was content-sized with no shrink, so at 320 px wide the subtitle pushed the 36 pt toggle off the right edge (HEAD had the same unshrinkable column beside a 36 pt button; I did not render HEAD at 320 px to confirm it clipped there too). The column now has `flexShrink: 1` and `marginEnd: 12` (`headerTextCol`), so the subtitle wraps and the toggle stays inside the hero. Wider screens and the Urdu layout look as before.

## 4. Noticed, left alone

- **Friend detail's loading branch** (a spinner on a page-coloured screen) and **Listen home's** (`!books` spinner) have no hero and still show light status icons in light mode. B6 lists neither. One line each if wanted.
- The back arrow on Friends, Invites and Friend detail is labelled "Cancel" for screen readers. It is how it was.
- `HeroCarousel`, `MiniPlayer`, `Shelf` and the player's own top bar are untouched (not hero headers).
- Several touched files carry unused imports from before this pass (`React` in files using the new JSX transform, `RADIUS` / `SPACING` in Home, `Linking` in Invites, `LayoutAnimation` in Insights). Only imports this pass made unused were removed.
- `app/(tabs)/_layout.tsx` (UX-27), the radius scale, `EMOTION_MAP`, `components/quran/AudioPlayer.tsx`: not touched, as instructed.
- Web-only artefact in the harness: Tasbeeh's More-tile icon draws as an empty circle (icon font gap in the export), unrelated to this pass.

## 5. For the part-2 developer

- Radii: the hero container, the hero button and the Mushaf end tile are the only radius literals this pass touched. `Hero` uses `RADIUS['2xl']` and `RADIUS.md`. Everything else in the 24 touched stylesheets is as it was. `styles.header`-style entries lost their `borderBottom*Radius` and `overflow` lines (the container supplies both).
- Hero heights moved a little where the old header was not the standard one: Listen home / book / Kids (the 44 pt controls became 36 pt tiles; book and Kids add an 8 pt gap to keep the old row height), Parahs and the three Hadith heroes (about 54 pt shorter: the stacked 40 pt tile left the stack), Qibla and Tasbeeh (bottom padding 24 to 22, buttons 44 to 36).
- `Hero`'s `style` prop is applied last, so a screen can override any default padding. Heroes whose own `styles.header` still has `paddingHorizontal` / `paddingBottom` entries are deliberate.
- New code that draws a back arrow or a row chevron should use `HeroBackButton` / `DirChevron`; the guard test will fail on the glyph names.
- A tab or error screen with no hero should mount `<ScreenStatusBar overHero={false} />` (it is the only way to get dark status icons in light mode).
