# QA report — Sehri/Iftar global-correctness pack (GC-1 … GC-4)

| | |
|---|---|
| Branch / tree | `feat/sehri-iftar-global-correctness`, all work uncommitted in the working tree (base: `main` @ `bfae82d`) |
| QA date | 2026-12-26 (machine zone Asia/Karachi) |
| Author | Independent QA (Phase 3). I read the code and re-ran every claim myself; I did not fix app code. |
| Spec | `docs/design/sehri-iftar-gc.md` |

## 1. Verdict: **SHIP** (code-ready)

> **Update 2026-12-28 (at HEAD `7b9557f`, merge QA):** the two code-level blockers below are **RESOLVED**.
> **QA-01** — the 5 cities (Banda Aceh, Hebron, Erbil, Kirkuk, Mekelle) are now declared in `INTENTIONAL_DIFFERENCES`; the main-parity grid passes with no undeclared moves.
> **QA-02** — GC-3 is wired in: every UI `formatInstant()` call now receives the location zone (`prayer.tsx`, `NextPrayerPanel.tsx`), and the pinning test is a normal passing test, not `test.failing`.
> Gates re-run at HEAD: **36 suites / 1587 tests green, `tsc --noEmit` 0 errors, clean merge into `main`.**
> The two items that remain (**QA-05** authority-name accuracy, and scholar sign-off for the nearest-latitude / Aqrab al-Bilad option) are **owner/content decisions, not code defects** — they do not block the code merge. The original analysis below is preserved as written at the time.

The calculation core is correct and well protected. What blocks a clean ship is not a wrong prayer time on a main city. It is an untrue claim in the developers' tests, one half-wired feature, and two owner decisions.

**What I could prove**
- All 8 golden cities match an independent reference to **0 minutes** (Fajr and Maghrib, with and without the country row, also under another device zone).
- Against pristine `main` over 221 cities × 12 dates, **nothing at |lat| ≤ 48° and nothing north of 48° changes** when no country is known. South of −48° only Fajr/Isha change, exactly the declared auto→one-seventh change.
- Every gate is green: tsc, 35 jest suites / 1533 tests, Android export, `verify:bundle`, lockfile untouched.
- The failing sets in 3 non-Karachi device zones are identical to `main`'s. The branch adds no zone-dependent failure.

**What must be fixed or decided before it ships** (details in §4)
1. **QA-01 (major).** The country table moves **5 main cities that the developers did not declare**: Banda Aceh, Hebron, Erbil, Kirkuk, Mekelle. Asr moves by up to −60 min and Isha by up to −49 min. The test that claims "the country table never silently moves a main city" is true only because of a 7-entry allow-list that is missing these 5. The changes are probably improvements, but nobody has declared or approved them.
2. **QA-02 (major, latent).** GC-3 (timezone-aware display) is not wired into the UI. Every on-screen `formatInstant()` call omits the zone. It is inert for GPS users, but for a saved place in another zone the header says one time and the rows say another. I added a `test.failing` that pins this.
3. **QA-05 (major, owner decision).** The "Times by …" header names authorities (MUIS, Egyptian Survey Authority, Umm al-Qura) whose actual timetables the engine only approximates for many countries. This is the spec's open question 4.
4. The nearest-latitude (Aqrab al-Bilad) option needs scholar sign-off. It explicitly waives the iftar-safety invariant, and the copy says so honestly.

Everything else is minor or a nit.

## 2. What I changed in the repo

Only `__tests__/` and `docs/qa/`. No existing assertion or tolerance was touched. The developers' only edit to an existing test file (`__tests__/locales.test.ts`) is additive. I diffed it.

| File | Purpose |
|---|---|
| `__tests__/sehriIftarByLocation.test.ts` | Golden test (173 tests): Aladhan reference, ±2 min, 8 cities; the owner's pasted worldwide-invariants suite; GC-1 high-latitude checks |
| `__tests__/qaGlobalCorrectness.test.ts` | 37 tests: end-to-end `NotificationService.syncSchedule` re-lay, preview purity, location leakage, NaN-free strings, GC-3 across zones, UI wiring tripwires, `test.failing` for QA-02 |
| `__tests__/qaMainParity.test.ts` | 227 tests: pins branch vs `main` for 221 cities × 12 dates × 6 times |
| `__tests__/fixtures/mainBaselineGrid.json`, `qaCities.json` | Hash fixtures generated from the pristine `main` engine. The hash is TZ-independent: I regenerated it under 3 zones and the SHA-1 was identical. |
| `docs/qa/evidence/*` | The scripts I used. They reference `/dev/shm/qa-*` build dirs that I deleted, so they are provenance, not a turnkey harness. |

## 3. Check table

Legend: PASS = ran and passed. FAIL = ran and found a defect. NOT RUN = could not run.

### 3.1 Task 1 — golden test (reference: Aladhan API, queried 2026-12-26 for 08-02-2027)

| # | Check | Result | Evidence |
|---|---|---|---|
| 1.1 | 8 cities, Fajr and Maghrib, region-only settings, ±2 min | **PASS** | All 16 deltas = 0 min |
| 1.2 | Same, with the country row applied | **PASS** | All 16 deltas = 0 min |
| 1.3 | Same, as rendered by `PrayerTimesService.computeFor` (the real pipeline, zone-aware) | **PASS** | Green in UTC, Asia/Karachi, America/Los_Angeles, Pacific/Auckland, Pacific/Kiritimati |
| 1.4 | Authority/method per city equals the reference method (Pakistan = Karachi/Hanafi) | **PASS** | |
| 1.5 | Display string equals `Intl.DateTimeFormat` for the zone | **PASS** | |
| 1.6 | Owner's pasted worldwide invariants | **PASS** | |
| 1.7 | GC-1 Tromsø/Reykjavik/Anchorage: every offered rule gives finite times; the three adhan rules never move Maghrib, weekly across 2027; Nearest latitude fast is under 19 h and over 14 h while Auto is over 19 h | **PASS** | |
| 1.8 | Picker hidden at |lat| ≤ 48 (`isHighLatitude`), and a source tripwire against `Math.abs(..) > 48` | **PASS** | |

**Golden table.** All times are 8 Feb 2027, local. Engine = `computeDay` formatted in the city's zone. Reference = Aladhan. Delta in minutes, engine minus reference.

| City | Aladhan method | Engine method / Asr | Fajr ref → engine (Δ) | Maghrib ref → engine (Δ) |
|---|---|---|---|---|
| Lahore | 1 (Karachi) | Karachi / Hanafi | 05:28 → 05:28 (**0**) | 17:43 → 17:43 (**0**) |
| Karachi | 1 | Karachi / Hanafi | 05:53 → 05:53 (**0**) | 18:22 → 18:22 (**0**) |
| Islamabad | 1 | Karachi / Hanafi | 05:35 → 05:35 (**0**) | 17:45 → 17:45 (**0**) |
| Multan | 1 | Karachi / Hanafi | 05:39 → 05:39 (**0**) | 17:56 → 17:56 (**0**) |
| Peshawar | 1 | Karachi / Hanafi | 05:41 → 05:41 (**0**) | 17:51 → 17:51 (**0**) |
| London | 3 (MWL) | MWL / standard | 05:34 → 05:34 (**0**) | 17:02 → 17:02 (**0**) |
| Dubai | 16 | Dubai / standard | 05:40 → 05:40 (**0**) | 18:11 → 18:11 (**0**) |
| New York | 2 (ISNA) | NorthAmerica / standard | 05:42 → 05:42 (**0**) | 17:22 → 17:22 (**0**) |

`KNOWN_GAPS` is empty. No city needed an exemption.

**Caveats you should not skip:**
- The reference is **Aladhan**, an independent implementation of the same angle sets. It is not an official mosque or ministry timetable. A 0-minute match proves the implementation, not a local timetable's fixed offsets or rounding.
- The golden compares only **Fajr and Maghrib**. Asr (Hanafi vs standard) and Isha are not in it. The mutation for a wrong Pakistan method (§9) is caught by the authority/method assertion, not by the ±2 min times. Isha shifts only 5 min between Karachi and MWL, Fajr 0 min.
- The pasted Multan longitude (71.5249) equals Peshawar's. The real value is about 71.47. I kept it as pasted. It makes no difference to the result.
- The owner's pasted "placeholder" reference values turned out to be **identical** to what Aladhan returns on 2026-12-26, so nothing needed replacing.

### 3.2 Task 2 — regression vs pristine `main` (221 cities × 12 dates = 15,912 city-date cells; `git archive main` copy, since deleted)

| # | Check | Result | Evidence |
|---|---|---|---|
| 2.1 | NaN cells, `main` / branch | **PASS** | 0 / 0 |
| 2.2 | No country, |lat| ≤ 48 north: all six times vs `main` | **PASS** | 0 diffs of 11,520 cells |
| 2.3 | No country, |lat| ≤ 48 south | **PASS** | 0 diffs of 1,944 |
| 2.4 | No country, north of 48° | **PASS** | 0 diffs of 1,944 |
| 2.5 | No country, south of −48°: declared auto→one-seventh change only | **PASS** (as declared) | 60 city-days changed (117 cells), all Fajr/Isha only. Example: Ushuaia, 15 Jan, Fajr 04:41Z → 07:19Z. The affected places are Ushuaia, Punta Arenas, Stanley, Río Gallegos and the 60°S/75°S probes. Sunrise, Dhuhr, Asr and Maghrib are untouched. |
| 2.6 | With the correct country, |lat| ≤ 48: cities that move | **FAIL (QA-01)** | 144 of 2,244 city-days move. 84 are the 7 declared cities × 12 dates. **60 are 5 undeclared cities × 12 dates.** |
| 2.7 | With the correct country, north of 48° | **PASS** | 0 diffs |

Declared moves (the developers' `INTENTIONAL_DIFFERENCES`, all reproduced):

| City | Change vs `main` |
|---|---|
| Basra, Najaf, Aqaba | UmmAlQura → Egyptian: Fajr −6/−7, Isha −40/−41 |
| Mosul | Turkey → Egyptian: Maghrib −7, Sunrise +7, Fajr −11 |
| Tamanrasset, Dakhla | Egyptian → MWL: Fajr +8 |
| Ghadames | MWL → Egyptian: Fajr −9 |

**Undeclared moves (QA-01):**

| City | Change vs `main` |
|---|---|
| Banda Aceh (ID) | Karachi/Hanafi → Singapore/standard: Fajr −9, **Asr −60** |
| Hebron (PS) | UmmAlQura → Egyptian: Fajr −6, Isha −40 |
| Erbil (IQ) | MWL → Egyptian: Fajr −12, Isha +4 |
| Kirkuk (IQ) | MWL → Egyptian: Fajr −11, Isha +4 |
| Mekelle (ET) | UmmAlQura → Egyptian: Fajr −5, Isha −49 |

These are now pinned in `qaMainParity.test.ts` (`COUNTRY_ROW_MOVES`, with `declared:false`). The test goes red if anything else moves, or if the developers declare these.

### 3.3 Task 4 — device-zone matrix (full jest; `main` = pristine archive)

| Zone | `main` | Branch (final tree, incl. my files) | Failing tests |
|---|---|---|---|
| Asia/Karachi (default) | 583/583 | **1533/1533** | none |
| UTC | 582/583 | 1532/1533 | `prayerSchedule` "buildSchedule — never schedules the past skips prayers already gone today" |
| America/Los_Angeles | 578/583 | 1528/1533 | the same `prayerSchedule` test; `prayerSchedule` "preferences Friday Dhuhr is titled Jumu'ah"; `prayerEngine` "nextPrayerAfter before Fajr → today's Fajr", "between Dhuhr and Asr → Asr", "sunrise is never reported as the next prayer" |
| Pacific/Auckland | 581/583 | 1531/1533 | the same `prayerSchedule` test; `prayerEngine` "nextPrayerAfter after Isha → tomorrow's Fajr (a real future instant)" |

**The failing sets on `main` and on the branch are identical in every zone.** The branch adds **zero** zone-dependent failures, and my three new files pass in all four zones.

Finding (**QA-09**, pre-existing, minor): 1 (UTC), 5 (Los Angeles) and 2 (Auckland) existing tests on `main` assume Karachi. CI would be red outside PKT unless `TZ` is pinned.

### 3.4 Task 6 — gates

| # | Check | Result | Evidence |
|---|---|---|---|
| 6.1 | `npx tsc --noEmit` | **PASS** | 0 errors, with my test files included |
| 6.2 | Full jest, default TZ | **PASS** | 35 suites, 1533 tests, 0 failed (1096 before my files) |
| 6.3 | `expo export --platform android` + `npm run verify:bundle -- /dev/shm/qa-android` | **PASS** | "all 36 screens under app/ are in the bundle (6.8 MB)"; Hermes bytecode 7.14 MB |
| 6.4 | `expo export --platform web` (used for the visual QA) | **PASS** | |
| 6.5 | `npm ci --dry-run --offline` | **PASS** | Completes; the lockfile is in sync |
| 6.6 | `package.json` / `package-lock.json` unchanged | **PASS** | `git diff` = 0 lines |
| 6.7 | Secrets scan (`AIza`, `AQ.`, `sk-`, `ghp_`, `AKIA`, private-key headers, `key=…` patterns) over the tracked diff and untracked files | **PASS** | Hits only in `.env.example` (pre-existing local edit, which I left alone). Zero hits in any other changed or untracked file. |
| 6.8 | `.env` tracked? | **PASS** | Ignored (`.gitignore:10`), not tracked |
| 6.9 | Import cycles in `lib/` (static) | **PASS** | One cycle, `notificationService ↔ prayerBackgroundTask`. It is identical on `main`, so it is not new. |
| 6.10 | `noSideLines` guard | **PASS** | Part of 6.2; no coloured edge stripe anywhere in the new UI |

Note on 6.3: `expo export` logs `env: export EXPO_PUBLIC_GEMINI_API_KEY`. Any `EXPO_PUBLIC_*` value is inlined into the shipped bundle. The web export did contain it. My grep of the Android Hermes bytecode found none, but compiled strings may be stored encoded, so I did not verify that. This is existing project design, not caused by this branch. If the Gemini key is meant to stay secret it should live behind a server. I deleted both export directories.

### 3.5 Task 7 — notification re-lay (end to end through `NotificationService.syncSchedule`, expo modules mocked)

| # | Check | Result |
|---|---|---|
| 7.1 | Changing the high-latitude rule re-schedules **only the fajr and isha ids**, and fire times equal the engine's | **PASS** |
| 7.2 | Nearest latitude also moves the maghrib ids, as expected | **PASS** |
| 7.3 | Re-saving the same rule makes zero schedule and cancel calls and `changed:false` | **PASS** |
| 7.4 | Background-task path with an empty in-memory cache still reads the **stored** rule | **PASS** |
| 7.5 | Rule ignored at |lat| ≤ 48 | **PASS** |
| 7.6 | Two rapid saves serialise (`runExclusive`) and the final state matches the last save | **PASS** |
| 7.7 | Preview (`computeFor` with a prefs override) never writes the store or storage | **PASS** |

The developers' own re-lay test (`highLatitude.test.ts` 536–591) drives only `computeRange` + `buildSchedule` + `diffSchedule` with an explicit rule. It never goes through stored prefs, `getUpcomingDays` or `syncSchedule`. It is partly tautological for the wiring; mine covers that gap.

### 3.6 Task 3 — adversarial review (read-only)

| # | Check | Result |
|---|---|---|
| 3.1 | `auto` is hemisphere-symmetric at |lat| > 48; exactly 48° hides the picker | **PASS** |
| 3.2 | The three adhan rules never move Maghrib (brute force, §3.7) | **PASS** |
| 3.3 | `nearest_latitude` finite and ordered; fast under 19 h | **PASS** — 51,100 cases, 0 failures |
| 3.4 | No `left`/`right`, hex colours, `hitSlop` or `allowFontScaling` in the new UI | **PASS** (only spec-sanctioned `rgba(255,255,255,…)` and a `#fff` tick) |
| 3.5 | en + ur string parity, `{placeholders}` match, no raw keys possible (`tryT` guard) | **PASS** |
| 3.6 | 44 pt touch targets | **PASS** (measured in the DOM, §6) |
| 3.7 | Preview does not write the stored rule | **PASS** |
| 3.8 | Saved country/tz does not leak to a different place (>1 km) | **PASS** |
| 3.9 | Country carried only to the same place | **PASS** |
| 3.10 | GC-3 wired in the UI | **FAIL (QA-02)** |
| 3.11 | Existing installs get a country | **FAIL (QA-04)** |
| 3.12 | Extra `adhan` consumers in `app/`, `components/`, `functions/` | **PASS** — none |

### 3.7 Brute-force invariant for `nearest_latitude`

Script: `docs/qa/evidence/brute.js`. Setup: 28 latitudes (±48.5 … ±80, both hemispheres) × 5 longitudes × 365 days = **51,100** place-days.
- Non-finite times: **0**.
- Unordered day (the six times not strictly increasing): **0**.
- Fast ≥ 19 h: **0**.
- On days with usable local twilight, Nearest = Auto: **0 mismatches of 30,804**.
- The largest "iftar earlier than the local sunset" value is **288 min** (80°S, 16 Oct, polar). That is the declared price of the rule, and it is disclosed in the picker copy.

## 4. Defects

Severity: **major** = fix or decide before ship. **minor** = fix soon. **nit** = optional.

### QA-01 — major — the country table moves 5 main cities that are not in `INTENTIONAL_DIFFERENCES`
- **Where:** `lib/prayerProfiles.ts` rows ID (129), PS (154), IQ (174), ET (157). The claim lives in `__tests__/prayerProfiles.test.ts:321` (`INTENTIONAL_DIFFERENCES`, 7 entries) and the test "the country table never silently moves a main city (REGIONS parity)".
- **Repro:** `npx jest __tests__/qaMainParity.test.ts -t "QA-01"` (green, because it asserts the current gap), or compare `resolveSettings({lat:36.1901,lng:44.0092})` (Erbil, MWL/standard) with `resolveSettings(sameCoords, undefined, 'IQ')` (Egyptian/standard).
- **Impact:** see §3.2. Banda Aceh's Asr moves **60 minutes**. Mekelle's Isha moves 49 and Hebron's 40. The changes are probably corrections: the old Karachi/Hanafi box wrongly covered Aceh, and the Arabian-Peninsula box wrongly covered Mekelle. But they are undeclared, and the sentence the developers wrote is false.
- **Fix:** list all 12 in `INTENTIONAL_DIFFERENCES` with a reason, or tighten the REGIONS boxes. Owner sign-off on the Iraqi Kurdistan choice (Egyptian vs the Iraqi endowment). Then update `COUNTRY_ROW_MOVES` in `qaMainParity.test.ts`.

### QA-02 — major (latent) — `formatInstant` never receives the location's zone
- **Where:** `app/tools/prayer.tsx:203`, `components/prayer/NextPrayerPanel.tsx:27`, `app/(tabs)/index.tsx:519,535`, `app/tools/salah-settings.tsx:856`.
- **Mechanism:** `computeFor` and `toData` decide the civil day, and the `Fajr…` strings, in the saved zone. `usePrayerTimes().tz` is exposed with the comment "pass it to formatInstant". No UI call does.
- **Impact:** zero for GPS users (saved zone = device zone). For a saved place in another zone, the header/rows and the panel format in the device zone while the day is computed in the other.
- **Repro:** `__tests__/qaGlobalCorrectness.test.ts`:
  - `test.failing` "every UI formatInstant() call passes tz" (red once fixed).
  - "header vs row strings disagree when saved tz ≠ device zone".
  - Convert the `test.failing` to a normal `test` once the callers are fixed.
- **Fix:** thread `tz` from `usePrayerTimes()` into those 5 call sites.

### QA-05 — major (owner decision; spec open Q4) — authority attribution is stronger than the calculation
The header says:
- "Times by MUIS, Singapore" for **Indonesia** and **Malaysia**.
- "Egyptian Survey Authority" for Nigeria, Kenya, Iraq, Jordan, Palestine, Libya and Ethiopia.
- "Umm al-Qura, Makkah" for Oman, Bahrain and Yemen.
- "Dubai (UAE)" for Abu Dhabi.

The engine reproduces the angle set, not the country's own published timetable. I could not compare against JAKIM, Kemenag, DIYANET etc. (see §8). Decide whether to say "Method: …" instead of "Times by …". The Urdu strings are also flagged ⚑ for a native review.

### QA-04 — minor (design) — existing installs never get a country
`lib/usePrayerTimes.ts:224` — `if (!saved.name) fillName(c)`; the same-place branch never resolves the country. Country profiles, and the 12 corrections in QA-01, reach only new installs or a new location. Two people in Erbil can see different Fajr times. Golden cities are unaffected (their region and country rows agree).
Fix: also resolve the country when `saved.country === undefined`.

### QA-06 — minor (**pre-existing**, not a regression) — polar-night days are non-monotonic under Auto / Middle / One-seventh
- **Where:** `lib/prayerEngine.ts:295–296` — an unordered rule result falls back to `auto`, which is itself unordered.
- **Repro:** `docs/qa/evidence/unordered.js`. Tromsø: **67 of 365 days** in 2027, about 16 Nov – 21 Jan (31 days with Asr ≥ Maghrib, 36 with Dhuhr ≥ Asr). Example, 15 Dec 2027 (Auto, shown in Oslo time): Dhuhr 11:32, **Asr 10:47**, Maghrib 12:09. `main` has the same 67 days. Hammerfest 75, Longyearbyen 124, Murmansk 47. Reykjavik, Oslo, Fairbanks and Ushuaia: 0.
- **Why it matters:** Nearest latitude fixes all of these (0 unordered). The picker's hint appears only when the fast is over 19 h, so a polar-night user gets no pointer to it.
- **Fix, if you want one:** in the picker, show the hint whenever the day is unordered, or make `auto` fall back to the 45° place when unordered.

### QA-03 — minor (trap) — `computeFor(date)` reads `date` as an instant when a tz is given
`lib/prayerTimes.ts:325` (`civilDateIn(tz, date)`). A device-midnight `Date` (for example `new Date(2027,1,8)`) can resolve to the previous or next civil day in the location zone. All app callers pass "now", so it is latent. I hit this myself while writing tests (my first Auckland failure). `qaGlobalCorrectness.test.ts` has a trap test that documents it. Fix the docs or the parameter name.

### QA-07 — minor — the day-rollover timer uses device midnight
`lib/usePrayerTimes.ts:279–289` (`setHours(24,0,2,0)`). It matters only when saved zone ≠ device zone. It is also the reason QA-02 is more visible then.

### QA-08 — minor — spec deviation in the authority pill
The pill appends the rule (`· Middle of night`, `· One-seventh`) only when the saved rule is not Auto. With Auto it shows just `Times by Muslim World League ›`. The spec says `· Auto`. This is arguably better (less clutter); confirm it is intended.

### QA-09 — minor (**pre-existing**) — existing tests assume the Karachi zone
On `main`, 1 test fails under UTC, 5 under America/Los_Angeles and 2 under Pacific/Auckland (6 distinct tests; names in §3.3). The branch neither fixes nor adds to them. Anyone running `npx jest` outside PKT sees red.

### QA-10 — nit — the pill's hit box overlaps the next sibling
`components/prayer/PrayerHeader.tsx:202` — `marginTop: -4, marginBottom: -8` on a `minHeight: 44` hit target. The negative margins overlap neighbours' hit areas by about 8 pt. The pill adds about 16 css px of header height compared with the plain line.

### QA-11 — nit — Ramadan captions follow the calculated Hijri month
`app/tools/prayer.tsx:111` — gate `hijriDate.monthNumber === 9`. That month is 8 Feb – 8 Mar 2027, matching Aladhan. Where Ramadan is moon-sighted (for example Pakistan), the first day may be a day later, so "Sehri ends"/"Iftar" can show a day early. The times themselves are unaffected.

### QA-12 — nit — Urdu rows with a Ramadan caption are about 4 px taller
(about 12 px with the "Up next" pill). The spec claims no height jump; this is true in LTR only.

### QA-13 — pre-existing, informational
- `Intl` `hourCycle:'h23'` is relied on in `lib/prayerZone.ts`. If a runtime ignored it, PM could read as AM. I cannot verify Hermes (§8).
- `resolveParts` builds a new `Intl.DateTimeFormat` per format call. Fine, but easy to cache.
- Mosul now gets the Egyptian Maghrib, 7 min earlier than the old Diyanet offset (declared).

## 5. Test-suite quality findings

| Finding | Detail |
|---|---|
| Mutation survived | The Ramadan gate `=== 9` → `>= 9` (M6) survived the developers' whole suite. I added source tripwires to `qaGlobalCorrectness.test.ts`; the same mutant is now killed (M6b). |
| Re-lay test partly tautological | See §3.5. Mine covers the wiring. |
| "Never silently moves" claim false | QA-01. |
| `salahStreak.test.ts` fails in my scratch copies | An artefact of my copy excluding `functions/` (it reads that tree). It is not a repo defect, and it passes in the real tree. |

## 6. Task 5 — visual QA (web export + headless Chrome, 390 × 844 @2×; scenarios injected via faked location/Date/localStorage)

`puppeteer-core` is **not** present anywhere on this machine (the brief said a copy existed). I wrote a minimal CDP client over the repo's existing `ws` module (`docs/qa/evidence/shots.js`). Nothing was installed. RTL was simulated with `html dir=rtl` because React Native Web reports `I18nManager.isRTL = false` — see §8. No console errors, NaN or raw i18n keys in any screenshot.

Screenshots are in `/tmp/claude-1000/s/675968089878/scratchpad/qa-shots/` (and contact-sheet crops in `/tmp/claude-1000/s/675968089878/scratchpad/qa-crops/`). The scratchpad is session-scoped; copy anything you want to keep.

| Screenshot | One-line judgement |
|---|---|
| `00-smoke-karachi-light.png` | Harness smoke test: the Karachi screen renders. |
| `P-khi-light.png`, `P-khi-dark.png`, `P-khi-urdu.png` | Karachi: plain `Times by Islamic Sciences, Karachi` line (173×12), no pill, no clutter. Dark and Urdu fine. |
| `P-lon-light.png`, `P-lon-dark.png`, `P-lon-urdu.png` | London: pill 201×44 (44 pt ✔) reading `Times by Muslim World League ›`. Dark and Urdu fine. |
| `P-lon-light-rule-seventh.png` | Saved One-seventh: pill 277 wide adds `· One-seventh`. OK. |
| `P-tro-light.png`, `P-tro-dark.png`, `P-tro-urdu.png` | Tromsø: same pill pattern, correct in all three. |
| `P-tro-light-rule-middle.png`, `P-tro-urdu-rule-nearest.png` | Rule text appended (289×44 for "Middle of night"); Urdu mirrors. |
| `R-khi-0200-fajr-next.png`, `R-khi-0200-urdu.png` | Ramadan: "Sehri ends" under Fajr, "Iftar" under Maghrib. Caption and "Up next" pill share a line. Urdu rows are about 4 px taller (QA-12). |
| `R-khi-1200-no-pill.png` | Karachi, 3 Ramadan, midday: plain authority line (no pill, no chevron), "Sehri ends" on Fajr (past, dimmed), "Iftar" on Maghrib, "Up next" on Dhuhr. Clean. |
| `R-khi-1630-maghrib-next.png`, `R-khi-1630-dark.png`, `R-khi-1630-urdu.png` | Asr is next here (Karachi uses a Hanafi Asr of 4:47 PM), so these do not show "Maghrib next". My first attempt was wrong; see the next row. |
| `R-khi-1730-maghrib-next.png`, `…-dark.png`, `…-urdu.png` | The correct "Maghrib is next" case: Iftar caption plus pill on one line in light, dark and Urdu. |
| `R-lon-1200-pill.png` | London Ramadan (Hijri 3 Ramadan): both captions and the pill together. Fine. |
| `R-tro-1200-pill.png` | Tromsø, 3 Ramadan: pill `Times by Muslim World League ›`, captions on Fajr/Maghrib, "Up next" under Asr. Fine. |
| `R-control-khi-shaban-1630.png` | Control (Sha'ban, 5 Feb): **no** captions. The gate works. |
| `S-tro-light-midsummer.png`, `S-tro-dark-midsummer.png`, `S-tro-urdu-midsummer.png` | Settings, Tromsø midsummer: 4 radio rows (324×78/95 ≥ 44 ✔). Previews: Auto 1:15 AM, Middle 12:58, One-seventh 1:15, Nearest 2:24 AM. Hint "about 23 hours … about 18 hours". Urdu mirrored (radio right, time left). |
| `S-tro-nearest-selected.png` | Nearest latitude selected: the tick is on the 4th row and the grey long-fast hint box is gone (the current fast is now under 19 h). Correct. |
| `S-tro-winter-no-hint.png` | 10 Feb: no hint; Auto = Nearest = 6:12. |
| `S-lon-midsummer.png` | London midsummer: picker visible, no hint (Auto 3:40, Middle 1:02, Nearest 2:40). |
| `S-khi-absent.png` | Karachi: the high-latitude section is absent. ✔ |
| `S-tro-deeplink-focus-highlat.png`, `S-tro-no-focus-viewport.png` | `?focus=highlat` scrolls to the section (scrollTop 178); without it the screen stays at 0. ✔ |
| `N300-khi-ramadan-0200-en.png`, `…-urdu.png` | 300 px: caption wraps under the label. The next-prayer panel times and some row names truncate. Probably pre-existing; not baselined. |
| `N300-tro-pill-nearest-en.png`, `…-urdu.png` | 300 px: the pill wraps to 2 lines (tight 4–6 px gap to the panel in Urdu). |
| `N300-tro-settings-en.png`, `…-urdu.png` | 300 px: picker still usable; rows wrap. |

Other observations: the picker section has no warning colour, no alert icon and no coloured edge stripe (also asserted by `qaGlobalCorrectness` "UI wiring tripwires"). The pill adds about 16 css px of header height (QA-10).

Accessibility attributes measured on the rendered DOM: radio rows carry `role="radio"` plus a full label ("Auto. The usual rule for your latitude… Sehri ends at 1:15 AM today."). The pill is `role="button"` with "Prayer times by Muslim World League. High-latitude rule: Auto." I did **not** observe `aria-checked`/`aria-selected` on the radio rows in the web DOM (react-native-web may map `accessibilityState` differently). Check with TalkBack on a device.

## 7. Task 8 — mutation spot-check (scratch copies under `/dev/shm`, since deleted; original files untouched)

Each mutant is a one-line change to the app code, run against the full suite.

| # | Protected behaviour broken | Result | Red tests |
|---|---|---|---|
| M1 | `auto` no longer hemisphere-symmetric (south falls back to adhan `recommended()`) | **KILLED** | 3 (`highLatitude`: Ushuaia, Punta Arenas, mirror-image place) |
| M2 | A rule moves Maghrib by −5 min (iftar-safety broken) | **KILLED** | 10 (`sehriIftarByLocation` ×4 incl. the weekly never-moves-Maghrib check for Tromsø/Reykjavik/Anchorage, `highLatitude` ×6) |
| M3 | Pakistan row → MWL/Hanafi | **KILLED** | 16 (`prayerProfiles` ×11, `sehriIftarByLocation` ×5). Note: caught by the method/authority assertions, not the ±2 min times (Fajr shifts 0 min, Isha 5 min). |
| M4 | `getUpcomingDays` reads the in-memory prefs instead of loading from storage (background task loses the rule) | **KILLED** | 2 (`prayerPipeline`, `qaGlobalCorrectness` background path) |
| M5 | A saved location carries its country/zone to a different place | **KILLED** | 1 (`prayerPipeline` "does NOT carry the old country or zone to a different place") |
| M6 | Ramadan gate `=== 9` → `>= 9` | **SURVIVED** the developers' suite | 0. Gap closed by my tripwire. |
| M6b | Same mutant re-run with my added tripwire | **KILLED** | 1 (`qaGlobalCorrectness` UI wiring) |
| M7 | Picker shown at all latitudes (visibility gate removed) | **KILLED** | 1 (`sehriIftarByLocation` source tripwire) |
| M8 | A REGIONS box (Turkey) shrunk so Istanbul falls out | **KILLED** | 9 (`prayerProfiles`, `prayerEngine`, `prayerGolden` ×2, `qaMainParity` ×5) |

So 8 of 9 mutants were killed by the tree as delivered, and the 9th (M6) is killed after my additions. A few kills rely on **source-level regex tripwires** (M6b, M7) because there is no React render harness in this repo. These are brittle against refactoring; they are a fence, not a behaviour test.

## 8. Could not verify (not run, or not possible here)

- **Real-device behaviour:** no Android/iOS device or emulator was used. Everything visual is web (react-native-web in headless Chrome), so native layout, safe areas and gestures are unchecked.
- **Real azan delivery:** `expo-notifications`, `expo-task-manager` and `expo-background-fetch` were mocked. I verified which notifications are scheduled and when, not whether the OS delivers them, battery optimisation, exact-alarm permission or the azan audio.
- **TalkBack / VoiceOver:** only the DOM attributes were read (§6). Not tested with a screen reader.
- **Native Urdu review:** I can confirm the strings exist, contain Arabic-script text, take the right placeholders and fit; I cannot judge correctness or register. All new Urdu is flagged ⚑ for a native reviewer.
- **RTL chevron direction:** `I18nManager.isRTL` is false on web, so the pill chevron's direction under real RTL is unverified. The simulated `dir=rtl` mirrors layout only.
- **True 1.3× font scale:** not tested. 300 px width is not a font-scale test.
- **Hermes `Intl`** (`hourCycle: 'h23'`, `timeZone`): tested on Node 22 and Chrome only. Hermes's `Intl` support differs, and the fallbacks are tested only by mocking `Intl` away.
- **Scholar sign-off for Nearest latitude:** the rule is a design choice that waives the iftar-safety invariant. It is correctly described in the copy, but only a qualified scholar can bless it for a community.
- **Official timetables:** Aladhan ≠ JAKIM, Kemenag, DIYANET, MUIS, the Egyptian General Authority, the Umm al-Qura calendar, or any local mosque timetable. I did not check any of them, so I can say nothing about QA-05 beyond that the header names them.
- **Whether QA-01's changes are corrections:** I did not compare Banda Aceh, Hebron, Erbil, Kirkuk or Mekelle with any local timetable.
- **Gemini key in the Hermes bytecode:** see §3.4.
- **Other device zones** beyond UTC, Asia/Karachi, America/Los_Angeles and Pacific/Auckland (plus Kiritimati for the golden/QA files).

## 9. Recommended order of fixes

1. **QA-01** — declare the 5 (or fix the boxes), get owner approval, update `COUNTRY_ROW_MOVES`.
2. **QA-02** — pass `tz` at the 5 call sites; flip my `test.failing` to a normal test.
3. **QA-05** — owner decision on wording ("Times by …" vs "Method: …"); Urdu native review.
4. **QA-04** — resolve the country for existing installs.
5. **QA-06** — a pointer to Nearest latitude on polar-night days (optional, pre-existing).
6. Pin `TZ` in CI (QA-09), or make the 6 zone-sensitive existing tests zone-independent.

## 10. Reproducing

```
cd /home/muhammad-waleed-hassan/Sukoon/Sukoon-App
TMPDIR=/dev/shm npx jest __tests__/sehriIftarByLocation.test.ts __tests__/qaGlobalCorrectness.test.ts __tests__/qaMainParity.test.ts
TZ=Pacific/Auckland TMPDIR=/dev/shm npx jest      # fails exactly the 2 pre-existing tests that fail on main
npx tsc --noEmit
```

`docs/qa/evidence/` holds the scripts for the golden fetch (`deltas.js`), the regression grid (`grid.js`, result in `regression-grid-result.json`), the brute-force invariant (`brute.js`), unordered days (`unordered.js`), the screenshot harness (`shots.js`, `sc1–3.js`), the TZ matrix (`tzmatrix.sh`, `tzsummary.js`), and the mutation runner (`mut.sh`, `mutall.sh`). They expect compiled engine copies under `/dev/shm/qa-old` (main) and `/dev/shm/qa-new` (branch) and a web export under `/dev/shm/qa-web`. Rebuild those first.
