# Nozvi Hint Discoverability — Research & Options Report

> **Scope:** Read-only product, UX, policy, and technical research for making Nozvi's hint discoverable to new players.
> **Date:** 2026-12-16
> **Baseline audited:** [CLAUDE.md](../../../CLAUDE.md), [PlayScene.ts](../../../src/presentation/scenes/PlayScene.ts), [PlayController.ts](../../../src/application/playController.ts), [HintButton.ts](../../../src/presentation/hud/HintButton.ts), [HintDialog.ts](../../../src/presentation/dialogs/HintDialog.ts), [hintPlacement.ts](../../../src/domain/hintPlacement.ts), [starRating.ts](../../../src/domain/starRating.ts), [idleNudge.ts](../../../src/presentation/board/idleNudge.ts), [ftue.ts](../../../src/application/ftue.ts), [tutorial.ts](../../../src/application/tutorial.ts), [TutorialCoach.ts](../../../src/presentation/tutorial/TutorialCoach.ts), [levelHints.ts](../../../src/presentation/hud/levelHints.ts), [common.json](../../../src/locales/en-US/common.json), [release-checklist-monetization.md](../../../docs/testing/release-checklist-monetization.md), [levelTracker.ts](../../../src/application/levelTracker.ts), [admobDriver.ts](../../../src/engine/core/platform/admobDriver.ts), [gameAnalyticsDriver.ts](../../../src/infrastructure/gameAnalyticsDriver.ts), [designTokens.ts](../../../src/presentation/designTokens.ts), and [STATUS.md](../../../STATUS.md).

---

## 0. Current Baseline & Hidden Gaps in Code

Before evaluating options, the codebase audit surfaced **five concrete gaps** beyond the lead's summary:

1. **Very late trigger on larger levels ([starRating.ts](../../../src/domain/starRating.ts#L4-L50), [PlayScene.ts](../../../src/presentation/scenes/PlayScene.ts#L508-L517)):**
   `stars === 0` triggers at `75%` of `budgetMs`, where `budgetMs = parMs * threeStarRatio(pieces) * 100 / 15` (`5 × parMs × threeStarRatio`).
   - 3 pieces, 0 turns (`par = 11.5s`): hint appears at **~58 s**.
   - 4 pieces, 4 turns (`par = 18.8s`): hint appears at **~100 s** (1m 40s).
   - 5 pieces, 6 turns (`par = 23.7s`): hint appears at **~127 s** (>2 min).
   Most casual mobile players abandon a stuck puzzle well before 100–127 s (unverified industry heuristic).
2. **Resetting wipes the hint trigger ([PlayController.ts](../../../src/application/playController.ts#L320-L329)):**
   `onReset()` calls `this.clock.reset()`, restoring stars to `3` and hiding the `?` button again. A stuck player who resets 3 times in 2 minutes may **never** see the hint button.
3. **Endless mode never shows hints ([PlayController.ts](../../../src/application/playController.ts#L97-L104), [PlayScene.ts](../../../src/presentation/scenes/PlayScene.ts#L509)):**
   `snapshot.timer` is `null` outside campaign mode, and `syncHintButton` requires `snapshot.timer !== null && snapshot.timer.stars === 0`. Endless players can never get a hint.
4. **Rewarded ads are fetched on demand, not preloaded ([admobDriver.ts](../../../src/engine/core/platform/admobDriver.ts#L128-L171)):**
   `rewardedReady()` only checks `sdkReady`, and `showRewarded()` calls `prepareRewardVideoAd()` *after* the player taps **Watch ad** (10 s timeout). If discoverability increases taps, on-demand loading will increase `"..."` wait latency and `"No ad is available right now"` failures.
5. **Zero hint analytics reach GameAnalytics ([PlayScene.ts](../../../src/presentation/scenes/PlayScene.ts#L529-L549), [levelTracker.ts](../../../src/application/levelTracker.ts#L56-L58)):**
   `this.tracker?.note('hint_ad ...')` only logs a **Sentry breadcrumb**, never calling `analytics.track(...)`. Worse, `grantHint()` commits `{ command: 'move', pieceId }`, inflating `moveCount` as if the player placed the piece manually.

*(Minor existing gameplay caveat from [STATUS.md](../../../STATUS.md#L49): on Chapter 3 linked-rotation levels, `applyHint()` sets a piece to its target turns without rotating its linked group, so turning a driver afterward can rotate the hinted piece back off-target. Any wider hint rollout should verify this on device.)*

---

## 1. How Calm / Casual Mobile Puzzle Games Make Hints Known

Calm spatial/logic puzzle games avoid aggressive banners or pop-up interstitials and rely on **persistent low-salience affordances**, **safe first trials**, and **behavioral escalation**. Below is how each major pattern fits Nozvi:

| Pattern | How it works | Pros for Nozvi | Risks / Fit Issues |
| :--- | :--- | :--- | :--- |
| **1. Always-visible hint button** | `?` or lightbulb sits permanently in the HUD (Nozvi already has a clean top-right slot at `x = 664` vacated by the retired eye button in [HintButton.ts](../../../src/presentation/hud/HintButton.ts#L8-L10)). | Immediate 100% passive discoverability from Level 1-2 onward; works identically in Campaign and Endless; no surprises. | If rendered at full brightness/contrast or constantly pulsing, it tempts players to lean on hints before thinking and adds visual noise. |
| **2. Free first hint (starter taste)** | New players get 1 free hint (or 1–3 starter hints) with a subtle badge (`1` / sparkle) so their first tap delivers instant value without an ad wall; subsequent hints show the rewarded-ad offer. | Teaches *what* a hint does ("places one piece accurately") with zero ad friction; builds trust before asking for an ad view (widely used in F2P puzzle games to raise later rewarded-ad opt-in — *unverified* magnitude for Nozvi until tested). | Slight short-term cannibalization of the very first ad view per player; needs a tiny piece of persisted state (e.g., `nozvi.hint.v1` standalone key like `tutorial.ts`, avoiding a progress schema migration). |
| **3. Teaching it in the tutorial** | Add a step to the first-visit coach ([tutorial.ts](../../../src/application/tutorial.ts)) spotlighting `?` (either an ack step like `time`, or a one-time tooltip on Level 1-2 / 2-1). | Highest guaranteed awareness among players who do not tap **Skip**. | Level 1-1 already has 3 steps (`time` + 2 drags) and 3-1 has 6 steps. Adding an extra step to 1-1 slows time-to-first-fun and adds copy across all 10 locales ([CLAUDE.md](../../../CLAUDE.md#L31)). Teaching hints before a player has ever felt stuck feels premature. |
| **4. Hint counter / currency** | Persistent hint stock (e.g., start with 3 hints, earn more via milestones/daily login or refill via rewarded ads). | Clear mental model; supports future IAP or chapter-clear rewards. | **Overkill for v1.0.0:** Nozvi currently has **no economy, no currency, and no IAP** ([STATUS.md](../../../STATUS.md#L38-L40)). Introducing a balance creates expectations around earning/spending/restoring hints. |
| **5. Contextual struggle signals** | Detect struggle behaviorally instead of relying on `timer.stars === 0`: e.g., **cumulative level time** (persisting across resets), **idle time** beyond the 8 s `idleNudge` sway ([idleNudge.ts](../../../src/presentation/board/idleNudge.ts)), **repeated resets** (`>= 2`), **no-progress churn** (e.g., `>= 5` drops/rotations without increasing `matchedCount`), or **rotation churn** (spinning the same piece `>= 6` times without snapping). | Fixes the reset-timer blind spot and enables hints in Endless mode; reaches stuck players at ~25–40 s of real struggle instead of 60–127 s. | On its own (if `?` is hidden until triggered), players who clear Chapters 1–2 smoothly still never discover hints exist until much later. Best paired with an always-visible resting `?`. |
| **6. Soft `?` presence that grows when struggling** | `?` is always visible in a quiet resting state (dimmed alpha, no glow, no motion). When struggle signals fire, it smoothly elevates to full opacity + gentle amber ring / slow pulse (or soft breath respecting `isReducedMotion()`). | Best synthesis for a calm game: players *always know* help exists, never feel nagged while thinking, and get a timely visual cue exactly when stuck. Respects Nozvi's `GLOW_TIERS` / `SCREEN_FOCUS` discipline ([designTokens.ts](../../../src/presentation/designTokens.ts#L464-L480)). | Slightly more UI state to test (resting vs. highlighted vs. reduced-motion states). |
| **7. Post-fail offers** | Showing a "Watch ad for a hint / continue" card on a game-over screen. | High opt-in in move-limited / life-limited puzzle games. | **Does not directly apply to Nozvi:** Nozvi intentionally has **no lose/fail state** ([STATUS.md](../../../STATUS.md#L40)). The closest equivalents are **0 stars reached**, **tapping Reset**, or **opening Pause**—putting a quiet "Hint" entry in `PauseDialog` captures players who open Pause looking for help or to quit. |

---

## 2. Rewarded-Ad Hint UX & Google AdMob Policy Compliance

### Official Google AdMob Policies & Guidance (Date read: 2026-12-16)

1. **Policies for ad units that offer rewards** — [Google AdMob Help Center (`answer/7313578`)](https://support.google.com/admob/answer/7313578) *(read 2026-12-16)*:
   - **Clear upfront disclosure (action + reward):**
     > *"Publishers must provide clear, accurate and conspicuous disclosure of the action(s) required and reward(s) offered prior to each instance of Rewarded Ads being presented. Icons may be used to describe the action(s) or reward(s), provided that such icons are clearly and unambiguously understandable by users."*
   - **Explicit affirmative opt-in (no auto-showing):**
     > *"Rewarded Ads, except those implemented via the rewarded interstitial format, must only be served after a user affirmatively and unambiguously opts in (such as by tapping a button that represents 'yes' or 'accept')."*
     > *"Rewarded Ads must not oblige users to interact with it (for example, it must be possible to skip or dismiss them)."*
   - **No misleading copy or "support us" appeals:**
     > *"Publishers must not include any text or icons, other than to describe the reward(s) offered, to mislead or incentivize users towards a particular choice (such as by indicating 'watch this ad to support our business')."*
   - **Guaranteed, accurate fulfillment:**
     > *"Publishers must deliver the promised reward(s) to the user upon completion of the required action(s)."*
     > *"Publishers are fully and solely responsible for the granting of the rewards, and must not state or imply that rewards are verified or endorsed by Google."*
   - **Allowed reward type:** Nozvi's in-game hint ("place one piece") is an *"indirect or non-monetary item"* redeemable strictly inside the app and non-transferable, which is explicitly permitted.

2. **Invalid clicks & encouraging views / placement** — [Google AdMob Help Center](https://support.google.com/admob/) *(exact sub-article ID unverified; policy text retrieved 2026-12-16)*:
   > *"Except for rewarded inventory, publishers may not ask others to click or view their ads or use deceptive implementation methods to obtain clicks or views."*
   Publishers must avoid deceptive layouts, accidental-click traps, or disguising ad triggers as core navigation.

3. **Technical & UX implementation guidance** — [Google AdMob Help Center — Overview of rewarded ad units (`answer/7372450`)](https://support.google.com/admob/answer/7372450) and [Google Developers — Android Rewarded Ads Guide](https://developers.google.com/admob/android/rewarded) *(both read 2026-12-16)*:
   - **Pull strategy:** Rewarded ads should sit at natural high-value points where players voluntarily choose to pull an ad in exchange for an in-app benefit.
   - **Preload & cache before show:** Google recommends preloading rewarded ads ahead of time (and reloading after dismissal) so opt-in playback starts with near-zero latency, while respecting the **~1-hour expiration window** for loaded AdMob rewarded ads.
   - **Graceful unavailability:** Check ad readiness before showing and provide clean fallback UX when no ad is available.

### What Is Risky / Prohibited (and How Nozvi Scores Today)

| Risky Pattern | Policy / UX Risk | Nozvi's Current Status & Watchouts |
| :--- | :--- | :--- |
| **Auto-showing a rewarded ad** (e.g., on 0 stars, idle, or tapping `?` directly without explaining an ad will play) | **Direct policy violation** for standard rewarded ad units (must have explicit opt-in after clear disclosure). | **Safe today:** `?` opens [HintDialog.ts](../../../src/presentation/dialogs/HintDialog.ts), which clearly states *"Watch a short ad and we will place one piece for you"* and requires tapping **Watch ad**. **Keep this two-step confirmation** (or add an unmistakable ad badge + dialog). |
| **Blurring free hints into ad hints** (e.g., first tap is instant free hint, second tap immediately starts an ad without warning) | **High policy & trust risk:** violates clear prior disclosure and affirmative opt-in. | **Critical rule if adding a free first hint:** Once free hints = `0`, tapping `?` **must** still open `HintDialog` clearly stating an ad is required, and the `?` button should visually indicate ad vs. free (e.g., a small play/video badge once free hints are spent, or neutral `?` + explicit dialog). |
| **Guilt / charity phrasing** (*"Watch an ad to support Nozvi"*) | **Direct policy violation** (`answer/7313578`). | **Safe today** in [common.json](../../../src/locales/en-US/common.json#L39-L42). Keep all 10 locale translations strictly focused on the reward ("place one piece"). |
| **Reward granted before completion, or lost after ad completes** | Policy violation (*"must deliver the promised reward"*). | **Mostly safe** (`earned = outcome === 'rewarded'`), **but check one edge case in [PlayScene.ts](../../../src/presentation/scenes/PlayScene.ts#L533-L548):** if `applyHint()` returns `null` (e.g., board somehow already solved or target missing) or `dragSession` was non-null, no piece would be placed after watching an ad. Guard `openHintDialog()` so `?` cannot open if `matchedCount >= totalPieces` or `level.targetPlacements` is empty, and cancel any drag before opening. |
| **On-demand ad fetch causing timeouts** | High UX friction (player opts in, stares at `"..."` for up to 10 s, gets *"No ad is available"*). | **Present today** in [admobDriver.ts](../../../src/engine/core/platform/admobDriver.ts#L154-L161). Preloading a rewarded ad when `PlayScene` starts (or on SDK init + post-dismissal with 1-hour expiry tracking) is strongly recommended as a follow-up. |
| **Accidental taps during gameplay** | Bad UX + wasted dialog interrupts; risk if placed near active drag controls. | **Good slot today:** top-right header (`x = 664, y = headerTop + 56`, 96 px touch zone), well away from the board and tray. Ensure `HintDialog` backdrop dismissal cancels cleanly (it does via `createDialogPanelInput`). |

---

## 3. Effect on Challenge, Calm, and Star Ratings

### Protecting Calm & Preventing Puzzle Cheapening

Nozvi's visual identity is *Ethereal Observatory*—serene, deliberate, with strict glow discipline ([designTokens.ts](../../../src/presentation/designTokens.ts#L464-L480): only **one** tier-3 glow element per screen, `draggingPiece` in `PlayScene`). Moreover, Nozvi's hint is **strong**: `applyHint()` ([hintPlacement.ts](../../../src/domain/hintPlacement.ts#L39-L98)) places an entire piece at its exact target coordinates and rotation—on a 3-piece puzzle, one hint solves 33% of the board.

To keep hints discoverable **without** cheapening puzzles or breaking calm:
1. **Two-tier visual salience on `?`:**
   - **Resting state (default):** Visible in top-right header, same circular ice-glass styling as Pause (`MenuButton`) but quieter—e.g., `alpha = 0.55`, tier-0 glow, zero animation. It reads as a utility control, not a call-to-action.
   - **Struggle state (elevated):** Transitions gently (`400 ms` fade) to `alpha = 1.0`, subtle amber/ice rim (tier-1 glow), and a slow, soft breath (`scale: 1.05`, `1200–1400 ms`—slower and calmer than the current `800 ms / 1.08` pulse), or static full opacity under `isReducedMotion()`.
2. **Never interrupt active play with an unsolicited modal:** Do **not** auto-open `HintDialog` when struggle triggers. Only elevate the `?` button (and/or let the player tap `?` or open Pause).
3. **Calm, non-judgmental copy:** Keep `hint_title` gentle (*"Need a hint?"* or *"Stuck?"*)—avoid urgent countdown language or shame cues. Note: if `?` is always tappable, *"Stuck?"* still works, though *"Need a hint?"* feels calmer and more accurate when a player taps `?` early out of curiosity.
4. **Preventing trivial early-level spam:** Hide `?` during active tutorials (`this.tutorial !== null`, already enforced on [PlayScene.ts:511](../../../src/presentation/scenes/PlayScene.ts#L511)), and optionally suppress the *struggle glow* on Level `1-1`.

### How Stars Should Treat a Hinted Level

Today, stars are purely time-based ([PlayController.ts:122](../../../src/application/playController.ts#L122))—using a hint only ever resulted in `0` stars *by coincidence*, because `?` didn't appear until `stars === 0`. Once `?` is usable before `0` stars, **without a rule change, players could tap `?` immediately to buy easy 3-star clears** (especially if a free hint exists or if players watch ads to speedrun 3 stars).

| Star Rule for Hinted Clears | Player Experience | Challenge Integrity | Recommendation |
| :--- | :--- | :--- | :--- |
| **Rule 1: Pure time (no hint penalty)** | Feels generous; players can earn 3 stars with hints. | **Weak:** cheapens 3-star mastery; players can farm 3 stars via ads/free hints. | Not recommended if stars represent mastery. |
| **Rule 2: Cap at 2 stars max (or −1 star per hint, floor 0)** | **Balanced:** protects 3-star prestige ("pure solve") while still rewarding a player who needed one small nudge with up to 2 stars. | **Strong:** 3 stars always means unassisted mastery; replay motivation stays intact (replaying without hints can upgrade 2★ → 3★ via `progressRepo.recordResult`). | **Recommended** (specifically: cap at **max 2 stars** when `hintsUsed >= 1`, or `Math.max(0, timeStars - hintsUsed)`). |
| **Rule 3: Force 0 stars on any hint** | Matches today's accidental behavior, but feels harsh if a player uses a hint at 25 s when still at 2 stars. | **Strictest:** hints are strictly a "get unstuck / finish the level" rescue tool. | Viable if the owner wants 1–3 stars to mean strictly unassisted solves; **must** be disclosed in `HintDialog` before watching the ad! |

> **Transparency rule:** Whichever cap is chosen (Rule 2 or Rule 3), `HintDialog` should include one short, honest line when `timer.stars > cap` (e.g., *"Using a hint caps this run at 2 stars"* or *"Hinted clears award 0 stars"*), and the `TimeBar` should visually drop the capped star(s) when the hint is granted so the win card never feels like a surprise.

---

## 4. Web Build Strategy (No Ads)

On web (`!Capacitor.isNativePlatform()`), `main.ts` wires `NO_ADS` ([adsServices.ts](../../../src/presentation/adsServices.ts#L8-L16)), so `rewardedReady()` is always `false`. Currently `?` is completely hidden in production web builds (shown only under `import.meta.env.DEV`).

| Web Strategy | Behavior | Pros | Cons |
| :--- | :--- | :--- | :--- |
| **W1. Keep hidden on web** | `?` never appears on production web builds. | Zero extra UI copy or platform branches. | Web players (and QA/preview builds on `dev.nozvi.pages.dev`) can't discover or test hints; stuck web players just quit. |
| **W2. Free limited hint on web (Recommended)** | Web uses the same visible `?` button, granting **1 free hint per level** (unlocked either anytime or once struggle triggers / 0 stars), with a clean non-ad dialog (*"Need a hint? Place one piece for free"* → **Use hint**). Once used on that level, `?` dims/disables for the rest of that run. | Consistent UX across web and mobile; prevents spam-solving the whole puzzle on web; easy to swap to CrazyGames rewarded ads later ([STATUS.md:52](../../../STATUS.md#L52) mentions CrazyGames SDK as a future web target). | Requires 1–2 extra localized strings (which are already needed if mobile gets a free starter hint anyway!). |
| **W3. Unlimited free hints on web** | Any tap places a piece for free. | Maximum convenience for web demo. | Completely trivializes the web puzzle; inconsistent with mobile feel. |

**Recommendation for Web:** Introduce a small `HintPolicy` abstraction (in `src/application/`) parameterized by platform capabilities (`adsAvailable: boolean`):
- **Native (ads available):** 1 free starter hint (if chosen) → rewarded ads thereafter.
- **Web (no ads):** **1 free hint per level** (or unlimited after 0 stars, capped at 0/2 stars), reusing the exact same free-hint dialog state. If a web ad SDK (e.g., CrazyGames) is later wired into `AdsPort`, `adsAvailable` flips to `true` automatically with zero scene rewrite.

---

## 5. Measurement & A/B Testing Plan

### Current Telemetry Gap
- [telemetry.ts](../../../src/engine/core/platform/telemetry.ts) only tracks `level_start`, `level_complete`, `level_abandon` in production via [gameAnalyticsDriver.ts](../../../src/infrastructure/gameAnalyticsDriver.ts#L55-L73).
- [PlayScene.ts](../../../src/presentation/scenes/PlayScene.ts#L529-L531) only logs `hint_ad start` / `hint_ad <outcome>` to Sentry breadcrumbs—**invisible in GameAnalytics**.
- `grantHint()` calls `this.commit(..., { command: 'move' })`, which pollutes `moveCount`.

### Events to Add (`TelemetryEvent` + `LevelTracker` + `gameAnalyticsDriver.ts`)

GameAnalytics `addDesignEvent(eventId, value)` supports up to **5 colon-separated segments**, max **32 chars per segment** ([GameAnalytics JS SDK docs](https://docs.gameanalytics.com/), read 2026-12-16; already enforced by `segment()` in [gameAnalyticsDriver.ts:51](../../../src/infrastructure/gameAnalyticsDriver.ts#L51)).

| Funnel Stage | New `TelemetryEvent` / `LevelTracker` Method | Payload Fields | GameAnalytics Mapping (`addDesignEvent` / `addAdEvent`) | Why It Matters |
| :--- | :--- | :--- | :--- | :--- |
| **1. Hint offered / highlighted** | `hint_shown` (`tracker.hintShown(trigger)`) — fire **once per level run** when `?` becomes visible or elevates to struggle glow | `levelId`, `chapter`, `mode`, `trigger: 'always' \| 'struggle' \| 'zero_stars' \| 'pause'`, `elapsedMs` | `Hint:Shown:<trigger>:<levelId>` (value: `Math.round(elapsedMs / 1000)`) | Measures how many runs actually reach the offer / struggle cue. |
| **2. Button tapped** | `hint_tapped` (`tracker.hintTapped(source, wasHighlighted)`) | `levelId`, `mode`, `source: 'free' \| 'ad'`, `wasHighlighted: boolean`, `elapsedMs`, `stars` | `Hint:Tapped:<source>:<levelId>` (value: `Math.round(elapsedMs / 1000)`) | Measures **discoverability & intent** (`tapped / shown` and `tapped / level_start`). |
| **3. Dialog accepted / cancelled** | `hint_dialog_action` (`tracker.hintAccepted(source)` / `tracker.hintCancelled(source)`) | `levelId`, `source: 'free' \| 'ad'`, `action: 'accept' \| 'cancel'` | `Hint:Dialog:<action>:<source>:<levelId>` | Separates "curious tap" from real opt-in; measures ad-wall drop-off (`cancel` rate). |
| **4. Ad outcome** | `hint_ad_result` (`tracker.hintAdResult(outcome)`) | `levelId`, `outcome: 'rewarded' \| 'dismissed' \| 'unavailable'` | `Hint:Ad:<outcome>:<levelId>` *(plus optional `addAdEvent(RewardReceived / Show / FailedShow, RewardedVideo, "admob", "level_hint")` once `addAdEvent` is exposed in [gameAnalyticsSdk.ts](../../../src/infrastructure/gameAnalyticsSdk.ts))* | Measures fill-rate health (`unavailable`), early closes (`dismissed`), and rewarded completion (`rewarded`). |
| **5. Hint granted** | `hint_granted` (`tracker.hintGranted(source)`) | `levelId`, `source: 'free' \| 'ad'`, `hintsUsedInRun` | `Hint:Granted:<source>:<levelId>` (value: `hintsUsedInRun`) | Also **fix `grantHint()`** so it calls `tracker.hintGranted(...)` instead of `tracker.moved()`, keeping `moveCount` clean. |
| **6. Level finished after hint** | Enrich existing `level_complete` | Add `hintsUsed: number`, `freeHintsUsed: number`, `adHintsUsed: number`, `hintOffered: boolean` | Existing `Complete:*` plus `Complete:Hinted:<levelId>` (value: `hintsUsed`, sent when `hintsUsed > 0`) | Measures whether hints actually rescue stuck players into completions and tracks star impact. |
| **7. Level abandoned** | Enrich existing `level_abandon` | Add `hintsUsed: number`, `hintOffered: boolean`, `hintTapped: boolean`, `hintUnavailableCount: number` | Existing `Abandon:<levelId>` plus `Abandon:AfterHint:<levelId>` (when `hintsUsed > 0`) and `Abandon:NoHintTap:<levelId>` (when `hintOffered && !hintTapped`) | Distinguishes "abandoned because never knew/trusted hints" vs. "abandoned despite ad failure" vs. "abandoned even after a hint". |

*(Note: Keep `levelId` cardinality manageable if Endless levels grow unbounded—for `mode === 'endless'`, bucket the GA segment as `endless_ch<N>` instead of `endless-1-47` so GameAnalytics's unique design-event-ID limits are not exhausted.)*

### Recommended A/B Tests

GameAnalytics supports **Remote Configs & A/B Testing** in its JS SDK (`isRemoteConfigsReady()`, `getRemoteConfigsValueAsString(key, default)` — verified on [docs.gameanalytics.com](https://docs.gameanalytics.com/), read 2026-12-16). Note: these two methods are **not yet wrapped** in [gameAnalyticsSdk.ts](../../../src/infrastructure/gameAnalyticsSdk.ts) and would need a small wrapper before running live remote A/B splits.

**Experiment 1 (Primary — Discoverability & Free Taste, 50/50 split on new installs):**
- **Control (A):** Quiet always-visible `?` + struggle glow, **0 free hints** (ad-only from first tap).
- **Variant (B):** Quiet always-visible `?` + struggle glow, **1 free starter hint** (ad-backed thereafter).
- **Primary metrics:**
  1. Rewarded ad impressions per DAU (`Hint:Ad:rewarded` / DAU) over Days 1–7.
  2. Chapter 1–2 completion rate & `level_abandon` rate on first hard levels (e.g., Chapter 2–3).
- **Guardrail metrics:**
  1. D1 / D7 retention (ensure no annoyance drop).
  2. Average `hintsUsed` per completed level (ensure puzzles aren't being auto-solved).
  3. Share of 3-star clears (ensure star prestige isn't eroded).

**Experiment 2 (Follow-up — Struggle Threshold Timing):**
- Compare struggle glow firing at **early threshold** (~25 s no-progress or 2 resets) vs. **conservative threshold** (~45 s no-progress or 3 resets) on ad opt-in rate vs. voluntary unassisted solve rate.

*(Sample size note: run until each arm reaches statistical power—typically >= 1,000–2,000 new users per arm over >= 7–14 days for D7 + ARPDAU stability — unverified exact threshold; depends on launch install velocity.)*

---

## 6. Concrete Options

### Option 1: Soft Always-On `?` + Struggle Glow + 1 Free Starter Hint *(Recommended)*
- **Player flow (step by step):**
  1. Player completes Level `1-1` tutorial (`?` stays hidden during active tutorials).
  2. From Level `1-2` onward (Campaign & Endless), `?` sits calmly in the top-right header (`alpha = 0.55`, no glow, no pulse) with a tiny subtle `"1"` badge indicating 1 free hint.
  3. **If tapped while free hint remains:** `HintDialog` opens with free-hint copy (*"Need a hint? We'll place one piece for you — free."*, primary CTA **"Use free hint"**). Tapping it places one piece, consumes the free hint, and hides the `"1"` badge.
  4. **If tapped after free hint is spent (native):** `HintDialog` opens with the existing rewarded-ad copy (*"Watch a short ad and we will place one piece for you"*, plus 1 line on star cap if applicable, CTA **"Watch ad"**). Tapping **Watch ad** plays the AdMob rewarded ad; on `'rewarded'`, places one piece.
  5. **If player struggles** (cumulative level time `>= 30 s` without snapping a new piece, OR `>= 2` resets on the same level, OR `>= 18 s` idle, OR `stars === 0`), `?` smoothly brightens to `alpha = 1.0` and softly breathes (static highlight under reduced motion) until a piece snaps or the level ends.
  6. **Web build:** No ads; grants 1 free hint per level (same free-hint dialog state), then dims `?` for the rest of that run.
- **Rough code changes:**
  - New pure module `src/application/hintPolicy.ts` (struggle detector + free-hint persistence via standalone `nozvi.hint.v1` key like `tutorial.ts`, + platform mode `'free' | 'ad' | 'unavailable'`).
  - [HintButton.ts](../../../src/presentation/hud/HintButton.ts): add `setState('hidden' | 'idle' | 'highlighted')` and optional `"1"` badge + calmer pulse token in [designTokens.ts](../../../src/presentation/designTokens.ts).
  - [HintDialog.ts](../../../src/presentation/dialogs/HintDialog.ts): accept mode (`'free' | 'ad'`) and optional star-cap note.
  - [PlayController.ts](../../../src/application/playController.ts): track `hintsUsed` per run (surviving or resetting per owner rule) and apply chosen star cap in `recordWin()` / `getSnapshot()`.
  - [PlayScene.ts](../../../src/presentation/scenes/PlayScene.ts): feed move/snap/reset/idle signals to struggle detector; update `syncHintButton()` to work in Campaign + Endless; stop counting hints as `move`.
  - [common.json](../../../src/locales/en-US/common.json) + other 9 locales: 3–4 new keys (`hint_free_body`, `hint_use_free`, optional `hint_star_cap_note`).
  - *(Recommended companion)* [admobDriver.ts](../../../src/engine/core/platform/admobDriver.ts): preload rewarded ad in background (with 1-hour expiry check) so ad taps don't hit 10 s timeouts.
- **Revenue impact direction:** **Positive (medium-high).** Slight give-away of 1 ad view per install, offset by materially higher awareness, proven hint value, earlier rescue before abandon, and Endless-mode availability.
- **Risk:** Low–moderate. Requires translating 3–4 strings across 10 locales and verifying the free-to-ad transition copy is crystal clear for AdMob compliance.

---

### Option 2: Soft Always-On `?` + Struggle Glow (Ad-Only, No Free Hint)
- **Player flow (step by step):**
  1. After the `1-1` tutorial, `?` is always visible in the top-right slot at calm `alpha = 0.55` (native only when `adsReady`; web either hidden or 1 free hint/level).
  2. Tapping `?` at any time opens the existing `HintDialog` (*"Watch a short ad and we will place one piece for you"* → **Watch ad**).
  3. On struggle signals (same as Option 1, working in Campaign & Endless and surviving resets), `?` elevates to `alpha = 1.0` + gentle breath.
- **Rough code changes:**
  - Smaller than Option 1: no free-hint storage key, no badge on `HintButton`, minimal or zero new dialog modes (just optional star-cap note if capping stars).
  - Still updates `HintButton.ts` (two visual states), `PlayScene.ts` (struggle signals + Endless support), `PlayController.ts` (star cap if chosen), and analytics.
- **Revenue impact direction:** **Positive (low-medium).** Zero free-hint cannibalization and much better discoverability than today, but lower trial conversion than Option 1 because players must pay with an ad before ever seeing how good a hint is.
- **Risk:** Low. Very clean AdMob compliance (every single tap shows the exact same ad opt-in dialog). Risk is that cautious players tap `?`, see "Watch ad", cancel, and never experience a hint.

---

### Option 3: Guided Tutorial Callout + Free First Hint + Always-On `?`
- **Player flow (step by step):**
  1. Always-visible `?` (with `"1"` free badge) + struggle glow, as in Option 1.
  2. In addition, the first time the player enters Level `1-2` (or as a 4th ack step in `1-1`), a one-time coach spotlight ([TutorialCoach.ts](../../../src/presentation/tutorial/TutorialCoach.ts)) highlights `?` with a tap-to-continue bubble: *"Ever stuck? Tap ? anytime — your first hint is free."*
  3. Subsequent flow matches Option 1 (1 free hint → rewarded ad hints thereafter).
- **Rough code changes:**
  - Everything in Option 1, **plus**:
  - Extend [tutorial.ts](../../../src/application/tutorial.ts) (`TutorialStepId`, new script for `1-2` or extra step in `1-1`), [TutorialCoach.ts](../../../src/presentation/tutorial/TutorialCoach.ts) (spotlight bounds for `HintButton`), and 3 more localized tutorial strings across 10 locales.
- **Revenue impact direction:** **Positive (medium-high, similar to Option 1; highest raw awareness).**
- **Risk:** **Moderate UX & calm risk.** Adds friction to early onboarding, risks teaching players to look for hints before they feel puzzle satisfaction, and adds more tutorial state/translations to maintain and QA.

---

### Option 4: Clean Header + Pause Menu "Hint" + Earlier Struggle Fly-In (Minimalist)
- **Player flow (step by step):**
  1. During normal play, the top-right header stays completely empty (zero extra chrome, maximum calm).
  2. Opening `PauseDialog` always shows a **"Hint"** row (with ad icon or free badge) alongside Resume / Restart / Level Select, so players who pause when stuck immediately discover hints.
  3. In addition, `HintButton` flies into the top-right slot as soon as behavioral struggle triggers (~30 s no-progress, `>= 2` resets, `>= 18 s` idle, or `stars === 0`, across Campaign & Endless)—much earlier than today's 60–127 s.
- **Rough code changes:**
  - Update [PauseDialog.ts](../../../src/presentation/dialogs/PauseDialog.ts) to add a Hint button wired to `openHintDialog()`.
  - Replace the `stars === 0` check in [PlayScene.ts](../../../src/presentation/scenes/PlayScene.ts) with a struggle detector (Campaign + Endless, surviving resets).
  - Add star cap + analytics.
- **Revenue impact direction:** **Slightly positive (lowest of the 4 options).** Better than today (fixes reset bug, Endless, and late timer), but players who don't open Pause and quit before struggle triggers still never see that hints exist.
- **Risk:** Low calm/challenge risk, **high residual discoverability risk**—may not fully solve the owner's stated problem ("new players do not know the game has hints").

---

## 7. Recommended Option for First Release (`v1.0.0`)

**Recommend: Option 1 (Soft Always-On `?` + Struggle Glow + 1 Free Starter Hint)**, paired with:
- **Star treatment:** Cap hinted runs at **max 2 stars** (disclosed in `HintDialog` when current stars = 3), keeping 3 stars as pure unassisted mastery while staying welcoming.
- **Web fallback:** **1 free hint per level** (reusing the exact same free-hint dialog state).
- **Technical hygiene:** Preload the rewarded ad in [admobDriver.ts](../../../src/engine/core/platform/admobDriver.ts) (with 1-hour expiry handling) and ship the GameAnalytics hint funnel events in the same release.
- **Fast fallback if owner wants zero new translations or zero free-hint logic before launch:** Ship **Option 2** first, then A/B test Option 1 (1 free hint) via GameAnalytics Remote Configs right after launch.

**Why Option 1 wins for v1.0.0:**
1. Directly solves the owner's root problem from Level `1-2` onward without bloating the `1-1` tutorial.
2. Preserves Nozvi's calm observatory feel (`alpha = 0.55` resting state, zero unsolicited modals, gentle struggle elevation).
3. Fixes the three hidden structural bugs (Reset wiping the timer, Endless having no hints, and 100–127 s wait on 4–5 piece levels).
4. Lets every new player experience the exact value of a hint once, removing "what does a hint even do?" hesitation before the first rewarded ad.
5. Stays 100% compliant with Google AdMob's rewarded-ad policy (explicit opt-in dialog + clear disclosure every time an ad is required).

---

## 8. Analytics Checklist to Add (Summary)

Implement in [telemetry.ts](../../../src/engine/core/platform/telemetry.ts), [levelTracker.ts](../../../src/application/levelTracker.ts), [gameAnalyticsDriver.ts](../../../src/infrastructure/gameAnalyticsDriver.ts), and [PlayScene.ts](../../../src/presentation/scenes/PlayScene.ts):
1. `hint_shown` (once per run when offered/highlighted; include `trigger` and `elapsedMs`).
2. `hint_tapped` (include `source: 'free' | 'ad'`, `wasHighlighted`, `elapsedMs`, `stars`).
3. `hint_dialog_action` (`'accept' | 'cancel'`, `source`).
4. `hint_ad_result` (`'rewarded' | 'dismissed' | 'unavailable'`) + optional GA `addAdEvent` wiring in [gameAnalyticsSdk.ts](../../../src/infrastructure/gameAnalyticsSdk.ts).
5. `hint_granted` (`source`, `hintsUsedInRun`) — **stop calling `tracker.moved()` for hints**.
6. Enrich `level_complete` with `hintsUsed`, `freeHintsUsed`, `adHintsUsed`, `hintOffered`.
7. Enrich `level_abandon` with `hintsUsed`, `hintOffered`, `hintTapped`, `hintUnavailableCount`.
8. *(For post-launch A/B testing)* Expose `isRemoteConfigsReady` and `getRemoteConfigsValueAsString` in [gameAnalyticsSdk.ts](../../../src/infrastructure/gameAnalyticsSdk.ts).

---

## 9. Questions the Owner Must Decide

1. **Free starter hint?** Do you want to give new players **1 free hint** to build trust (Option 1), keep hints **100% ad-gated** from the first tap (Option 2), or introduce hints explicitly in a **tutorial step** (Option 3)?
2. **Star rating on hinted levels:** If a player uses a hint before reaching 0 stars, should the level clear be capped at **max 2 stars** (recommended), **0 stars** (strictest), or **no star penalty**?
3. **Ad-icon / copy style on `?`:** When the hint costs an ad, should the top-right button stay a minimal **`?`** (with the ad explained in `HintDialog`), or show a small **video/play badge** on the `?` circle itself?
4. **Web build behavior:** Should production web show **1 free hint per level** (recommended) or keep hints **hidden on web** until/unless a web ad SDK (e.g., CrazyGames) is added?
5. **Endless mode:** Confirm hints should also be enabled in **Endless mode** (today they are blocked because Endless has no timer).
6. **Preloading & Chapter 3 linked-rotation polish:** Should **rewarded-ad preloading** (in `admobDriver.ts`) and a device check of **hints on Chapter 3 linked-rotation levels** be bundled into the hint discoverability release, or scheduled as a fast follow-up?
