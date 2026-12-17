# Nozvi / Mirror — Genre Design Rules, Policy Audit & Gap Report

> **Scope:** Read-only research & codebase audit against silhouette / tangram / shape-fitting mobile puzzle best practices, hidden-information visual patterns, and Google Play / AdMob rules.
> **Constraints respected:** Time-based stars and Chapter I's 10-level length are treated as fixed owner decisions (only gentler variants / internal pacing adjustments are suggested).

---

## 1. Core Genre Rules (Silhouette / Tangram / Calm Spatial Puzzles)

### 1.1 Teaching a New Rule (Show-Don't-Tell & First Level of a Mechanic)
- **Rule:** Isolate a new mechanic in a tiny, low-piece-count, low-stakes micro-puzzle where the player *must* trigger the rule to finish, letting cause-and-effect teach the rule instead of a text box. Introduce one variable at a time before combining it with prior mechanics.
- **Examples:** *The Witness* (zero text tutorials; chained micro-panels), *Baba Is You* (enclosed micro-rooms forcing interaction with a new word), *Monument Valley* (first screen presents a single twistable handle with immediate spatial response).
- **Sources:**
  - Arvi Teikari, GDC talk *"Reading the Rules of Baba Is You"* (verified via search; direct GDC Vault permalink unverified) — [GDC Vault](https://www.gdcvault.com/)
  - Jonathan Blow, GDC talk *"Truth in Game Design"* & *The Witness* visual language talks — [GDC Vault](https://www.gdcvault.com/) / [Game Developer](https://www.gamedeveloper.com/)
  - Ken Wong (ustwo), GDC talk on *Monument Valley* (*"Less Game, More Experience"*) — [GDC Vault](https://www.gdcvault.com/)

### 1.2 Difficulty Curve & Sawtooth Pacing
- **Rule:** Avoid flat or monotonically rising difficulty. Use a **sawtooth curve**: drop difficulty when introducing a new mechanic (teach), ramp through 2–4 escalating tests (twist/combine), hit a peak "climax" puzzle, then drop to a breather/palate-cleanser level to prevent cognitive fatigue and rage-quits.
- **Sources:**
  - Flow-based sawtooth pacing in puzzle games (King / *Candy Crush* & indie postmortems) — [Polimelo](https://polimelo.com/) / [Innovecs Games](https://innovecsgames.com/) (exact article slugs behind search redirects: unverified)

### 1.3 Feedback on Correctness ("Does Showing `N/4 Pieces Matched` Kill the Puzzle?")
- **Rule:** Immediate *state* feedback (e.g., showing the resulting silhouette/XOR hole, or invalid-placement cues) is essential so players learn from mistakes. However, **per-piece oracle feedback** (`"2/4 pieces matched"` confirming a piece is on its exact solution coordinate before the puzzle is solved) short-circuits deduction in spatial/silhouette puzzles: players can brute-force drag one piece across grid intersections until the counter ticks up, turning a holistic shape-fitting puzzle into a hot-or-cold metal detector.
- **Nuance:** *Unpacking* only checks correctness *at the end* (highlighting misplaced items once all boxes are empty) rather than confirming each item as you drop it; classic tangrams and *The Witness* validate the whole state, not individual sub-placements.
- **Sources:**
  - Tom Hermans / puzzle minimalism & state feedback principles — [Game Developer](https://www.gamedeveloper.com/) (exact article URL behind redirect: unverified)
  - Witch Beam (*Unpacking*) GDC talk on stress-free feedback — [GDC Vault](https://www.gdcvault.com/) (exact session ID: unverified)
  - *Note:* Direct quantitative playtest data on per-piece match counters specifically in mobile tangram games is **unverified** (derived from puzzle design theory & *Unpacking* / tangram conventions).

### 1.4 Decoy / Distractor Pieces
- **Rule:** In minimalist logic/silhouette puzzles, **pure red herrings** (unused extra pieces) are generally discouraged because they add noise and cheap frustration rather than insight. Strong games instead create misdirection through **possibility space** (pieces that *all* must be used, but whose obvious placement leads to a dead end). If decoys are ever used, the rule must be explicitly signalled (e.g., *"Use 3 of 4 pieces"*).
- **Sources:**
  - Jonathan Blow & Mark Brown (*Game Maker's Toolkit*) anti-red-herring philosophy — [Game Developer](https://www.gamedeveloper.com/) / [UseCaddie summary](https://usecaddie.app/) (exact URLs behind redirects: unverified)

### 1.5 Hint Ladders (Progressive Disclosure)
- **Rule:** Avoid binary "nothing vs. full spoiler" hints. Use a **progressive hint ladder** (e.g., Rung 1: highlight which piece or region to focus on -> Rung 2: show target orientation/outline ghost -> Rung 3: place one piece) that is **opt-in**, **state-aware** (skips what the player already solved), and **always discoverable** without nagging.
- **Sources:**
  - Progressive hint ladder & protecting the "aha!" moment — [GameDev.net](https://www.gamedev.net/) / [Solobit Games](https://solobitgames.com/) (exact article URLs behind redirects: unverified)
  - Existing repo research with verified AdMob references: [2026-12-16-agy-hint-discoverability.md](../../../docs/design/hint-research/2026-12-16-agy-hint-discoverability.md)

### 1.6 Undo
- **Rule:** Multi-step **Undo** is a standard quality-of-life pillar in spatial and logic puzzles (e.g., *Baba Is You*, *Patrick's Parabox*, Sokoban variants). Cheap reversibility encourages hypothesis testing; forcing a full-board Reset to undo one wrong rotation or overlap causes cognitive fatigue.
- **Sources:**
  - Puzzle undo & hypothesis-testing design discussions — [GameDev.net](https://www.gamedev.net/) / [Solobit Games](https://solobitgames.com/) (exact URLs behind redirects: unverified)

### 1.7 Failure / Retry
- **Rule:** Calm puzzle games (*Monument Valley*, *Unpacking*, *I Love Hue*) eliminate hard "Game Over" fail states and energy/life walls. Retry/Reset is instant, non-punitive, and preserves calm.
- **Sources:**
  - *Monument Valley* & *Unpacking* zero-fail design — [GDC Vault](https://www.gdcvault.com/)

### 1.8 Session Length
- **Rule:** Mobile casual puzzle games are played in "stolen moments" (commutes, queues), with median sessions of **3–5 minutes** and **~3–4 sessions/day**; individual puzzles should resolve in **15–90 seconds** early on so players clear 2–5 levels per session.
- **Sources:**
  - GameAnalytics mobile puzzle benchmarks (median 3.1–3.5 min overall, 3–5 min casual puzzle, ~3.8 sessions/day) — [GameAnalytics](https://www.gameanalytics.com/) via [game-designers.net](https://game-designers.net/) (primary GameAnalytics report PDF URL: **unverified**)

### 1.9 Star / Score Systems That Do Not Create Stress
- **Rule:** Ticking countdown bars raise cortisol and clash with meditative aesthetics. When a game keeps time-based stars (owner decision here), calmer variants reduce visual anxiety by:
  1. **Generous 3-star windows** (e.g., `1.3x–1.5x` expert par on first-try sight-reads, not `~1.0x` expert par).
  2. **Soft visual presentation** (replacing a fast-draining bar with quiet star pips that dim gently, or offering a "Hide timer bar" / Zen view while still awarding stars on the win card).
  3. **No penalty on Reset** or **no visible countdown during thinking** (e.g., clock starts on first piece drop rather than first touch).
- **Sources:**
  - Calm UX / anti-cortisol design (*Unpacking*, *I Love Hue*, *Monument Valley*) — [GDC Vault](https://www.gdcvault.com/)
  - *Note:* Specific `1.3x–1.5x` par multiplier for sight-read calm puzzles is a design heuristic (**unverified** by formal study).

### 1.10 Accessibility (Colour-Blind, Motor, One-Hand)
- **Rule:**
  1. **Never rely on colour alone:** Pair colour with shape, icon, pattern, or border differences.
  2. **Motor / Drag alternatives (WCAG 2.2 SC 2.5.7):** Provide a single-pointer non-dragging alternative (e.g., tap-to-select -> tap-to-place) alongside drag-and-drop, plus generous touch targets (`>= 44–48 dp`) and snap radii.
  3. **One-handed reachability:** Keep primary controls in the lower thumb zone in portrait mode; avoid mandatory multi-finger gestures.
  4. **Sensory controls:** Reduced motion, haptics toggle, and independent music/SFX volume controls.
- **Sources:**
  - Game Accessibility Guidelines (Motor, Vision/Colour, Mobile) — [https://gameaccessibilityguidelines.com/](https://gameaccessibilityguidelines.com/)
  - W3C WCAG 2.2 — Dragging Movements (SC 2.5.7) — [https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html)

### 1.11 Retention (Daily Puzzle, Collections)
- **Rule:** Linear campaign chapters drive D1–D3, but D7–D28 retention in casual puzzle games relies on secondary appointment loops: **Daily Puzzles** (1 curated/seeded puzzle per day with calendar/streak, zero energy wall) and **Collections / Albums** (unlockable constellations, observatory artifacts, or lore cards tied to stars/completions).
- **Sources:**
  - GameRefinery & Deconstructor of Fun mobile puzzle retention analyses — [GameRefinery](https://www.gamerefinery.com/) / [Deconstructor of Fun](https://www.deconstructoroffun.com/) (exact post slugs behind redirects: unverified)

---

## 2. Hidden-Information Mechanics: Visual Patterns for Linked / Coupled Movement

Good puzzle games eliminate blind trial-and-error on coupled systems (gears, linked switches, rotating pairs) by making the **topology and direction** readable *before* the player acts:

1. **Traceable Wires / Constellation Tethers (*Portal 2*, *The Witness*):**
   - Draw a subtle, low-alpha line or curved arc (in Nozvi's theme: a faint dotted/luminous **constellation thread**) from each **driver** to its **driven** piece(s), with a directional chevron or flowing light bead showing **one-way** direction (`A -> B`, non-transitive).
   - *Clutter control:* Show faint threads at rest (`alpha ~0.2`), and brighten only the selected piece's outgoing/incoming threads to `alpha ~0.9` with a directional pulse on tap/hover or rotation.
2. **Colour + Symbol Pairing (Dual Coding, *Portal 2*):**
   - When a level has 2–5 drivers, give each driver-group a distinct **accent hue + geometric glyph** (e.g., crescent, star, diamond, ring) so players can identify who drives whom even when pieces sit in the tray vs. on the board—and colour-blind players can read the glyph alone.
3. **Ghost / Preview Micro-Rotation (Anticipation Cue):**
   - When a player selects (or presses-and-holds) a driver piece, briefly **nudge/wiggle** (`±6°` or subtle halo pulse) every piece it will rotate, giving instant spatial confirmation of the coupled group *before* committing a turn.
4. **Synchronized Motion & Audio Echo on Turn:**
   - When rotating a driver, fire a brief light pulse traveling along the tether from driver to follower(s), followed ~40–60 ms later by the follower rotating with a softer harmonic tick, visually reinforcing **cause -> effect** (one-way).
5. **Tray-to-Board Continuity:**
   - Keep the link indicator visible whether pieces are in the tray or on the board so players can plan rotation order before dragging.

- **Sources:**
  - *Portal 2* indicator strips & *The Witness* cable tracing — verified via search synthesis of Valve / Thekla visual language (direct GDC/blog URLs: **unverified**).

---

## 3. Mobile Casual Store Rules & Ad Policy

### 3.1 First-Session & Tutorial Length
- **Time-to-first-win:** **30–60 seconds** from app launch; players should clear their first puzzle almost immediately.
- **Tutorial length:** **2–3 short levels (2–4 minutes total)**, teaching by doing rather than multi-step modal text.
- **First session:** **3–5 minutes** natural arc (e.g., 3–6 quick early levels).
- **Sources:** GameAnalytics & Deconstructor of Fun mobile onboarding benchmarks via [game-designers.net](https://game-designers.net/) (primary report URL: **unverified**).

### 3.2 Ad Placement Norms for Calm Puzzle Games
- **Banners:** **Never** place banner ads on active gameplay screens. AdMob explicitly discourages banners on gameplay screens or near interactive buttons due to accidental clicks / invalid activity risk, which can cause ad serving limits or account suspension. Static menus / level maps with clear whitespace are the acceptable place.
- **Interstitials:** Calm puzzle games generally avoid mid-session forced interstitials (or restrict them strictly to natural breaks between levels after early onboarding, closable within Play policy).
- **Rewarded ads:** Preferred monetization for calm puzzles—voluntary "pull" value exchanges (hints, daily retry, bonus cosmetics) that respect player agency.
- **Sources:**
  - Google AdMob Help — *Banner ad guidance / Discouraged banner implementations*: [https://support.google.com/admob/answer/6128877](https://support.google.com/admob/answer/6128877)
  - Google AdMob Help — *Overview of rewarded ad units*: [https://support.google.com/admob/answer/7372450](https://support.google.com/admob/answer/7372450)

### 3.3 Google Play Store & AdMob Policy Points for Rewarded Ads
1. **Clear upfront disclosure:** Must conspicuously disclose the required action (watch an ad) and exact reward (place one piece) *before* showing the ad.
2. **Affirmative opt-in:** Standard rewarded ads must never auto-play; the user must explicitly tap an accept CTA and be able to dismiss/decline.
3. **No guilt / misleading appeals:** Prohibits copy like *"Watch an ad to support us"*; text/icons must only describe the reward.
4. **Guaranteed delivery & non-monetary reward:** Must reliably grant the promised in-app non-monetary reward upon completion (no lost rewards on edge cases).
5. **Preloading & expiry:** Google recommends preloading rewarded ads ahead of time (respecting the ~1-hour expiration window) and handling unavailable fill gracefully.
6. **Play Store Better Ads Experiences:** Unexpected full-screen interstitials during gameplay or before splash/loading are banned; explicitly opted-in rewarded ads are exempt from the unexpected-interstitial restriction.
- **Sources:**
  - Google AdMob Help — *Policies for ad units that offer rewards*: [https://support.google.com/admob/answer/7313578](https://support.google.com/admob/answer/7313578)
  - Google Developers — *Android Rewarded Ads Guide*: [https://developers.google.com/admob/android/rewarded](https://developers.google.com/admob/android/rewarded)
  - Google Play Console Help — *Ads / Better Ads Experiences*: [https://support.google.com/googleplay/android-developer/answer/9857753](https://support.google.com/googleplay/android-developer/answer/9857753)

---

## 4. Audit of Nozvi / Mirror & Gap Table

### Codebase Facts Verified Before Scoring
- **Matched counter:** [targetMatch.ts](../../../src/domain/targetMatch.ts#L29-L37) + [Hud.ts](../../../src/presentation/hud/Hud.ts#L248-L250) actively check each piece against `targetPlacements` and display `"N/M matched"` (with filled vs. dashed diamonds).
- **Linked rotation visuals (nuance vs. prompt):** [PieceView.ts](../../../src/presentation/board/PieceView.ts#L84-L103) + [BoardRenderer.ts](../../../src/presentation/board/BoardRenderer.ts#L418) *do* draw a small center role badge (dot+ring for driver, empty ring for driven, double-ring for both) and raise its alpha from `0.65` to `1.0` when the driver is selected—**but draw zero lines/arcs/colour-coding showing which driver connects to which follower**, which breaks down on levels `3-10` through `3-20` (2–5 drivers each).
- **Tutorials & FTUE:** [tutorial.ts](../../../src/application/tutorial.ts#L96-L167) has a 3-step coach on `1-1` (starting with a `time` ack step before dragging!) and a **6-step** locked coach on `3-1` (forcing Rotate button, double-tap, AND double-tap-and-hold before letting the player place the piece). Meanwhile, [levelHints.ts](../../../src/presentation/hud/levelHints.ts#L10-L13) filters out all Chapter II `ftueSteps`, and [3-8.ts](../../../src/content/sources/3-8.ts#L26-L28) introduces linked rotation at `difficultyEstimate: 5` with a single text line that vanishes on the first snap.
- **Difficulty curve (`src/content/levels/*.json`):**
  - Ch I (`1-1..1-10`): `diff` = `1, 1, 2, 2, 3, 3, 4, 4, 5, 5` (strictly monotonic; piece count jumps `2 -> 4 -> 4 -> 7 -> 5 -> 3`).
  - Ch II (`2-1..2-28`): erratic (`2-14..2-18` are five straight `diff=1` levels; finale `2-28` is `diff=2`).
  - Ch III (`3-1..3-20`): **14 consecutive `diff=5` levels** (`3-7` through `3-20`), zero breathers.
- **Stars & Hints:** [starRating.ts](../../../src/domain/starRating.ts#L4-L50) gives `3★` up to `par * 1.0125` (<=3 pcs) or `par * 1.06875` (>3 pcs). [hintButtonState.ts](../../../src/presentation/hud/hintButtonState.ts#L11-L19) keeps `?` grey/locked until `stars < 3`, hidden in Endless (`stars === null`), hidden on web (`adsReady === false`), and [PlayController.ts](../../../src/application/playController.ts#L326) resets the clock on `onReset()`, re-locking `?`. Also [STATUS.md](../../../STATUS.md#L55) notes hints on Ch III linked levels don't rotate the linked group and rewarded ads aren't preloaded.
- **Undo:** None in [PlayController.ts](../../../src/application/playController.ts) or [Hud.ts](../../../src/presentation/hud/Hud.ts) (only full-board `Reset`).
- **Ads:** Banner is **only** on [LevelSelectScene.ts](../../../src/presentation/scenes/LevelSelectScene.ts#L225-L228) (good—not on `PlayScene`!). Rewarded hint has explicit opt-in dialog (`HintDialog.ts`).
- **Accessibility:** [SettingsDialog.ts](../../../src/presentation/dialogs/SettingsDialog.ts) has Reduced Motion, Music on/off, SFX on/off, Haptics on/off, 10 locales. Missing: tap-to-place alternative to drag, colour-blind/high-contrast link cues, volume sliders, left-hand/one-hand top-corner control ergonomics.
- **Retention:** [endlessCatalog.ts](../../../src/content/endless/endlessCatalog.ts) has Ch I Endless pool only (no hints, no streaks); no Daily Puzzle; no Collection/Album.

### Gap Table

| Rule | Status | TECH / GDD | Suggested Change |
| :--- | :--- | :--- | :--- |
| **1. Show-don't-tell / isolate new mechanics** | **Partly** | **GDD** | In `1-1`, move the `time` tutorial ack step *after* the first drag so the player touches a piece within 3 s. Trim `3-1` from 6 forced gesture steps to 2–3 (teach Rotate button first; discover double-tap/hold later). Add a gentle `diff=1–2` micro-level at `3-8` before hard linked-rotation puzzles, and a dedicated 2–3 piece micro-level isolating 3-layer reappear in Ch II. |
| **2. Sawtooth difficulty pacing** | **Not** | **GDD** | Reorder/rebalance within existing chapter lengths: keep Ch I at 10 levels but add a breather around `1-6`/`1-8`; audit Ch II's flat `2-14..2-18` (`diff=1`) stretch and `diff=2` finale (`2-28`); break up Ch III's 14 consecutive `diff=5` wall (`3-7..3-20`) with `diff=2–3` breathers every 3–4 levels. |
| **3. Avoid per-piece correctness oracle (`N/4 matched`)** | **Not** | **GDD** | Replace or soften `"N/4 pieces matched"` in [Hud.ts](../../../src/presentation/hud/Hud.ts) / [targetMatch.ts](../../../src/domain/targetMatch.ts) after Ch I (e.g., show `"N/4 placed"` on board, or a calm overall silhouette-coverage ring/glow without confirming individual exact coordinates—keeping per-piece snap assist only on `1-1..1-3` as [snapAssist.ts](../../../src/presentation/board/snapAssist.ts) already does). |
| **4. No arbitrary decoys (or explicit rules)** | **Follows** | — | Keep `distractors: []` across all levels. Do **not** add red-herring pieces unless introduced as a clearly signposted future Chapter IV/V mechanic. |
| **5. Progressive hint ladder & discoverability** | **Partly** | **GDD + TECH** | Current `?` is binary (full piece placement), locked until 1st star drops, re-locks on Reset, and is absent in Endless/Web. Add a 2-step ladder (Step 1: free or cheaper ghost/piece spotlight; Step 2: full placement), persist struggle/unlock state across Resets, enable hints in Endless (via struggle timer/moves) and Web (1 free/level), and fix Ch III linked-group hint sync ([STATUS.md](../../../STATUS.md#L55)). |
| **6. Multi-step Undo** | **Not** | **TECH + GDD** | Add a lightweight command-history stack in [PlayController.ts](../../../src/application/playController.ts) (undoing last drag/drop or rotation without resetting the whole board or clock) and an Undo icon next to Reset in [Hud.ts](../../../src/presentation/hud/Hud.ts). |
| **7. Zero hard fail states & instant retry** | **Follows** | — | Already zero fail state and instant reset. Keep as-is; ensure Reset does not hide the `?` hint trigger once unlocked. |
| **8. Calm time-star presentation (keeping time stars)** | **Partly** | **GDD** | Keeping time stars: (a) loosen `THREE_STAR_PAR_RATIO` in [starRating.ts](../../../src/domain/starRating.ts#L13) from `1.125` (`~1.01x` after tighten) to ~`1.35–1.5x` so sight-read solves can earn 3★ without rushing; (b) start the clock on first *drop/rotate* rather than first pointer-down; (c) offer a "Calm bar" / subtle star-pip style instead of a bright draining bar. |
| **9. Linked-rotation visual signifiers** | **Partly** | **GDD + TECH** | Upgrade [PieceView.ts](../../../src/presentation/board/PieceView.ts#L84-L103) + [BoardRenderer.ts](../../../src/presentation/board/BoardRenderer.ts): draw faint directional constellation tethers (`driver -> driven`) that brighten on selection, add distinct group glyphs/accents for multi-driver levels (`3-10..3-20`), and trigger a subtle preview wiggle on driven pieces when a driver is selected. |
| **10. Accessibility (Motor, Colour-blind, Audio, One-hand)** | **Partly** | **TECH + GDD** | Keep existing Reduced Motion & Haptics. Add: (a) **tap-to-select + tap-board-to-place** alternative to drag (WCAG 2.2 SC 2.5.7); (b) distinct shapes/glyphs on linked groups (not colour/alpha alone); (c) music & SFX volume sliders in [SettingsDialog.ts](../../../src/presentation/dialogs/SettingsDialog.ts); (d) ensure Pause/`?` are reachable or mirrored in Pause/bottom bar for one-handed play. |
| **11. Retention loops (Daily Puzzle & Collections)** | **Not** | **GDD + TECH** | Add a **Daily Constellation** (1 deterministic seeded puzzle/day from Ch I–III pools with a calm calendar streak, no harsh streak-loss punishment) and an **Observatory Album / Collection** (collected verses/constellations from cleared chapters) + Ch II/III Endless pools. |
| **12. First-session & tutorial length** | **Partly** | **GDD** | `1-1` is fast (2 pieces), which hits the 30–60 s time-to-first-win target, *except* the pre-drag `time` ack slows first touch, and `3-1`'s 6-step tutorial is overlong. Streamline both. |
| **13. Banner ad placement (no banners in gameplay)** | **Follows** | — | [LevelSelectScene.ts](../../../src/presentation/scenes/LevelSelectScene.ts#L225-L228) shows banners only on the level map and hides them on shutdown. Verify on device that the bottom map banner does not overlap tappable level nodes ([STATUS.md](../../../STATUS.md#L55)). |
| **14. Rewarded ad policy & reliability** | **Partly** | **TECH** | Opt-in dialog & non-guilt copy are compliant. Fix remaining tech gaps: (a) **preload rewarded ads** (with 1-hour expiry tracking) in `admobDriver.ts` to avoid 10 s timeouts; (b) guard `openHintDialog()` against edge cases where `applyHint()` returns `null` so a watched ad can never fail to deliver a reward. |

---

## Top-10 Prioritised Action List

1. **[GDD + TECH] Make Linked Rotation Readable (`BoardRenderer.ts`, `PieceView.ts`)** — Draw directional constellation tethers (`driver -> driven`) on selection, add group glyphs for multi-driver levels (`3-10..3-20`), and add a subtle preview wiggle on driven pieces. Fixes the single biggest "guessing vs. reasoning" frustration in Chapter III.
2. **[GDD] Rework or Soften the `"N/4 pieces matched"` Oracle (`Hud.ts`, `targetMatch.ts`)** — Stop confirming individual exact placements after the `1-1..1-3` onboarding levels (show pieces placed or overall silhouette progress instead) so players solve the silhouette rather than brute-forcing the counter.
3. **[GDD] Fix Chapter II & III Difficulty Pacing (`src/content/sources/*.ts`)** — Break up the 14 consecutive `diff=5` levels in Chapter III (`3-7..3-20`), add a gentle `diff=1–2` intro for linked rotation at `3-8`, and smooth Chapter II's `2-14..2-18` flat `diff=1` trough and `diff=2` finale (`2-28`).
4. **[TECH + GDD] Add Multi-Step Undo (`PlayController.ts`, `Hud.ts`)** — Low-cost engineering addition that dramatically improves calm experimentation, especially on XOR overlap (Ch II) and linked-rotation (Ch III) levels where Reset feels punishing.
5. **[GDD] Soften Time-Star Tuning & Presentation (`starRating.ts`, `TimeBar.ts`)** — Keeping time stars: widen the 3-star par ratio (`~1.35–1.5x`), start the clock on first piece drop/rotate instead of first touch, and soften the draining bar visuals to match the calm observatory theme.
6. **[GDD + TECH] Fix Hint Edge Cases & Add a 2-Step Hint Ladder (`PlayController.ts`, `hintButtonState.ts`, `HintDialog.ts`)** — Prevent Reset from re-locking `?`, enable hints in Endless and Web, fix Ch III linked-group hint placement, and consider a gentle Step-1 nudge (highlight piece/pose) before full placement.
7. **[TECH] Preload Rewarded Ads & Guard Reward Delivery (`admobDriver.ts`, `PlayScene.ts`)** — Preload rewarded ads with 1-hour expiry handling and guard `openHintDialog()` so `applyHint()` can never return `null` after a player watches an ad (AdMob policy & UX reliability).
8. **[GDD] Streamline `1-1` and `3-1` Tutorials (`tutorial.ts`)** — Put the first drag *before* explaining the time bar in `1-1` (faster time-to-first-win), and cut `3-1`'s 6-step forced gesture script down to 2–3 steps.
9. **[GDD + TECH] Add Daily Puzzle & Ch II–III Endless Pools (`endlessCatalog.ts`, new daily module)** — Highest-leverage retention feature for a calm mobile puzzle game, reusing existing level/validation infrastructure with zero economy bloat.
10. **[TECH + GDD] Accessibility Pass (`SettingsDialog.ts`, `PlayController.ts`)** — Add tap-to-select -> tap-to-place (WCAG 2.2 dragging alternative), independent music/SFX volume sliders, and shape/glyph dual-coding on linked pieces.

---

## Summary: What Was Checked & What Is Unverified

- **Repo files checked (read-only):** [STATUS.md](../../../STATUS.md), [starRating.ts](../../../src/domain/starRating.ts), [targetMatch.ts](../../../src/domain/targetMatch.ts), [linkedRotation.ts](../../../src/domain/linkedRotation.ts), [playController.ts](../../../src/application/playController.ts), [tutorial.ts](../../../src/application/tutorial.ts), [ftue.ts](../../../src/application/ftue.ts), [difficulty.ts](../../../src/content/difficulty.ts), [endlessCatalog.ts](../../../src/content/endless/endlessCatalog.ts), all 58 compiled level JSONs (`src/content/levels/*.json`) plus sample sources (`2-1.ts`, `3-1.ts`, `3-8.ts`, `3-11.ts`), [BoardRenderer.ts](../../../src/presentation/board/BoardRenderer.ts), [PieceView.ts](../../../src/presentation/board/PieceView.ts), [snapAssist.ts](../../../src/presentation/board/snapAssist.ts), [layout.ts](../../../src/presentation/board/layout.ts), [Hud.ts](../../../src/presentation/hud/Hud.ts), [HintButton.ts](../../../src/presentation/hud/HintButton.ts), [hintButtonState.ts](../../../src/presentation/hud/hintButtonState.ts), [levelHints.ts](../../../src/presentation/hud/levelHints.ts), [TimeBar.ts](../../../src/presentation/hud/TimeBar.ts), [SettingsDialog.ts](../../../src/presentation/dialogs/SettingsDialog.ts), [LevelSelectScene.ts](../../../src/presentation/scenes/LevelSelectScene.ts), [MenuScene.ts](../../../src/presentation/scenes/MenuScene.ts), [PlayScene.ts](../../../src/presentation/scenes/PlayScene.ts), and [2026-12-16-agy-hint-discoverability.md](../../../docs/design/hint-research/2026-12-16-agy-hint-discoverability.md).
- **Verified official URLs:** Google AdMob Rewarded Policy (`answer/7313578`), AdMob Rewarded Overview (`answer/7372450`), AdMob Banner Guidance (`answer/6128877`), Android Rewarded Ads Dev Guide, Google Play Ads / Better Ads Policy (`answer/9857753`), Game Accessibility Guidelines, and W3C WCAG 2.2 SC 2.5.7.
- **Unverified items:**
  - Exact deep-link URLs for individual GDC Vault sessions, GameAnalytics annual benchmark PDFs, and blog posts returned behind search redirect links (cited at domain/talk-title level rather than guessing slugs).
  - Quantitative impact of removing per-piece match counters specifically in mobile tangram games, and the suggested `1.35–1.5x` sight-read 3-star par multiplier (design heuristics—validate via GameAnalytics telemetry after launch).
  - On-device visual overlap of the `LevelSelectScene` bottom banner ad and real Android rewarded-ad preload/close behavior (not testable in read-only audit).
