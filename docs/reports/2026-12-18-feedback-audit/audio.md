# Nozvi — Strict Game-Feel Audit of Audio Feedback

- **Date:** 2026-12-18
- **Branch / State:** `release/v1.0.0` (read-only audit; zero repo files modified)
- **Scope:** Gameplay + UI audio feedback, mix/loudness/spectrum, timing/latency, music flow, settings, pitch/key consistency, and haptics alignment.
- **Evidence Basis:** Static code audit (`file:line`), Python DSP measurements on all 39 SFX WAVs (`public/audio/sfx/`) and all 3 music M4As (`public/audio/*.m4a`, decoded via Web Audio), and live headless Chrome CDP runtime checks against `http://localhost:5173`.
- **Owner Principles (from `STATUS.md` §Audio):** C minor pentatonic, soft felt piano, ElevenLabs takes, harsh sounds unacceptable, short SFX must be native (not cut), mix matters most.

---

## (a) Full Event → Sound → Haptic Map

### Gameplay Events

| Event / Player Action | Source (`file:line`) | SFX Key & Gain | Delay / Latency | Haptic (`hapticCues.ts`) | Flags |
| --- | --- | --- | --- | --- | --- |
| Lift piece (`lift`) | `PlayScene.ts:418`, `audioCues.ts:45-47` | `kalimba` @ `0.28 × 0.8` (`pieceSemitones`) | 0 ms (+≤7.2 ms file lead) | `impact('light')` | **COLLISION** (same key as place/settle/return; only level/pitch differs) |
| Place piece off-target (`snap`, `!onTarget`) | `PlayScene.ts:443`, `audioCues.ts:52-54` | `kalimba` @ `0.55 × 0.8` (`pieceSemitones`) | 0 ms | `impact('light')` | **COLLISION** (same key as lift/settle; soft distinction from lock relies on short vs ring) |
| Lock piece on-target (`snap`, `onTarget`) | `PlayScene.ts:443`, `audioCues.ts:49-51` | `kalimba-ring` @ `0.80 × 0.8` + echo `0.24 × 0.8` at `380 ms` | 0 ms + 380 ms echo | `impact('medium')` | OK (strong positive reward; **no round-robin** for pieces 0, 3, 4, 5 — see F-06) |
| Settle temporary (`settle-temporary`) | `audioCues.ts:56-58` | `kalimba` @ `0.40 × 0.8` (`pieceSemitones`) | 0 ms | `impact('light')` | **COLLISION** (nearly identical to `place` at `0.55` — only 2.8 dB quieter) |
| Return piece to tray (`return`) | `audioCues.ts:59-61` | `kalimba` @ `0.30 × 0.8` (`rate / 2`, oct down) | 0 ms | **NONE** (haptic mismatch) | **HAPTIC GAP** (suppressed during `reset` as intended) |
| Rotate piece (double-tap / hold-rotate) | `PlayScene.ts:636,651`, `audioCues.ts:62-65` | `tick` @ `0.40 × 0.8` (`rate: 1.05`) | 0 ms | `impact('light')` | **COLLISION** (same `tick` as UI tap; linked rotation emits N haptics for 1 tick) |
| Rotate piece (HUD Rotate button) | `Hud.ts:238-240`, `PlayScene.ts:283-290` | `tick` @ `0.40 × 0.8` (`rate: 1.05`) | **+160 ms** (`animateButtonTap` 80 ms yoyo!) | `impact('light')` at +160 ms | **LATENCY BUG** + **COLLISION** |
| Rotate blocked (`rotate-blocked`) | `audioCues.ts:66-68`, `feedbackEvents.ts:54` | `thud` @ `0.60 × 0.8` | 0 ms (+160 ms via HUD btn) | `notify('warning')` | **COLLISION** (same `thud` as UI locked) |
| Overlap turns into hole (`overlap-hollow`) | `audioCues.ts:69-71`, `feedbackEvents.ts:91` | `hollow` @ `0.60 × 0.8` | `60 ms` + **up to 170.6 ms file lead = 231 ms** | **NONE** | **HAPTIC GAP** + **231 ms LATENCY** |
| Odd (3+) overlap fills back in (`overlap-revive`) | `audioCues.ts:72-74`, `feedbackEvents.ts:92` | `shimmer` @ `0.60 × 0.8` | `60 ms` | **NONE** | **HAPTIC GAP** + `shimmer-1` is **+19.7c sharp** |
| Reset board (HUD Reset button) | `Hud.ts:215-217`, `audioCues.ts:75-77` | `swish` @ `0.40 × 0.8` | **+160 ms** (`animateButtonTap`) + **106.8 ms file lead = 267 ms** | `impact('light')` at +160 ms | **LATENCY BUG**; **SILENT** if board already empty (`transition.accepted === false`) |
| Undo | N/A | N/A | N/A | N/A | Not implemented in codebase (`STATUS.md:49`) |
| Hint granted (`grantHint`) | `PlayScene.ts:602-609` | Plays piece's `snap` (`kalimba-ring` + echo) | 0 ms after ad closes | `impact('medium')` | OK (reuses lock-in cue; no distinct "magic hint" flourish) |
| Hint `?` button charging sparks | `PlayScene.ts:560-565`, `HintButton.ts:166` | **SILENT** | — | **NONE** | Acceptable (avoids spam every spark) |
| Hint `?` button UNLOCKING (lost star flies in & blooms) | `PlayScene.ts:536-537`, `HintButton.ts:178-321` | **SILENT** | — | **NONE** | **SILENT (P2)** — major visual celebration (flying star + bloom + sparks) has zero audio |
| Time-bar star lost (`dropStar`) | `TimeBar.ts:93-124` | **SILENT** | — | **NONE** | **SILENT (P3)** — deliberate restraint may be fine, but losing a star has zero audio cue |
| Level start toast (`showLevelStartToast`) | `PlayScene.ts:931-1019` | **SILENT** | — | **NONE** | Acceptable |
| Tap empty sky/board (`spawnCosmicInteraction`) | `PlayScene.ts:421` | **SILENT** | — | **NONE** | Acceptable (ambient ripple) |
| Tutorial blocked tap (`tutorialAllows`) | `PlayScene.ts:787-794` | **SILENT** (comment says "not silent" — visual only) | — | **NONE** | **SILENT (P2)** |
| Tutorial "Got it" / "Skip" buttons | `TutorialCoach.ts:496,542` | **SILENT** | — | **NONE** | **SILENT (P2)** |
| Victory (`won` → `playVictory`) | `FeedbackDirector.ts:316-320`, `audioCues.ts:91-111` | 3 rotated `kalimba-ring` outros (7–8 notes, 0–2890 ms) @ `0.75 × gain × 0.8` + `music.duck(0.55, 5000)` | Fires at `burstAtMs = 1300 ms` (0 ms if reduced motion) | `notify('success')` at `1300 ms` | **LEAKS ON REPLAY** (see F-01); ducking persists on same-chapter Next |
| Result card stars popping in (1–3 stars) | `Hud.ts:625-644` | **SILENT** (overlaps tail of piano outro at `3550 / 3850 / 4150 ms`) | — | **NONE** | **SILENT (P3)** — acceptable if piano outro carries the moment, but outro ends by ~3.5–4.2 s |

### UI & System Events

| Screen / Element / Event | Source (`file:line`) | SFX Key & Gain | Delay / Latency | Haptic | Flags |
| --- | --- | --- | --- | --- | --- |
| Loading complete → Menu transition | `LoadingScene.ts:225-239` | **SILENT** (only `music-sky` 1000 ms fade-in) | — | **NONE** | Acceptable (calm entry) |
| Loading: tap to swap cosmic fact | `LoadingScene.ts:126,402` | **SILENT** | — | **NONE** | **SILENT (P3)** |
| Loading: "Tap to Enter" button | `LoadingScene.ts:190-202` | **SILENT** | — | **NONE** | **SILENT (P2)** |
| Terms / Legal acceptance overlay (open, Agree, Close, links) | `legalAcceptance.ts:42,52,71`, `legalViewer.ts:72` | **SILENT** (DOM overlay) | — | **NONE** | **SILENT (P2)** |
| Menu: Continue / Play primary button | `MenuScene.ts:245-246` | `tick` (`ui:tap`) @ `0.40 × 0.8` | 0 ms (pointerdown) | **NONE** | **DROPPED ON FIRST TOUCH** (ctx suspended — F-02); buried under `music-sky` (F-03) |
| Menu: Select Level secondary button | `MenuScene.ts:300-301` | `tick` (`ui:tap`) @ `0.40 × 0.8` | 0 ms | **NONE** | Buried under `music-sky` |
| Menu: Hero emblem tap resonance | `MenuScene.ts:932-933` | `tick` (`ui:tap`) @ `0.40 × 0.8` | 0 ms | **NONE** | **COLLISION** (uses dry `tick` instead of musical `bell`/`kalimba`) |
| Menu: Language pill button | `MenuScene.ts:179-183` | `tap-soft` (`ui:open`) via `LanguageSelectDialog` | 0 ms | **NONE** | OK (no double-fire) |
| Menu: Settings gear button | `MenuScene.ts:198-200,777-786` | `tap-soft` (`ui:open`) via `SettingsDialog` | **+160 ms** (`animateButtonTap` 80 ms yoyo) | **NONE** | **LATENCY BUG** (no `tap` on press, 160 ms wait) |
| Settings: Toggle rows (Reduced Motion, Music, SFX, Haptics) | `dialogRows.ts:120-121`, `SettingsDialog.ts:62-98` | `tick` (`ui:tap`) @ `0.40 × 0.8` | 0 ms | **NONE** | **COLLISION** (ON vs OFF identical); SFX ON plays confirm `tick`; SFX OFF silent |
| Settings: Language row | `SettingsDialog.ts:185-194` | `tick` (`ui:tap`) **+** `tap-soft` (`ui:open`) at 0 ms | 0 ms | **NONE** | **DOUBLE-SOUND** (two cues stacked at 0 ms) |
| Settings: Privacy link row | `SettingsDialog.ts:100`, `dialogRows.ts:30`, `PrivacyDialog.ts:27` | `tick` (`ui:tap`) **+** `tap-soft` (`ui:open`) at 0 ms | 0 ms | **NONE** | **DOUBLE-SOUND** |
| Settings: Reset Progress (danger) button | `SettingsDialog.ts:123-125` | **SILENT** | — | **NONE** | **SILENT (P1)** — destructive action button gives zero audio feedback |
| Settings: Delete Confirmation dialog open / Cancel / Backdrop | `SettingsDialog.ts:206-258` | **SILENT** | — | **NONE** | **SILENT (P1)** |
| Settings: Confirm Delete button | `SettingsDialog.ts:278-284` | `tap-soft` (`ui:close`) only (from `this.close()`) | 0 ms | **NONE** | **COLLISION** (destructive wipe sounds like closing a dialog) |
| Dialog Open vs Close (Settings, Pause, Privacy, Language, WithdrawStats) | `uiCues.ts:14-16` | `tap-soft` @ `0.35 × 0.8` (IDENTICAL key, rate, vol) | 0 ms | **NONE** | **COLLISION (P1)** — open and close are 100% indistinguishable by ear |
| Language picker: select a language | `LanguageSelectDialog.ts:139-145` | `tick` + `tap-soft` (close) + `tap-soft` (parent close/open) | 0 ms | **NONE** | **DOUBLE-SOUND** (`tick` + `tap-soft`; 2nd/3rd `tap-soft` dropped by 40 ms gap) |
| Privacy dialog: link rows (Copy ID, Policy, Terms, Ad Choices) | `PrivacyDialog.ts:63-78`, `dialogRows.ts:30` | `tick` (`ui:tap`) | 0 ms | **NONE** | OK |
| Level Select: Back button | `LevelSelectScene.ts:335-336` | `tick` (`ui:tap`) on `pointerup` | on release | **NONE** | **COLLISION** (same as forward/confirm) |
| Level Select: Unlocked level node / Endless gate | `LevelSelectScene.ts:674,739` | `bell` (`ui:node`) @ `0.50 × 0.8` (G5) | on release | **NONE** | Consonant with `music-sky` (G maj), but −6.9 dB below music |
| Level Select: Locked / Polishing node / Locked Endless gate | `LevelSelectScene.ts:668,671,749` | `thud` (`ui:locked`) @ `0.50 × 0.8` | on release | **NONE** | **COLLISION** (same as `rotate-blocked`); 88.5% energy <300 Hz (lost on phone) |
| Level Select: Chapter switch | `LevelSelectScene.ts` | N/A (continuous vertical scroll map; no chapter switch buttons) | — | — | N/A |
| Level Select: Chapter Unlock celebration (fog lift + 1.1 s burst) | `LevelSelectScene.ts:891` | `tap-soft` (`ui:open`) @ `0.35 × 0.8` | 0 ms | **NONE** | **COLLISION (P1)** — major chapter unlock plays a tiny 90 ms dialog tap! |
| Play HUD: Pause button | `Hud.ts:154-156` | `tap-soft` (`ui:open`) via `PauseDialog` | **+160 ms** (`animateButtonTap`) | **NONE** | **LATENCY BUG** |
| Pause Dialog: Resume / Restart / Level Select buttons | `PauseDialog.ts:131-267` | `tap-soft` (`ui:close`) ONLY after 90 ms tween | **+90 ms** after `pointerup` | **NONE** | **LATENCY BUG** + **SILENT PRESS** |
| Pause Dialog: Music / SFX toggles | `PauseDialog.ts:380-385` | `tick` (`ui:tap`) after `onChange(on)` | 0 ms | **NONE** | SFX ON confirms with `tick`; SFX OFF silent; ON vs OFF identical |
| Play HUD: Hint `?` button (active) | `HintButton.ts:78-80`, `HintDialog.ts:29` | `tick` (`ui:tap`) **+** `tap-soft` (`ui:open`) at 0 ms | 0 ms | **NONE** | **DOUBLE-SOUND** |
| Play HUD: Hint `?` button (idle / locked) | `HintButton.ts:81-84` | `thud` (`ui:locked`) | 0 ms | **NONE** | OK (matches locked semantic) |
| Hint Dialog: Watch / Cancel buttons | `HintDialog.ts:159-162` | `tick` (`ui:tap`) on `pointerup` | on release | **NONE** | OK |
| Hint Dialog: Backdrop dismiss (`close()`) | `HintDialog.ts:40,106-111` | **SILENT** (missing `playUiCue('close')`) | — | **NONE** | **SILENT (P2)** |
| Hint Dialog: No ad available (`showNoAd`) | `HintDialog.ts:102-104` | **SILENT** | — | **NONE** | **SILENT (P2)** |
| Result Card: Level Select / Next / Replay buttons | `Hud.ts:373,396,422` | `tick` (`ui:tap`) on `pointerup` | on release | **NONE** | OK (Replay leaks outro — see F-01) |
| Scene transitions (Menu ↔ Map ↔ Play ↔ Next) | `SceneDirector.ts:99,145` | Music fade/gap only (`700 ms` out, `600 ms` gap, `700 ms` in); **no transition SFX** | — | **NONE** | Clean & meditative |

---

## (b) Loudness, Spectrum & Effective Mix Table

Measured by `measure_all.py` and `measure_music.py` (ITU-R BS.1770-4 K-weighted LUFS, sample peak dBFS, active RMS crest factor, Welch spectral bands).

### Music Tracks (`AUDIO_TOKENS.musicVolume = 0.45` = −6.94 dB)

| Track | Screens | Dur (s) | File LUFS | File Peak | Crest (dB) | <150 Hz | 300–2k Hz (phone) | 2–5k Hz | `trackLevel` | Eff. Gain | **Eff. LUFS** | **Ducked LUFS** (`×0.55`) | Detected Key (corr) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `music-sky.m4a` | Menu, Level Select | 209.6 | −18.51 | −4.01 | 13.72 | 15.9% | **66.0%** | 0.15% | `1.000` | −6.94 dB | **−25.44** | −30.63 (unused) | **G major** (0.736) / E minor |
| `music-ch1.m4a` | Ch I & II Play | 252.8 | −18.45 | −4.04 | 12.04 | **65.5%** | **19.0%** | 0.06% | `0.316` | −16.94 dB | **−35.39** | **−40.58** | **C minor / E♭ maj** (0.884) |
| `music-stele.m4a` | Ch III / fallback Play | 194.8 | −19.67 | −4.32 | 14.12 | 44.3% | 44.9% | 0.55% | `0.316` | −16.94 dB | **−36.61** | **−41.80** | **C minor** (0.837) |

### SFX Cues (`AUDIO_TOKENS.sfxVolume = 0.8` = −1.94 dB; ±1 dB gain jitter; bus compressor threshold −6 dB)

| Cue | Key (N takes) | Dur (ms) | File actLUFS | File 400ms LUFS | File Peak | Crest | Atk (ms) | Max Lead (ms) | 300–2k Hz (phone) | 2–5k Hz | Cue Vol | Eff. Gain | **Eff. actLUFS** | **Eff. 400ms LUFS** | **Δ vs Music** (actLUFS) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `snap` (onTarget) | `kalimba-ring` (8) | 1099–2526 | −24.61 | −27.93 | −12.02 | 11.98 | 18.9 | 8.8 | 97.5% | 0.2% | `0.80` | −3.88 dB | **−28.48** | −31.81 | **+6.9 / +8.1 dB** (vs ch1/stele) |
| `victory` (1st note) | `kalimba-ring` (8) | 1099–2526 | −24.61 | −27.93 | −12.02 | 11.98 | 18.9 | 8.8 | 97.5% | 0.2% | `0.75` | −4.44 dB | **−29.04** | −32.37 | **+11.5 / +12.8 dB** (vs ducked) |
| `overlap-hollow` | `hollow` (2) | 821–870 | −23.77 | −25.44 | −10.95 | 13.05 | 289.6 | **170.6** | 88.7% | **8.2%** | `0.60` | −6.38 dB | **−30.14** | −31.81 | +5.3 / +6.5 dB |
| `overlap-revive` | `shimmer` (2) | 1410–1508 | −23.95 | −25.38 | −14.27 | 9.72 | 113.9 | 2.5 | 99.7% | 0.0% | `0.60` | −6.38 dB | **−30.33** | −31.76 | +5.1 / +6.3 dB |
| `place` (offTarget) | `kalimba` (9) | 314–749 | −24.38 | −28.00 | −13.76 | 10.24 | 18.9 | 7.2 | 94.5% | 1.3%* | `0.55` | −7.13 dB | **−31.51** | −35.13 | +3.9 / +5.1 dB |
| `rotate-blocked` | `thud` (4) | 163–191 | −25.22 | −33.52 | −11.23 | 12.77 | 8.3 | 8.9 | **11.5%** | 0.0% | `0.60` | −6.38 dB | **−31.60** | −39.89 | +3.8 / +5.0 dB (**−9 dB on phone**) |
| `ui:node` | `bell` (3) | 668–1003 | −24.41 | −29.34 | −14.05 | 9.95 | 12.0 | 3.7 | 99.9% | 0.0% | `0.50` | −7.96 dB | **−32.37** | −37.30 | **−6.9 dB** vs `music-sky`! |
| `ui:locked` | `thud` (4) | 163–191 | −25.22 | −33.52 | −11.23 | 12.77 | 8.3 | 8.9 | **11.5%** | 0.0% | `0.50` | −7.96 dB | **−33.18** | −41.48 | **−7.7 dB** vs `music-sky`! |
| `settle-temporary` | `kalimba` (9) | 314–749 | −24.38 | −28.00 | −13.76 | 10.24 | 18.9 | 7.2 | 94.5% | 1.3%* | `0.40` | −9.90 dB | **−34.27** | −37.90 | +1.1 / +2.3 dB |
| `reset` | `swish` (3) | 346–418 | −24.56 | −28.08 | −10.08 | 13.91 | 119.2 | **106.8** | **18.3%** | **6.3%**† | `0.40` | −9.90 dB | **−34.45** | −37.98 | +0.9 / +2.2 dB |
| `rotate` | `tick` (4) | 124–150 | −25.03 | −33.28 | −11.55 | 12.45 | 4.7 | 3.8 | **29.6%** | 0.0% | `0.40` | −9.90 dB | **−34.92** | −43.17 | +0.5 / +1.7 dB |
| `ui:tap` | `tick` (4) | 124–150 | −25.03 | −33.28 | −11.55 | 12.45 | 4.7 | 3.8 | **29.6%** | 0.0% | `0.40` | −9.90 dB | **−34.92** | −43.17 | **−9.5 dB** vs `music-sky`! |
| `ui:open / close` | `tap-soft` (4) | 85–96 | −25.02 | −37.39 | −13.93 | 10.07 | 3.5 | 7.9 | **10.3%** | 0.1% | `0.35` | −11.06 dB | **−36.07** | **−48.44** | **−10.6 dB** (400ms: **−23.0 dB**) vs `music-sky`! |
| `return` (oct down) | `kalimba` (9) | 314–749 | −24.38 | −28.00 | −13.76 | 10.24 | 18.9 | 7.2 | 94.5% | 1.3%* | `0.30` | −12.40 dB | **−36.77** | −40.40 | **−1.4 / −0.2 dB** vs ch1/stele |
| `victory` (chord bass) | `kalimba-ring` (8) | 1099–2526 | −24.61 | −27.93 | −12.02 | 11.98 | 18.9 | 8.8 | 97.5% | 0.2% | `0.30` | −12.40 dB | **−37.00** | −40.33 | +3.6 / +4.8 dB (vs ducked) |
| `lift` | `kalimba` (9) | 314–749 | −24.38 | −28.00 | −13.76 | 10.24 | 18.9 | 7.2 | 94.5% | 1.3%* | `0.28` | −13.00 dB | **−37.37** | −41.00 | **−2.0 / −0.8 dB** vs ch1/stele |
| `snap` echo (380 ms) | `kalimba-ring` (8) | 1099–2526 | −24.61 | −27.93 | −12.02 | 11.98 | 18.9 | 8.8 | 97.5% | 0.2% | `0.24` | −14.33 dB | **−38.94** | −42.27 | −3.6 / −2.3 dB (subtle room tail) |
| `victory` (chord top) | `kalimba-ring` (8) | 1099–2526 | −24.61 | −27.93 | −12.02 | 11.98 | 18.9 | 8.8 | 97.5% | 0.2% | `0.195` | −16.14 dB | **−40.74** | −44.07 | −0.2 / +1.1 dB (vs ducked) |

*\*Note:* `kalimba-7.wav` (C6) is an outlier with **7.8%** in 2–5 kHz and **3.5 ms** attack (all other `kalimba` takes are 0.0–2.8% in 2–5 kHz, 9.5–40.4 ms attack).  
*†Note:* `swish-2.wav` is an outlier with **11.4%** in 2–5 kHz (vs `swish-1`: 5.2%, `swish-3`: 2.4%).

---

## (c) Findings (Severity P0–P3)

### P0 — Breaks Trust / Blocks

*No P0 crash/blocker found in the audio pipeline.* (All audio errors are safely swallowed, fallback synth renders cleanly, and no unhandled promise rejections occurred in runtime tests.)

---

### P1 — Feels Cheap, Confusing, Broken, or Masked

#### F-01 [P1] Victory outro STILL leaks into Replay (and ducking leaks into same-chapter Next)
- **Evidence:**
  - `PlayScene.ts:230`: `this.events.once('shutdown', () => audioServices(this).sfx.cancelScheduled());` only runs on scene shutdown.
  - `PlayScene.ts:825-832`: `resetLevel()` unwinds victory in-place without shutting down `PlayScene` and **never calls `cancelScheduled()`**.
  - **Runtime proof (`play_win_replay.json`):** Skipping victory at `t=1500 ms` and calling `resetLevel()` at `t=1700 ms` resulted in `cancelScheduled calls: 0`, and **all 7 remaining outro notes fired after Replay** (`t=1999, 2624, 3241, 4031, 4074, 4119, 4174 ms`, ringing until ~6.5 s) right on top of `swish` (`t=2077 ms`).
  - Additionally, `sfx.ts:95-98` (`cancelScheduled`) only clears pending `setTimeout`s — it does **not** fade/stop already-started `AudioBufferSourceNode`s (`kalimba-ring` takes last up to **2.53 s**), so even on `Next`, the last started outro note rings into the next level.
  - **Music ducking leak (`music.ts:216-222`):** On `Next` within the same chapter (e.g. `1-1` → `1-2`, both `music-ch1`), `setTrack(id, ...)` hits `if (id === wanted) return;` at line 217 **before** clearing `duckReleaseAt` (line 219), leaving gameplay music ducked at `0.55` for up to 5 s + 2.2 s ramp into the new level. Same on Replay.
- **Concrete Fix:**
  1. In `PlayScene.ts:825` (`resetLevel()`), call `audioServices(this).sfx.cancelScheduled()` (and release ducking) immediately when `phase === 'won'`.
  2. In `sampleSfxDriver.ts`, track active phrase `GainNode`s (or all active `GainNode`s) and add a `fadeOutActive(ms = 120)` hook called by `SfxPort.cancelScheduled()` so ringing 2.5 s notes softly fade out instead of bleeding across levels.
  3. In `music.ts:217`, move the duck-release check (`if (duckRamp || duckReleaseAt !== null || duckLevel < 1)`) **above** `if (id === wanted) return;` (or add `unduck(ms)` to `MusicPort` and call it on `resetLevel()` and `setTrack()`).

#### F-02 [P1] Very first user tap of a session is silently dropped when Web Audio is suspended
- **Evidence:**
  - `sampleSfxDriver.ts:111`: `isLocked: () => ctx.state !== 'running'`.
  - `sfx.ts:57`: `if (driver.isLocked()) return;` silently drops the cue synchronously without calling `ctx.resume()` or queueing.
  - **Runtime proof (default Chrome autoplay policy, `cdp_runtime_test.mjs`):** On `MenuScene`, clicking the primary "Continue" button produced: `ctxBefore: "suspended"`, `sfx.play(["tick"])` fired at `t=45 ms` with `ctxState: "suspended"`, **0 `webaudio.start` calls**, and `ctxAfter` was still `"suspended"` 500 ms later.
- **Concrete Fix:**
  - In `sampleSfxDriver.ts` (or `main.ts` on `pointerdown` capture), call `void ctx.resume()` on the first `pointerdown` **in capture phase** before Phaser processes button listeners, AND in `sampleSfxDriver.ts:play`, if `ctx.state === 'suspended'`, call `ctx.resume().then(...)` (or allow `source.start()` right after `ctx.resume()`, which Web Audio plays as soon as the context resumes ~5–15 ms later instead of dropping the tap).

#### F-03 [P1] `music-sky` is +10 dB louder than gameplay music and buries ALL Menu/Map UI cues
- **Evidence:**
  - `designTokens.ts:498`: `trackLevel: { 'music-stele': 0.316, 'music-ch1': 0.316 }` — `music-sky` is omitted, so it defaults to `1.0` (`main.ts:115`).
  - **Measurements:** `music-sky` plays at **−25.44 LUFS** (with **66.0%** energy in the 300–2k Hz midrange!), vs `music-ch1` **−35.39 LUFS** and `music-stele` **−36.61 LUFS**.
  - Every UI cue on Menu/Map sits **−6.9 to −10.6 dB (active LUFS)** and **−11.9 to −23.0 dB (400 ms LUFS)** *below* `music-sky`:
    - `ui:open/close` (`tap-soft`): −36.07 actLUFS / −48.44 400ms LUFS (**−10.6 / −23.0 dB** vs music)
    - `ui:tap` (`tick`): −34.92 actLUFS / −43.17 400ms LUFS (**−9.5 / −17.7 dB** vs music)
    - `ui:locked` (`thud`): −33.18 actLUFS / −41.48 400ms LUFS (**−7.7 / −16.0 dB** vs music)
    - `ui:node` (`bell`): −32.37 actLUFS / −37.30 400ms LUFS (**−6.9 / −11.9 dB** vs music)
  - Entering or leaving a level also causes a jarring **10–11.2 dB jump** in music loudness.
- **Concrete Fix:**
  - In `src/presentation/designTokens.ts:498`, add `'music-sky': 0.45` (brings `music-sky` to **−32.4 LUFS**: warm & slightly fuller than gameplay −35.4 LUFS, reducing the scene jump from 10 dB to 3 dB) AND raise UI cue levels in `AUDIO_TOKENS.cues` (`uiTap: 0.55`, `uiDialog: 0.55`, `uiNode: 0.65`, `uiLocked: 0.65`).

#### F-04 [P1] Foley cues (`thud`, `tap-soft`, `tick`, `swish`) lack 300–2k Hz body for mobile phone speakers
- **Evidence:**
  - `measure_all.py` spectral bands (phone speakers roll off steeply below ~300 Hz, as noted in `docs/design/music-suno-plan.md:12`):
    - `tap-soft`: **89.7%** energy < 300 Hz, only **10.3%** in 300–2k Hz (centroid 210 Hz).
    - `thud`: **88.6%** energy < 300 Hz (61.7% < 150 Hz!), only **11.5%** in 300–2k Hz (centroid 180 Hz).
    - `swish`: **75.4%** energy < 300 Hz, only **18.3%** in 300–2k Hz.
    - `tick`: **70.5%** energy < 300 Hz, only **29.6%** in 300–2k Hz (centroid 244 Hz).
  - Similarly, `music-ch1.m4a` has **65.5%** energy < 150 Hz and only **19.0%** in 300–2k Hz (owner encoded the un-EQ'd Suno output per `STATUS.md:51`), so on phone speakers `music-ch1` will sound much thinner/quieter than `music-stele` (44.9% in 300–2k Hz) and `music-sky` (66.0% in 300–2k Hz).
- **Concrete Fix:**
  - In `scripts/audio/build-sfx.py`, add a gentle mid-presence shelf (+4–6 dB at 400–1200 Hz, keeping the 5 kHz low-pass so nothing gets harsh) for `thud`, `tap-soft`, `tick`, and `swish` so they translate cleanly on phone speakers without adding 2–5 kHz harshness.
  - Re-encode `public/audio/music-ch1.m4a` using the bass-tamed EQ curve already designed in `docs/design/music-suno-plan.md:22` (−6 dB below 120 Hz, HPF 30 Hz).

#### F-05 [P1] Semantic Collisions & Indistinguishable UI States
- **Evidence:**
  1. **Dialog Open === Dialog Close (`uiCues.ts:14-16`):** Both `'open'` and `'close'` return `{ key: 'tap-soft', rate: 1, volume: c.uiDialog }`. Zero pitch, timbre, or volume difference.
  2. **Chapter Unlock === Dialog Open (`LevelSelectScene.ts:891`):** Unlocking a whole chapter (fog lifts + 1100 ms radial burst) plays `playUiCue(this, 'open')` — a tiny 90 ms `tap-soft` at `0.35`!
  3. **UI Tap === Gameplay Rotate === Toggle ON === Toggle OFF === Hero Emblem Tap (`uiCues.ts:12-13`, `audioCues.ts:63`, `MenuScene.ts:933`, `dialogRows.ts:121`):** All use `tick` (`rate: 1.0` vs `1.05` — indistinguishable with `±40 cents` random pitch jitter!).
  4. **Settings Reset Progress / Delete Confirmation is SILENT (`SettingsDialog.ts:123-125, 206-258`), and Confirm Delete plays `ui:close` (`SettingsDialog.ts:282`):** A destructive data-wipe flow has no warning or confirmation sound.
- **Concrete Fix:**
  - `uiCues.ts`: Give `open` and `close` distinct pitch/timbre: e.g., `open` → `tap-soft` at `rate: 1.12` (or soft rising `kalimba` C5), `close` → `tap-soft` at `rate: 0.84` (noticeably lower, settling).
  - `dialogRows.ts` / `PauseDialog.ts`: Add `toggle-on` (`tick` at `rate: 1.15`) vs `toggle-off` (`tick` at `rate: 0.85`).
  - `LevelSelectScene.ts:891`: Replace `playUiCue(this, 'open')` on Chapter Unlock with a celebratory cue (`shimmer` or `bell` + soft `kalimba-ring` chord).
  - `MenuScene.ts:933`: Hero emblem tap should play a gentle `bell` (at `0.35`) or `kalimba-ring` C5 instead of `tick`.
  - `SettingsDialog.ts`: Play `ui:open` when opening delete confirmation, `ui:close` on cancel/backdrop, and `thud` / `swish` on confirm delete.

#### F-06 [P1] HUD & Pause Buttons Have 90–160 ms Input-to-Sound Latency (and Double-Sound Stacking on Nested Dialogs)
- **Evidence:**
  - `Hud.ts:154-156, 215-217, 238-240, 464-474`: **Pause**, **Reset**, and **Rotate** HUD buttons wait for `animateButtonTap` (`duration: 80, yoyo: true` = **160 ms**) *before* invoking their callback (`onMenu`, `onReset`, `onRotate`), which is where the sound fires! On the Rotate button, 160 ms input-to-sound latency makes rotation feel sluggish; on Reset, adding `swish`'s 106.8 ms leading silence yields **267 ms** dead air!
  - `MenuScene.ts:198-200, 777-786`: Settings gear button has the same **160 ms** `animateButtonTap` delay before `SettingsDialog.open()` plays `tap-soft`.
  - `PauseDialog.ts:131-267`: **Resume**, **Restart**, and **Level Select** buttons play nothing on press and wait **90 ms** (`Back.easeOut` tween) before `this.close()` plays `tap-soft`.
  - **Double-sound stacking at 0 ms:** `SettingsDialog.ts:100` (Privacy), `SettingsDialog.ts:186` (Language), `PauseDialog.ts:326` (Language), and `HintButton.ts:79` (`?` button) play `tick` (`ui:tap`) AND immediately open a dialog that plays `tap-soft` (`ui:open`) on the exact same tick (and `LanguageSelectDialog.ts:140-145` fires `tick` + 3× `tap-soft` on the same tick).
- **Concrete Fix:**
  - Fire `onRotate()` / `onReset()` / `onMenu()` / `openSettings()` immediately on `pointerdown` (run the visual squash tween in parallel, not blocking the action/sound).
  - In `PauseDialog.ts`, play `ui:tap` immediately on `pointerdown` (or `pointerup`) and suppress `ui:close` when closing via an action button (or keep `ui:close` only for backdrop/back-button dismiss).
  - When a button directly opens a dialog, let the dialog's `open` cue speak alone (remove the redundant `playUiCue(scene, 'tap')` on the trigger row).

---

### P2 — Polish & Consistency

#### F-07 [P2] Round-Robin Broken for 5 of 6 Piece Notes on `kalimba` and 4 of 6 on `kalimba-ring`
- **Evidence:**
  - `sampleSfxDriver.ts:48-49`: `candidates = all.filter((i) => dist(i) - best < 1e-6)` strictly selects ONLY takes sharing the exact single nearest anchor frequency.
  - `sfxFiles.ts:13` (`kalimba`): anchors are `F4` (3 takes), `E♭5` (1), `F5` (1), `G5` (1), `B♭5` (1), `C6` (2). For `PIECE_NOTES` (`C5, E♭5, F5, G5, B♭5, C6`), pieces **0, 1, 2, 3, 4** all collapse to a **1-take pool** — zero round-robin!
  - `sfxFiles.ts:14` (`kalimba-ring`): anchors are `F4` (3), `B♭4` (1), `F5` (3), `G5` (1). Piece 0 (`C5` → `B♭4`, 1 take) and pieces 3, 4, 5 (`G5, B♭5, C6` → `G5`, 1 take) have **zero round-robin** (the lock-in and its 380 ms echo play the exact same take!), and `C6` is stretched **+5 semitones** (`rate = 1.335`), while victory outro's `C4` bass note is stretched **−5 semitones** (`rate = 0.749`, verified in `play_win_replay.json`).
- **Concrete Fix:**
  - In `sampleSfxDriver.ts:49`, widen the candidate window to `dist(i) <= best + 2/12` (within 2 semitones of the best anchor, or always include the 2 nearest anchors when the nearest has only 1 take) so round-robin works on every piece note while keeping pitch-shift modest.

#### F-08 [P2] Excessive Leading Silence on `hollow` (170.6 ms) and `swish` (106.8 ms)
- **Evidence:**
  - `measure_all.py`: `hollow-1.wav` / `hollow-2.wav` have up to **170.6 ms** leading silence (above 5% peak) *on top of* `AUDIO_TOKENS.overlapDelayMs = 60 ms` (`designTokens.ts:515`), making the overlap hole sound arrive **231 ms** after placement.
  - `swish-1..3.wav` have up to **106.8 ms** leading silence (on top of the 160 ms HUD button delay = **267 ms**).
- **Concrete Fix:**
  - Tighten the trim threshold in `scripts/audio/build-sfx.py:78` (or use a higher onset threshold `0.08 * pk` for slow-swell foley like `hollow` and `swish`) so audible energy begins within ≤15–25 ms.

#### F-09 [P2] Missing Haptic Alignment on `return`, `overlap-hollow`, `overlap-revive`, and UI; Multi-Haptic Bug on Linked Rotation
- **Evidence:**
  - `hapticCues.ts:7-20`: Defines haptics for `lift`, `snap`, `settle-temporary`, `rotate`, `rotate-blocked`, `reset`, and `won` (`FeedbackDirector.ts:317`), but **omits** `return`, `overlap-hollow`, and `overlap-revive` (all 3 play SFX).
  - `FeedbackDirector.ts:70-73`: Loops over `events` and calls `playCue(this.deps.haptics, hapticCueFor(event))` for *every* event. On Chapter III linked rotation (`feedbackEvents.ts:62-69`), N `rotate` events are emitted: `audioCues.ts:63` deduplicates audio to **1 `tick`**, whereas `FeedbackDirector.ts:71` fires **N simultaneous `impact('light')` calls**!
  - `PlayScene.ts:359-362`: Haptics only exist inside `PlayScene` (zero UI haptics on Menu/Map/Settings/Dialogs/Locked nodes), and `() => savedProgress.settings.haptics` reads a stale snapshot captured once at `PlayScene.create()` (line 220) instead of reading `progressRepo` live.
- **Concrete Fix:**
  - Deduplicate `rotate` haptics in `FeedbackDirector.ts:70-73` just like `audioCues.ts:62-65`.
  - Add subtle `impact('light')` for `overlap-hollow` / `overlap-revive` (scheduled at `overlapDelayMs = 60 ms` to match audio) and `return`.
  - Read `progressRepo.read().progress.settings.haptics` (or share a live settings signal) in `PlayScene.ts:361`.

#### F-10 [P2] Silent Moments Where Audio Is Expected (Hint Unlock, Hint Dialog Dismiss/No-Ad, Tutorial, Legal, Loading Entry)
- **Evidence:**
  - `HintButton.ts:178-321`: When the first lost star flies into `?` and blooms with halo + ripple + sparks, **zero audio** plays.
  - `HintDialog.ts:102-111`: `close()` omits `playUiCue(this.scene, 'close')` (backdrop dismiss is silent), and `showNoAd()` is silent.
  - `TutorialCoach.ts:496,542` & `PlayScene.ts:791`: Tutorial "Got it", "Skip", and blocked-input nudge are all silent.
  - `LoadingScene.ts:190-202` & `legalAcceptance.ts:42,52,71`: "Tap to Enter" and the legal acceptance modal (Agree/Close/links) are silent.
- **Concrete Fix:**
  - Play `shimmer` (at `0.45`) or `bell` (at `0.45`) when `HintButton.bloom()` triggers.
  - Add `playUiCue(this.scene, 'close')` in `HintDialog.close()` and `playUiCue(this.scene, 'locked')` in `HintDialog.showNoAd()`.
  - Add `playUiCue(this, 'tap')` on `TutorialCoach` buttons, `LoadingScene` "Tap to Enter", and `playUiCue(this, 'locked')` on tutorial blocked tap.

#### F-11 [P2] Minor Pitch & Timbre Outliers (`shimmer-1` +19.7c sharp; `kalimba-7` & `swish-2` brighter than siblings)
- **Evidence:**
  - `measure_all.py`: `shimmer-1.wav` has strong tonality (`1541`) at **1058.49 Hz** (**C6 +19.7 cents sharp**), whereas `shimmer-2.wav` is **1048.73 Hz** (C6 +3.7c). Because `build-sfx.py:34` marks `shimmer` as `pitched=False`, `shimmer-1` was never tuned and audibly beats against C minor piano/music.
  - `kalimba-7.wav` (C6) has **7.8%** energy in 2–5 kHz and a **3.5 ms** attack (vs sibling takes 0.0–2.8% and 10–40 ms) — slightly clickier than the rest of the felt piano set.
  - `swish-2.wav` has **11.4%** energy in 2–5 kHz (vs `swish-1` 5.2%, `swish-3` 2.4%).
  - **Key check summary:** All pitched cues (`kalimba`, `kalimba-ring`, `bell`) are cleanly tuned within ±10c of C minor pentatonic (`bell` at G5 = 783.99 Hz fits `music-sky` G major/E minor, `music-ch1` E♭ maj/C min, and `music-stele` C min). Victory outros use `D5` (`+2` semitones, `designTokens.ts:524-526`), which is outside strict C minor pentatonic but diatonic and consonant in both `music-ch1` (E♭ major / C natural minor) and `music-stele` (C minor).
- **Concrete Fix:**
  - Set `pitched=True` (or tune to C6 = 1046.50 Hz) for `shimmer` in `scripts/audio/build-sfx.py:34`.
  - Apply a gentler 3.5 kHz low-pass (or 8 ms fade-in) on `kalimba-7` and `swish-2`.

---

### P3 — Nits & Polish Opportunities

#### F-12 [P3] Rapid-Tap Behaviour & Voice Cap Verification
- **Evidence:**
  - `sfx.ts:65-66`: `repeatGapMs: 40`, `maxVoices: 16`, compressor limiter at `-6 dB` (`sampleSfxDriver.ts:76`).
  - **Runtime proof (`cdp_audit.mjs`):** At **10 taps/s** (100 ms interval), **10/10** `tick` cues fired (no drops; 4 takes round-robin + ±40c pitch jitter + ±1 dB gain jitter prevents mechanical machine-gunning on unpitched keys). At **50 taps/s** (20 ms interval), `repeatGapMs: 40` throttled it to **6/10** voices.
  - Note: Because `kalimba` lacks round-robin on pieces 0–4 (F-07), spamming lift/drop on the same piece *does* exhibit a slight machine-gun effect mitigated only by ±1 dB gain jitter.
- **Concrete Fix:** Resolved automatically by F-07.

#### F-13 [P3] Rewarded-Ad + Visibility-Change Resume Edge Case & Dialog Music Behaviour
- **Evidence:**
  - `PlayScene.ts:580-586` pauses music during rewarded ads and resumes in `finally`. However, `music.ts:272` independently hooks `visibilitychange` → `port.resume()`, and `main.ts:340-350` independently hooks Capacitor `onBackground`/`onResume` → `music.pause()`/`music.resume()`. Because `paused` in `music.ts:84` is a single boolean (not a ref-count or reason set), if `visibilitychange` fires `hidden=false` while a rewarded ad is still loading/showing, music will prematurely resume under the ad.
  - Opening `PauseDialog` does not duck gameplay music (acceptable for a meditative puzzle, though a gentle −3 dB duck could reinforce the paused state).
- **Concrete Fix:** Replace `paused: boolean` in `music.ts` with a `Set<string>` of pause reasons (e.g., `'visibility'`, `'lifecycle'`, `'ad'`) so music only resumes when all pause reasons clear.

#### F-14 [P3] `Settings` Persistence & Confirmation Check (Verified Working)
- **Evidence:** `SettingsDialog.ts:76-85`, `PauseDialog.ts:260-267`, `dialogRows.ts:120-121`, `PauseDialog.ts:383-384`, `main.ts:104,117,238-240,268`.
  - Both `music` and `sfx` toggles persist immediately via `progressRepo.setMusic(on)` / `progressRepo.setSfx(on)` and are restored on boot.
  - Toggling **Music** OFF fades out over `300 ms` and pauses; ON fades in over `1000 ms`.
  - Toggling **SFX** ON calls `setEnabled(true)` *before* `playUiCue(scene, 'tap')`, so it **does** play an immediate confirmation `tick`! Toggling SFX OFF calls `setEnabled(false)` first (clearing pending timeouts and silencing immediately).
  - Nit: `Settings` Music/SFX toggles play the exact same `tick` for ON and OFF (covered in F-05).

---

## (d) Top-5 Priorities

1. **Fix `music-sky` level & UI cue mix (F-03):** Add `'music-sky': 0.45` to `AUDIO_TOKENS.trackLevel` and bump `uiTap/uiDialog/uiNode/uiLocked` to `0.55–0.65` in `src/presentation/designTokens.ts` so UI feedback is actually audible on Menu/Map and the 10 dB Menu↔Play loudness jump disappears.
2. **Fix Victory Outro & Ducking Leak on Replay / Next (F-01):** Call `sfx.cancelScheduled()` (plus a 120 ms fade-out on active ringing nodes) in `PlayScene.resetLevel()` and release `music` ducking even when `setTrack` keeps the same chapter track (`music.ts:217`).
3. **Fix First-Touch Web Audio Unlock Drop (F-02):** Resume `AudioContext` on capture-phase `pointerdown` and stop dropping the first cue in `sampleSfxDriver.ts:111` / `sfx.ts:57` when `ctx.state === 'suspended'`.
4. **Eliminate 90–160 ms HUD/Pause Button Latency & Double-Sound Stacking (F-06):** Trigger action + sound immediately on press (run squash tween in parallel) for HUD Pause/Reset/Rotate, Menu Settings, and PauseDialog buttons; remove duplicate `tap` before dialog `open`.
5. **Fix Semantic Collisions & Phone-Speaker Presence (F-04, F-05):** Differentiate `open` vs `close` and `toggle-on` vs `toggle-off` in `uiCues.ts`, give Chapter Unlock (`LevelSelectScene.ts:891`) and Settings Delete (`SettingsDialog.ts:123,206`) proper cues, and add 400–1200 Hz presence to `thud`/`tap-soft`/`tick`/`swish` (plus re-encode bass-tamed `music-ch1.m4a`) so foley survives mobile phone speakers.

---

## Unverified Items

The following items could not be verified in a desktop headless environment and remain **UNVERIFIED**:
- **Phone-speaker & headphone subjective listening** on real iOS/Android hardware (especially `thud`, `tap-soft`, `music-ch1` bass roll-off below 300 Hz).
- **Android WebView audio decode & touch-to-sound hardware latency** (Capacitor WebView vs desktop Chrome).
- **Real AdMob rewarded ad audio lifecycle** on Android/iOS (verifying `music.pause()`/`resume()` against native AdMob Activity focus & `visibilitychange`).
- **Capacitor Haptics motor feel & timing** (`@capacitor/haptics` only runs when `Capacitor.isNativePlatform()` is true; desktop Chrome uses `null` driver).
