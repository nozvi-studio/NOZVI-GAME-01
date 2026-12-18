# Nozvi (Mirror) — Non-Gameplay Visual Feedback & Game-Feel Audit

- **Date:** 2026-12-18
- **Environment:** `http://localhost:5173`, headless Chrome (`390x844 @2x`, design-to-CSS scale `390 / 720 = 0.5417 pt/design-px`, 0 runtime page errors)
- **Scope:** `LoadingScene` (+ DOM legal step), `MenuScene`, `LevelSelectScene`, all dialogs in `src/presentation/dialogs/` (`SettingsDialog`, `PauseDialog`, `LanguageSelectDialog`, `PrivacyDialog`, `HintDialog`, `WithdrawStatsDialog`), Victory/Result Card (`src/presentation/hud/Hud.ts`, `resultCardModel.ts`, `victorySequence.ts`), and scene transitions (`src/presentation/transitions/`, `SceneDirector.ts`).
- **Artifacts:** Screenshots and raw JSON measurements live in `visual-shots/` (next to this file).

---

## (a) Interactive Element Inventory & Checklist Matrix

Checklist key: **1** Press/Release/Cancel · **2** Affordance & Disabled/Locked "No" · **3** Tap Target >= 44x44 pt · **4** Motion/Tokens/Blocking/Double-Tap · **5** State Change · **6** Progress/Reward · **7** Loading · **8** Consistency · **9** Reduced Motion · **10** Juice Balance.

### 1. LoadingScene & Legal Step
| Element | Source | Measured Size (pt) | 1. Press | 2. Affordance | 3. >=44pt | 4. Motion | 5. State | 7. Load | 8. Consist. | 9. Reduced | 10. Juice | Evidence |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Full-screen fact tap (`swapFact`) | `LoadingScene.ts:125-126, 402-424` | 390 x 844 | FAIL (fires on `pointerdown`, no tap visual) | PASS ("Tap for another fact" hint) | PASS | FAIL (hard-coded `125ms` out/in) | PASS (text swaps) | PASS | FAIL | FAIL (instant cut, no fade) | PASS | `01-loading-progress.png` |
| "Tap to enter" button | `LoadingScene.ts:182-202` | 232 x 44 | FAIL (fires on `pointerdown`, zero press/release/cancel) | PASS (gold 3D bevel + glow) | PASS (44.0pt) | FAIL (abrupt spawn, no fade/scale) | PASS (opens legal) | PASS | FAIL (vs Menu primary) | FAIL (no fade) | PASS | `02-loading-tap-to-enter.png` |
| Legal Notice: Close (`✕`) | `legalAcceptance.ts:37-42`, `legal.css:45-58` | **40.0 x 40.0** | FAIL (no `:active` state) | PASS | **FAIL** | FAIL (no overlay open/close anim) | PASS | N/A | FAIL | FAIL | PASS | `03-legal-acceptance.png`, `metrics.json` |
| Legal Notice: Terms / Privacy links | `legalAcceptance.ts:49-53`, `legal.css:41` | inline text | FAIL (no `:active` state) | PASS (amber underline) | **FAIL** (~20pt tall) | N/A | UNVERIFIED (online opens external) | N/A | PASS | N/A | PASS | `03-legal-acceptance.png` |
| Legal Notice: Agree (`.legal-accept`) | `legalAcceptance.ts:67-75`, `legal.css:115-129` | 312.0 x 48.0 | PASS (`:active` `translateY(3px)` + bevel compression; native click cancel) | PASS | PASS | FAIL (no card close anim) | PASS | N/A | PASS | PASS | PASS | `03-legal-acceptance.png`, `04-legal-accept-pressed.png` |
| Offline Legal Viewer: Close (`✕`) | `legalViewer.ts:66-72`, `legal.css:45-58` | **40.0 x 40.0** | FAIL (no `:active` state) | PASS | **FAIL** | FAIL (no open/close anim) | PASS | N/A | FAIL | FAIL | PASS | `04b-legal-viewer.png`, `metrics.json` |

### 2. MenuScene
| Element | Source | Measured Size (pt) | 1. Press | 2. Affordance | 3. >=44pt | 4. Motion | 5. State | 8. Consist. | 9. Reduced | 10. Juice | Evidence |
|---|---|---|---|---|---|---|---|---|---|---|
| Language Pill (`langHitZone`) | `MenuScene.ts:154-183` | **65.9 x 31.2** | FAIL (fires on `pointerdown`, zero press state, no cancel, no audio cue) | PASS | **FAIL** (31.2pt H) | FAIL (instant dialog pop) | PASS (pill updates on select) | FAIL | FAIL | PASS | `05-menu-rest.png`, `08-language-select-open.png`, `09-menu-after-lang-change.png` |
| Settings Gear (`settingsBtn`) | `MenuScene.ts:188-200, 777-787` | 52.0 x 52.0 (visual 38.1pt) | FAIL (fires on `pointerdown` via 80ms yoyo; no `pointerout` cancel; no audio cue) | PASS | PASS | **FAIL** (double-tap opens 2 stacked dialogs; hard-coded 80ms/0.95) | PASS | FAIL | FAIL (yoyo ignores reduced) | PASS | `10-settings-open.png`, `metrics.json` (`settingsDoubleTapCount: 2`) |
| Primary Button (Continue / Start) | `MenuScene.ts:214-275` | 249.2 x 52.0 | PARTIAL (immediate `y+4, scale 0.97` on down, `pointerout` resets; missing `isPressed` guard so drag-in triggers `pointerup`) | PASS (tier-3 glow + 3D bevel) | PASS | PARTIAL (hard-coded `90ms` / `0.97` vs token `0.96`; `Back.easeOut` ignores reduced) | PASS | PARTIAL | FAIL | FAIL (sky particles spawn over button on press) | `05-menu-rest.png`, `06-menu-primary-pressed.png`, `metrics.json` |
| Secondary Button (Select Level) | `MenuScene.ts:280-327` | **249.2 x 41.6** | PARTIAL (immediate `y+3, scale 0.97` on down, `pointerout` resets; missing `isPressed` guard) | PASS | **FAIL** (41.6pt H) | PARTIAL (hard-coded `90ms` / `0.97`; ignores reduced) | PASS | PARTIAL | FAIL | FAIL (sky particles spawn over button) | `05-menu-rest.png`, `07-menu-secondary-pressed.png` |
| Center Emblem (`setupEmblemInteraction`) | `MenuScene.ts:930-947` | 140.8 x 140.8 | PARTIAL (fires on `pointerdown`, `*=1.06` 220ms yoyo; rapid taps compound `*=1.06`!) | PASS (easter egg) | PASS | FAIL (hard-coded 220ms, ignores reduced) | N/A | N/A | FAIL | PASS | `MenuScene.ts:930-947` |

### 3. LevelSelectScene (Galaxy Map)
| Element | Source | Measured Size (pt) | 1. Press | 2. Affordance | 3. >=44pt | 4. Motion | 6. Progress | 8. Consist. | 9. Reduced | 10. Juice | Evidence |
|---|---|---|---|---|---|---|---|---|---|---|
| Back Button (`backBtn`) | `LevelSelectScene.ts:330-338` | 52.0 x 52.0 | FAIL (zero `pointerdown` state, fires on `pointerup`, no `isPressed` / cancel) | PASS | PASS | PASS (director blocks input during 1000ms transition) | N/A | FAIL | PASS (director crossfades 150ms) | PASS | `16-map-rest.png`, `19-map-back-pressed.png` |
| Level Node — Completed / Current | `LevelSelectScene.ts:560-689`, `galaxyNode.ts` | 52.0 x 52.0 | FAIL (zero `pointerdown` scale/tint; drag threshold 12px cancels entry) | PASS (gold+silhouette+stars / cream+pulse+Play) | PASS | PASS (map-to-play ring + director block) | PASS (stars + silhouettes clear) | FAIL | PASS (pulse disabled) | PASS | `16-map-rest.png`, `17-map-current-pressed.png` |
| Level Node — Locked / Polishing | `LevelSelectScene.ts:648-673` | 52.0 x 52.0 | FAIL (zero press state) | PARTIAL (distinct padlock + toast, **no node shake/flash**) | PASS | FAIL (toast pops in with zero entrance anim, fixed 360px width) | N/A | FAIL | PASS | PASS | `18-map-locked-tap-toast.png`, `metrics-map-pause.json` |
| Floating "Play" Bubble (on current node) | `LevelSelectScene.ts:610-646` | 87.8 x 24.4 (visual) | **FAIL (not interactive at all!)** | **FAIL** (looks like a primary CTA pill, completely dead) | N/A | N/A | N/A | FAIL | PASS (bobbing disabled) | PASS | `16-map-rest.png`, `metrics-map-pause.json` (`mapPlayBubbleTapTransitioned: false`) |
| Endless Gate (`ChapterEndlessGate`) | `LevelSelectScene.ts:729-757`, `chapterEndlessGate.ts:201-222` | 68.3 x 74.8 | FAIL (no `pointerdown` state; only desktop `pointerover`/`pointerout`) | PARTIAL (dim + "Locked" badge; toast on tap, no shake) | PASS | PASS | UNVERIFIED (unlocked state) | FAIL | PASS | PASS | `16-map-rest.png` |
| Map Scroll / Chapter Reveal | `LevelSelectScene.ts:216-223, 877-936` | Full viewport | PASS (inertia scroll, 12px drag slop) | PASS | PASS | UNVERIFIED (`revealAll = true` bypasses fog/unlock) | FAIL (`ChapterTitleCard` overlaps node `1-7`; Ch.1 banner clips under header) | PASS | PARTIAL (unlock cuts instantly instead of fading) | FAIL (unlock blocks 3050ms when active) | `16-map-rest.png` |

### 4. Dialogs (`src/presentation/dialogs/`)
| Dialog & Element | Source | Measured Size (pt) | 1. Press | 2. Affordance | 3. >=44pt | 4. Motion | 5. State | 8. Consist. | 9. Reduced | 10. Juice | Evidence |
|---|---|---|---|---|---|---|---|---|---|---|
| **Shared `dialogCard` Close (`✕`)** (Settings, Privacy, WithdrawStats) | `dialogCard.ts:52-68` | **34.7 x 34.7** | FAIL (fires on `pointerdown`, zero press state, no cancel) | PASS | **FAIL** | **FAIL** (no open/close anim on card) | PASS | FAIL | FAIL | PASS | `10-settings-open.png`, `12-privacy-dialog.png`, `metrics.json` |
| **Settings:** Language Row (`btnHit`) | `SettingsDialog.ts:142-200` | **184.2 x 34.7** | FAIL (fires on `pointerdown`, zero press state, no cancel) | PASS | **FAIL** (34.7pt H) | FAIL (instant rebuild) | PASS (re-renders in new locale) | FAIL | FAIL | PASS | `10-settings-open.png`, `metrics.json` |
| **Settings:** Toggle Rows (Reduced Motion, Music, SFX, Haptics) | `dialogRows.ts:42-131` | 303.3 x 45.5 | FAIL (fires on `pointerdown`, no press squish, no thumb slide anim, no cancel) | PASS (clear gold ON vs navy OFF) | PASS (45.5pt) | FAIL (instant redraw) | PASS (immediate colour+thumb flip) | PASS | PASS | PASS | `10-settings-open.png`, `11-settings-music-toggled.png` |
| **Settings:** Privacy Link Row | `dialogRows.ts:6-39`, `SettingsDialog.ts:100` | 303.3 x 45.5 | FAIL (fires on `pointerdown`, zero press highlight, no cancel) | PASS | PASS (45.5pt) | FAIL (instant open) | PASS | FAIL | FAIL | PASS | `10-settings-open.png`, `12-privacy-dialog.png` |
| **Settings:** Danger Reset Button | `SettingsDialog.ts:105-125` | **281.7 x 39.0** | FAIL (fires on `pointerdown`, zero press state, no audio cue, no cancel) | PASS (red tint+border) | **FAIL** (39.0pt H) | FAIL (instant confirm open) | PASS | FAIL | FAIL | PASS | `10-settings-open.png`, `13-settings-delete-confirm.png` |
| **Settings Delete Confirm:** Cancel / Confirm | `SettingsDialog.ts:239-285` | **125.7 x 43.3** | FAIL (fires on `pointerdown`, zero press state, no audio cue, no cancel) | PASS (blue vs ruby red) | **FAIL** (43.3pt H) | FAIL (no open/close anim) | PASS | FAIL | FAIL | PASS | `13-settings-delete-confirm.png` |
| **LanguageSelectDialog:** Backdrop / Empty Panel | `LanguageSelectDialog.ts:28-31` | Full viewport | **FAIL (empty panel space closes dialog!)** | **FAIL** | N/A | FAIL (no open/close anim) | PASS | **FAIL** | FAIL | PASS | `08-language-select-open.png`, `metrics.json` (`before: 1, after: 0`) |
| **LanguageSelectDialog:** Close (`✕`) | `LanguageSelectDialog.ts:72-75`, `TextureFactory.ts:442` | **13.0 x 13.0** | FAIL (fires on `pointerdown`, zero press state) | PASS | **FAIL (13pt!)** | FAIL | PASS | **FAIL** | FAIL | PASS | `08-language-select-open.png` |
| **LanguageSelectDialog:** 10 Language Rows | `LanguageSelectDialog.ts:82-169` | **211.3 x 26.0** | FAIL (fires on `pointerdown`, desktop hover only, no cancel) | PASS (gold ring on active) | **FAIL (26pt H!)** | FAIL | PASS (re-renders menu/settings) | **FAIL** | FAIL | PASS | `08-language-select-open.png`, `09-menu-after-lang-change.png` |
| **PauseDialog:** Open/Close Motion & Backdrop | `PauseDialog.ts:387-415` | 325.0 x 307.7 | N/A | PASS | N/A | **FAIL** (open tween inside `addToggleRow` runs 2x or 0x; backdrop scales inside container exposing bright edges; inputs active during 120ms close; hard-coded 180ms/120ms) | PASS | FAIL | **FAIL** (ignores reduced motion) | PASS | `20-pause-mid-open.png`, `21-pause-open.png` |
| **PauseDialog:** Language Row & Music/SFX Toggles | `PauseDialog.ts:324-386` | **146.3x34.7** / **281.7x34.7** | FAIL (fires on `pointerdown`, no press state/anim) | PASS | **FAIL (34.7pt H)** | FAIL | PASS | FAIL (differs from `dialogRows.ts`) | FAIL | PASS | `21-pause-open.png`, `metrics-pause.json` |
| **PauseDialog:** Resume / Restart / Level Select | `PauseDialog.ts:127-274` | 270.8x47.7 / 132.2x47.7 | PARTIAL (immediate `y+2/3, scale 0.97` on down, `pointerout` resets; missing `isPressed` guard & audio cue on down) | PASS | PASS (47.7pt) | PARTIAL (hard-coded 90ms `Back.easeOut`, ignores reduced) | PASS | PARTIAL | FAIL | PASS | `21-pause-open.png`, `22-pause-resume-pressed.png` |
| **PrivacyDialog:** Link & Toggle Rows | `PrivacyDialog.ts:36-91` | 303.3 x 45.5 | FAIL (same as `dialogRows.ts`) | PASS | PASS | FAIL (no open/close anim) | PASS (copy appends "Copied") | FAIL | FAIL | PASS | `12-privacy-dialog.png` |
| **HintDialog:** Watch Ad / Cancel | `HintDialog.ts:83-165` | 270.8x47.7 / **270.8x39.0** | FAIL (zero `pointerdown` state, fires on `pointerup`, no cancel; `setLoading` doesn't disable `watchButton`) | PASS | Watch PASS / **Cancel FAIL (39pt)** | FAIL (no open/close anim, no close audio cue) | PARTIAL (`setLoading` dims to 0.5 + `...`) | FAIL | FAIL | PASS | `23-hint-dialog-open.png`, `24-hint-dialog-loading.png` |
| **WithdrawStatsDialog:** Copy / Turn Off / Cancel | `WithdrawStatsDialog.ts:21-50` | 303.3 x 45.5 | FAIL (same as `dialogRows.ts`) | **FAIL** (Spanish title overlaps Close `✕`; all 3 actions look like neutral chevron rows) | PASS | FAIL (no open/close anim) | PASS | FAIL | FAIL | PASS | `14-withdraw-stats-dialog.png` |

### 5. Victory / Result Card & HUD Non-Gameplay Controls
| Element | Source | Measured Size (pt) | 1. Press | 2. Affordance | 3. >=44pt | 4. Motion | 6. Progress/Reward | 8. Consist. | 9. Reduced | 10. Juice | Evidence |
|---|---|---|---|---|---|---|---|---|---|---|
| HUD Pause Button (`menuBtn`) | `Hud.ts:147-157, 464-474` | 52.0 x 52.0 | FAIL (fires on `pointerdown` via 80ms yoyo; **only circle scales, pause icon stays static**; no cancel; no audio) | PASS | PASS | FAIL (hard-coded 0.94 / 80ms) | N/A | FAIL (0.94 vs Menu 0.95 vs token 0.96) | FAIL | PASS | `Hud.ts:147-157, 464-474` |
| Victory Card: Select Level (`selectHit`) | `Hud.ts:368-375` | 118.1 x 49.8 | **FAIL** (zero `pointerdown` state, fires on `pointerup`, no `winCollapsing` guard!) | PASS | PASS | FAIL (race with `nextHit` collapse) | N/A | FAIL | PASS | PASS | `25-victory-card-new-best.png`, `metrics.json` |
| Victory Card: Next Level (`nextHit`) | `Hud.ts:390-399` | 165.8 x 49.8 | **FAIL** (zero `pointerdown` state, fires on `pointerup`) | PASS | PASS | FAIL (560ms collapse + 1500ms next-level = 2060ms) | N/A | FAIL | PARTIAL (collapse skips fade, cuts) | **FAIL** (4150ms arrival + 560ms exit) | `25-victory-card-new-best.png`, `26-victory-next-pressed.png` |
| Victory Card: Replay (`replayHit`) | `Hud.ts:417-424` | **87.2 x 34.7** | **FAIL** (zero `pointerdown` state, fires on `pointerup`) | PASS | **FAIL (34.7pt H)** | PASS | N/A | FAIL | PASS | PASS | `25-victory-card-new-best.png`, `metrics.json` |
| Victory Card: Star Count-Up & "New Best" | `Hud.ts:625-664` | N/A | N/A | N/A | N/A | FAIL (hard-coded 500ms/300ms star pop) | **FAIL** (unearned empty slots pop identically to earned stars; no star SFX/burst; "New Best" is only a thin gold border) | FAIL | PASS (instant show on reduced) | PARTIAL (card waits 3050ms + 1100ms) | `25-victory-card-new-best.png` |

### 6. Scene Transitions (`src/presentation/transitions/`, `SceneDirector.ts`)
| Aspect | Source | Measured Values | Checklist Result | Evidence |
|---|---|---|---|---|
| Input blocking & Skip-on-tap | `SceneDirector.ts:110, 160, 217, 229, 271-278` | Blocks input immediately; arms skip after `80ms`; enables input 1 frame after finish | **PASS** (well-engineered!) | `metrics-map-pause.json` (`menuToMapMidInputEnabled: { transitioning: true, menuInput: false }`) |
| Transition Durations | `designTokens.ts:263-275`, `routes.ts` | `menu-to-play` / `map-to-play` / `next-level`: **1500 ms**; `menu-to-map` / `map-to-menu` / `play-to-map` / `play-to-menu`: **1000 ms** | **FAIL (#10 Juice Balance)** — every route exceeds 400ms blocking (1000–1500ms), though tap-to-skip mitigates | `metrics-map-pause.json` (`mapToMenuMs: 1137`, `menuToMapMs: 3363` incl. asset prep) |
| Reduced Motion | `SceneDirector.ts:115-118, 166-170`, `designTokens.ts:264` | Replaces choreography with `150ms` linear camera alpha crossfade | **PASS (#9 Reduced Motion)** — textbook fade replacement! | `SceneDirector.ts:115-170` |

---

## (b) Findings List (Severity P0 – P3)

### P0 — Breaks Trust / Blocks Input / Functional Defects

#### [P0-1] `LanguageSelectDialog` dismisses when tapping empty space inside the modal panel, and has a 13x13 pt Close button & 26 pt rows
- **Location:** `src/presentation/dialogs/LanguageSelectDialog.ts:28-31, 72-75, 82-85, 135-146`; `src/presentation/TextureFactory.ts:442`
- **Evidence:**
  - `backdrop.on('pointerdown', () => this.close())` has no `createDialogPanelInput(...)` guard over the `460x700` panel. Live test tapping `(120, 250)` inside the panel dismissed the modal: `metrics.json` → `"langDialogEmptyPanelTap": { "before": 1, "after": 0 }`.
  - Close button uses raw `TEXTURE_KEYS.iconClose` (`24x24` design px = **`13.0 x 13.0 pt`** on 390px phone).
  - All 10 language rows are `rowH = 48` design px = **`26.0 pt`** tall (`08-language-select-open.png`).
- **Fix Proposal:**
  - Wrap panel with `createDialogPanelInput(this.scene, backdrop, modalW, modalH, () => this.close())`.
  - Add a `84x84` design px (`45.5 pt`) transparent hit zone centered on the close button (`modalW / 2 - 36, -modalH / 2 + 42`).
  - Increase `rowH` to `82` design px (`44.4 pt`) with a scrollable mask (or 2-column grid at `rowH = 82`, `modalW = 600`) so every row meets `>= 44 pt`.

#### [P0-2] Rapid double-tap on Menu Settings button stacks multiple `SettingsDialog` instances
- **Location:** `src/presentation/scenes/MenuScene.ts:198-200, 773-787`
- **Evidence:** `settingsBtn.on('pointerdown', () => this.animateButtonTap(this.settingsButton, () => this.openSettings()))` creates a new `SettingsDialog` after an `80ms * 2 = 160ms` yoyo tween without disabling input or checking if a dialog is already open. Live double-tap 30ms apart produced **2 stacked dialogs** with double-darkened backdrop (`metrics.json` → `"settingsDoubleTapCount": 2`, screenshot `10-settings-open.png`).
- **Fix Proposal:** Track `private activeDialog?: { close(): void }` on `MenuScene` (or guard with `if (this.settingsOpen) return;`), trigger on `pointerup` with an `isPressed` flag, and disable double-open until `onClose` fires.

#### [P0-3] Floating "Play" bubble above the current level node on `LevelSelectScene` is non-interactive
- **Location:** `src/presentation/scenes/LevelSelectScene.ts:568-571, 610-646`
- **Evidence:** The cream/cyan pill labeled `"Play"` (`162 x 45` design px) sits at `aboveY = -87` design px (`y = -109.5` to `-64.5`), completely outside `nodeSprite`'s `96x96` hit zone (`-48` to `+48`). Live click on the Play bubble center (`47 pt` above node `1-4`) did nothing (`metrics-map-pause.json` → `"mapPlayBubbleTapTransitioned": false`, screenshot `16-map-rest.png`).
- **Fix Proposal:** Make `bubble` interactive with a `180 x 82` design px hit zone forwarding to the same press/release handler as `nodeSprite` (respecting `this.dragged`).

#### [P0-4] `PauseDialog` open animation is placed inside `addToggleRow()`, running twice (or zero times) and scaling the full-screen backdrop
- **Location:** `src/presentation/dialogs/PauseDialog.ts:387-396, 399-415`
- **Evidence:**
  - Lines 387–396 (`setScale(0.94)`, `setAlpha(0)`, `180ms Back.easeOut`) sit inside `addToggleRow()`, so when `audio` is passed (2 rows), the open tween is created **twice**; when `audio` is omitted, **no open animation runs**.
  - Because `backdrop` is a child of `this.container`, scaling `this.container` to `0.94` shrinks the backdrop inside the viewport, exposing bright un-dimmed edges (`20-pause-mid-open.png`).
  - `close()` (`120ms Cubic.easeIn`) does not disable child interactivity during the tween, allowing re-taps during exit.
- **Fix Proposal:** Move `backdrop` outside the scaled card container (matching `Hud.ts`'s `winDim` pattern), move the open tween to the end of `open()`, fade `backdrop` alpha `0 -> 0.65` over `180ms` (`0 -> 0.65` over `150ms` in reduced motion, no scale), and disable all interactive children immediately on `close()`.

---

### P1 — Feels Cheap / Unresponsive / Hurts Game Feel

#### [P1-1] Pervasive missing `pointerdown` visual press feedback across almost all non-gameplay controls
- **Location:**
  - `LoadingScene.ts:190` ("Tap to enter" fires on `pointerdown`, zero visual state)
  - `MenuScene.ts:179` (Language pill fires on `pointerdown`, zero visual state)
  - `LevelSelectScene.ts:335` (Back button), `665` (all Level Nodes), `chapterEndlessGate.ts:210` (Endless Gate — only desktop `pointerover`)
  - `Hud.ts:372, 394, 420` (Victory Card: Select Level, Next Level, Replay — `26-victory-next-pressed.png` is pixel-identical to rest `25-victory-card-new-best.png`)
  - `dialogCard.ts:67` (Close `✕`), `dialogRows.ts:29, 112` (all link & toggle rows), `SettingsDialog.ts:123, 185, 256, 278` (Language row, Reset, Cancel, Delete), `HintDialog.ts:159` (Watch Ad, Cancel), `legal.css:45-58` (`.legal-close`)
- **Evidence:** Screenshots `17-map-current-pressed.png`, `19-map-back-pressed.png`, `26-victory-next-pressed.png` show zero visual change while pointer is held down.
- **Fix Proposal:** Introduce a single shared `bindPressFeedback(zone, visualTarget, onConfirm, opts)` helper using `ANIM_TOKENS`:
  - `pointerdown`: immediate 1-frame press (`scale = ANIM_TOKENS.scale.buttonTapped` = `0.96`, `y += 3` for 3D buttons or `alpha = 0.8` for flat rows), set `pressed = true`, play `tap` cue.
  - `pointerout` / `pointerupoutside`: reset `scale = 1`, `y = baseY`, `alpha = 1`, `pressed = false` (drag-off cancel).
  - `pointerup`: only if `pressed`, reset via `ANIM_TOKENS.duration.buttonTapMs` (`90ms`, `cubicOut`, or instant under reduced motion) and fire `onConfirm()`.

#### [P1-2] Six dialogs have zero open/close motion — abrupt pop-in/pop-out
- **Location:** `dialogCard.ts:11-71`, `SettingsDialog.ts:206-297`, `LanguageSelectDialog.ts:20-177`, `PrivacyDialog.ts:25-100`, `HintDialog.ts:27-111`, `WithdrawStatsDialog.ts:10-50`, `legal.css:8-109`
- **Evidence:** Every dialog except `PauseDialog` snaps in at alpha 1 / scale 1 and calls `.destroy()` / `root.remove()` instantly on close (`metrics.json` confirms `legal.overlayStyle.animation: "none"`).
- **Fix Proposal:** Standardize modal open/close in `dialogCard.ts` (and a shared helper for `HintDialog` / `LanguageSelectDialog` / `PauseDialog`) using `MOTION_FAMILIES.ui.standardMs` (`200ms`) open (`card scale 0.94 -> 1`, `alpha 0 -> 1`, `cubicOut`; separate `backdrop alpha 0 -> 0.65`) and mirrored `150ms` close (`scale 1 -> 0.94`, `alpha 1 -> 0`, `cubicIn`, inputs disabled during exit). Under `isReducedMotion()`, keep scale at `1` and crossfade alpha over `FEEDBACK_TOKENS.reducedFadeMaxMs` (`150ms`). Add CSS `@keyframes` fade/scale (`200ms` / `150ms`, `prefers-reduced-motion` fade-only) to `.legal-overlay` & `.legal-notice-card`.

#### [P1-3] Multiple tap targets fall below the 44x44 pt mobile minimum
- **Location & Measured Values (at 390x844):**
  - `LanguageSelectDialog` Close (`LanguageSelectDialog.ts:72`): **`13.0 x 13.0 pt`**
  - `LanguageSelectDialog` rows (`LanguageSelectDialog.ts:83`): **`211.3 x 26.0 pt`**
  - `MenuScene` Language Pill (`MenuScene.ts:154-155`): **`65.9 x 31.2 pt`**
  - `dialogCard` Close (`dialogCard.ts:65`): **`34.7 x 34.7 pt`**
  - `SettingsDialog` Language Row (`SettingsDialog.ts:183`): **`184.2 x 34.7 pt`**
  - `PauseDialog` Language & Audio Rows (`PauseDialog.ts:324, 379`): **`146.3 x 34.7 pt`**, **`281.7 x 34.7 pt`**
  - Victory Card Replay (`Hud.ts:418`): **`87.2 x 34.7 pt`**
  - `SettingsDialog` Reset (`SettingsDialog.ts:120`) & `HintDialog` Cancel (`HintDialog.ts:90`): **`39.0 pt`** tall
  - `.legal-close` (`legal.css:49-50`): **`40.0 x 40.0 pt`**
  - `MenuScene` Secondary Button (`MenuScene.ts:281`): **`249.2 x 41.6 pt`**
  - `SettingsDialog` Delete Confirm Cancel/Confirm (`SettingsDialog.ts:254, 276`): **`125.7 x 43.3 pt`**
- **Fix Proposal:** Enforce `>= 82` design px (`44.4 pt`) on every Phaser hit zone (`LAYOUT_TOKENS.buttonSizes.minTouchArea` is already `96` design px = `52 pt` in `designTokens.ts:158` — use it!), and change `.legal-close` in `legal.css:49-50` from `40` to `44` (`calc(var(--legal-u) * 44)`).

#### [P1-4] `MenuScene` ignores `reducedMotion` on MIRROR logo drop-in, idle bobbing, sheen sweep, letter jiggle, and sky ripples
- **Location:** `src/presentation/scenes/MenuScene.ts:384-659, 683-771`
- **Evidence:** Live test with `reducedMotion: true` (`metrics.json` → `"menuReducedMotion": { "before": { "logoY": 76.90, "activeTweens": 26 }, "after": { "logoY": 74.97, "activeTweens": 4 } }`) proves the logo still runs 26 drop-in tweens and continues bobbing vertically (`76.90 -> 74.97`), while `4500ms` sheen sweeps and `6500ms` letter jiggles keep firing.
- **Fix Proposal:** When `isReducedMotion()` is true, place the logo letters and reflection at their final resting pose and fade `mirrorLogoContainer` in over `150ms` (`FEEDBACK_TOKENS.reducedFadeMaxMs`); skip the idle bobbing tween, sheen timer, jiggle timer, and sky stardust/ripple particles.

#### [P1-5] Victory Card reward feedback feels flat: unearned star slots pop identically, "New Best" is barely visible, and `selectHit` lacks collapse guard
- **Location:** `src/presentation/hud/Hud.ts:368-399, 625-664`; `src/presentation/feedback/victorySequence.ts:12-29`
- **Evidence:**
  - `Hud.ts:633-643` runs the exact same `scale: 0 -> 1, angle: -40 -> 0` `500ms Back.easeOut` tween on **all 3 star containers**, even when `earned === false` (empty slots spin and pop!). No per-star chime or particle burst.
  - `Hud.ts:659-663` signals a "New Best" time **only** by changing the Best pill border from `0xffffff @ 0.25` to `0xffc857 @ 1.0` (`25-victory-card-new-best.png`) — no `"NEW BEST"` badge, pulse, or glint.
  - `selectHit` (`Hud.ts:372`) has no `if (this.winCollapsing) return;` guard, unlike `nextHit` and `replayHit`.
  - Total wait before card is settled is `3050ms + 1100ms = 4150ms`, then `Next Level` adds `560ms` collapse + `1500ms` transition.
- **Fix Proposal:** Keep empty star slots visible at `scale: 1` and only animate `star.lit` (`scale: 0 -> 1.18 -> 1`, `320ms`, `220ms` stagger, with soft chime + 6-spark burst); add a small gold `"NEW"` pill badge + `1.0 -> 1.08 -> 1.0` pop (`260ms`) on `winBestPill` when `model.best.highlight` is true; add `if (this.winCollapsing) return;` to `selectHit`; trim `VICTORY_COLLAPSE_MS` from `560ms` to `260ms`.

#### [P1-6] Locked nodes & Endless Gate lack localized "no" motion feedback on tap
- **Location:** `src/presentation/scenes/LevelSelectScene.ts:667-673, 749-752, 1157-1187`
- **Evidence:** Tapping locked node `1-5` plays audio and spawns a toast at the bottom (`y = 1160`), but the node itself stays completely motionless (`metrics-map-pause.json` → `cx: 180, sx: 1` before and after; `18-map-locked-tap-toast.png`). The toast itself snaps in with zero entrance animation.
- **Fix Proposal:** On locked tap, run a horizontal reject shake on the node/gate (`±FEEDBACK_TOKENS.shakePx` = `6px`, `FEEDBACK_TOKENS.shakeMs` = `180ms`, `3` cycles; under reduced motion, a `150ms` border flash). Animate `toastContainer` in with `alpha 0 -> 1, dy +14 -> 0` over `150ms` (`cubicOut`) and size its background dynamically to `toast.width + 48`.

---

### P2 — Polish & Visual Integrity

#### [P2-1] `WithdrawStatsDialog` title overlaps the Close `✕` button in Spanish (and other long locales), and all 3 actions look identical
- **Location:** `src/presentation/dialogs/dialogCard.ts:42-50`; `src/presentation/dialogs/WithdrawStatsDialog.ts:21-50`
- **Evidence:** Screenshot `14-withdraw-stats-dialog.png` shows `"¿Desactivar las estadísticas?"` directly colliding with the circular `✕` button. All three rows (`Copiar`, `Desactivar`, `Cancelar`) use identical white chevron link rows (`›`), giving no hierarchy between confirm/destructive and cancel.
- **Fix Proposal:** In `dialogCard.ts:42`, add `wordWrap: { width: modalW - 180 }` (or reduce font size to `30px` when `title.width > modalW - 180`) so titles never touch the close button. In `WithdrawStatsDialog.ts`, style `confirm` as a danger/amber button and `cancel` as a secondary glass button.

#### [P2-2] `ChapterTitleCard` ("I / Genesis / DWARF GALAXY") overlaps locked node `1-7`, and Chapter I banner collides with the map header
- **Location:** `src/presentation/scenes/LevelSelectScene.ts:188, 434-443, 1025`
- **Evidence:** Screenshot `16-map-rest.png` clearly shows `DWARF GALAXY` sitting directly over node `1-7`'s padlock, and `Chapter I · Genesis` bleeding directly behind `"Prophecy Constellations"` in the semi-transparent header.
- **Fix Proposal:** Increase header opacity or add a top mask/offset (`maxY = safe.top + 88`) so the first chapter pill starts cleanly below the header, and adjust `snapToRowGap` in `LevelSelectScene.ts:1025` to verify clearance against single-column centered nodes (like `1-7`).

#### [P2-3] `HintDialog.setLoading(true)` dims Watch button without disabling interaction, and `close()` omits close audio cue
- **Location:** `src/presentation/dialogs/HintDialog.ts:96-111`
- **Evidence:** `setLoading(true)` sets `watchButton.setAlpha(0.5)` (`24-hint-dialog-loading.png`) but leaves its `Zone` interactive, allowing double-tap spam while the ad loads. `close()` does not call `playUiCue(this.scene, 'close')`.
- **Fix Proposal:** Store `watchZone`, call `watchZone.disableInteractive()` when `loading` is true (re-enable on `false`), and call `playUiCue(this.scene, 'close')` in `close()`.

#### [P2-4] Inconsistent button press tokens & HUD Pause icon desync
- **Location:** `MenuScene.ts:248, 303, 780-782`, `PauseDialog.ts:133, 197, 250`, `Hud.ts:154-156, 464-474`, `designTokens.ts:248, 258`
- **Evidence:** `ANIM_TOKENS` defines `buttonTapMs: 90` and `buttonTapped: 0.96`, yet:
  - `MenuScene` primary/secondary use hard-coded `0.97` / `90ms`; `settingsButton` uses `0.95` / `80ms`.
  - `Hud.ts` `animateButtonTap` uses `0.94` / `80ms` and targets only `menuBtn` (circle), leaving `menuIcon` (`iconPause`) unscaled!
  - `PauseDialog` duplicates `createToggleRow` locally instead of reusing `dialogRows.ts`.
- **Fix Proposal:** Import `ANIM_TOKENS.duration.buttonTapMs` (`90`) and `ANIM_TOKENS.scale.buttonTapped` (`0.96`) everywhere; target `this.menuButton` container in `Hud.ts:155`; reuse `dialogRows.ts` in `PauseDialog`.

#### [P2-5] `MenuScene` cosmic sky ripples/particles spawn on top of UI buttons when pressing Continue / Select Level
- **Location:** `src/presentation/scenes/MenuScene.ts:664-667`
- **Evidence:** `06-menu-primary-pressed.png` shows yellow/white star particles bursting directly over the `"Continue"` label because `this.input.on('pointerdown', ...)` fires even when a UI button zone handled the pointer.
- **Fix Proposal:** Use `(pointer, currentlyOver)` in `this.input.on('pointerdown', (pointer, over) => { if (over.length > 0) return; ... })` so sky ripples only spawn when tapping open sky.

---

### P3 — Nits / Polish Opportunities

#### [P3-1] `LoadingScene` hard-codes fade/fact timings and cuts abruptly in reduced motion
- **Location:** `src/presentation/scenes/LoadingScene.ts:30-31, 133, 231-238, 410-423`
- **Evidence:** `FADE_MS = 300` (vs `ANIM_TOKENS.duration.sceneFadeMs = 240`), `fadeIn(400)`, and `125ms` fact swap are hard-coded. Under `isReducedMotion()`, both `leave()` and `swapFact()` cut instantaneously instead of using a `<= 150ms` fade.
- **Fix Proposal:** Reference `ANIM_TOKENS.duration.sceneFadeMs` (`240ms`) and `FEEDBACK_TOKENS.reducedFadeMaxMs` (`150ms` fade in reduced motion).

#### [P3-2] Toggle switches in `dialogRows.ts` and `PauseDialog.ts` snap instantaneously without thumb glide
- **Location:** `src/presentation/dialogs/dialogRows.ts:71-125`; `src/presentation/dialogs/PauseDialog.ts:353-385`
- **Evidence:** Track and thumb redraw at their new x-position (`±17px`) in a single frame.
- **Fix Proposal:** Tween thumb x from `-17` to `+17` over `120ms` (`cubicOut`) in normal motion (instant or `80ms` alpha crossfade in reduced motion).

#### [P3-3] `MenuScene` center emblem rapid taps compound `scaleX: '*=1.06'`
- **Location:** `src/presentation/scenes/MenuScene.ts:938-945`
- **Evidence:** Relative `'*=1.06'` yoyo without killing prior tweens causes the emblem to grow permanently if tapped rapidly while mid-tween.
- **Fix Proposal:** Store `emblemBaseScale * layout.emblemScale`, call `killTweensOf(graphics)`, and tween to absolute `base * 1.06` -> `base`.

---

## (c) Top-5 Priorities

1. **Fix `LanguageSelectDialog` panel dismiss bug & undersized targets (`P0-1`)** — Tapping empty space inside the modal closes it, Close `✕` is `13x13 pt`, and rows are `26 pt` tall. Highest mobile usability risk.
2. **Create a unified button/row press-feedback helper and wire it to all non-gameplay interactive controls (`P1-1`, `P2-4`)** — Fixes dead-feeling presses on Victory Card, Level Select nodes/back/gate, Dialog rows/close buttons, HintDialog, and Loading "Tap to enter", while eliminating token drift (`0.94`/`0.95`/`0.97`).
3. **Standardize dialog open/close transitions & fix `PauseDialog` backdrop-scaling / double-tween bug (`P0-4`, `P1-2`)** — Gives Settings, Privacy, Language, Hint, WithdrawStats, and Pause cohesive, reduced-motion-safe 200ms/150ms open/close motion with stationary backdrop dimming and input lock during exit.
4. **Prevent Settings double-tap stacking (`P0-2`) and make the Level Select "Play" bubble tappable (`P0-3`)** — Both are immediate trust-breakers that players hit naturally on mobile.
5. **Upgrade Victory Card reward feedback & Locked Node "no" feedback (`P1-5`, `P1-6`)** — Stop empty star slots from popping, celebrate "New Best" visibly, add `180ms` reject shake on locked nodes, and guard `selectHit` during win-card collapse.

---

## Unverified Items

- **Native Capacitor haptics & AdMob rewarded ad flow:** Running in desktop headless Chrome (`Capacitor.isNativePlatform() === false`), so native haptic pulses, AdMob privacy options row (`ads.privacyOptionsRequired()`), and real rewarded ad callbacks in `HintDialog` remain **UNVERIFIED**.
- **Sealed-chapter fog & `playChapterUnlock()` ceremony:** `LevelSelectScene.ts:175` currently hard-codes `this.revealAll = data.revealAll ?? true`, bypassing fog and `playChapterUnlock()`. Visual rendering of the fog lift and 3050ms unlock glide is **UNVERIFIED** live (audited from source only).
- **Online external Legal URLs (`openLegalDocument`):** Only the offline bundled viewer (`showBundledLegalDocument`, `04b-legal-viewer.png`) was captured; opening external `dev.nozvi.pages.dev` URLs in a system browser is **UNVERIFIED**.
- **Chapter 1 unlocked Endless Gate visual:** Only the locked Endless Gate (`16-map-rest.png`) was captured live; the unlocked pulsing/orbiting-sparks state was audited from `chapterEndlessGate.ts:69-91` only (**UNVERIFIED** live).
