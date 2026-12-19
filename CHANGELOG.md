# CHANGELOG

Change history following [Keep a Changelog](https://keepachangelog.com/). Only add new entries; never edit old ones.

## [Unreleased]

### Changed (studio intro moved into the engine)
- The Nozvi Studio boot intro is now a self-contained engine module, `src/engine/core/boot/studioIntro/` (markup, CSS, Outfit fonts + OFL, README), so another game can copy `src/engine/` and get it: `mountStudioIntro(root, stage)`, `studioIntroHoldMs(reducedMotion)`, `pauseStudioIntroLoops(root)`, `loadStudioIntroFonts()`. Mirror's `index.html` keeps only the empty shell (`#intro.nz-intro` > `.intro-stage`, error/retry); the root class is in the HTML so the background paints on the first frame. Engine version 0.2.0 (`ENGINE.md` → Studio intro). The boot-time preload of Unbounded (left from the Alpaca intro) is gone; the game still loads Unbounded itself. Checked: identical frames in headless Chrome at Redmi 12 size (first frame already peach), fonts resolve with `base './'` and `/mirror/`; typecheck, 2694 tests, build.

### Changed (Android release build shrunk with R8)
- Release builds now run R8 (`minifyEnabled true`, `shrinkResources true`, `proguard-android-optimize.txt`): the QA APK goes from 22.7 MB to 18.8 MB (−17%), mostly unused Google Play services / Guava / Kotlin coroutine code. Capacitor's own consumer rules keep every plugin class whole (`extends com.getcapacitor.Plugin { *; }`); the mapping confirms `AppPlugin`, `HapticsPlugin` and the AdMob plugin keep their names. Checked on a Xiaomi 11T (release key): intro, menu, UMP consent + AdMob init, test banner, background/resume, no class or method errors in logcat. Not yet exercised under R8: haptics during play and the rewarded hint ad (QA build 4 covers them). Keep each release's `mapping.txt` (Play Console → App bundle explorer → upload) to read native stack traces.

### Changed (Nozvi Studio boot intro replaces Alpaca)
- The boot intro is now the Nozvi Studio splash from `Nozvi_Splash_Pack.zip` (same as Candoku), at its original 8 s pace including its own fade-out (owner: keep the original timing). Rebuilt as compositor-only CSS (scale instead of `clip-path`, `translateX` instead of `left`, `scaleX` instead of `letter-spacing`, own layers), "NOZVI" moved 44 px lower so the orbit ring never crosses it; Outfit 200/500 fonts (OFL) in `public/fonts`. Hold 8 s (650 ms with reduced motion), tap to skip unchanged; the orbit spin pauses before the game loads. Measured on a Xiaomi 11T: 60 fps through the whole intro; the game load after it (~2 s, freezes up to 0.8 s) shows over the still peach background. Recordings in `D:/Working/ASOL/NOZVI/nozvi-splash-preview/`.

### Fixed (emoji clipped at the top on Android)
- Flags in the language list, the Settings and Pause language rows, and the ⚠️ on Settings' reset row are emoji in Phaser Texts, like the 🌐 that lost its top arc on a Redmi 12. Phaser sizes a Text from font metrics and Android's colour emoji are taller, so they now get symmetric top/bottom padding (`ui/emojiPadding.ts`). Other in-game icons are drawn shapes and were checked by eye (menu, settings, language list, level map, play HUD): no clipping.

### Fixed (menu icons)
- The menu's settings button showed a ring with detached rays, which reads as a brightness (sun) icon (owner feedback 2026-12-19); it is now a toothed cog (`gearOutline` / `drawGear` in `menu/menuButtons.ts`).
- The language globe was the 🌐 emoji in a Phaser Text: the glyph is taller than the font metrics Phaser measures, so its top was clipped on Android, and the emoji differs per phone. It is now line art in the same sky blue (`drawGlobe`). Both icons are baked once (`bakeTexture`). Before/after: `docs/reports/2026-12-19-qa-feedback/menu-icons-before-after.png`. Tray size labels and target magnetism (the other two feedback points) are on hold until QA reports back.

### Changed (Alpaca intro runs smoothly)
- The boot intro stuttered at 22–34 fps on a Redmi 12: its animations made the GPU re-rasterise the screen almost every frame. Logo pieces now animate as composited HTML transforms (one SVG each), "SOLUTIONS" no longer animates `letter-spacing`, the rings are drawn at full size and scaled, animated pieces get their own layers; the intro now runs at 42–52 fps. Before the game loads, the infinite loops pause on a still frame so the load no longer shows as a stutter. The Unbounded font URL in `boot.css` was broken in the built app (it resolved under `assets/`); fixed. Look unchanged apart from the "SOLUTIONS" tracking, which now widens by scaling.

### Changed (performance round 1: static Graphics baked, map culling)
- Measured on a Redmi 12 (Helio G88): the main thread was 96–100% busy on every screen, mostly Phaser re-drawing `Graphics` and re-triangulating every filled path (Earcut) each frame. Static shapes are now drawn once into textures at device resolution (`src/presentation/bakeTexture.ts`: `bakeTexture` / `bakedImage` / `bakedKey`, optional oversample for shapes shown above design size): level-map node bodies and pulse rings (shared per state and accent), completed-node silhouettes, the menu's Chapter I hero (sharp at its display scale).
- The level map hides rows far off screen (`galaxy/cullBuckets.ts`): nodes, links (one Graphics per link), chapter pills and endless gates sit in row buckets; objects' own visibility is untouched.
- The time bar redraws only when its pixel width or colour changes (`fillDrawKey`).
- Leaks: the menu's ambient motes were never reset when the menu was visited again (`update` kept walking destroyed images), and every language change stacked two more looping logo timers; both fixed.
- Result on the Redmi 12: level map at rest 14.6 → 55 fps (main thread 100% → 79% busy), scrolling ~16 → 49 fps; play and menu unchanged so far (~48 / ~42 fps, next round). Details, method and what is left: `docs/reports/2026-12-18-perf-baseline/README.md`.

### Changed (banner while playing; level-start hint line removed)
- Owner's call (2026-12-18): the bottom ad banner now also shows while playing, and the one-line level-start hint ("Tap a piece to select it, press Rotate…" on 3-1, "A piece with a solid dot turns…" on 3-8) is gone, so the space under the board goes to the tray and buttons instead. Removed `LevelHintLabel`, `levelHints`, `levelHintPlacement`, their tests and the `hint_rotate_first` / `hint_linked_rotation` strings in all 10 locales. The FTUE step data stays in the level files. Chapter III's linked-rotation rule is now explained only by the link threads shown when a piece is selected (GDD note for the owner).
- `layoutWithBanner` (`board/layout.ts`) moves the tray and bottom bar up by the banner height (or the bottom safe area, whichever is larger) plus `BANNER_CLEARANCE` = 24 design units, so no tap target sits against the ad (AdMob accidental-click policy). The board keeps its 640x800 size, so screens with no room under the board (9:16) play without a banner. `PlayScene` reserves the slot before showing the banner and never shows it otherwise.
- The slot height is the last real banner height, or before the first banner the anchored adaptive formula (`anchoredBannerHeight`: 50 dp per 320 dp of width, 50..90 dp, ≤15% of the height; 61 dp measured on the Redmi 12, matches). 0 when the SDK is not ready or ads may not be requested.
- The banner runs through the whole game (owner): menu, level map and play all show it; the menu already kept a 120-unit ad strip. The slot is reserved from the first frame (screen-size estimate, or a taller real banner once seen) and only dropped once consent says ads may not be requested, so every level has the same layout whether or not the SDK has finished starting. The legal viewer sheet ends above the banner (`--ad-banner-height`, set from `main.ts`). Checked on the Redmi 12: menu, map, 1-1 from the map, 3-8 opened straight after a reload.
- Banner show/hide is now counted per scene (`showBanner` / `hideBanner` pairs): the director starts the next scene before stopping the old one, so a flag let the map's late `hideBanner` switch off the play banner.

### Fixed (ad banner covering the game)
- The level map stopped scrolling with its last stretch under the bottom ad banner. The AdMob driver now follows the plugin's `bannerAdSizeChanged` event (`AdsPort.bannerHeight()` / `onBannerHeightChange`, px CSS = dp) and `LevelSelectScene` takes the banner height (or the bottom safe area, whichever is larger) off its scroll range, live when the banner loads or hides (`cssPxToDesignUnits` in `viewport.ts`).
- A banner left over from a previous page load stayed on screen over the play board (seen on a Redmi 12 after the WebView reloaded while on the map: it covered Reset/Rotate and the "pieces matched" bar). The native plugin outlives the page, so the new driver did not know about it. The driver now calls `removeBanner()` first thing in `init()`. On weak phones Android can recycle the WebView renderer, so this is not only a dev case.
- Checked on the Redmi 12 (debug APK): map scrolled to its end ends above the banner; reloading from the map into 1-2 shows no banner. Tests: `admobDriver.test.ts` (leftover removal, size events, listeners), `viewport.test.ts`.

### Changed (piano: softer strikes, more takes)
- Three piano takes struck 4–6 dB harder than the rest of the set and could sound harsh: `kalimba-ring-3` (G5, also the G piece lock-in and outro notes), `kalimba-7`, `kalimba-9`. `scripts/audio/build-sfx.py` now runs a smooth attack limiter on the piano only (crest ≤ 12 dB above the take's active level, then levelled back to −24 dB); the other 36 files are byte-identical, foley untouched.
- ElevenLabs batch5 (owner-approved, 325 of 400 credits): 8 short and 6 ringing piano takes added (`docs/testing/audio/elevenlabs-batch5/`, manifest with prompts and charges). Takes per piece note now 3–8 short and 5–10 ringing; the ringing C5, which had one take, has five. The round-robin never stretches a take more than 5 semitones unless nothing is closer (`MAX_ROUND_ROBIN_STRETCH_SEMITONES`). `public/audio/sfx/` grows from 1.25 to 1.87 MB (53 files).
- Listening demos for the owner: `docs/testing/audio/piano-r5/` (A: G5 before/after over the chapter I music; B: placing every piece note four times, old set vs new set). Same average level (−29.7 dB), loudest strike 4 dB lower. Prompt pack v0.4.

### Fixed (rapid taps made buttons grow and stay big)
- `bindPress` read the control's current size as its rest size on every press, so a press landing during the release pop (or mid-breath on the "?") took the popped size as rest and rapid taps ratcheted the control bigger for good (owner, 2026-12-18). The rest size is now kept while the release pop/settle runs, and a `restScale` option pins it for controls that other tweens also scale (the "?" uses 1; its breathing pulse also restarts from 1). Tests reproduce the ratchet first. Headless spam check (12 taps 30 ms apart on every interactive object, then every object's scale compared): the old code grew the Pause button to 1.277×; with the fix nothing grew on the menu, map, levels 1-3 and 3-2, or in Settings (the Pause dialog run was stopped for low memory).
- Checked, not a bug: the result card's Select/Next/Replay zones stay registered in `input._list` during play, but the card container is hidden, so Phaser never hits them (headless: hit test empty at all four spots, 0 pointerdown events on the zones while playing). A scan that reads `input._list` will list them; they do not block the board.

### Added (teaching the hint)
- New players were never told about the hint: the "?" was hidden through the 1-1 tutorial, then sat grey with only a knock when tapped. Owner's design (2026-12-18): 1-1 stays as it is; the first time 1-2 opens (hint available), a one-step tutorial spotlights the grey "?" before the clock starts: "Khi gặp khó, bạn có thể nhờ đến sự giúp đỡ ở đây" / "Stuck? You can ask for help here", with a short body on how it works. That first run of 1-2 also gets one free hint: the "?" is lit from the start with a "Miễn phí"/"Free" badge and places a piece with no ad (it may still earn 3 stars; the board Reset keeps it, a Replay after the win does not; spent only if a piece was placed; telemetry `hint` granted/free).
- The first time the "?" lights up in any level, a one-time bubble says so ("Một ngôi sao vừa rơi: nút ? đã sẵn sàng"), drawn above the board and HUD.
- Tapping the grey "?" now shows why without words: the next star to fall flashes and one spark flies from it into the button (reduced motion: both flash), on top of the knock and shake.
- New keys in all 10 locales (es, pt-BR, fr, de, ja, ko, zh-CN, id machine-drafted: native review pending). Worked by agy, reviewed by the lead. Screenshots in `docs/screenshot/hint-tutorial/`. Not yet seen on a device.

### Changed (victory outro v2: faster, with a pull)
- Owner on the v1 outros: too slow, flat and sleepy because the notes only went down, no pull (níu kéo, day dứt). Two new outros replace the three old ones and rotate level by level (`AUDIO_TOKENS.victoryOutros`): "sigh" (G C E♭ → A♭ held, sighing to G; the chord holds F as a sus4 for about half a second, then gives E♭) and "pull" (E♭ F G E♭ → D held → B, the leading tone → home to C on a C minor chord). Notes are 330–580 ms apart (v1: 620–820), the phrase climbs to a peak in its middle, and the ending reaches the chord about 0.5 s sooner. Chosen by the owner from in-context renders made with the shipped piano takes over the chapter I music (`docs/design/audio-research/outro2.py`, files in `docs/testing/audio/outro-v2/`); the third proposal ("question", ending on A♭ major) was rejected. Tests now check the new rules (peak inside the phrase, ≤ 600 ms between notes, A♭/B allowed as pull notes, every outro ends on C minor) instead of "only gets quieter".

### Changed (press feedback you can see, UI sounds you can hear)
- Owner tested the first pass and saw no change: 0.96 for 90 ms was not visible under a thumb. Pressed size is now 0.9 (`ANIM_TOKENS.scale.buttonTapped`), 3D buttons sink 4–5 px, dialog rows dim to 55–60 %, and on release the control pops to 1.06 (80 ms) and settles back (160 ms, `buttonPop`/`buttonPopMs`/`buttonSettleMs`). Sky ripples on the menu no longer burst over a pressed button.
- Menu/map music `music-sky` gets `trackLevel` 0.45 (it had none and played about 10 dB above level music, burying every menu cue); UI cues louder (tap 0.55, dialog 0.55, node 0.65, locked 0.65); dialog open plays `tap-soft` at rate 1.12 and close at 0.84, so the two are told apart. For the owner's listen; easy to revert in `AUDIO_TOKENS`.
- Piano notes vary between plays: pitched keys rotate through every take within 3 semitones of the nearest anchor (`ROUND_ROBIN_SPREAD_SEMITONES`), still at the exact pitch. Piece notes went from 1 take each to 2–4 (`kalimba`) and 4–5 (`kalimba-ring`, except C5: still 1).

### Fixed (menu emblem grew on rapid taps)
- The chapter emblem's tap pulse used a relative `'*=1.06'` from whatever size it had mid-pulse, so rapid taps made it grow and never come back. It now stops the running pulse, starts from its rest size and returns to it (headless Chrome: 20 taps 40 ms apart, rest 1.846, peak 1.885, settled 1.846).

### Fixed (feedback polish: non-gameplay presses, dialogs, audio leaks)
- One press rule for every non-gameplay control (`src/presentation/ui/pressFeedback.ts`, `bindPress`): it squashes to `ANIM_TOKENS.scale.buttonTapped` and plays its sound the moment the finger lands, a drag off the control cancels it, and the action runs on release right away (never after a tween). Applied to dialog rows and toggles, every dialog close (X), Settings language/reset/delete buttons, Hint dialog buttons, the level map back button, nodes and Play bubble, the result card buttons, HUD Pause/Reset/Rotate, the menu gear and language pill, and "Tap to enter". HUD Pause/Reset/Rotate and the menu gear no longer wait 160 ms for a squash tween before acting. A control that opens a dialog no longer plays a tap on top of the dialog's own sound.
- Language picker: tapping inside the panel no longer closes it; 2 columns × 5 rows, each about 46 pt tall, close button 84 px. Menu: a fast double tap on the gear opens one Settings dialog, not two. Level map: the "Play" bubble above the current level is now tappable. Pause dialog: its open animation runs once (it sat inside `addToggleRow` and ran twice or never), the backdrop no longer shrinks with the card, and input is off while it closes. Result card: Select is guarded while the card collapses. Touched tap targets raised to ≥ 84 design px (≈ 45 pt).
- Replay no longer lets the victory outro ring into the new attempt: `resetLevel` cancels scheduled notes and the sample driver fades out phrase notes that already started (120 ms; ordinary effects are left alone). The victory duck is released when the next level keeps the same music track (`music.setTrack` returned before releasing it) and on Replay (`MusicPort.unduck`).
- Checked: typecheck, 2640 tests, headless Chrome screenshots (language picker, Pause opening mid-way, Settings double tap, Play bubble). Worked by agy, reviewed and checked by the lead. Not yet felt on a device.

### Added (feedback audit: non-gameplay visuals and audio)
- `docs/reports/2026-12-18-feedback-audit/`: two agy audits run against the dev server in headless Chrome (390×844) and checked by the lead: `visual-non-gameplay.md` (loading, legal step, menu, level map, every dialog, result card, transitions; 27 screenshots in `visual-shots/`) and `audio.md` (event→sound→haptic map, LUFS/spectrum of all 39 effects and 3 music tracks, runtime cue logging; data in `audio-data/`). Docs only, no code change.

### Fixed (win path, hint line, level data size)
- A win no longer freezes when saving the result throws (for example `cannot-complete-locked` on a level opened through a dev URL): `PlayController` keeps the run's time and stars, the result card shows them without a Best pill, and the error goes to the crash reporter through `LevelTracker.report` (`where=record_result`). Before, the puzzle was won but no card appeared and the HUD stayed on the last count.
- The level-start hint line (3-1, 3-8) no longer covers the tray and the dot/ring marks it explains. On 9:16 screens the gap between board and tray is 16 units, so the two-line label overflowed onto the tray, under its frame. It now sits in that gap only when it fits; otherwise inside the board, in the free band below the target silhouette, or above it under the target badge (`src/presentation/hud/levelHintPlacement.ts`, `tests/levelHintPlacement.test.ts`).
- Level data ships about 2.5 MB smaller: the build stores each cell list as row runs (`"0:3-5,9;7:2"`) instead of `[x, y]` pairs (`src/content/cellRuns.ts`, Vite plugin `scripts/content/compactLevelsPlugin.ts`), and `loadLevel` expands the level it opens. The `main` chunk went from 3,474 kB to 990 kB (gzip 745 kB to 265 kB). The authored JSON, `content:author`, the solver and tests still use the plain lists (the plugin is off under Vitest); every level is checked to expand back to exactly its authored document. Loading levels by chapter was not done: the level data left is about 100 kB.

### Added (hint button charges with light)
- The grey "?" now fills with light while the first time star drains (owner's design, 2026-12-17, chosen after a canvas demo): about every 1.1 s a small four-point spark flares at the draining edge of the time bar and flies one upward arc into the button, with two fading tail ghosts, slow off the bar and quicker as it is drawn in; each landing flashes the rim and raises a gold fill inside the button (up to 70 %), and the grey shell brightens. When the first star falls, that star leaves its slot and flies into the button instead of dropping: the button fills, swells, throws eight small sparks and a ripple, then breathes as before. Every flight rolls its own path (a cubic arc with random lifts and sway, held below the top of the screen), duration and spin; the lost star's arc varies too. The unlock eases throughout (owner: smooth, not rough): the fill rises to the brim while the grey shell warms to full colour and the rim and halo fade up, the button swells to 1.1× and settles without overshoot, soft star sparks drift out one after another and a thin ripple widens. A reset drains the fill again. Reduced motion: no sparks or flight, the fill follows the clock and the button lights at once. Why: a slow change alone goes unnoticed (slow change blindness), so the charge is paired with a clear unlock moment and a motion path from the time bar to the button. Pure rules in `src/presentation/hud/hintCharge.ts` (`tests/hintCharge.test.ts`), sparks in `HintSparks.ts`, button in `HintButton.ts`, wiring in `PlayScene.syncHintCharge`, values in `FEEDBACK_TOKENS.hintButton.charge`/`.unlock`. Screenshots in `docs/screenshot/hint-charge/`. Not yet seen on a device.

### Added (linked-rotation threads, chapter III)
- Selecting a linked piece now reveals a thin dotted silk thread from each driver's mark to every piece it turns, so players can see which piece drives which. Owner's direction: thin (clutter risk), hidden by default, mysterious. The thread fades in with an uneven glimmer (two slow unrelated waves) and fades out when the piece is let go; it hangs with a little slack and its middle is a damped spring, so it lags behind a drag and sways slightly; a small spark with a short tail runs from the driver to the driven piece; a chevron marks the driven end; nothing shows after a win. With reduced motion the thread is straight and still and appears at once. Rules and physics in `src/presentation/board/linkThreads.ts` (tested in `tests/linkThreads.test.ts`), drawing in `BoardRenderer.syncLinkThreads`, look in `PIECE_TOKENS.linkThread`, timing in `FEEDBACK_TOKENS.linkThread`. Screenshots in `docs/screenshot/link-threads/`. Not yet seen on a device.

### Added (playtest and genre review)
- `docs/design/playtest-research/`: the lead's playtest of 1-1, 2-3, 3-8 and 3-10 in headless Chrome, agy's report on genre rules (silhouette/tangram puzzles, linked-movement signifiers, AdMob/Play rewarded-ad policy) and a check of open-source candidates (licence, maintenance, fit). Findings are split into a lead-approved TECH backlog (frozen victory card when saving throws, hint line covering the chapter III tray, 15 MB of level JSON in the main chunk) and GDD notes for the owner. Docs only, no code change.

### Changed (repo tidy)
- Deleted rejected ElevenLabs takes, listening demos and the music source files; kept the 39 selected takes (committed) that `scripts/audio/build-sfx.py` needs. `__pycache__/` is git-ignored. `feature/elevenlabs-sfx` merged into `release/v1.0.0`.

### Added (chapter I music)
- Chapters I and II (and their endless runs) play "Observatory at Dawn" (`public/audio/music-ch1.m4a`, Suno Pro, E♭ major / C minor, 4:13), in tune with the piano effects; chapter III keeps `music-stele`, menus `music-sky` (owner: two tracks for three chapters for now). `trackFor(scene, data)` reads the level's chapter (`CHAPTER_TRACKS` in `src/presentation/audio/tracks.ts`); the engine's `SceneDirector` now passes the scene data to `trackFor`. Same level as `music-stele` (perceived loudness measured equal), so `trackLevel` 0.316. Moving between levels that share a track does not restart the music; crossing into chapter III fades to its track.
- The source MP3 and WAV of the track moved out of `public/audio/` (they would have shipped in every build) to `docs/testing/audio/source/` (not committed).

### Changed (hint button visible from the start, lit after the first star)
- Owner rule: the "?" sits grey in the header from the start of a level (after the tutorial, where a rewarded ad can play), so new players see that hints exist; it lights up with a slow breath once the first time star is lost. A tap on the grey button only answers with the soft "locked" knock and a small shake. Since a hint is usable only after a star is gone, a hinted clear never earns 3 stars. A reset brings the stars back, and the button back to grey. Before, it appeared only at 0 stars (about 1–2 minutes in). Pure rule in `src/presentation/hud/hintButtonState.ts`; `HintButton` has three states; calmer pulse (`FEEDBACK_TOKENS.hintButton`).
- Hint analytics: new `hint` telemetry event (offered, tapped while grey, tapped, ad result, granted) sent to GameAnalytics as `Hint:<step>:<level>`; a hint-placed piece is no longer counted as a player move.

### Fixed (audio rough edges)
- Leaving a level (Next, Replay, Menu) cancels the outro notes not yet played (`SfxPort.cancelScheduled`).
- The music pauses while a rewarded ad plays and resumes after.
- A snap that misses its target vibrates lightly (only a lock-in is medium), matching its short sound.

### Added (Suno music plan)
- `docs/design/music-suno-plan.md`: one signature track per chapter in keys that keep the piano effects in tune (I E♭ major, II existing C minor, III C Dorian; IV G minor and V B♭ major later), mix rules (no mid-register piano lead, no drums, dark, 50–60 BPM), Suno prompts, and the measurement gate.

### Changed (gameplay sounds from ElevenLabs, piano in C minor)
- Sound effects now play recorded ElevenLabs takes (`public/audio/sfx/`, built by `scripts/audio/build-sfx.py`, manifest `src/content/audio/sfxFiles.ts`) through the new `sampleSfxDriver` (`src/engine/core/audio/`): pitched keys (piano notes, map bell) use the take tuned nearest to the asked note; takes rotate and never repeat back to back; small level variation; a compressor bus keeps stacked sounds from clipping. Any key whose files are missing falls back to its synth patch; loading waits up to 4 s, later files still replace the synth in place.
- Piece notes are C minor pentatonic over one octave from C5 (`PIECE_NOTES` `[0, 3, 5, 7, 10, 12]`), matching the level music; the synth root is C4.
- Level complete plays one of three soft piano outros in turn (a slow phrase that only gets quieter, closing on C–G–B♭–D; `AUDIO_TOKENS.victoryOutros`), owner-approved; the music dips to 0.55 instead of 0.3.
- Level music is 4 dB lower (`trackLevel` 0.316) so the effects come forward; rotate tick rate 1.05.
- Fix: cues scheduled with a delay, and cues marked `phrase` (the outro), are neither dropped by the repeat gap nor restart it (browser timers can bunch the rolled chord notes closer than 40 ms; an echo could swallow the next lock-in note; with reduced motion the outro's first note fell in the same tick as the last lock-in).
- After an independent review by agy: effect files fill the bank key by key however late they arrive (the 4 s wait only bounds the loading screen); `decodeAudioData` is used in both its promise and callback forms and an empty result is skipped; the driver is built even if the synth render fails; nodes are released if `start()` throws; three unreachable F6 piano takes dropped (39 files, 1.25 MB); `maxVoices` 16. New `tests/sfxFiles.test.ts` checks every listed file ships and every requested piano note is within 5 semitones of a take.
- `NOTICE.md` records the ElevenLabs sound effects.

### Added (victory outro)
- Three soft piano outros composed offline from the tuned ElevenLabs piano takes (`docs/design/audio-research/outro.py`): a slow phrase in C minor that only gets quieter, closing on a soft C–G–B♭–D chord. Replaces the flat ending (last lock-in notes plus one chord) in the plan for `stinger-win`.

### Added (ElevenLabs round 4 and level simulation)
- Ringing piano, victory chord, `hollow`, `shimmer`, `bell` (`docs/testing/audio/elevenlabs-batch4/`), all in the piano family with the soft prompt ending; prompt pack updated. `docs/design/audio-research/levelsim.py` renders a simulated level at three music levels (current, −4 dB, −6 dB) for the owner to choose.

### Added (ElevenLabs round 3 and mastering)
- After owner feedback (foley harsh, cut piano notes choppy): native short piano takes and softer foley (`docs/testing/audio/elevenlabs-batch3/`), `scripts/audio/master-takes.py` to soften and level every take, demos D and E over the level music. Prompt pack updated with the round-3 short piano prompt.

### Added (ElevenLabs foley rounds)
- `tick`, `thud`, `tap-soft`, `swish` generated in two prompt rounds (`docs/testing/audio/elevenlabs-batch1/`, audition files per sound). Round 1 prompts produced sub-bass thumps and hiss; round 2 wording (wood on wood, mid-range, one click only) fixed most of it. `scripts/audio/measure-foley.py` added; `elevenlabs-generate.py` now counts the real `character-cost` against the cap.

### Added (ElevenLabs pilot)
- `scripts/audio/elevenlabs-generate.py` (generates takes from a job list with a hard credit cap and keeps a manifest of prompts, settings and response headers; reads the key from git-ignored `.env.local`) and `scripts/audio/measure-takes.py` (length, leading silence, peak, pitch, drift, onsets, brightness).
- 9 pilot felt-piano takes in `docs/testing/audio/elevenlabs-pilot/` and demo `docs/testing/audio/ab-C-elevenlabs-piano-Cminor.wav`. Ringing takes are clean and stable but come back on other notes than asked; short takes are weak. Prompt pack v0.3: generate ringing notes only, measure and tune them offline, cut short notes from them. No game code changed.

### Changed (SFX direction decided; prompt pack v0.2)
- Owner chose gameplay first, the 10 current sounds, soft piano, ElevenLabs. Lead decision after two independent proposals (agy and lead; Codex could not run): ElevenLabs files for all 10 keys, measured and tuned offline, played through the existing `SfxDriver` with a mix bus and round-robin takes, synth patches as per-key fallback (`docs/design/audio-research/2026-12-15-decision-sfx-playback.md`).
- `docs/design/sfx-prompt-pack.md` rewritten as v0.2: C minor pentatonic, felt-piano anchor notes, unpitched foley, ElevenLabs v3 settings and prompts (all under 450 characters), LUFS balancing. Added agy's ElevenLabs research and an A/B listening pair (`docs/testing/audio/ab-*.wav`, same kalimba, D major vs C minor pentatonic over `music-stele`). Docs only, no code change.

### Added (audio direction research)
- `docs/design/audio-research/`: two agy research reports (evidence on relaxing audio and rules for Nozvi; reference listening, sourcing options and licences, A/B method), the lead's measurements of both music tracks and the scripts that made them, and a lead summary (`README.md`) of what was checked. Finding: `music-stele` (level screen) is in C minor (90% of pitch energy) while all pitched SFX are D major; `music-sky` is G major. The SFX prompt pack is on hold until the owner decides key, playback (synth vs. files), budget and AI use. Docs only, no code change.

### Added (SFX prompt pack and audio-lead skill)
- `docs/design/sfx-prompt-pack.md`: prompts for producing the ten sound effects with an AI text-to-SFX generator, written against how the code plays them (triggers, D5 re-pitching of `kalimba`/`kalimba-ring`, duration limits, 12-voice stacking, phone speakers). Generator not chosen; docs only, no code change.
- `.claude/skills/directing-game-sfx/SKILL.md`: how the lead writes SFX briefs, what goes to the owner, and how takes are checked before the owner hears them.

### Changed (docs match the repo; audio marked as the weak area)
- `STATUS.md` Branches rewritten to match git: every old feature/fix branch is merged into `release/v1.0.0`, which is in sync with origin; only `feature/sentry-crash-reporting` and `docs/game-documentation` are unmerged; the `../NOZVI-GAME-01-ads` worktree is gone. New Audio section: the owner judges sound to be the game's main weak area and the synth set in `docs/testing/audio/` not fitting the game yet (redesign pending, no code change), with a map of which sound plays where. `CLAUDE.md` no longer names `feature/ai-onboarding-memory-agent-i18n` as the current branch.

### Changed (victory sound is one soft chord, not a rising run of notes)
- Players found the level-complete sound shrill and bad: a rising line of up to 6 `kalimba-ring` notes plus a closing chord and two echoes, each ringing about 3.5 s, so up to 11 voices stacked and the sound got louder and brighter towards the end. `victoryCues()` (`audioCues.ts`) now returns a single `stinger-win` cue (`AUDIO_TOKENS.cues.victory`, 0.5). The `stinger-win` patch (`stingerWin.ts`) is rewritten as one major chord (root, third, fifth, octave around 293 to 587 Hz) whose four voices enter within 90 ms with a 140 ms swell, a 2.2 kHz lowpass and a slow fade, 3 s long, so it peaks at the start and only gets quieter. Removed the unused tokens `victoryStepMs`, `victoryChordGapMs`, `victoryEchoDelaysMs`, `cues.victoryNote`, `cues.victoryEnd`; `playVictoryAudio` no longer takes a level. Tests updated; typecheck and the full suite pass (2489). Values are by ear and not yet heard on a device: listening copy in `docs/testing/audio/stinger-win.wav` (from `npm run audio:author`), tune in `stingerWin.ts` and `AUDIO_TOKENS.cues.victory`.

### Fixed (touch tap moved the piece and broke double tap, seen on chapter 3)
- On touch the piece was lifted 80 px above the finger the moment it was pressed, so a tap on a placed piece moved it up 16 grid cells on release, and the quick second press of a double tap landed on empty space (turn and hold-to-turn never started; on chapter 3 the linked pieces were left out of place). The lift now waits in `DragSession.pendingLift` and `engageLift` (`drag.ts`) applies it only after the press travels past the tap slop (12 px); `PlayController` calls it on move and on release. A tap leaves the piece where it was and under the finger. Mouse is unchanged. New `tests/touchTapLift.test.ts` (levels 3-1, 3-5, 3-12); two lift assertions in `tests/drag.test.ts` updated to the new behaviour. Not yet checked on a real touch device; the piece now jumps 80 px when the drag starts (no easing).

### Fixed (overlapping pieces vanished instead of cutting a hole, reported on iPhone Chrome)
- Overlaps are cut out of the pieces with an inverted `GeometryMask`. Phaser's Canvas renderer ignores `invertAlpha` and keeps only the last polygon of the mask shape, so where the game runs on Canvas the pieces were clipped *to* the last hole instead of *out of* all holes, and both pieces seemed to disappear. `invertOnCanvas` (`BoardRenderer.ts`) replaces the Canvas hook of both hole masks with `clipOutsideHoles` (`canvasHoleMask.ts`): one even-odd clip per hole, so the union of overlapping holes is cut. WebGL keeps the stencil mask. Checked in headless Chrome with a forced Canvas renderer and a zoomed, scrolled camera (before: only the last hole visible; after: both holes cut). Not yet confirmed that the iPhone actually falls back to Canvas.

### Changed (legal notice and viewer match the game's look)
- The first-launch notice and the offline legal viewer used browser-default grey/white panels, system fonts, a plain "Close" button, a blue Agree button and the browser scrollbar, which looked foreign inside the game (worst when embedded on the website). They now use the game palette (night-sky navy card, ice-glass rim, amber links and section headings), the game fonts (Baloo 2 titles, Be Vietnam Pro text, CJK stacks per locale, passed from `TYPO_TOKENS` by `mountLegalOverlay`), a round glass ✕ close button (label kept as `aria-label`), an amber Agree button with the same face as the menu's primary button, and a thin themed scrollbar. Sizes keep scaling with `--legal-u`.

### Changed (Terms and Privacy open the public web pages)
- Google Play needs the Terms of Service and Privacy Policy as URLs, so the in-game links (loading-screen notice and Settings, under Privacy) now open `https://dev.nozvi.pages.dev/term-of-service/` and `https://dev.nozvi.pages.dev/privacy-policy/` in the system browser (Vietnamese by default, `?lang=en` for every other locale; `LEGAL_URLS` in `src/presentation/legal/legalViewer.ts`).
- When the device is offline (`navigator.onLine === false`) the game opens the bundled copy (`legal/*.md`) instead, so a player can still read what the first-launch notice asks them to accept.
- The bundled viewer now scales with the 9:16 game frame like the notice: one `--legal-u` unit (frame width / 390) for text, spacing and buttons, and the sheet is exactly as wide as the frame, centred, inside the safe areas.
- New `npm run legal:check` (needs network) compares the words of `legal/*.md` with the web pages and fails on any difference; it is the first step of `npm run build:release`. Checked on 2026-11-08: all four files match.

### Fixed (tap-to-enter button and legal notice width)
- The "Tap to enter" button on the first loading screen is drawn with the menu's primary button face (`createPrimaryButtonImage`) with the label on top. Phaser's own text background was not centred on the label (the yellow box sat to the left of the text), so it is no longer used. The button is moved below the "tap for another fact" hint, which it used to cover.
- The legal notice card is as wide as the game frame (390 units minus the 16-unit gutter on each side, scaled by `--legal-u`), so on laptops it no longer exceeds the 9:16 frame.

### Fixed (pause button and legal notice scaling)
- The top-left HUD button that opens the pause dialog shows a pause icon (two bars, `iconPause`) instead of the back arrow. The Back button on the level map still uses `iconMenuBack`.
- The first-launch legal notice (Terms / Privacy acceptance) now scales with the 9:16 game frame: text, spacing and card radius use `--legal-u` (frame width / 390), the same unit as the canvas, instead of fixed CSS px. Its frame maths matches `#game` in `style.css`, safe areas included.

### Added (screen support guide)
- `docs/design/screen-support.md`: the screen ratios a portrait-only Nozvi supports (9:16 base, 19.5:9-21:9 phones, 4:3-16:10 tablets and foldables), how each is laid out, safe-area rules for new UI, the device test matrix and current limits. The game does not rotate.

### Fixed (board and tray overlap on iPhone)
- On iPhones whose visible area is close to 9:16 but still has notch/Home-bar safe areas (e.g. Safari with its toolbar showing), the board and the piece tray overlapped. `computeViewport` now keeps the 9:16 limit on the height left after the top and bottom safe areas, so the layout always gets its full 1280 units; `#game`'s CSS `max-width` matches. The same fix covers iPad in portrait (pillarboxed 9:16 frame with status-bar and Home-indicator insets), now covered by a test.
- Safe areas on phones with a device pixel ratio above 3 (many Android flagships) were scaled by the raw ratio instead of the clamped one, so they came out 17-33% too large and squeezed the layout. New `canvasSafeArea` converts insets from the real canvas width and ignores left/right notch insets that fall outside a pillarboxed canvas (phones in landscape).
- New screen-matrix test (`tests/engine/core/viewportMatrix.test.ts`, 22 devices: iPhone SE to Pro Max in Safari and full screen, iPad portrait/landscape/Split View, Android 9:16 to 21:9, Fold, tablets, desktop, short iframe) checks that header, board, tray and bottom bar never overlap or enter the safe areas.

### Changed (licensed background music)
- Replaced `music-sky.ogg` and `music-stele.ogg` with `music-sky.m4a` and `music-stele.m4a` made with a Suno Pro plan; the old files were moved out of the repo.
- `audioManifest.ts` points both tracks at the `.m4a` files and records their licence as `Suno-Pro-Commercial` (new `AudioLicense` value) instead of `CC0-1.0`.
- Rebuilt the Android debug APK and the signed release AAB from `release/v1.0.0` (2026-11-03).

### Changed (legal documents ready for production)
- Privacy Policy and Terms of Service (vi, en) share one layout: "Nozvi" titles, a single effective date (3 November 2026), an at-a-glance summary, the language clause in the updates section, and publisher address in Terms.
- Removed internal comments, version lines and the version history table; Privacy now links to the Terms.

### Added (Android release signing)
- `android/app/build.gradle` signs release builds with the upload key named in `android/keystore.properties` (git-ignored; template `android/keystore.properties.example`). Without that file, release builds stay unsigned and debug builds are unchanged.
- `android/.gitignore` now ignores `*.jks`, `*.keystore` and `keystore.properties`. The upload key lives outside the repo (`NOZVI-KEY/nozvi-upload.jks`, one upload key per game); Play App Signing is to be turned on so Google holds the app signing key.

### Changed (Agree enables offered privacy purposes)
- Agree now enables every offered optional privacy purpose before accepting legal version `2026-11-04`; closing changes nothing, and each purpose can still be turned off in Settings, under Privacy.
- Updated the notice in all ten locales, showing the optional-purpose sentence only when at least one purpose is offered.

### Changed (loading terms acceptance and legal viewer)
- The first loading screen now waits for agreement to legal version `2026-11-03`; optional statistics, error reports and personalised ads retain their saved choices and default to off.
- Added a plain, offline Privacy Policy and Terms viewer (Vietnamese or English), accessible from the acceptance popup and Settings, with focus handling and Escape/Android Back dismissal.
- Removed the pre-game privacy consent screen and its unused strings; the new loading step and notice are translated into all ten locales.

### Added (legal documents)
- `legal/privacy.vi.md`, `legal/privacy.en.md` (Privacy Policy v3, exported from the working draft) and `legal/terms.vi.md`, `legal/terms.en.md` (Terms of Service for Nozvi: publisher Nozvi, Vietnamese law, Ho Chi Minh City courts, no in-app purchase section, consumer-law carve-outs, Vietnamese prevails for users in Vietnam). Single source for the in-game viewer and the future public pages.

### Added (keep ID before withdrawing statistics)
- Turning off gameplay statistics now asks for confirmation and shows the full current ID with Copy, so players can keep it for a later deletion request.
- Confirming creates a new ID and refreshes the Privacy ID row; cancelling keeps statistics and the current ID unchanged. Available in all ten locales.

### Changed (consent buttons)
- Shortened the first-launch buttons to Accept / Reject in all ten locales; Reject uses the dark candy palette on the left, while Accept keeps yellow on the right, with shared sizing and typography.

### Added (personalised ads consent)
- Android builds with AdMob now offer personalised ads consent; Accept and play includes it, while Reject and play keeps ads non-personalised.
- Settings, under Privacy, has a Personalised ads toggle above Ad choices; banner and rewarded requests read the current choice and set `npa` when it is off.
- Privacy storage uses `nozvi.privacy.v3` to ask everyone again; withdrawing ads leaves the statistics ID unchanged. Consent text is available in all ten locales.

### Changed (privacy consent screen)
- The first-launch privacy screen now has exactly two equal buttons, "Reject and play" and "Accept and play" (same size and style, the game's yellow candy button), on a card styled like the in-game dialogs. The "Options" panel and its switches are gone from this screen; choosing each service separately is done in Settings, under Privacy. Bullets list only the services in this build (web: error reports only). New keys `privacy_reject_play`, `privacy_accept_play`, `privacy_bullet_play/analytics/diagnostics`, `privacy_settings_hint` in all ten locales; `privacy_intro`, `privacy_options`, `privacy_save`, `privacy_accept_all`, `privacy_reject_all` removed. The word "anonymous" is no longer used (the statistics ID makes the data pseudonymous).

### Fixed (privacy consent)

- Sentry: if the SDK finished loading after the 8 s start timeout, withdrawing consent did not close it and it kept sending. The driver now tracks the instance that actually ran `init` and closes it on withdrawal.
- GameAnalytics: same pattern when the SDK took longer than the ready timeout; withdrawal now turns event submission off on the initialized SDK.
- Policy link: the first-launch screen and the Privacy dialog open it through `openExternal` (new window, `noopener`); the boot screen anchor no longer lets the WebView navigate away.
- Reading the saved privacy record failing no longer overwrites it; the Copy ID row shows "Copied" after a successful copy.

### Changed (privacy consent)
- Consent is now per service and optional: a first-launch screen offers "Reject all" / "Accept all" (equal buttons) and "Options" with one switch per service in this build (Android: gameplay statistics via GameAnalytics and error reports via Sentry; web: error reports only). Declining never blocks play. Choices live in `PrivacyChoices` (`application/privacyChoices.ts`, key `nozvi.privacy.v2`); the old `nozvi.analytics.consent.v1` choice is ignored, so everyone is asked again.
- Sentry starts only with diagnostics consent (`ConsentGate` in `sentryCrashDriver.ts`); withdrawing calls `close()` and later calls are no-ops; turning it on again re-initialises.
- GameAnalytics uses a game-owned random user ID (`configureUserId`). Withdrawing stops submission, deletes the SDK's unsent-event store (`GA::<key>::ga_event`, `ga_session`, `ga_progression`, `ga_items`) and creates a new ID. Turning statistics back on in the same session takes effect from the next launch (the SDK cannot change user ID while running).
- Settings: the EEA/UK-only "Privacy settings" row is replaced by an always-visible "Privacy" row opening `PrivacyDialog` (switches, "Ad choices" for UMP in EEA/UK, the shortened user ID with Copy, Privacy Policy link from `VITE_PRIVACY_POLICY_URL`).
- New `privacy_*` strings in all ten locales; `setting_privacy` replaced by `setting_privacy_row`.

### Changed (crash reporting, Sentry)
- Crash guard (`createCrashReporter`): each error (same source, name, message and first stack line) is reported once per session instead of once per 60 s window, and a session sends at most 30 reports (`maxPerSession`) on top of 10 per minute. A loop error in `update` that ran for 20 minutes used to send 20 reports; now it sends 1.
- Sentry init (`sentryCrashDriver.ts`): `maxBreadcrumbs` 30; `ignoreErrors` for known noise (`ResizeObserver loop`, `Non-Error promise rejection captured`, `Script error.`); `denyUrls` for browser extension scripts; `beforeBreadcrumb` drops click/input, fetch/xhr (SDK traffic, may expose URLs) and `console.log` (keeps warn/error); `beforeSend` drops events whose stack has frames but none from the game origin (`appOrigin`, set to `window.location.origin`).
- Game breadcrumbs: scene changes (`SceneDirector.setTrace`, wired in `main.ts`), `level_complete` / `level_abandon` (`LevelTracker`), and the stuck-hint ad start and outcome (`LevelTracker.note`).
- The dev server no longer sends to Sentry even with `VITE_SENTRY_DSN` set; set `VITE_SENTRY_DEV=true` in `.env.local` to try it with `__crashTest`.
- No offline queue on purpose: events raised while offline are dropped (decided 2026-11-01; revisit if Sentry user counts look low next to GA / Play Console).

### Changed (engine extraction, phases 0 and 1)
- Game-independent runtime moved to `src/engine/core/`: platform services and drivers, `music`/`sfx` (string ids), `audio-synth`, boot helpers, viewport maths, `TransitionTimeline`, a generic `SceneDirector`, and a generic `Localization` engine. No behaviour change.
- `SceneDirector` is now generic and takes a `DirectorConfig`; Mirror's instance, keys and routes live in `src/presentation/transitions/director.ts`. Import `director` from there.
- `motion.ts` splits: easing, `stagger` and the motion-scale switch moved to core; the game file keeps `RouteId`, `anticipateOut` and `MOTION_FAMILIES` and re-exports the core functions.
- `LocalizationManager` keeps its public API and is built on `Localization`.

### Added (engine extraction)
- `engineBoundary` test: `core` may not import outside itself.
- `scripts/dev/move-files.ts`: `git mv` plus import rewriting.
- `src/engine/ENGINE.md`.

### Fixed (ads)
- Stuck hint: a rewarded ad that loads too slowly or never answers no longer hangs the dialog. `createAdMobDriver` gives up after `REWARDED_START_TIMEOUT_MS` (10 s, from the start of loading to the `Showed` event) and returns `unavailable`, so the dialog shows "No ad is available right now" and no hint is given. An ad that arrives after the timeout is not shown. Watching an ad is not timed. While the ad loads, Watch is dimmed and a "..." mark shows (`HintDialog.setLoading`). `tests/admobDriver.test.ts`.

### Removed (cleanup)
- `LevelSelectScene`: the unused chapter-one FX (`chapterOneFx`, `addChapterOneFx`, `updateChapterOneFx`); chapter atmosphere now lives only in `chapterAtmosphereFx`.
- `public/assets/studio.svg`: an old logo that nothing referenced. `public/icon.svg` is also unreferenced but kept (likely the source for the PNG icons).

### Fixed (cleanup)
- `BackgroundScene` now removes its `ethereal:ripple` listener from `game.events` on shutdown, so a scene restart no longer stacks a second listener.

### Changed (performance, level map intro)
- The level map plays its arrival animations (galaxy fade-ins and layer intros, chapter title cards) only on the first visit of a session (`galaxy/mapIntroSeen.ts`, in memory, so it resets on each launch). Later visits show the artwork at rest: `addGalaxyArtwork(..., skipIntro)` / `GalaxyLayerHost.skipIntro` skip the layer tweens, title cards never play, and art slots fill after 200 ms instead of 600 ms. Textures stay in Phaser's texture manager, so nothing is loaded again either. `tests/mapIntroSeen.test.ts`. Not yet measured on a weak device.

### Added (gameplay tilt)
- `PlayTiltMotes` (`sky/PlayTiltMotes.ts`): 10 very faint motes (one shared soft-dot texture) between the sky and the board in `PlayScene`, leaning with `deviceTilt` (gyroscope on device, mouse on desktop) by up to 7 design units, with a slow bob and twinkle. Board, tray and pieces never move, so drag hit-testing is unchanged. Still at rest under reduced motion. The shared sky already followed the tilt in play.
- Glass pieces catch a soft streak of light that slides across them as the device tilts (`board/pieceSheen.ts`). Each (piece x turn) bakes a strip of 7 frames of the streak clipped to the piece outline (`PieceTextureKeys.sheen`, optional) at half the silhouette size; `PieceView` swaps the frame from `deviceTilt`, alpha 0.08 at rest up to 0.3 leaning. Made cheap after it stuttered: normal blend (an ADD image between normal ones split the batch once per piece), strips bake lazily one per frame only when the piece queue is empty (`PieceTextureCache.sheenQueue`, never inside `ensure`, so turning a piece no longer bakes), and a quarter of the earlier pixels. Only the pieces shine; the board and tray frames and drags are untouched. Not yet measured on a weak device.

### Changed (performance, level select)
- `LevelSelectScene` no longer loads every galaxy theme in `preload` (5 themes, 23 SVGs rasterised at 1024 px, about 90 MB of textures, all at the moment of the Menu to map transition, which froze weak devices). Each artwork place is now an empty slot container and `fillArtSlots` loads one theme at a time in the background (starting 600 ms after the scene is up, 150 ms apart) and fills its slots. A slot that scrolled into view before its theme was ready plays its arrival once filled. Not yet measured on a weak device.

### Added (ads)
- Google AdMob via `@capacitor-community/admob` 8.2.1 (Android only; web and tests stay no-op). `AdsPort` in `application/platformPort.ts` (`init`, `showBanner`, `hideBanner`, `showRewarded`, `privacyOptionsRequired`, `showPrivacyOptions`), `createAds` in `infrastructure/platformServices.ts` swallows driver errors, `infrastructure/admobDriver.ts` runs the UMP consent flow before SDK init and only requests ads when UMP allows it.
- Banner at the bottom of the level map (`LevelSelectScene` shows it on create, hides it on shutdown). Rewarded is used by the stuck hint below.
- Test ads by default. Real ads need `VITE_ADMOB_USE_TEST_ADS=false` plus `VITE_ADMOB_BANNER_ID` and `VITE_ADMOB_REWARDED_ID`; missing IDs turn ads off instead of falling back to test ads. Manifest App ID comes from `-PADMOB_APP_ID` (default: Google test App ID).
- Settings: a "Privacy settings" row (`setting_privacy`, all ten locales) that reopens the UMP consent form. It shows only when `AdsPort.privacyOptionsRequired()` is true (EEA/UK), so players can always withdraw consent.
- Stuck hint (rewarded ad): once every star is gone (`timer.stars === 0`, 75 % of the time budget) a `?` button flies in at the top right (`HintButton`, `FEEDBACK_TOKENS.hintButton`). It opens `HintDialog` ("Stuck? Watch a short ad and we will place one piece for you"); the ad starts only after Watch. A completed ad puts one piece on its sample-solution spot (`domain/hintPlacement.ts` `applyHint`, `PlayController.onHint`), clearing wrong pieces that sit on those cells, and plays the normal snap feedback. Early close gives nothing; no ad shows "No ad is available right now" and keeps the button. The level clock stops while the dialog or the ad is open. The button needs `AdsPort.rewardedReady()` (never on web); the dev server shows it and grants the hint without an ad. Strings `hint_title/body/watch/no_ad` in all ten locales.
- `tests/admobDriver.test.ts`, `tests/hintPlacement.test.ts` (hints win every approved campaign level, also with a wrong piece on a target), `tests/playControllerHint.test.ts`, cases in `tests/dialogsInput.test.ts`.

### Changed (performance)
- Ethereal parallax star layers are baked into textures once (`sky/parallaxStars.ts`) instead of Phaser `Graphics` with hundreds or thousands of `fillCircle` calls, which were re-triangulated (earcut) every frame: menu deep/mid layers are Images, the level map deep layer is a repeating `TileSprite` tile (was 360 circles per 2048 px of map height).
- `SkyBackdrop` twinkling stars are 30 tinted sprites with per-frame alpha (was a Graphics cleared and refilled each frame, parsing hex colours per star); the ripple layer is only redrawn while ripples exist.
- Menu ambient motes are sprites sharing one soft-dot texture (were 14 Graphics).

### Added (visuals & interactions)
- Ethereal Observatory theme & interaction upgrade (Direction 2):
  - 3-layer parallax sky in `SkyBackdrop` (deep cosmos tile layer + midfield + twinkling stars) with subtle pointer parallax response.
  - Dedicated discrete 3-layer dynamic parallax containers on `MenuScene` and `LevelSelectScene`:
    - Deepest background starfield (`deepStarsContainer` / `mapDeepStarsContainer`): 160-360 tiny, rich-tinted stars (amber, star sapphire, young star magenta, starlight) sweeping fastest at `tilt * 46px` to produce unmistakable celestial depth.
    - Middle celestial layer (`midStarsContainer` & `galaxy` / `mapMidStarsContainer` & `galaxyLayers`): glowing mid-tier stars, nebulae, and chapter galaxy artwork drifting at medium speed (`tilt * 20px`).
    - Outermost foreground layer (`emblem` & motes / constellation nodes, lines & chapter cards): subtle, grounded anchor (`tilt * 6px` counter-drift) keeping tactile UI solid.
    - Cleaned static stars previously baked into `galaxyGradient` and `galaxyMapGradient` canvases, ensuring every star on screen is dynamically responsive to tilt/motion.
  - Calibrated 3-layer Parallax speeds per user feedback: outermost foreground (emblems/UI) moves slowest (0.25x), middle layer (main stars & galaxy art) moves at medium speed (0.75x), and deepest background layer (tiny rich-tinted stars) sweeps fastest (1.35x).
  - Soft luminous starlight aura ripples (`ethereal:ripple`) on touch/click across BackgroundScene, MenuScene, LevelSelectScene, and PauseDialog.
  - Ambient orbiting starlight motes and interactive touch resonance for the MenuScene hero emblem.
  - Chapter-specific atmosphere effects (sparkling stars, meteors, tinted dust) across all chapters in `LevelSelectScene`.
  - Celestial snap resonance: snapping a piece on target triggers background starlight ripple (`FeedbackDirector`).
  - Smooth arrival and exit animations for `PauseDialog` with soft scale & fade easing.

### Fixed
- "X/N pieces matched" counted any piece resting on the board. In free placement every drop snaps to a grid point, so a random drop read as a match (bar, ring, rising bell). It now counts only pieces on their sample-solution placement (`domain/targetMatch.ts`: `isOnTarget`, `matchedPieceCount`; identical pieces may swap, a won level counts all). `PlayViewSnapshot.snappedCount` is now `matchedCount`.
- With Sound Effects off, the level music no longer ducks when a level is won: `playVictoryAudio` ducks only if `SfxPort.isEnabled()` (new; false when the setting is off or there is no driver).
- Double tap on a piece (rotation levels): the drop under the second tap no longer sounds together with the turn; only the turn's sound plays (`DoubleTap.wouldComplete`, `FeedbackDirector.handle(..., { silent })`).
- The "Release to snap" label and the magnet ring show only when the dragged piece is on its target (`DragUpdate.onTarget`, `DragInfo.onTarget`).

### Changed
- Feedback: a `snap` event carries `onTarget`, `x`, `y`. Off target the piece just glides in (no bounce, light, ring or counter pop).
- Star rating: `THREE_STAR_PAR_RATIO` 1.25 to 1.125, so every level's time budget and star windows are 10% tighter (no level data touched; `parMs` unchanged).
- Star rating: on top of the 10% above, levels with up to 3 pieces are tightened another 10% and levels with 4+ pieces another 5% (`threeStarRatio(pieceCount)`; `timeBudget` and `parInfo` now take the piece count).

### Changed (audio)
- Piece sounds are one instrument, a kalimba, and each piece has its own note (`PIECE_NOTES`, a D major triad then up; `pieceSemitones`). Lift: a light touch of the note. Set down short of the target (or dropped without snapping): the same note, short. On target: the note rings (`kalimba-ring`) and a soft echo of it follows, two notes in all. Handed back to the tray: the note an octave down. Victory (`victoryCues`): the level's piece notes run up, then the root chord (root, fifth, octave) rolls out. This replaces the bell that rose with the match count, the separate `stinger-win` in play (the patch stays for the Audio Lab and `bell` for UI cues) and the `tick` on lift.
- Level music (`music-stele`) plays at half level (`AUDIO_TOKENS.trackLevel`, new optional `MusicOptions.trackLevel`) so the move sounds stand out; menu and map music are unchanged.
- `AUDIO_TOKENS.maxVoices` 6 to 12: ringing notes and the victory run overlap.

### Added
- Sentry tags and source maps: every event carries `platform` and `native` (set at init) and `level`, `chapter`, `mode` (set by `LevelTracker.start`, plus a `level_start` breadcrumb). `vite.config.ts` now uses `@sentry/vite-plugin` (dev dependency): only when `SENTRY_AUTH_TOKEN` is set in the shell (with `SENTRY_ORG`, `SENTRY_PROJECT`) it builds hidden source maps, uploads them under release `package.json` version and deletes every `.map` from `dist`, so the APK and web bundle still ship none. Without the token nothing changes. A failed upload does not fail the build.
- GameAnalytics driver (`infrastructure/gameAnalyticsDriver.ts`, `gameAnalyticsSdk.ts`, `analyticsSetup.ts`): `level_start`, `level_complete` and `level_abandon` go out as progression events (`chapter<N>` / level id; `Complete` carries the stars as score, `Fail` is used for an abandoned level) plus design events `Complete:Moves:<levelId>`, `Complete:Resets:<levelId>` and `Abandon:<levelId>`. Active only in the native Android app and only with both `VITE_GA_GAME_KEY` and `VITE_GA_SECRET_KEY` set; the SDK (`gameanalytics` 5.0.0) is a separate chunk loaded only after consent, and is never loaded when the keys are unset. The SDK drops events sent before its session starts, so it is initialised right after consent (`warmUp`) and the driver waits for `isSdkReady` (up to 10 s) before sending. SDK or network failures never reach the game.
- Placeholder analytics consent (`infrastructure/analyticsConsent.ts`, `presentation/consent/consentGate.ts`): when GameAnalytics is active the game shows one question with an **Đồng ý** button on first launch and does not start until the player agrees; the choice is stored. Final UI, wording and localisation are still to do.
- Level tracking: `LevelTracker` (`application/levelTracker.ts`) counts moves, rotations and resets in memory and sends only `level_start`, `level_complete` (time, stars, counts) and `level_abandon` (time, counts, reason) through `AnalyticsPort`, so the 100-event queue never drops `level_start`. One closing event per run; a second `start` closes the previous run as abandoned. Campaign and endless are tracked (endless ids are `endless-<chapter>-<number>` because pool ids repeat); harness runs are not. `main.ts` registers the tracker in the Phaser registry (`presentation/levelTracking.ts`) and reports `app-exit` on `pagehide`. `TelemetryEvent` gained `chapter`, `mode`, `moveCount`, `rotateCount` and the `level_abandon` type. No driver yet, so nothing is sent.
- Sentry crash reporting (web), opt-in: set `VITE_SENTRY_DSN` in `.env.local` (git-ignored). Without it nothing is bundled or sent. `@sentry/browser` loads through a dynamic `import()` into its own chunk and initialises in the background (`initInBackground`, 8 s timeout), so a blocked or hung SDK never delays boot. Sentry's own GlobalHandlers are off; errors go through `installGlobalErrorHandlers` once. `sendDefaultPii` is off.
- Crash reporter guards: max 10 reports and 100 breadcrumbs per 60 s, duplicate reports dropped, re-entrant `capture` blocked. Analytics `track` only queues (max 100, flushed in batches after 2 s, and on `pagehide`).
- Dev-only crash test: `window.__crashTest('capture' | 'throw' | 'reject')` (not in release builds).
- Sounds `kalimba` (short) and `kalimba-ring` (about 3.5 s) in `content/audio/sources/`; cue tokens `place`, `victoryNote`, `victoryEnd`, `victoryStepMs`, `victoryChordGapMs`, `echo`, `echoDelayMs`.
- Pause dialog: Background Music and Sound Effects switches under the title (same settings as the Settings dialog); Resume stands alone and Restart / Level Select share one row. The Language picker is also in Pause (`onLanguageChange`). Hidden when `audio` is not passed.
- Tutorial 1-1: a new first step (now 3 steps) that spotlights the time bar and stars with a pulsing frame; tap the card to continue. The clock starts on the first press, so reading it costs no time. New keys `tutorial_time_title/body/chip` in all ten locales; `tutorial_drag_body` is back to its original text.
- `PlatformServices` seam (`application/platformPort.ts`, `infrastructure/platformServices.ts`): `CrashReporterPort` and `AnalyticsPort` with no-op defaults; driver errors are swallowed so an external SDK (Sentry, CrazyGames, Firebase) can never break the game. `main.ts` routes `error` / `unhandledrejection` through it (still logged to console).
- `docs/testing/release-checklist-gameplay.md`: GAME-01..04 findings and device test plan.
- `gate_locked` string ("Locked") in all ten locales for the locked chapter 1 Endless gate badge, replacing "Coming Soon" there.
- `docs/testing/release-checklist-compliance.md`: COMP-01..05 findings and device/console to-dos.
- `docs/testing/release-checklist-localization.md`: LOC-01..05 release checklist, decisions and on-device test list.
- `npm run android:setup` (`scripts/android/ensure-sdk.ts`) and `npm run android:build`: Gradle failed with "SDK location not found" on any machine without `ANDROID_HOME` or the git-ignored `android/local.properties`; the script now detects the default SDK folder and writes the file.
- Five locales: Spanish (es), French (fr), German (de), Korean (ko), Simplified Chinese (zh-CN); device tags `es-*`, `fr-*`, `de-*`, `ko-*`, `zh-*` resolve to them.
- `CLAUDE.md`: AI onboarding guide (commands, architecture, rules).
- `AGENT.md`: agent/task menu (onboarding, memory/log, level, localization, audio, release).
- `STATUS.md` and `CHANGELOG.md`: project log maintained by the memory agent.

### Fixed
- Intro splash: removed the looping shine/clip-path layer and drop-shadow filter that made the fly-in lag; ring and burst animations now use `forwards` fill.
- Star rating: the budget no longer clamps to 20–45 s; the 3-star window is `par x THREE_STAR_PAR_RATIO` (1.25), so levels with 2+ pieces no longer share a window shorter than their own par.
- Target badge touch area: the hit circle is centred in its 192 px box (`targetBadgeHit.ts`), instead of landing up and to the left.
- Dropping a piece next to the bottom of the board on touch no longer counts as "return to tray": the drop test uses the piece position, not the fingertip.
- Tray pieces keep their relative sizes (`trayRefFrame`) instead of each shrinking to fit its slot.
- Snap hint pill overflow and HUD / menu layout adjustments (`Hud`, `hudText`, `menuLayout`, `layout`, `tutorialGeometry`).
- Simplified Chinese no longer renders Han characters with Japanese glyphs: the CJK system font stack is ordered by the active locale (`setFontLocale` in `designTokens.ts`).
- German `btn_reset` was translated as "Back"; two settings dialog input tests dropped during the language-picker refactor are restored.

### Changed
- Touch drag carries the piece `fingerLift` (80 design units) above the fingertip; mouse drag is unchanged.
- Removed the `version_footer` string from all ten locales and the menu footer.
- `index.html` `lang` is now `en` (was `vi`), matching the English default.
- Settings language control is now a button that opens the language picker (ten languages do not fit the segmented track).
- Language picker lists all ten locales; CJK font fallbacks added for Korean and Simplified Chinese.

### Changed (Android)
- Application ID / package renamed from `com.nkhanh.nozvi` to `com.nozvi.mirror` (`capacitor.config.ts`, `build.gradle`, `strings.xml`, `MainActivity.java` and its folder). Uninstall any old debug build first; it installs as a separate app.

### Removed
- Dead code: `trayScale`, the `getMenuTagline` wrapper and `LEVEL_TITLES_EN`; unused imports, locals and private fields in `src/`, `tests/` (e.g. `CHAPTER_TINTS`, `LoadingScene.factLabel`, `MenuScene.viewHeight`); no behavior change.
- Chapter 2 Endless gate on the level map (unfinished, no endless pool): `ENDLESS_UNLOCK_LEVEL` is now `{ 1: '1-10' }` and `endlessGateRules` tests updated.
- Unused legacy `CHAPTER_NAMES` table in `src/presentation/i18n.ts` (chapter names come from `LocalizationManager`).

## [1.0.0]

### Added
- Initial import of the Nozvi game (Phaser 3, TypeScript, Vite, Capacitor Android).
