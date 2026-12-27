# Sehri / Iftar global correctness — UI/UX spec (Phase 1)

Branch `feat/sehri-iftar-global-correctness`. Scope: **GC-1** (high-latitude picker), **GC-2** (authority line), and the Ramadan captions. No code lives in this file; Phase 2 implements it as written.
Read with `docs/design-system.md`. Every token below is a real token in `constants/theme.ts` or a literal the screen already hard-codes (white-alpha text on the header gradient, `#fff` ticks).

**Four things the owner's rules force** (so nobody re-litigates them):
1. Tool screens stay simple. The only new surfaces are: one header line (or pill), one caption per Fajr/Maghrib row in Ramadan, one Section on `salah-settings`.
2. No coloured side line / edge stripe on any card or row (`__tests__/noSideLines.test.ts`). State = dot, tint, weight, icon.
3. No calculation-method / Asr / offset / margin UI. The picker appears only when `Math.abs(lat) > 48` (`isHighLatitude()` from the engine; exactly 48.0 is hidden).
4. 44 pt targets, theme tokens, `start`/`end` (never `left`/`right`), en + ur for every string.

---

## (a) How the screens do this today, and what to reuse

| Need | Existing thing to reuse | File |
|---|---|---|
| Header text stack (location → date) | `s.location` (13/600, white 85%), `s.dateLine` (12/500, white 62%, `adjustsFontSizeToFit`, min scale 0.8). New line goes **after `dateLine`, inside `PrayerHeader`'s children slot**. | `app/tools/prayer.tsx` |
| "Tappable thing on the green header" | `HeaderButton`: `rgba(255,255,255,0.12)` fill, `activeOpacity 0.7`, draws small but takes touches at 44 pt. RTL chevron flip: `I18nManager.isRTL ? 'chevron-forward' : 'chevron-back'`. | `components/prayer/PrayerHeader.tsx` |
| Row inner layout | `s.center` (gap 5): `nameRow` then the "Up next" pill (`s.pill` 10/600, `${theme.primary}12` tint, radius 8). Card `minHeight 68`, `paddingVertical 6`, so a second meta line fits without growing the card. Past rows dim via `s.dim` (opacity 0.5). | `components/prayer/PrayerRow.tsx` |
| Row accessibility label | `accessible` on `s.main` with a composed label (`name, time, up next`). | same |
| Settings card | `Section` (`surfaceElevated`, `border`, radius 20, padding 16, margin 16, `secTitle` 11/700 ls 0.8). A localised section already exists: `Section title={t('reliability.title').toUpperCase()}` + `st.relIntro` (13/19, `textSecondary`). | `app/tools/salah-settings.tsx` |
| Selection mark | `st.prayerCheck`: 22×22, border 1.5, filled `theme.primary` + white `checkmark-sharp` 10 when on. Radio = same geometry as a **circle** (radius 11) so single-choice reads differently from the tracker's multi-select squares. | same |
| Neutral hint box | `st.trackerHint`: tinted rounded box (`${theme.primary}08`), icon + 11/15 text. Reuse the look (not the `marginLeft: 46`). | same |
| Haptic on choice | `Haptics.selectionAsync().catch(() => {})` (as `Pills`, `togglePrayer`). | same |
| Deep-link scroll | `focus === 'reliability'` + `onLayout` y + `scrollTo(y − 12)`. Add `focus === 'highlat'` the same way. | same |
| Existing toggle animation | `LayoutAnimation.configureNext(ANIM)`. Use it when the hint appears/disappears. | same |
| Radio a11y precedent | `accessibilityRole="radiogroup"` + `"radio"` + `accessibilityState={{ selected }}`. | `components/share/ShareSheet.tsx` |
| Time formatting | `PrayerTimesService.formatInstant(ms)` → `"5:42 AM"`. All times in the picker use it so they match the rows. | `lib/prayerTimes.ts` |
| Denied / unavailable | `ToolStateCard` already owns "no location" on Prayer Times. No new state card anywhere. | `components/ToolStateCard.tsx` |

**Gaps found while reading (do not copy these):**
- `st.rowDiv` uses `marginLeft: 46` and `st.prayerHint` uses `marginLeft` — not RTL-safe. New code uses `marginStart`.
- `rowSub`/`prayerHint` use `textTertiary` at 11–12 pt: 2.8:1 on the light card (fails AA). New explanatory text uses `textSecondary`.
- The tracker's unselected tick ring is `textTertiary` at 21 % alpha — below 3:1 for a control. The radio ring uses `textSecondary`.
- `secTitle` has `letterSpacing: 0.8`, which breaks Urdu letter joining. New Urdu text gets `letterSpacing: 0`.
- `salah-settings` header title is hard-coded English `Tracker Settings`, and most sections are English-only. The new section is fully localised; the surrounding English is out of scope (flagged in section 7).
- Prayer Times date line is English even in Urdu. Out of scope; the new line is localised.
- `adhan`'s `HighLatitudeRule.recommended()` tests `latitude > 48` without `Math.abs`, so southern high latitudes (Ushuaia, Punta Arenas) would get middle-of-night. The engine must treat **Auto at `|lat| > 48` as one-seventh in both hemispheres**; the picker copy below assumes it. (Consequence the UI accepts: Auto and One-seventh show identical times.)

---

## (b) Per-screen layout specs

Naming: `AuthorityLine` = new exported component in `components/prayer/PrayerHeader.tsx` (beside `Ornament`), rendered by `app/tools/prayer.tsx` right after `dateLine`.

### B1. Prayer Times header — authority line / pill

**Render rule.** `status === 'ready' && times && authorityName` only. Never in loading, denied or unavailable. If the string for the authority key is missing in the active locale, render nothing (never a raw key).

`AuthorityLine` props: `{ name: string; fullName: string; rule?: { label: string; fullLabel: string }; onPress?: () => void }`. `rule` + `onPress` present ⇒ pill; otherwise plain line. They are mutually exclusive: never both.

**B1.1 Plain line (|lat| ≤ 48)**

| Property | Value |
|---|---|
| Element | `Text`, `accessible`, `accessibilityRole="text"` |
| Position | directly below `dateLine`; `marginTop: 4`; `alignSelf: 'center'`; `maxWidth: '92%'` |
| Type | `fontSize 11`, `fontWeight '500'`, `textAlign 'center'`, `letterSpacing 0` |
| Colour | `'rgba(255,255,255,0.62)'` — same literal as `dateLine`, so contrast is no worse than the line above it |
| Fit | `numberOfLines={1}`, `adjustsFontSizeToFit`, `minimumFontScale={0.8}`, `ellipsizeMode="tail"`, `maxFontSizeMultiplier={1.3}` |
| Urdu | `lineHeight: 20` (Urdu script in the system font needs ~1.8× line height to avoid clipping on Android) |
| Copy | `t('prayer.authority.line', { name })` |

**B1.2 Pill (|lat| > 48)**

```
outer  TouchableOpacity  activeOpacity 0.7, accessibilityRole="button"
         minHeight 44 (MIN_TOUCH), alignSelf 'center', maxWidth '92%', justifyContent 'center'
         no negative margins (QA-10)         ← a real 44 pt hit box that overlaps no neighbour; no hitSlop
  inner  View  row, alignItems 'center', columnGap 4
         paddingVertical 5, paddingStart 12, paddingEnd 8
         borderRadius 16 (RADIUS.lg)  ← stadium on one line, soft rectangle when it wraps
         backgroundColor 'rgba(255,255,255,0.12)'   (same as HeaderButton; no border)
    Text  11 / '600', color 'rgba(255,255,255,0.85)', flexShrink 1,
          numberOfLines 2, ellipsizeMode 'tail', maxFontSizeMultiplier 1.3
    Ionicons  chevron-forward (chevron-back when I18nManager.isRTL), size 13,
              color 'rgba(255,255,255,0.85)', flexShrink 0
```
- Copy: `t('prayer.authority.lineRule', { name, rule })` where `rule` = `t('prayer.highLat.opt.<ruleId>.short')`.
- Pressed: `activeOpacity 0.7` (no extra colour state).
- `onPress`: `router.push({ pathname: '/tools/salah-settings', params: { focus: 'highlat' } })`. No haptic on navigation.
- The brighter text (85 % vs 62 %) and the fill are the only things that say "tappable"; the chevron confirms it.
- On one line the pill block takes 44 pt of header height versus ≈ 19 pt for the plain line (4 + ~15), i.e. ≈ 25 pt taller (it was ≈ 13 pt with the −4 / −8 margins, which overlapped the neighbours' hit areas by ~8 pt — QA-10); acceptable, it only happens above 48°.

**Wireframes** (header gradient, white-alpha text; both themes use the same structure — see "Dark" below)

```
LIGHT / DARK  — |lat| ≤ 48 (Karachi, plain line)
┌──────────────────────────────────────────────┐
│ [‹]          Prayer Times            [bell]  │  18/700 white
│                ── ◆ ──                       │  Ornament (gold 30%/50%)
│           ● Karachi, Pakistan                │  13/600 @85%
│   Wednesday, 17 Feb 2027 · 9 Ramadan 1448 AH │  12/500 @62%
│        Times by Islamic Sciences, Karachi    │  11/500 @62%   ← NEW (plain)
│  ┌────────────┬────────────┬──────────────┐  │
│  │    Asr     │  3:22 PM   │   01:46:52   │  │  NextPrayerPanel (unchanged)
│  └────────────┴────────────┴──────────────┘  │

LIGHT / DARK  — |lat| > 48 (Tromsø, pill)
│           ● Tromsø, Norway                   │
│   Wednesday, 17 Feb 2027 · 9 Ramadan 1448 AH │
│  ╭──────────────────────────────────────╮  │
│  │ Times by Muslim World League ·       │  │
│  │ One-seventh                        › │  │  ← NEW pill (2 lines if needed), 44 pt hit box around it
│  ╰──────────────────────────────────────╯  │
│  ┌────────────┬────────────┬──────────────┐  │

LARGE FONT (1.3×) / long name — pill wraps to 2 lines, chevron stays on the end edge
│   ╭───────────────────────────────────╮      │
│   │ Times by Muslim World League ·   › │      │
│   │ Nearest latitude                   │      │
│   ╰───────────────────────────────────╯      │

RTL (Urdu) — everything mirrors; chevron points left (= "forward")
│  ‹  اوقات مسلم ورلڈ لیگ کے مطابق · ساتواں حصہ │   chevron sits on the LEFT
```

**Dark.** Header gradient is `theme.headerGradient` (`#143D2B → #1B4332 → #1A1A1D`); the white-alpha literals are used unchanged. The 62 % line on the darker end is brighter in relative contrast than light mode; no dark-specific token is needed.

### B2. Prayer rows — Ramadan captions

**When.** `times.hijriDate?.monthNumber === 9` (same Hijri source the date line uses). Computed per civil day, so the caption appears on 1 Ramadan's Fajr and on the 29th/30th's Maghrib, and not on Eid morning.
**Which rows.** Only `fajr` ("Sehri ends") and `maghrib` ("Iftar"). Never Sunrise, Dhuhr, Asr, Isha.

`PrayerRow` gets one optional prop: `ramadan?: 'sehri' | 'iftar'`. The screen passes `ramadan={isRamadan ? RAMADAN_ROLE[key] : undefined}` with `RAMADAN_ROLE = { fajr: 'sehri', maghrib: 'iftar' }`. `PrayerRow` owns the strings and the a11y label.

**Where it sits.** In `s.center`, in the **same slot as the "Up next" pill**, as one wrapping meta row:

```
s.meta : flexDirection 'row', flexWrap 'wrap', alignItems 'center', columnGap 8, rowGap 4
  [caption Text]  [Up next pill]        ← caption first (static), pill second (transient)
```
- Render `s.meta` only if `ramadan || isNext`. Rows with neither render exactly as today.
- Caption: `fontSize 11`, `fontWeight '600'`, `color theme.textSecondary`, `numberOfLines 1`, `letterSpacing 0`, `maxFontSizeMultiplier 1.4`. Urdu `lineHeight 20`. **Plain text — no chip, no icon, no fill, no border** (the pill style stays reserved for "Up next").
- Pill: unchanged (`s.pill`, `s.pillText`).
- Collision rule: they share a line with an 8 pt gap. If the line cannot hold both (large font, Urdu, small phone) `flexWrap` drops the **pill** under the caption. The card grows (it has `minHeight`, not `height`); nothing is clipped or overlaps.
- Height budget (LTR, 1×): name 20 + gap 5 + meta 19 + padding 12 = 56 < 68 → **no row grows in the common case**, and Fajr/Maghrib rows are the same height as their neighbours.
- Dimming: caption dims with the rest of `s.main` (opacity 0.5 when past). Intended.

```
LIGHT  (card = surfaceElevated, hairline border, radius 16)
┌──────────────────────────────────────────────────┐
│ ╭────╮  Fajr  الفجر                      5:12 AM  [bell] │
│ │ ☾  │  Sehri ends  ◷ Up next                          │   caption + pill, one line
│ ╰────╯                                                  │
└──────────────────────────────────────────────────┘
┌──────────────────────────────────────────────────┐
│ ╭────╮  Dhuhr  الظُّهر                  12:31 PM  [bell] │   unchanged
└──────────────────────────────────────────────────┘
┌──────────────────────────────────────────────────┐
│ ╭────╮  Maghrib  المغرب                  6:41 PM  [bell] │
│ │ ☁  │  Iftar                                           │   caption only (not next)
└──────────────────────────────────────────────────┘
DARK: same layout; card = surfaceElevated #1A1A1D, caption = textSecondary #B8B8C0, pill text/tint = primary #40916C / 12 %.
RTL: badge on the right, time + bell on the left, caption + pill start at the right edge of the text column; wrap order unchanged.
```

### B3. High-latitude picker — `app/tools/salah-settings.tsx`

**Visibility.** Rendered iff `!loading && prefs` **and** a saved/known location exists **and** `Math.abs(lat) > 48`. Independent of `prefs.enabled` (it changes the times shown, not just alerts). No location, or ≤ 48° ⇒ the section is simply absent (no placeholder, no skeleton, no empty state). The saved location is read in the existing load effect, so the section appears together with the rest of the screen (no later layout shift).

**Placement.** Directly after `PRAYER NOTIFICATIONS`, before `RELIABILITY`. Wrap in a `View onLayout` to record `highLatY` for `focus=highlat` (scroll to `y − 12`, animated, once, exactly like `reliabilityY`).

**Structure.**

```
Section  title = t('prayer.highLat.title').toUpperCase()          (add accessibilityRole="header" to Section's title Text)
  Text      why           st.relIntro look: 13/19 textSecondary, marginBottom 10, marginHorizontal 2
  Text      timeCol       alignSelf 'flex-end'  (end edge), 10/'600' textSecondary, marginBottom 2,
                          importantForAccessibility="no"     ← ONE caption for the time column, not four
  View      accessibilityRole="radiogroup", accessibilityLabel={title}
    OptionRow × 4  (auto, middle_of_night, seventh_of_night, nearest_latitude)
      hairline divider between rows (not after the last)
  HintBox   (conditional, see below)
```

**OptionRow** (`TouchableOpacity activeOpacity 0.7`, role `radio`):

```
paddingVertical 10, minHeight 56                        (≥ 44 touch; whole row is the target)
top   View  row, alignItems 'center', columnGap 12
        Radio  22×22, borderRadius 11, borderWidth 1.5
               off: borderColor theme.textSecondary, transparent fill
               on : borderColor + backgroundColor theme.primary, Ionicons 'checkmark-sharp' 12 '#fff'
        Name   flex 1, fontSize 15, fontWeight on ? '700' : '600', color theme.text, wraps freely (no numberOfLines)
        Time   fontSize 14, fontWeight '700', color theme.text, fontVariant tabular-nums,
               flexShrink 0, maxFontSizeMultiplier 1.3          → "3:39 AM"  or  "—" (textSecondary) if not finite
meaning  Text  marginStart 34 (= 22 + 12), marginTop 2, fontSize 12, color theme.textSecondary, wraps (≤ 4 lines)
divider  height StyleSheet.hairlineWidth, backgroundColor theme.border, marginStart 34
```
- Line heights: EN `name 20 / meaning 17`; UR `name 28 / meaning 22` (Urdu clips otherwise). Never fix a row `height`.
- Selected state = filled radio + tick + 700 weight. **No tint behind the row, no side line.**
- `timeCol` caption is the one place that says "Sehri ends": it labels the whole time column (the plan's "trailing 'Sehri ends HH:MM'" without repeating the label four times). Each row's screen-reader label still reads "Sehri ends at …" in full.
- Time values: today's **Fajr under that rule**, computed on-device for the saved location, formatted with `PrayerTimesService.formatInstant` (12-hour, same as the rows). They are previews: they do **not** change when the user selects a different row, so the column is stable while choosing.
- On ordinary days Auto, One-seventh and Nearest latitude may show the same time. That is correct and intended; do not de-duplicate or annotate it.

**HintBox** (neutral, not a warning):
- Show iff all are true: today's fast under the **currently selected** rule is `> 19 h` (`Maghrib − Fajr`, both finite) **and** the Nearest-latitude fast is shorter than that (never recommend something that is not shorter).
- Style: `marginTop 12`, row, `alignItems 'flex-start'`, `columnGap 8`, `padding 12`, `borderRadius 10`, `backgroundColor ${theme.primary}12`, no border. Icon `information-circle-outline` 16, `theme.primary`, `marginTop 1`. Text: `flex 1`, 12 (`lineHeight` EN 17 / UR 22), `theme.textSecondary`.
- **Forbidden here:** `theme.warning`, `theme.error`, a triangle/alert icon, bold red/amber, a button inside the box. The 4th row is directly above; the box is text only.
- Appears/disappears with `LayoutAnimation.configureNext(ANIM)` (same as the screen's other toggles). Android live region: `accessibilityLiveRegion="polite"`.
- Hours: `Math.round(hours)`, Latin digits in both languages.

**Row meaning copy (decided):**
- Rows 1–3 each end with *"Only Fajr and Isha move, never Maghrib."* — so Maghrib/iftar is never moved by them, and by implication they cannot shorten a very long fast.
- Row 4 says plainly: *"Follows the nearest place with a normal day and night (45°), including its sunset. Iftar may be earlier than your local sunset."* (3 lines at 1×.) On normal days it equals Auto; on days with no local twilight signs, or no sunrise/sunset, **all six times** (including Maghrib) come from the 45° place at the same longitude.
- The hint states the same trade-off when it recommends row 4.

**Wireframes** (illustrative values — London, 21 June, *Middle of the night* selected, so the hint shows)

```
LIGHT  (screen = surface #FEFCF9, section = surfaceElevated #FFFFFF, hairline border, radius 20)
┌────────────────────────────────────────────────────────┐
│ HIGH-LATITUDE TIMES                                    │  11/700 textTertiary, ls .8
│ At your latitude twilight can last all night, so       │  13/19 textSecondary
│ scholars differ. Choose what your community follows.   │
│                                         Sehri ends     │  10/600 textSecondary
│ ( )  Auto                                   3:39 AM    │
│      The usual rule for your latitude. Only Fajr and   │
│      Isha move, never Maghrib.                         │
│ ───────────────────────────────────────────────────    │  hairline, starts under the name
│ (✓)  Middle of the night                    1:03 AM    │  filled radio, name 700
│      Fajr and Isha can't pass the middle of the night. │
│      Only Fajr and Isha move, never Maghrib.           │
│ ───────────────────────────────────────────────────    │
│ ( )  One-seventh of the night               3:39 AM    │
│      Isha after the first seventh of the night, Fajr   │
│      in the last. Only Fajr and Isha move, never       │
│      Maghrib.                                          │
│ ───────────────────────────────────────────────────    │
│ ( )  Nearest latitude (45°)                 2:30 AM    │
│      Follows the nearest place with a normal day and   │
│      night (45°), including its sunset. Iftar may be   │
│      earlier than your local sunset.                   │
│ ╭────────────────────────────────────────────────────╮ │  primary 12 % tint, radius 10
│ │ (i) These rules only move Fajr and Isha, so a fast │ │
│ │     today still runs about 20 hours. We suggest    │ │
│ │     Nearest latitude: about 18 hours, with iftar   │ │
│ │     following the 45° place, not your local sunset.│ │
│ ╰────────────────────────────────────────────────────╯ │
└────────────────────────────────────────────────────────┘

DARK   same layout. section = #1A1A1D, screen = #121214, text #F5F5F5, meanings #B8B8C0,
       off-ring #B8B8C0, on-radio #40916C with white tick, hint tint = #40916C @ 12 %, hairlines rgba(255,255,255,.07).

RTL (Urdu)  — mirrors fully: radio on the RIGHT, time on the LEFT, "ختمِ سحری" caption above the time column on the LEFT,
              dividers start from the right (marginStart), hint icon on the right.
┌────────────────────────────────────────────────────────┐
│                                    بلند عرض البلد کے اوقات │
│  آپ کے عرض البلد پر شفق ساری رات رہ سکتی ہے، اس لیے علما…  │
│ ختمِ سحری                                               │
│ 3:39 AM                                  خودکار   (  )  │
│        آپ کے عرض البلد کا معمول کا اصول۔ صرف فجر اور…       │
```

**Behaviour.**
1. Tap an unselected row → `Haptics.selectionAsync()`, radio fills immediately (optimistic), persist `highLatRule` (saving re-lays the azan window via the Phase 2 `syncSchedule()`), announce (section 4). **Instant apply: no Save button, no confirmation, no toast.**
2. Tap the already-selected row → nothing (no haptic).
3. Persist failure → revert the radio to the previous value and `Haptics.notificationAsync(Error)`. No dialog.
4. Stored rule not offered (e.g. legacy `twilight_angle`) → display as **Auto** selected.
5. The saved rule only takes effect while `|lat| > 48`. If the user travels to ≤ 48° the section and pill disappear and the rule is ignored but kept; returning restores it.
6. On returning to Prayer Times (focus) times, pill label and next-prayer panel reflect the new rule without a manual refresh.
7. Previews are recomputed on screen focus (so they roll over at midnight).

### B4. Cross-cutting states

| Concern | Spec |
|---|---|
| **Dark mode** | Theme tokens only; header literals unchanged. Radio off-ring `textSecondary` (≥ 4.5:1 on `#1A1A1D`), on-fill `primary #40916C` + white tick (3.6:1, as the tracker's check). |
| **Urdu / RTL** | `start`/`end` only; chevron flips; `letterSpacing: 0` on every new Urdu text (incl. section title and `timeCol`); explicit `lineHeight` ≈ 1.7–1.8× font size for Urdu; no `textAlign: 'left'/'right'`; times stay Latin digits with `AM/PM` like the rows; strings compose whole phrases with placeholders (`Times by {name} · {rule}`), never JS concatenation, so word order is the translator's. |
| **Large font** | Fonts scale (never `allowFontScaling={false}`). Caps: header authority text and `timeCol`/time ≤ 1.3×, caption ≤ 1.4× — micro-text must not out-grow the hero. Names, meanings, hint scale freely; rows grow (`minHeight`). Pill wraps to 2 lines; caption/pill wrap in the meta row. |
| **Very long authority name** | Plain line: 1 line, shrinks to 0.8, then tail-ellipsis. Pill: 2 lines, then tail-ellipsis; chevron never shrinks. Screen readers always get the full name. Design budget: display names ≤ 26 characters; layout must still hold at 60 characters (QA fixture: *"Spiritual Administration of Muslims of the Russian Federation"*, in en and ur, at 1.3× font). |
| **Polar day / night** | Engine already borrows the nearest valid day. No special UI, no banner. Header pill/line unchanged. In the picker a non-finite time renders `—` (+ "not available" in the screen-reader label); the hint requires both times finite. |
| **Loading** | Prayer Times: nothing new while loading (authority line appears with the date line when `times` exist). Settings: the section is absent until `loading` is false. No skeletons for either. |
| **No location** | Prayer Times: `ToolStateCard` as today, no authority line. Settings: section absent. |

---

## (c) String table

All keys go in `lib/locales/en.json` **and** `ur.json` (parity + placeholder parity enforced by `__tests__/locales.test.ts`). ⚑ = unsure, needs a native-speaker review. Urdu uses Latin digits for numbers/times, matching the existing prayer screens.

### C1. `prayer.authority.*`

| Key | English | Urdu |
|---|---|---|
| `prayer.authority.line` | Times by {name} | {name} کے مطابق اوقات |
| `prayer.authority.lineRule` | Times by {name} · {rule} | {name} کے مطابق اوقات · {rule} |
| `prayer.authority.a11y` | Prayer times by {name} | اوقاتِ نماز {name} کے مطابق |
| `prayer.authority.a11yRule` | Prayer times by {name}. High-latitude rule: {rule}. | اوقاتِ نماز {name} کے مطابق۔ بلند عرض البلد کا اصول: {rule}۔ |
| `prayer.authority.hint` | Opens settings to change the high-latitude rule. | بلند عرض البلد کا اصول بدلنے کے لیے سیٹنگز کھلتی ہیں۔ |

**Authority names.** Key = the `MethodKey` value from `lib/prayerEngine.ts` (`prayer.authority.<MethodKey>` = on-screen name, ≤ 26 chars; `prayer.authority.<MethodKey>.full` = proper full name, used **only** in accessibility labels). If Phase 2's `COUNTRY_PROFILES` introduces a country-specific authority key (e.g. a Diyanet-style key distinct from the method), it must add both strings in both languages the same way; a key without both strings hides the line.

| Key (`prayer.authority.…`) | English (screen) | English `.full` (a11y) | Urdu (screen) | Urdu `.full` (a11y) |
|---|---|---|---|---|
| `MuslimWorldLeague` | Muslim World League | Muslim World League | مسلم ورلڈ لیگ | رابطہ عالمِ اسلامی (مسلم ورلڈ لیگ) |
| `Egyptian` | Egyptian Survey Authority | Egyptian General Authority of Survey | مصری اتھارٹی برائے سروے ⚑ | مصری جنرل اتھارٹی برائے سروے ⚑ |
| `Karachi` | Islamic Sciences, Karachi | University of Islamic Sciences, Karachi | علومِ اسلامیہ، کراچی ⚑ | جامعہ علومِ اسلامیہ، کراچی ⚑ |
| `UmmAlQura` | Umm al-Qura, Makkah | Umm al-Qura University, Makkah | امّ القریٰ، مکہ مکرمہ | جامعہ امّ القریٰ، مکہ مکرمہ |
| `Dubai` | Dubai (UAE) | Dubai, United Arab Emirates | دبئی (یو اے ای) | دبئی، متحدہ عرب امارات |
| `Qatar` | Ministry of Awqaf, Qatar ⚑ | Ministry of Awqaf and Islamic Affairs, Qatar ⚑ | وزارتِ اوقاف، قطر ⚑ | وزارتِ اوقاف و اسلامی امور، قطر ⚑ |
| `Kuwait` | Ministry of Awqaf, Kuwait ⚑ | Ministry of Awqaf and Islamic Affairs, Kuwait ⚑ | وزارتِ اوقاف، کویت ⚑ | وزارتِ اوقاف و اسلامی امور، کویت ⚑ |
| `Singapore` | MUIS, Singapore | Majlis Ugama Islam Singapura | اسلامی کونسل، سنگاپور | اسلامی مذہبی کونسل، سنگاپور (MUIS) |
| `Turkey` | Diyanet, Türkiye | Presidency of Religious Affairs (Diyanet), Türkiye | دیانت، ترکیہ | ادارۂ امورِ مذہبی (دیانت)، ترکیہ ⚑ |
| `Tehran` | Univ. of Tehran | Institute of Geophysics, University of Tehran | جامعہ تہران | انسٹی ٹیوٹ آف جیو فزکس، جامعہ تہران |
| `NorthAmerica` | ISNA (North America) | Islamic Society of North America | اسلامک سوسائٹی، شمالی امریکہ | اسلامک سوسائٹی آف نارتھ امریکہ (ISNA) |
| `MoonsightingCommittee` (**reserve — add only when a profile first uses it; the engine does not today**) | Moonsighting Committee | Moonsighting Committee Worldwide | مون سائٹنگ کمیٹی | مون سائٹنگ کمیٹی ورلڈ وائیڈ |

Attribution caveats (owner/QA to confirm before release, not blocking layout): the `adhan` library defines these as *angle sets*, not as official per-country timetables. **Dubai** (no single named authority → shown as a place), **Qatar** and **Kuwait** (Awqaf ministries) and **Singapore** (the same MUIS angles are also applied across the Malaysia/Indonesia box in `REGIONS`, where JAKIM/Kemenag are the real authorities) are the least certain. Fallback if the owner won't attribute: use the country name only (`Qatar`, `Kuwait`) — the layout already copes.

### C2. `prayer.highLat.*` (rule ids exactly as `HighLatRule`: `auto`, `middle_of_night`, `seventh_of_night`, `nearest_latitude`; `twilight_angle` exists in the type but is **not offered**)

| Key | English | Urdu |
|---|---|---|
| `prayer.highLat.title` | High-latitude times | بلند عرض البلد کے اوقات |
| `prayer.highLat.why` | At your latitude twilight can last all night, so scholars differ. Choose what your community follows. | آپ کے عرض البلد پر شفق ساری رات رہ سکتی ہے، اس لیے علما میں اختلاف ہے۔ آپ کی کمیونٹی جس اصول پر عمل کرتی ہے وہی منتخب کریں۔ |
| `prayer.highLat.timeCol` | Sehri ends | ختمِ سحری ⚑ |
| `prayer.highLat.opt.auto.name` | Auto | خودکار |
| `prayer.highLat.opt.auto.short` | Auto | خودکار |
| `prayer.highLat.opt.auto.desc` | The usual rule for your latitude. Only Fajr and Isha move, never Maghrib. | آپ کے عرض البلد کا معمول کا اصول۔ صرف فجر اور عشاء بدلتی ہیں، مغرب کبھی نہیں۔ |
| `prayer.highLat.opt.middle_of_night.name` | Middle of the night | رات کا نصف |
| `prayer.highLat.opt.middle_of_night.short` | Middle of night | نصفِ شب |
| `prayer.highLat.opt.middle_of_night.desc` | Fajr and Isha can't pass the middle of the night. Only Fajr and Isha move, never Maghrib. | فجر اور عشاء رات کے نصف سے آگے نہیں جاتیں۔ صرف فجر اور عشاء بدلتی ہیں، مغرب کبھی نہیں۔ ⚑ |
| `prayer.highLat.opt.seventh_of_night.name` | One-seventh of the night | رات کا ساتواں حصہ |
| `prayer.highLat.opt.seventh_of_night.short` | One-seventh | ساتواں حصہ |
| `prayer.highLat.opt.seventh_of_night.desc` | Isha after the first seventh of the night, Fajr in the last. Only Fajr and Isha move, never Maghrib. | عشاء رات کے پہلے ساتویں حصے کے بعد، فجر آخری ساتویں حصے میں۔ صرف فجر اور عشاء بدلتی ہیں، مغرب کبھی نہیں۔ ⚑ |
| `prayer.highLat.opt.nearest_latitude.name` | Nearest latitude (45°) | قریب ترین عرض البلد (45°) |
| `prayer.highLat.opt.nearest_latitude.short` | Nearest latitude | قریب ترین عرض البلد |
| `prayer.highLat.opt.nearest_latitude.desc` | Follows the nearest place with a normal day and night (45°), including its sunset. Iftar may be earlier than your local sunset. | قریب ترین ایسے مقام کی پیروی، جہاں دن اور رات معمول کے ہوں (45°)، بشمول اس کے غروب کے۔ افطار آپ کے مقامی غروب سے پہلے ہو سکتا ہے۔ ⚑ |
| `prayer.highLat.hint` | These rules only move Fajr and Isha, so a fast today still runs about {hours} hours. We suggest Nearest latitude: about {nearest} hours, with iftar following the 45° place, not your local sunset. | یہ اصول صرف فجر اور عشاء کو بدلتے ہیں، اس لیے آج کا روزہ پھر بھی تقریباً {hours} گھنٹے کا رہتا ہے۔ ہم قریب ترین عرض البلد کی سفارش کرتے ہیں: تقریباً {nearest} گھنٹے، جس میں افطار مقامی غروب کے بجائے 45° والے مقام کے مطابق ہوگا۔ ⚑ |
| `prayer.highLat.a11yRow` | {name}. {desc} Sehri ends at {time} today. | {name}۔ {desc} آج ختمِ سحری {time} پر۔ |
| `prayer.highLat.a11yRowNoTime` | {name}. {desc} Sehri time is not available today. | {name}۔ {desc} آج سحری کا وقت دستیاب نہیں۔ |
| `prayer.highLat.a11yChanged` | {name} selected. Prayer times updated. | {name} منتخب کیا گیا۔ اوقاتِ نماز تازہ کر دیے گئے۔ |

Notes: `…short` is only used in the header pill. "Sehri ends" in the picker is today's **Fajr under that rule** — it is shown all year (also useful for voluntary fasts), so it is not Ramadan-gated.

### C3. `prayer.ramadan.*`

| Key | English | Urdu |
|---|---|---|
| `prayer.ramadan.sehriEnds` | Sehri ends | ختمِ سحری ⚑ |
| `prayer.ramadan.iftar` | Iftar | افطار |
| `prayer.ramadan.a11ySehri` | {name}, sehri ends at {time} | {name}، سحری {time} پر ختم ہوتی ہے |
| `prayer.ramadan.a11yIftar` | {name}, iftar at {time} | {name}، افطار {time} پر |

**Native-review list (⚑):** the three Awqaf/Egypt/Karachi institution names; `ختمِ سحری` (timetable idiom — alternative `سحری کا اختتام`); the three rule descriptions (esp. the "can't pass the middle of the night" and "ساتویں حصے" phrasing); the Nearest-latitude description and the hint (the 45° / "iftar follows that place" wording must be unambiguous in Urdu — a religious-validity sentence, do not machine-translate).

**Required test (Phase 2 / QA):** extend `__tests__/locales.test.ts` — for every `MethodKey` the engine can return (minus `MoonsightingCommittee` until used) and every offered rule id, assert the dynamic keys `prayer.authority.<key>`, `.full`, `prayer.highLat.opt.<id>.{name,short,desc}` exist and are non-empty in en and ur (the existing literal-`t('…')` scan cannot see dynamic keys).

---

## (d) Accessibility spec

| Element | Role | Label | State / hint | Notes |
|---|---|---|---|---|
| Plain authority line | `text` | `t('prayer.authority.a11y', { name: <full> })` | — | single node, read in header order after the date |
| Authority pill | `button` | `t('prayer.authority.a11yRule', { name: <full>, rule: <short> })` | `accessibilityHint = t('prayer.authority.hint')` | 44 pt box; chevron `importantForAccessibility="no-hide-descendants"` |
| Fajr / Maghrib row (Ramadan) | existing `accessible` node | `t('prayer.ramadan.a11ySehri'/'a11yIftar', { name, time })` + `, ` + `t('prayer.upNext')` when next | — | replaces the old `name, time` label for these two rows only; the visible caption Text is inside the accessible node so it is not read twice |
| Section title | `header` | title text | — | add `accessibilityRole="header"` to `Section`'s title Text (benefits every section; one line) |
| Option group | `radiogroup` | `t('prayer.highLat.title')` | — | |
| Option row | `radio` | `a11yRow` (or `a11yRowNoTime`) with `{ name, desc, time }` | `accessibilityState={{ selected: on, checked: on }}` | set both: RN iOS reads `selected`, TalkBack reads `checked` for radios. Radio circle and tick are decorative (`importantForAccessibility="no-hide-descendants"`); the visible `Time`/`timeCol` texts are inside the labelled node |
| `timeCol` caption | — | — | `importantForAccessibility="no"` | its meaning is already inside each row label |
| Hint box | `text` | the hint text | `accessibilityLiveRegion="polite"` (Android) | appears/disappears with selection |

- **Announce on change:** after a successful select, `AccessibilityInfo.announceForAccessibility(t('prayer.highLat.a11yChanged', { name: <rule name> }))`. Not announced on a no-op re-tap or a failed save.
- **Focus order (Settings section):** title → why → rows 1–4 → hint. No focus trap; no auto-focus move on select.
- **Targets:** pill 44 pt hit box; rows ≥ 56 pt; no row is shorter than 44 even at 1×.
- **Colour is never the only signal:** selection = fill + tick + weight + `selected/checked`.
- **Contrast (AA):** explanatory text `textSecondary` (light 5.3:1, dark 8.6:1); header line 62 % white matches the existing date line, pill text 85 % white.
- **Motion:** no new animations beyond the screen's existing `LayoutAnimation` for the hint.
- **Test IDs (for QA screenshots):** `authority-line`, `authority-pill`, `highlat-section`, `highlat-opt-<ruleId>`, `highlat-hint`, `ramadan-caption-fajr`, `ramadan-caption-maghrib`.

---

## (e) Interaction / state table

| # | Situation | Prayer Times header | Prayer rows | Settings picker |
|---|---|---|---|---|
| 1 | No saved location / permission denied / GPS unavailable | none (existing `ToolStateCard`) | none | section absent |
| 2 | First paint, `status === 'loading'` | skeleton panel only | skeleton cards | section absent until `loading` false |
| 3 | Ready, `|lat| ≤ 48`, not Ramadan | plain line | unchanged | absent |
| 4 | Ready, `|lat| ≤ 48`, Ramadan | plain line | Fajr "Sehri ends", Maghrib "Iftar" | absent |
| 5 | Ready, `|lat| > 48`, any month | pill (`Auto` unless chosen) | unchanged (+ captions in Ramadan) | visible, 4 rows |
| 6 | Tap pill | navigate to settings, `focus=highlat`, scrolls to section once | — | section in view |
| 7 | Select a different row | — | — | haptic, radio fills, persist, announce, hint re-evaluates (animated), azan window re-laid |
| 8 | Re-tap selected row | — | — | nothing |
| 9 | Save fails | — | — | revert radio, error haptic, no dialog |
| 10 | Back to Prayer Times | pill label + times already updated (no pull-to-refresh) | updated times | — |
| 11 | Selected rule's fast > 19 h and Nearest is shorter | — | — | hint visible |
| 12 | Selected = Nearest latitude (fast ≤ 19 h) | pill reads "Nearest latitude" | Maghrib may differ from local sunset (no extra marker; see open Q3) | hint hidden |
| 13 | Polar day/night (engine borrows nearest valid day) | unchanged | unchanged | non-finite preview → `—`; hint hidden if Fajr or Maghrib not finite |
| 14 | Location moves from > 48° to ≤ 48° (pull-to-refresh/travel) | pill → plain line | — | section vanishes; stored rule kept, ignored |
| 15 | Authority string missing in the active locale | line hidden | — | — |
| 16 | Hijri month 9 → 10 at midnight | captions drop on the next day | — | — |
| 17 | Urdu RTL | mirrored, chevron flipped | mirrored, caption/pill wrap | mirrored |
| 18 | Font scale ≥ 1.3 | pill 2 lines, capped | meta row wraps, card grows | rows grow, nothing clipped |
| 19 | Very long authority name (60 chars) | plain: 1 line shrink + ellipsis; pill: 2 lines + ellipsis | — | — |
| 20 | Dark mode | tokens only | tokens only | tokens only |
| 21 | Alerts switched off (`prefs.enabled === false`) | unchanged | unchanged | section still visible |

---

## (f) The developer must NOT add

- **No new cards, panels, banners, footers, tooltips, coach marks, "learn more" links, bottom sheets, modals or screens.** The picker is a `Section` on the existing screen; the authority element is one line/pill.
- **No calculation-method, Asr, offset, margin or "sehri margin" UI**, no list of methods, no "Follow Makkah", no twilight-angle row (`twilight_angle` stays out of the picker).
- **No coloured side line / edge stripe / one-sided border / thin bar view** on rows, caption, hint, or pill. Dots, tint, weight, icon only. (`__tests__/noSideLines.test.ts` will fail the build.)
- **No warning styling** for a long fast: no `theme.warning` / `theme.error`, no alert triangle, no red/amber text, no banner. No "Use Nearest latitude" button inside the hint.
- **No captions** outside Hijri month 9, on any row other than Fajr and Maghrib, no Taraweeh/Isha caption, no "Day N of Ramadan", no countdown to iftar/sehri, no icon/chip for the caption (the pill style is reserved for "Up next").
- **No second line of authority text** on Prayer Times, no pill *and* plain line together, no authority line while not `ready`, no raw key ever shown.
- **No skeleton/placeholder for the picker**, no empty state, no "location needed" message in Settings.
- **No Save/Apply/Confirm**, no toast/snackbar, no per-row spinner. Selection applies instantly.
- **No re-ordering or de-duplicating rows** when times coincide; no "Recommended" badge or "Default" tag on any row (the only recommendation is the conditional hint).
- **No new colours or hex values** beyond what the screens already hard-code (white-alpha header text, `#fff` tick). No `left`/`right`/`marginLeft`/`paddingRight`/`textAlign:'left'|'right'` — logical props only. No `letterSpacing` on Urdu. No `allowFontScaling={false}`. No fixed `height` on any row. No touch target under 44 pt; no `hitSlop` trick for the pill (the 44 pt box is real).
- **No change** to the `salah-settings` header title, to existing sections' copy, to the date line, or to `NextPrayerPanel`. No analytics events.
- **Don't expose Aqrab/Maghrib behaviour as extra UI** (e.g. a "Maghrib moved" badge) — the row 4 copy and the pill are the only disclosures until the owner decides open question 3.

---

## 7. Deviations from the plan, and open questions

**Deviations (deliberate, small):**
1. The "Sehri ends" label is **one caption over the time column**, not repeated four times (same information, less clutter).
2. Times use the app's 12-hour format (`formatInstant`), not literal `HH:MM`, so the picker matches the rows.
3. Meaning/caption text uses `textSecondary` (not the screens' `textTertiary`) and the radio ring uses `textSecondary`, for contrast.
4. `Section`'s title gets `accessibilityRole="header"`.
5. The pill's rule label is a dedicated short string (`…short`), so "Times by X · rule" fits two lines at 1.3×.
6. Row 4's meaning follows the coordinator's updated definition of *Nearest latitude* (true Aqrab al-Bilad). Rows 1–3 say Maghrib is never moved; Row 4 says its sunset can be.

**Open questions (owner):**
1. **Scholar sign-off is required before release for *Nearest latitude (45°)*.** On days with no local twilight signs, or no sunrise/sunset, it moves *all six* times, so iftar can come before local sunset (London midsummer ≈ 50 min earlier). If sign-off is withheld, ship the picker with rows 1–3 and drop row 4 **and** the hint; nothing else in this spec depends on either.
2. Native-speaker review of every ⚑ Urdu string (list above), especially the row 4 description and the hint.
3. Because row 4 can move iftar earlier, should the picker show **Iftar** next to Sehri on that row, or should Prayer Times mark a moved Maghrib? Default in this spec: **neither** (copy + pill only), to honour "no new UI". Recommendation: if sign-off is granted, add a second trailing line `Iftar 8:42 PM` on row 4 only.
4. Authority attributions for Dubai, Qatar, Kuwait, Singapore (MUIS shown for Malaysia/Indonesia too), Tehran: confirm or fall back to country names.
5. The `salah-settings` header reads **"Tracker Settings"** (hard-coded English) while the entry button's accessible name is "Azan & reminders". This spec leaves the header alone. Aligning it (`t('prayer.notifSettings')`) is a one-line change if you want it.
6. The rest of `salah-settings` is English-only. Urdu users will see an Urdu section among English ones until that screen is localised (out of scope here).
