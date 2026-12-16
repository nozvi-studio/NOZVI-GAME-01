# Nozvi Audio & Music Next-Steps Research Report

*Prepared: 2026-12-16 · Read-only research (no files modified, no installs or purchases).*  
*Codebase reviewed:* [CLAUDE.md](../../../CLAUDE.md), [STATUS.md](../../../STATUS.md), [README.md](../../../docs/design/audio-research/README.md), [2026-12-15-decision-sfx-playback.md](../../../docs/design/audio-research/2026-12-15-decision-sfx-playback.md), [2026-12-15-music-analysis.json](../../../docs/design/audio-research/2026-12-15-music-analysis.json), [sfx-prompt-pack.md](../../../docs/design/sfx-prompt-pack.md), [audioManifest.ts](../../../src/infrastructure/audioManifest.ts), [music.ts](../../../src/engine/core/audio/music.ts), [sfx.ts](../../../src/engine/core/audio/sfx.ts), [sampleSfxDriver.ts](../../../src/engine/core/audio/sampleSfxDriver.ts), [tracks.ts](../../../src/presentation/audio/tracks.ts), [designTokens.ts](../../../src/presentation/designTokens.ts#L402-L460), [audioCues.ts](../../../src/presentation/feedback/audioCues.ts), [uiCues.ts](../../../src/presentation/audio/uiCues.ts), [SettingsDialog.ts](../../../src/presentation/dialogs/SettingsDialog.ts), [PauseDialog.ts](../../../src/presentation/dialogs/PauseDialog.ts), [progressRepository.ts](../../../src/infrastructure/progressRepository.ts), [hapticCues.ts](../../../src/presentation/feedback/hapticCues.ts), [FeedbackDirector.ts](../../../src/presentation/feedback/FeedbackDirector.ts), [SceneDirector.ts](../../../src/engine/core/transitions/SceneDirector.ts), [PlayScene.ts](../../../src/presentation/scenes/PlayScene.ts), [LevelSelectScene.ts](../../../src/presentation/scenes/LevelSelectScene.ts), [gameAnalyticsDriver.ts](../../../src/infrastructure/gameAnalyticsDriver.ts), [chapters.ts](../../../src/content/chapters.ts), [main.ts](../../../src/main.ts), [MainActivity.java](../../../android/app/src/main/java/com/nozvi/mirror/MainActivity.java).

---

## Baseline Snapshot (What Exists Today)

- **Music:** Two licensed Suno Pro `.m4a` tracks (~7.5 MB combined): `music-sky.m4a` (209.6 s, G major / E minor, ~60–63 BPM, Menus & Map) and `music-stele.m4a` (194.8 s / 3.25 min, C minor, ~51.7 BPM, dark centroid 383 Hz, every level of all 5 chapters + Endless).
- **Music engine ([music.ts](../../../src/engine/core/audio/music.ts)):** Streams via two alternating `HTMLAudioElement` slots (keeps RAM low). Supports `setTrack(id, fadeMs, gapMs)` (crossfade or fade-out → silence → fade-in) and `duck(level, holdMs)`. Hardcodes `loop = true`; has **no runtime `setVolume()`**, **no end-of-track/playlist hook**, and **no WebAudio routing**.
- **Track routing ([tracks.ts](../../../src/presentation/audio/tracks.ts), [SceneDirector.ts](../../../src/engine/core/transitions/SceneDirector.ts#L39)):** `trackFor(scene)` receives only `SceneKey` (`MenuScene | LevelSelectScene | PlayScene`), not the active chapter or level ID.
- **SFX:** 39 ElevenLabs WAV takes (mono 22.05 kHz, 1.25 MB total, synth fallback kept) in C minor pentatonic (`[0, 3, 5, 7, 10, 12]` above C5) with nearest-anchor pitching, round-robin, ±1 dB gain jitter, compressor/limiter bus, and 3 rotating composed piano victory outros.
- **Immediate small rough edges noticed in code:**
  1. **Outro bleed on fast Next/Replay** ([STATUS.md](../../../STATUS.md#L21), [sfx.ts](../../../src/engine/core/audio/sfx.ts)): `SfxPort` has no `cancelPhrases()` method, so skipping victory and tapping Next lets the scheduled outro notes ring into the new level.
  2. **Chapter unlock has no real audio moment** ([LevelSelectScene.ts](../../../src/presentation/scenes/LevelSelectScene.ts#L891)): `playChapterUnlock()` plays only `uiCue('open')` (`tap-soft`).
  3. **Rewarded ad audio collision risk** ([PlayScene.ts](../../../src/presentation/scenes/PlayScene.ts#L525-L543)): `watchForHint()` does not explicitly pause `audio.music` around `showRewarded()`, relying entirely on Android activity pause / WebView audio focus.
  4. **Settings controls:** Music, SFX, and Haptics are **on/off switches only** ([SettingsDialog.ts](../../../src/presentation/dialogs/SettingsDialog.ts#L76-L98), [PauseDialog.ts](../../../src/presentation/dialogs/PauseDialog.ts#L21-L26)).

---

## 1. Music Variety and Fatigue

### What players experience with one 3.25-minute loop
- **Satiation curve:** Auditory preference follows an inverted-U curve — liking rises briefly with familiarity, then declines into satiation and mute-button fatigue once the brain predicts the exact sequence (Szpunar et al., 2004, cited in [2026-12-15-agy-relaxation-rules.md](../../../docs/design/audio-research/2026-12-15-agy-relaxation-rules.md#L61)).
- **Session math:** `music-stele` is 194.8 s (`~3.25 min`). Over a relaxed 15–20 minute evening session (5–8 levels, or 1–2 tricky Chapter 3–5 levels), a player hears the exact same piece **5–6 times back-to-back**. Worse, `music-stele` has a `2.4 s` intro fade and `3.6 s` tail fade ([2026-12-15-music-analysis.json](../../../docs/design/audio-research/2026-12-15-music-analysis.json)), creating a noticeable 6-second dip every 3.25 minutes that signals *"the loop just restarted."*
- **Flat chapter progression:** Nozvi's visual design already gives each of the 5 chapters ([chapters.ts](../../../src/content/chapters.ts#L13-L19)) a distinct galaxy theme, background artwork, and atmosphere FX. Keeping identical music across all 58 levels + Endless flattens that sense of journey.

### Options compared

| Option | How it works | Pros | Cons / Watch-outs |
| --- | --- | --- | --- |
| **A. Silence / breathing gaps between loop plays** | Set `loop = false` in [music.ts](../../../src/engine/core/audio/music.ts); when a track ends, wait **20–45 s** (ideally over a whisper-quiet observatory ambience bed, §3) before fading the next play in. | **Zero music budget**, stretches a 3.25 min track to ~4 min per cycle, directly backed by cardiovascular relaxation findings on brief post-music silence (Bernardi et al., 2006), makes the return of music feel fresh, hides the 2.4 s / 3.6 s fade seam by turning it into an intentional breath. | Without an ambience bed, pure dead silence on a phone can make some players wonder if audio broke — keep gaps ≤ 25–30 s if no ambience bed is present, or pair with §3. |
| **B. Alternate gameplay pool (2–3 tracks rotating)** | Add 2 new C-minor-family tracks (`music-stele-2`, `music-stele-3`, ~3.5 min each); play without repeating back-to-back, separated by 15–30 s breathing gaps. | Jumps continuous variety from **3.25 min → ~11–12 min** before any repeat; works immediately in Chapter 1, Chapter 2, and Endless without waiting for Chapters 4–5 content. | Adds ~7 MB to APK/bundle (manageable; ~2.4 MB/track at 96 kbps AAC `.m4a` if re-encoded from ~150 kbps). |
| **C. Per-chapter tracks (5 chapters)** | Pass chapter/level context into `trackFor(scene, data)` in [SceneDirector.ts](../../../src/engine/core/transitions/SceneDirector.ts#L39); each chapter has a distinct colour within the C-minor family (§5). | Strongest sense of progression and chapter identity; rewards unlocking a new galaxy. | Does **not** solve intra-chapter fatigue if a player spends 25 min inside Chapter 2 or Endless — best combined with breathing gaps (A) or a 2-track pool where Chapter *N* favours its signature track and mixes in a shared alternate. Bundle size ~12–15 MB for 5 tracks at 96 kbps AAC. |
| **D. Longer tracks (6–8 min)** | Commission or stitch/extend tracks into 6–8 min arcs. | Fewer loop restarts. | Suno/Eleven Music single-pass generations drift or become structurally noisy over >4 min (`unverified` empirical tendency; Suno standard generations are ~2–4 min, extendable); larger APK footprint per track. |
| **E. Crossfades vs. fade-gap swaps** | Nozvi already uses **fade-out (700 ms) → 600 ms silence → fade-in (700 ms)** on scene swaps ([designTokens.ts](../../../src/presentation/designTokens.ts#L422-L423)). | **Keep fade-gap between `music-sky` (G major) and `music-stele` (C minor)** — crossfading two different keys creates a harsh 700 ms harmonic clash! Use gentle **long crossfades (3–4 s)** *only* between same-key stems/ambience, or use breathing gaps between sequential gameplay tracks. | Crossfading across `music-sky` ↔ `music-stele` would be a regression. |

### Principles from acclaimed calm puzzle games (no copying)
- **Silence is an instrument:** Meditative puzzle titles (*Monument Valley*, *Dorfromantik*) intentionally let music recede into quiet space or subtle environmental air when players pause to think, preventing cognitive overload and making the next musical phrase feel rewarding.
- **Modular / drifting texture beats hard looping:** Games with long or endless sessions (*Dorfromantik*, *Alto's Odyssey*) avoid rigid start-to-end 3-minute loops by letting sparse musical layers or tracks drift in and out with pauses between them.
- **Interaction supplies the melody, the bed supplies the atmosphere:** When gameplay pieces themselves play consonant notes (*Monument Valley*, *Mini Metro*), the background score can stay sparse and slow — which is already Nozvi's strongest asset now that the felt-piano SFX are in C minor pentatonic.

---

## 2. Adaptive & Interactive Music

### Feasibility in Phaser 3 / WebAudio on low-end Android
Nozvi currently plays music via `HTMLAudioElement` ([music.ts](../../../src/engine/core/audio/music.ts#L62-L63)) specifically because WebAudio `decodeAudioData` decodes compressed audio into uncompressed 32-bit float PCM in RAM:
- **RAM cost check:** Stereo 44.1 kHz 32-bit float PCM ≈ **21.2 MB per minute** (~10.6 MB/min if mono or 16-bit internal, browser-dependent). Decoding a single 3.3-minute stereo track into WebAudio uses **~35–70 MB RAM**; decoding 3 vertical stems would cost **~105–210 MB RAM** — risky on 2–3 GB budget Android phones and slow to decode on boot.
- **Sync constraint:** Playing 2–3 simultaneous `HTMLAudioElement` streams keeps RAM tiny, **but Android WebView cannot guarantee sample-accurate sync** across multiple `<audio>` tags (20–150 ms drift is common, causing rhythmic flamming/phasing on beat-based music). **Consequence:** Any multi-stream layering on Android WebView *must* be **beatless / tempo-free** (drones, pads, swells) — never drummed or tightly metered stems — unless using short decoded WebAudio loops (15–30 s mono ≈ 1.5–3 MB each).

### Four adaptive directions evaluated

1. **Chapter-unlock & milestone stingers (High payoff, low risk)**
   - **Gap today:** [LevelSelectScene.ts](../../../src/presentation/scenes/LevelSelectScene.ts#L891) plays `tap-soft` when the fog lifts on a new chapter.
   - **How:** Compose a calm 4–6 s piano phrase using the **existing tuned ElevenLabs `kalimba-ring` samples** (the exact technique that worked for `victoryOutros` in [audioCues.ts](../../../src/presentation/feedback/audioCues.ts#L91-L98)), pitched to **G major / Gsus2** (`G, A, B, D, G`) because it plays over `music-sky` (G major), while gently ducking `music-sky` by ~4 dB. Zero new files, zero licensing, negligible CPU/RAM.
2. **Vertical layering by level progress (Medium risk — easy to make busy)**
   - **How:** As `matchedPieceCount` ([FeedbackDirector.ts](../../../src/presentation/feedback/FeedbackDirector.ts#L137)) approaches completion (e.g., ≥ 50% or 1 piece left), fade in a **single beatless, short (16–24 s mono WebAudio loop, ~2 MB RAM)** warm harmonic pad on a C–G fifth (`C3–G3–C4`) with a slow 2–3 s crossfade.
   - **Risk:** On small 3–4 piece levels (Chapter 1), progress jumps 0% → 33% → 66% → 100% in seconds, so fast layer fading feels fidgety rather than calm. Only worth considering for larger puzzles (≥ 5 pieces) or kept ultra-subtle (−18 to −22 dB under the mix).
3. **Piece notes harmonising with the music (Already 80% solved; refine gently)**
   - Piece notes are already locked to C minor pentatonic (`C5, E♭5, F5, G5, B♭5, C6`), which cannot clash with `music-stele`.
   - **What to avoid:** Beat-quantizing piece notes to 52 BPM (`1.15 s` per beat) would add up to ~500 ms input lag — fatal to tactile puzzle feel.
   - **Safe subtle polish:** Map piece pitch by **piece visual size** (larger pieces → lower notes `C5/E♭5`, smaller pieces → higher notes `G5/B♭5/C6`) rather than arbitrary array index in [audioCues.ts](../../../src/presentation/feedback/audioCues.ts#L20), and optionally pitch the final locking piece slightly softer/warmer so it flows cleanly into the victory outro.
4. **Tempo-free generative accompaniment (Great for breathing gaps, watch busyness)**
   - **How:** During the 20–45 s music breathing gaps (Option 1A), run a tiny scheduler that triggers a single ultra-quiet, slow-attack/long-decay tone (e.g., an existing `kalimba-ring` pitched down an octave at 15–20% gain, or a soft synthesized C/G/D harmonic swell) every 8–16 seconds at random intervals (inspired by Brian Eno's asynchronous ambient principle).
   - **Feasibility:** Trivial in WebAudio — uses existing decoded SFX buffers (< 1% CPU, 0 extra RAM).
   - **Risk of becoming busy:** Must never play within ~2 s of a player move (reset timer on any touch), stay ≤ 1 voice at a time, and keep pitch strictly in open C–G–D–E♭–B♭ so it never competes with player-triggered piano notes.

---

## 3. Ambience, Spatialisation & Haptics

### Quiet night / observatory ambience bed
- **Why it helps:** Gives Nozvi a continuous sense of *place* (a still stone observatory under a night sky) and **makes music breathing gaps feel intentional and luxurious** instead of like an audio dropout.
- **Acoustic design rules (critical for relaxation & phone speakers):**
  - **No high-frequency hiss:** Roll off steeply above **2.5–3 kHz** (wind/static above 4 kHz sounds like phone-speaker noise or triggers fatigue).
  - **Phone-speaker floor:** Pure sub-bass rumble (< 150 Hz) vanishes on Android speakers; place gentle tonal air/room warmth in **250–1000 Hz**, sitting roughly **−10 to −14 dB below `music-stele`** (barely noticed until muted).
  - **Seamless loop:** Short **15–25 s mono loop** (~1.5–2.5 MB decoded in WebAudio, or ~200 KB `.m4a` compressed, crossfaded at the seam offline) so it streams or loops gaplessly with zero audible seam.
  - **Sourcing:** Can be generated directly with the owner's **existing ElevenLabs Sound Effects plan** (`eleven_text_to_sound_v3` supports `loop: true` up to 30 s, governed by **Exhibit 4 Sound Effects** — *no* $500k/$1M Music revenue cap!), or built cleanly in a DAW / WebAudio filtered noise + subtle room resonance.

### Stereo positioning of effects by board position
- **How:** Add a `pan?: number` (`-1..+1`) field to `AudioCue` ([sfx.ts](../../../src/engine/core/audio/sfx.ts)) and a `StereoPannerNode` in [sampleSfxDriver.ts](../../../src/engine/core/audio/sampleSfxDriver.ts#L87-L99) (widely supported in Chromium Android WebView since Chrome 42). Map piece canvas X across the board to a **subtle pan range of `±0.25` to `±0.35`** (never hard `±1.0`, which feels jarring in headphones).
- **Reality check:** Almost **inaudible on mono phone speakers** (zero harm — equal-power panning sums cleanly to mono), genuinely pleasant on **headphones/earbuds** and desktop web. Bypass (`pan = 0`) whenever the user enables Mono audio (§4). Very low effort (**S**).

### Haptics paired with sounds
Auditing [hapticCues.ts](../../../src/presentation/feedback/hapticCues.ts) and [FeedbackDirector.ts](../../../src/presentation/feedback/FeedbackDirector.ts#L68-L74) reveals specific mismatches worth fixing:
1. **`snap` fires `medium` even when off-target:** Currently `HAPTIC_CUES.snap` is `{ kind: 'impact', style: 'medium' }` regardless of `event.onTarget`. Audio already distinguishes `onTarget` (`kalimba-ring` + echo) from off-target (`kalimba` short). Changing off-target snaps to `'light'` and keeping `'medium'` only for `onTarget` aligns touch with sound.
2. **Budget Android motor harshness:** On low-end Android phones with cheap ERM vibration motors (rather than crisp linear resonant actuators), `ImpactStyle.Medium` and `NotificationType.Warning` can buzz loudly on a desk — breaking a relaxing night-time session. Test on a budget Android handset; consider softening `lift` and `settle-temporary` (dropping haptic on `lift` or making only `snap(onTarget)`, `rotate`, `rotate-blocked`, and `won` vibrate) so haptics punctuate meaningful state changes instead of buzzing on every finger touch.
3. **Sync with audio:** `FeedbackDirector` fires `playVictoryAudio` and `haptics.notify('success')` together at `burstAtMs` ([FeedbackDirector.ts](../../../src/presentation/feedback/FeedbackDirector.ts#L316-L318)), which aligns nicely with note 0 (`atMs = 0`) of the victory outro. Verify on real Android hardware that WebAudio output latency (~20–60 ms) doesn't make the vibration feel noticeably early.

---

## 4. Player Control and Accessibility

### Current state verified in code
- [SettingsDialog.ts](../../../src/presentation/dialogs/SettingsDialog.ts#L76-L85), [PauseDialog.ts](../../../src/presentation/dialogs/PauseDialog.ts#L21-L26), and [progressRepository.ts](../../../src/infrastructure/progressRepository.ts#L30-L36) expose **boolean on/off toggles only** (`music: boolean`, `sfx: boolean`, `haptics: boolean`). There are no volume sliders, no mono option, and no custom Android audio-focus or ringer-mode checks in [MainActivity.java](../../../android/app/src/main/java/com/nozvi/mirror/MainActivity.java).

### 1. Separate Music & Effects volume sliders
- **Value:** High for a relaxing game. Some players want piano SFX clear with whisper-quiet music; others want music up and quiet UI clicks; many players in bed cannot fine-tune Android's coarse 15-step hardware media volume.
- **Design details:**
  - Persist `musicVolume: number` (`0..1`, default `1` multiplying `AUDIO_TOKENS.musicVolume`) and `sfxVolume: number` (`0..1`, default `1` multiplying `AUDIO_TOKENS.sfxVolume`) in `progressRepository` (migrating existing `music: false` → `0`, `true` → `1`).
  - Use a **perceptual (squared/logarithmic) gain curve** (`gain = slider ** 2`) so 50% feels like half-loudness rather than barely quieter.
  - At `0`, call `music.setEnabled(false)` (pauses the `<audio>` element, saves battery, releases media audio focus) and `sfx.setEnabled(false)`.
  - Keep **PauseDialog** fast (either compact sliders or quick mute toggles + sliders in SettingsDialog) so pausing mid-level stays uncluttered. Add `setVolume(v)` to `MusicPort` and `SfxPort`.

### 2. Mono audio option
- **Who benefits:** Players using one earbud in bed, players with unilateral hearing loss, and players who dislike stereo panning.
- **Technical note:**
  - All 39 SFX files are already **mono WAVs** ([STATUS.md](../../../STATUS.md#L21)). If stereo panning (§3) is added, a Mono toggle simply forces `pan = 0` and sets `bus.channelCount = 1; bus.channelCountMode = 'explicit'`.
  - **Caveat for `music-sky` / `music-stele`:** Both `.m4a` tracks are **2-channel stereo** played through `HTMLAudioElement`, which has no native mono downmix switch. Folding music to mono in JS requires connecting the `<audio>` elements to WebAudio via `createMediaElementSource()` (extra care needed for CORS/AudioContext suspend/Android WebView quirks). Meanwhile, Android itself has a system-wide *Settings → Accessibility → Audio adjustment → Mono audio* toggle.
  - **Pragmatic call:** Skip an in-game Mono toggle unless/until stereo panning is added (or ship it strictly as *"Stereo Effects"* off/on if stereo panning is added, while verifying both `.m4a` tracks fold cleanly to mono without phase cancellation).

### 3. Behaviour with the phone on Silent / Vibrate
- **Platform reality (verified on Android Developer docs):** Android separates `STREAM_RING` / `STREAM_NOTIFICATION` from `STREAM_MUSIC`. WebView `<audio>` and WebAudio play on **`STREAM_MUSIC`**, which **ignores** `RINGER_MODE_SILENT` and `RINGER_MODE_VIBRATE` by default. (On iOS, the physical mute switch silences `AVAudioSessionCategoryAmbient`, though WebAudio in WKWebView behaves inconsistently without native audio-session setup.)
- **User expectation split on Android:** Many Android gamers *expect* media volume (not ringer mode) to control game audio (e.g., phone on vibrate at home while playing with headphones), whereas players launching a game in a quiet waiting room with phone on Silent get startled if music blasts out.
- **Options:**
  - *Option 1 (Standard Android):* Follow `STREAM_MUSIC` (current behaviour), ensure the phone's hardware volume rocker adjusts `STREAM_MUSIC` (`setVolumeControlStream(AudioManager.STREAM_MUSIC)` in [MainActivity.java](../../../android/app/src/main/java/com/nozvi/mirror/MainActivity.java) — tiny 1-line native polish!).
  - *Option 2 (Mute-on-silent respect):* Tiny native check on app launch: if `ringerMode != RINGER_MODE_NORMAL` AND no headphones/Bluetooth connected (`AudioManager.getDevices()`), start muted or show a subtle unobtrusive indicator. Good for calm brand trust, though slightly non-standard on Android — worth an owner call.

### 4. Coexistence / ducking with other apps (and AdMob rewarded ads!)
This is one of the **highest-impact mobile audio quality-of-life fixes** currently missing:
- **The Spotify / Podcast problem:** When an Android WebView calls `HTMLAudioElement.play()` for `music-sky.m4a`, Chromium's default Android WebView media session requests **`AUDIOFOCUS_GAIN`**, which **pauses the player's Spotify, audiobook, or podcast**. For a calm puzzle game, many players *want* to play Nozvi while listening to their own music or podcast!
  - **Fix (small native Android helper in [MainActivity.java](../../../android/app/src/main/java/com/nozvi/mirror/MainActivity.java) + JS bridge):** On launch/resume, check `AudioManager.isMusicActive()`. If another app is already playing audio, **auto-suppress Nozvi's background music for that session** (do not call `slot.el.play()`, so WebView never steals audio focus!) while optionally letting quiet WebAudio SFX play — or let a small toast say *"Paused music for your audio."* Note: WebAudio itself in Android WebView may still request transient/permanent focus depending on Chromium version (`unverified` exact Chromium 120+ WebView focus flag per OEM — must verify on two real Android devices).
- **Transient ducking (navigation / notifications):** Android WebView handles basic focus loss by pausing `<audio>`, not always smooth ducking; a small native `OnAudioFocusChangeListener` bridging `AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK` → `music.duck(0.25, ...)` gives native-app polish, though verify it doesn't conflict with WebView's own focus requests.
- **AdMob rewarded video ads (must fix before launch):** In [PlayScene.ts](../../../src/presentation/scenes/PlayScene.ts#L525-L543), explicitly call `audio.music.pause()` before `adsServices(this).showRewarded()` and `audio.music.resume()` in a `finally` block (respecting app background state). Relying solely on Android lifecycle events risks Nozvi's music playing *underneath* a loud rewarded video ad on some ad creatives/devices.

---

## 5. Sourcing New Music (Commercial Ad-Supported Mobile Game)

*All official licence pages and pricing below were checked via web search on **2026-12-16**. Any exact quote, clause, or price not retrieved verbatim from the vendor's official page is explicitly marked **`unverified`** and must be verified on the vendor's checkout/legal page before purchase.*

### Comparison of the 4 sourcing paths

| Source | Commercial Mobile Game (with Ads) Licence Terms & Official Quote (Date read: 2026-12-16) | Published Cost | Attribution / Key Risks |
| --- | --- | --- | --- |
| **1. Suno (Pro / Premier)** *(currently used for `music-sky` & `music-stele`)* | **Permitted — no revenue cap.** Official Terms of Service (`suno.com/terms`, read 2026-12-16): *"Subject to your compliance with these Terms of Service, if you are a user who has subscribed to the Pro or Premier paid tier of the Service, Suno hereby assigns to you all of its right, title and interest in and to any Output owned by Suno and generated from Submissions made by you through the Service, provided such Output will remain subject to these Terms of Service including any applicable commercial use restrictions. Due to the nature of machine learning, Suno makes no representation or warranty to you that any copyright will vest in any Output..."* Commercial use applies to tracks **generated & downloaded while actively subscribed** (perpetual after cancellation; Free-tier tracks never gain retroactive rights; exact download-quota wording in latest Terms `unverified` verbatim — verify on `suno.com/terms`). | **Pro:** $10/mo ($8/mo billed annually at $96/yr; 2,500 credits/mo, 20 downloads/mo). **Premier:** $30/mo ($24/mo billed annually at $288/yr; 10,000 credits/mo, 60 downloads/mo) (`suno.com` pricing, 2026-12-16). | **No attribution.** **Risks:** (1) Pure AI output may lack copyright protection; (2) occasional YouTube/streaming Content ID false positives on player/promo videos; (3) archive invoices + song URLs + download dates as proof; (4) prompt key control is hit-or-miss (must measure & filter). |
| **2. Eleven Music (ElevenLabs)** *(owner holds paid ElevenLabs plan)* | **Permitted ONLY while Nozvi qualifies as an "Indie Game" — VERIFIED revenue cap!** Official Music Terms (`elevenlabs.io/music-terms`, read 2026-12-16): defines **Indie Game** as *"a game that, together with all of its versions, editions, and downloadable content, has generated revenue of less than $500,000 since its first commercial release, and that is developed or published by an entity whose revenue from all games was less than $1,000,000 in its most recently completed financial year, in each case measured net of platform, storefront, and distribution fees and of refunds and chargebacks, and including revenue of that entity's affiliates and revenue from all forms of monetization."* Self-serve plans exclude **Studio Games** (Enterprise required). Crossing either cap gives a **60-day grace period** to upgrade to Enterprise or stop shipping the music in new builds (already-distributed copies may continue). Exact Exhibit A tier restrictions for paid user-acquisition video ads: `unverified` verbatim. | Shared ElevenLabs credit pool: **Starter** $6/mo ($5/mo yr, 30k credits), **Creator** $22/mo ($18.33/mo yr, 121k credits), **Pro** $99/mo ($82.50/mo yr, 600k credits) (`elevenlabs.io` pricing & secondary summaries, 2026-12-16; exact Starter/Creator USD prices `unverified` verbatim on `elevenlabs.io/pricing`). Music generation ~**900 credits/min** (`elevenlabs.io` docs, 2026-12-16) → a 3.5-min track ≈ 3,150 credits (~$0.50–$0.65 worth on Starter/Creator!). | **No attribution** on standard paid embedded use. **Risks:** (1) **Revenue-cap compliance burden** ($500k game / $1M company annual) + Enterprise upgrade cost if Nozvi breaks out; (2) same AI copyrightability caveats. **Upside:** Owner already pays for ElevenLabs; supports `force_instrumental`, `seed`, and structured composition plans (`music_v2`/`v2.5`). |
| **3. Licensed Music Libraries** *(buyout packs & stock marketplaces)* | • **Ovani Sound** (`ovanisound.com`, read 2026-12-16): Royalty-free non-exclusive worldwide licence explicitly covering *"interactive media, games, films, streaming services"*; must be embedded (no raw files in public repos); exact full EULA text `unverified` verbatim.<br>• **AudioJungle / Envato** (`audiojungle.net/licenses/terms/music_mass_reproduction`, read 2026-12-16): **WATCH OUT** — *Music Standard* caps app downloads at **10,000 total**! Commercial mobile games need **Music Mass Reproduction** (*unlimited* copies/downloads, single app, broadcast up to 1M audience; exact full legal clause `unverified` verbatim).<br>• **Pixabay Music** (`pixabay.com`, read 2026-12-16): Free commercial use when embedded; **high provenance/Content ID risk** (user uploads; full verbatim page `unverified`).<br>• **Traps to avoid:** **Epidemic Sound** Creator/Pro exclude games (need Business Plus/Enterprise); **Pond5** Individual excludes apps (need Business/Premium); **Artlist** Social excludes apps (Pro/Enterprise rules vary — `unverified` verbatim). | • **Ovani Sound:** ~$15–$30/pack (or mega-bundles ~$70; exact live store price `unverified`).<br>• **AudioJungle Mass Reproduction:** Author-set per track (historically much higher than Standard; exact current per-track USD `unverified`).<br>• **Pixabay:** $0.<br>• **itch.io packs:** $0–$25/pack (check each creator's licence individually). | **Ovani / AudioJungle:** No attribution for music; **human-authored** (cleaner copyright & fewer AI ethics complaints). **Downside:** Hard to find 3–5 matching dark ~52 BPM **C-minor-family** observatory tracks that sound cohesive with `music-stele` and `music-sky`! |
| **4. Commissioned (Freelance Indie Composer)** | Custom work-for-hire buyout or perpetual exclusive/non-exclusive game licence written directly into contract (cleanest legal standing, full copyright/IP clarity, zero Content ID disputes, exact C-minor keys, seamless loop points, optional stems). | Industry benchmarks (GameSoundCon survey & market guides, read 2026-12-16 — `unverified` against raw 2026 G.A.N.G. PDF): GameSoundCon indie average **~$618/finished min**; entry-level indie **$50–$150/min**; mid-tier pro **$100–$300+/min**. For 3 × 3-min tracks (9 min): **~$450–$1,350** (entry) to **$900–$2,700+** (mid-tier). | **No attribution** unless negotiated. **Downside:** Exceeds a "small budget" today; best saved for a post-launch "deluxe/v2.0" soundtrack if Nozvi earns meaningful ad revenue. |

### Keeping every new track in tune with the SFX (C minor family)
Nozvi's gameplay SFX use **C minor pentatonic** (`C, E♭, F, G, B♭`) for piece notes, `C6 + G6` for `shimmer`, and `C–G–B♭–D` (`Cm9` / `Csus2`) for the 3 rotating victory outros ([audioCues.ts](../../../src/presentation/feedback/audioCues.ts#L14), [designTokens.ts](../../../src/presentation/designTokens.ts#L434-L438)). You do **not** have to make every chapter sound identical to stay in tune — **five distinct tonal centres** are 100% diatonic to all 5 piece notes *and* the victory outro's `D`:

| Target Key / Mode | Scale Notes | Overlap with SFX (`C, E♭, F, G, B♭` + outro `D`) | Distinct Chapter Mood |
| --- | --- | --- | --- |
| **C minor (Aeolian)** *(current `music-stele`)* | `C D E♭ F G A♭ B♭` | **6/6 (100%)** | Deep, nocturnal, contemplative (Chapters II / IV) |
| **E♭ major** *(relative major of C minor)* | `E♭ F G A♭ B♭ C D` | **6/6 (100%)** | Warm, hopeful, serene wonder (Chapter I — *Khởi Nguyên*) |
| **C Dorian** | `C D E♭ F G A B♭` | **6/6 (100%)** | Luminous, cosmic, gently mysterious (Chapter III — *Luân Chuyển*) |
| **G minor** | `G A B♭ C D E♭ F` | **6/6 (100%)** | Focused, tender, slightly elevated tension (Chapter IV — *Hội Tụ*) |
| **B♭ major** | `B♭ C D E♭ F G A` | **6/6 (100%)** | Open, crystalline, uplifting finale (Chapter V — *Lăng Kính*) |

*(Note: **F minor** fits the 5 piece notes, but its `D♭` rubs slightly against the `D` in the victory outro — prefer the 5 keys above so zero outro adjustments are needed.)*

**Offline QA gate for every candidate track (reuses existing repo tooling):**
1. **Measure with `analyze.py` / `keyseg.py`** ([README.md](../../../docs/design/audio-research/README.md#L10)): require ≥ 85% pitch energy inside the target scale across all 30 s segments, and A = 440 Hz tuning within ±5 cents.
2. **Small pitch rescue:** If an AI or library track is otherwise perfect but lands 1–2 semitones away (e.g., B minor or C♯ minor), pitch-shift it ±1–2 semitones offline with a high-quality elastique/phase-vocoder tool (minimal artifacts at ≤ ±2 semitones; do not shift > ±2).
3. **Spectral & loudness match:** Keep spectral centroid dark (~350–650 Hz, minimal energy above 2.5 kHz so piano SFX stay clear in 500–2500 Hz), normalize to **−18 LUFS (±1 LU)** with true peak **≤ −1 dBTP**, and confirm smooth mono fold-down.
4. **In-context check:** Audition with `levelsim.py` over real gameplay moves + victory outro on a phone speaker before shipping.

---

## 6. How to Measure That a Change Helped

### What Nozvi tracks today
Nozvi ships `gameanalytics@5.0.0` ([gameAnalyticsDriver.ts](../../../src/infrastructure/gameAnalyticsDriver.ts)), gated by player opt-in consent (`privacy.get().analytics`), currently firing only `level_start`, `level_complete`, and `level_abandon` ([levelTracker.ts](../../../src/application/levelTracker.ts)). **There is zero audio telemetry today**, so you cannot currently tell how many players mute music or when they do it.

### Recommended lightweight telemetry events (GameAnalytics Design Events)
*(Respects GA's 5-segment / 32-char `event_id` format and existing privacy consent gate; no PII.)*

1. **Session start snapshot (once per session):**
   - `Audio:Init:M1_S1` / `M0_S1` / `M1_S0` / `M0_S0` (and if sliders ship, `Audio:Vol:Music` / `Audio:Vol:Sfx` with value `0..100`).
   - *Measures:* Baseline mute rate and **D2/D7 music-still-on retention** (the cleanest indicator of long-term audio satisfaction).
2. **In-session toggle event (on Settings / Pause change):**
   - `Audio:Toggle:MusicOff` (numeric value = minutes elapsed in current session, or levels completed in session), `Audio:Toggle:MusicOn`, `Audio:Toggle:SfxOff`, `Audio:Toggle:SfxOn`.
   - *Measures:* **Mid-session fatigue mute rate** — a player who starts with music ON and mutes it at minute 7–12 is a direct signal of loop fatigue or mix irritation, distinct from players who muted on day 1 because they play on the bus.
3. **Optional Android coexistence signal:**
   - `Audio:ExternalMediaOnLaunch` (if §4 external-audio detection is built) — tells you what share of players already play with Spotify/podcasts running.

### Core metrics & pitfalls
- **Primary metric:** **Mid-session music mute rate** (% of `M1_*` sessions that fire `Audio:Toggle:MusicOff` after ≥ 3 min) and **Returning-day music-on rate** (D7 `M1` share among players who started D1 with `M1`).
- **Secondary metrics:** Median **session length** and **levels completed per session** (note: never compare muted vs unmuted players directly — selection bias! Compare *cohorts before vs after* an audio update, or A/B arms).
- **Guardrail metrics:** Level abandon rate on longer levels (> 3 min), crash/audio-error breadcrumbs in Sentry.

### Practical A/B testing strategy (matched to indie scale)
- **Before scale (pre-launch / < 200 consented DAU):** Quantitative A/B tests will be severely underpowered. Use **5–10 structured 15-minute blind playtests** (record whether testers adjust volume/mute, ask *"Did you notice the music looping? How did the audio feel after 10 minutes?"*).
- **Post-launch at scale (GameAnalytics Remote Configs / A/B Testing):** GameAnalytics natively supports Remote Configs + A/B experiments (`docs.gameanalytics.com`, read 2026-12-16; exact JS SDK v5 Remote Config API methods `unverified` verbatim — verify in `node_modules/gameanalytics` types before coding).
  - **Sample size reality check:** To detect a 5-percentage-point drop in mid-session mute rate (e.g., 20% → 15%, 80% power, α = 0.05) requires **~900–1,000 consented audio-on users per arm** (~2,000 total). Run **one clean two-arm test at a time** (e.g., Control = current 1-track hard loop vs. Treatment = 3-track pool + 25 s breathing gaps + observatory ambience).

---

## Ranked Directions (Impact vs. Effort)

*Effort scale: **S** = ≤ 1 day, **M** = 2–4 days, **L** = 1–2+ weeks.*

| Rank | Direction | Impact | Effort | Est. Cost | Risk | Owner decision needed? | How to measure |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **1** | **Music breathing gaps (20–30 s) + quiet observatory ambience bed + quick audio bugfixes** *(cancel outro on fast Next/Replay; pause music during rewarded ads)* | **High** | **S** | **$0** *(existing ElevenLabs SFX credits for seamless ambience loop)* | **Low** — if ambience is too loud/hissy it sounds like noise; solve with 2.5 kHz roll-off & phone-speaker listen | **Yes** — approve quiet pauses between music loops & audition ambience bed | Mid-session `MusicOff` rate; 15-min tester fatigue feedback; zero ad-audio overlap reports |
| **2** | **Add 2–3 new C-minor-family gameplay tracks** *(start with 3-track rotating pool in C minor / E♭ major / C Dorian, or map across chapters as Chapters 4–5 land)* | **High** | **M** | **$10–$30** *(1 mo Suno Pro/Premier)* or **$0 extra** *(ElevenLabs Music if Indie cap accepted)* or **$30–$100+** *(buyout library)* | **Low–Med** — AI key/timbre drift (mitigated by `analyze.py` QC); +5–7 MB APK size; Eleven Music has $500k/$1M revenue cap | **Yes** — pick sourcing path (Suno vs Eleven Music vs library), budget cap, and audition candidate tracks | Mid-session `MusicOff` rate (A/B or cohort), D7 music-on retention, session length |
| **3** | **Audio telemetry baseline** *(GameAnalytics `Audio:Init` & `Audio:Toggle` design events)* | **Med–High** *(enables all measurement)* | **S** | **$0** | **Low** — tiny event volume; ensure Privacy Policy / Data Safety covers generic app settings analytics | **No** *(or quick privacy-copy check)* | Live GA dashboard shows real mute rate, fatigue-mute timing, and D7 music-on % |
| **4** | **Separate Music & SFX volume sliders + Android external-audio coexistence** *(don't kill player's Spotify/podcast on launch; set `STREAM_MUSIC` volume rocker)* | **Med–High** | **M** | **$0** | **Med** — Android WebView audio-focus quirks vary across OEMs; must test on 2 real Android devices; minor Settings/Pause UI redesign | **Yes** — confirm sliders in Settings (and whether Pause keeps quick toggles or sliders) + silent-mode preference | Slider usage distribution (`Audio:Vol:*`), lower full-mute rate, fewer 1-star "killed my music" reviews |
| **5** | **Chapter-unlock piano stinger + haptic alignment pass** *(composed G-major piano phrase from existing samples over `music-sky`; differentiate `snap` on-target vs off-target haptics)* | **Medium** | **S** | **$0** | **Low** — minimal code, zero new files; verify budget-Android vibration motor isn't buzzy | **Yes** — quick ear check on chapter-unlock phrase | Qualitative tester check; haptics-off toggle rate |
| **6** | **Subtle board-X stereo panning for SFX + Mono toggle** *(pan `±0.3`, bypassed when Mono is on)* | **Low–Med** *(headphones/web only)* | **S** | **$0** | **Low** — invisible on mono phone speakers; adds one row to Settings if Mono toggle is exposed | **Yes** — whether to add another Settings row | Qualitative headphone check; Mono toggle usage |
| **7** | **Tempo-free generative piano/harmonic whispers during breathing gaps** | **Low–Med** | **M** | **$0** | **Medium** — easy to become distracting or clash with player moves if timing/levels aren't tightly restrained | **Yes** — audition in 15-min playtest | Tester feedback; mid-session `MusicOff` rate |
| **8** | **Progress-based vertical music layering** *(beatless harmonic pad fading in near level completion)* | **Low–Med** | **M** | **$0–$20** | **Med–High** — fidgety on short 3–4 piece levels; extra WebAudio RAM (~2–4 MB per mono loop) | **Yes** — approve only after testing on Chapter 2–3 levels | Qualitative playtest; mute rate |
| **9** | **Commissioned bespoke 5-chapter human soundtrack** | **High** *(long-term brand)* | **L** | **$900–$2,700+** *(mid-tier indie est., `unverified`)* | **Low** legally, **High** budget risk pre-revenue | **Yes** — budget & revenue milestone trigger | Post-launch retention, store reviews, soundtrack demand |

---

## Recommended First Step

Combine **Rank 1 + Rank 3 + the quick Rank 5 fixes** into one tight, **$0** sprint before spending a cent on new music:
1. **Ship audio telemetry** (`Audio:Init:*`, `Audio:Toggle:*`) so you have real baseline mute-rate numbers from day 1 of Android testing/launch.
2. **Fix the two live rough edges now:** cancel scheduled victory outro cues on scene restart/Next (`SfxPort.cancelPhrases()`), pause/resume `audio.music` around `showRewarded()` ads in [PlayScene.ts](../../../src/presentation/scenes/PlayScene.ts#L530), and separate `snap` haptics (`onTarget` = medium, off-target = light).
3. **Add breathing gaps (20–30 s) + a dark, seamless observatory ambience bed** generated under the existing ElevenLabs Sound Effects plan (Exhibit 4, no revenue cap) and a **G-major chapter-unlock piano phrase** built from existing samples.
4. **Immediately next (Rank 2):** Once the owner chooses the music sourcing path below, generate/source **2 new C-minor-family gameplay tracks** (E♭ major + C Dorian) and put all 3 into a non-repeating gameplay pool (or per-chapter mapping), verified through `analyze.py` and `levelsim.py`.

---

## Questions for the Owner

1. **Music fatigue vs. ambience:** When a 3-minute song finishes during a puzzle, would you like **20–30 seconds of calm night-observatory air** before the next song gently fades back in, or do you prefer continuous music with no pauses?
2. **New music sourcing & licence trade-off:** To add 2–4 more gameplay tracks on a small budget, which path do you prefer?
   - **Suno Pro ($10/mo for 1 month, cancel after downloading):** Matches our existing two tracks, **no revenue cap**, cheapest cash path; same AI copyright/Content-ID caveat we already accept on `music-sky`/`music-stele`.
   - **Eleven Music (using your existing ElevenLabs credits, $0 extra):** Great control, **but** legally capped to **<$500k lifetime game revenue and <$1M annual company game revenue** (otherwise requires upgrading to ElevenLabs Enterprise within 60 days).
   - **Human buyout pack (e.g., Ovani Sound / curated indie pack, ~$20–$70 one-time):** Human-made, no AI caveat, but harder to match the exact dark sound of our current two tracks.
3. **Per-chapter mood vs. shuffled pool:** As we add 2–4 new gameplay tracks (kept in harmonious keys so the piano effects always stay in tune), should each of the 5 chapters have its **own signature music**, or should all gameplay tracks **rotate gently** so even long sessions inside one chapter stay fresh (or a blend of both)?
4. **Volume sliders & other apps:**
   - Do you want **separate Music and Effects volume sliders** in Settings (replacing the simple On/Off switches), or do you prefer keeping Settings minimal?
   - If a player opens Nozvi while already listening to **Spotify or a podcast**, should Nozvi automatically keep its own background music quiet so their audio keeps playing?
   - If a player's Android phone is on **Silent/Vibrate** (without headphones), should Nozvi still play normally via Media Volume (Android default) or start muted?
5. **Device sanity check:** Have you heard the newly implemented ElevenLabs SFX + rotating piano outros on a **real Android phone speaker** yet? (Confirming phone-speaker balance and vibration softness on hardware first will tell us whether any quick mix/haptic tweak should ride along with Step 1.)
