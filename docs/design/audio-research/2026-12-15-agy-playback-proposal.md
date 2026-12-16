# Nozvi SFX Production & Playback Proposal

## 1. Recommended Option

**Option (c) — Hybrid: ElevenLabs sample files for all 10 keys, paired with an offline pitch-correction & mastering pipeline, zone-mapped felt-piano anchor takes (≤ ±5 semitones runtime shift), and a thin WebAudio sample driver behind the existing `SfxDriver` port — retaining `audio-synth` intact as a dev/fallback path.**

### Why this beats (a) and raw (b)
- **Why not (a) keep synth with piano-like patches:** `audio-synth` only provides basic oscillators, 2-op FM, white/pink noise, cubic-decay envelopes, and one biquad per layer ([dsp.ts](../../../src/engine/core/audio-synth/dsp.ts#L74-L148), [README.md](../../../src/engine/core/audio-synth/README.md#L145-L147)). Even the repo's existing additive piano prototype ([instruments.ts](../../../src/devtools/audiolab/instruments.ts#L138-L161)) lacks acoustic soundboard resonance and felt-hammer realism, and synth cannot produce organic tactile foley that sits naturally inside the acoustic Suno tracks. It also contradicts the owner's decision to use the held ElevenLabs licence.
- **Why not raw (b) un-corrected ElevenLabs files:** AI text-to-SFX has poor cent-level pitch accuracy and poor timbre consistency across separate generations. Generating 6 separate piano notes yields 6 mismatched pianos/rooms; generating a full `stinger-win` chord risks wrong notes over C minor; stretching 1 raw note across 31 semitones preserves chipmunk artifacts; and peak-normalizing raw takes breaks gain staging against `music-stele`.
- **Why not source-split hybrid (synth piano + sample UI):** The owner explicitly prioritized **gameplay piece notes (felt piano) over `music-stele`**. Keeping piece notes synthetic while making UI clicks acoustic puts the *most-heard* gameplay sound on the weakest engine and fractures the sonic family.

### How the 10 keys and pitched piano notes are obtained

Keep all **10 existing `SfxKey`s** unchanged ([index.ts](../../../src/content/audio/index.ts#L20-L43)):

1. **Piece piano notes (`kalimba`, `kalimba-ring`) — Pitch-corrected anchor zones (2–3 notes, not 1 stretched note and not 6 separate prompts):**
   - Generate **soft felt-piano** takes in ElevenLabs (preferring 2–3 spaced notes inside a single generation, or closely matched takes from one prompt, so virtual piano and room match).
   - Run an automated offline Python QC/mastering script (extending [analyze.py](../../../docs/design/audio-research/analyze.py#L1-L33)) that measures `f0` and pitch drift across the decay (rejecting takes with > ±10 cents sag/vibrato), **offline-resamples each accepted take to exact A = 440 Hz anchor pitches (±1 cent)**, records any residual `tuningCents` in the manifest, trims leading silence ≤ 5 ms, applies warm LP roll-off (~4.0–4.5 kHz) + 120 Hz HPF, and loudness-balances by LUFS (true peak ≤ −1 dBTP).
   - Compress `PIECE_NOTES` in [audioCues.ts](../../../src/presentation/feedback/audioCues.ts#L13) to a **1-octave C minor pentatonic** (`[0, 3, 5, 7, 10, 12]` relative to `C5`, pending ear check):
     - **`kalimba-ring`** (target lock-in, `C5`–`C6` only): **2 anchors** (`E♭5`, `B♭5`) × 2 takes = 4 files (~3.0 s). Every piece note shifts by at most **±3 semitones** (`0.84×`–`1.19×`).
     - **`kalimba`** (lift, place, settle, plus `return` an octave down `C4`–`C5`): **3 anchors** (`F4`, `E♭5`, `B♭5`) × 2–3 takes = 6–9 files (~0.85 s). Covers both octaves with **≤ ±5 semitones** max shift (`0.75×`–`1.33×`).
   - Runtime driver selects the nearest anchor zone automatically (`playRate = requestedRate / anchorRate * tuningFactor`), picks a non-repeating round-robin take, and applies **±0.8 dB gain jitter** with **0 cents pitch jitter** (always in tune).
2. **Pitched reward & map cues (`stinger-win`, `shimmer`, `bell`):**
   - **`stinger-win` (1 file, ~3.2 s):** Instead of AI chord roulette, **layer offline** in the mastering script from the approved pitch-corrected `kalimba-ring` felt-piano takes (plus an optional whisper of ElevenLabs glass air) into a consonant **Csus2 (`C4–G4–D5`) or Cm9 (`C4–E♭4–G4–B♭4–D5`)** soft bloom (staggered 0/35/70/105 ms, 100–140 ms swell, monotonic decay). Guarantees 100% timbre continuity with the board piano and exact C-minor harmony.
   - **`bell` (1–2 takes, ~1.3 s):** ElevenLabs soft crystal/felt chime, offline pitch-corrected to **`G5` or `D5`** (consonant with both `music-sky` G major/E minor and `music-stele` C minor).
   - **`shimmer` (2 takes, ~0.85 s):** ElevenLabs soft glass-dust texture low-passed < 4 kHz (or softly pitched to `C5`/`G5` open fifth, removing the current `F♯7`/`A6` clash).
3. **Unpitched cross-scene tactile cues (`tick`, `tap-soft`, `thud`, `hollow`, `swish`):**
   - Generated in ElevenLabs as **unpitched** organic textures (frosted glass tap, padded glass, felt-wood knock with 300–900 Hz body for phone speakers, breathy glass bottle, silk cloth sweep) — **zero tonal clash across any track**.
   - Multi-take round-robin (avoid immediate repeat): `tick` (4 takes, ~0.12 s), `tap-soft` (3 takes, ~0.22 s), `thud` (3 takes, ~0.32 s), `hollow` (2 takes, ~0.85 s), `swish` (2 takes, ~0.50 s), plus runtime **±40–60 cents pitch jitter** and **±1.2 dB gain jitter**.
4. **Mix & arrangement (the owner's #1 priority):**
   - Route all sample voices in the driver through one shared `GainNode` → gentle `DynamicsCompressorNode` safety limiter (already proven in [bus.ts](../../../src/devtools/audiolab/bus.ts#L55-L61)) so 6–12 stacked piano voices + echoes never clip.
   - Loudness-balance all assets offline by momentary LUFS (not peak), then tune `AUDIO_TOKENS.cues` to sit cleanly above `music-stele`'s `-31.4 dBFS` playback RMS.
   - Soften victory ducking in [designTokens.ts](../../../src/presentation/designTokens.ts#L420) from `level: 0.3` (−10.5 dB) to `level: 0.55` (−5.2 dB), `holdMs: 3000`, `downMs: 300`, `upMs: 2200`.
   - Reduce `cues.rotateRate` from `1.12` ([designTokens.ts](../../../src/presentation/designTokens.ts#L434)) to `1.05` on the unpitched `tick`.

---

## 2. Evidence

| Finding | Codebase / Research Citation |
| --- | --- |
| **Playback layer already uses WebAudio `AudioBuffer`s behind `SfxDriver`** — switching from synth to samples requires no cue or scene rewrite. | [sfx.ts](../../../src/engine/core/audio/sfx.ts#L3-L8), [synthSfxDriver.ts](../../../src/engine/core/audio/synthSfxDriver.ts#L10-L35) |
| **Boot flow already awaits `async prepareAudio()` inside `LoadingScene`** under a weighted `'audio'` task (`MIN_MS = 2000`, `MAX_MS = 8000`), post-first-frame. | [main.ts](../../../src/main.ts#L240-L263), [LoadingScene.ts](../../../src/presentation/scenes/LoadingScene.ts#L28-L29), [LoadingScene.ts](../../../src/presentation/scenes/LoadingScene.ts#L108-L159) |
| **Key & spectral clash measured:** `music-stele` is C minor (0.84, 90% C-minor energy, centroid 383 Hz, 96.4% < 1.2 kHz, 0.4% > 2.5 kHz); `music-sky` is G major/E minor (0.74/0.73, centroid 450 Hz). Current SFX hardcode D major (`MUSIC_ROOT_HZ = 293.66`) with `6.27×` metallic partial, `4200 Hz` white noise, `0 ms` attacks, and `1.76–2.94 kHz` shimmer. | [2026-12-15-music-analysis.json](../../../docs/design/audio-research/2026-12-15-music-analysis.json#L1-L2), [README.md](../../../docs/design/audio-research/README.md#L21-L26), [root.ts](../../../src/content/audio/root.ts#L11), [kalimba.ts](../../../src/content/audio/sources/kalimba.ts#L24-L54), [tick.ts](../../../src/content/audio/sources/tick.ts#L24-L31), [shimmer.ts](../../../src/content/audio/sources/shimmer.ts#L14-L26) |
| **31-semitone single-sample stretch & zero variation:** `PIECE_NOTES = [0, 4, 7, 12, 16, 19]` plus `return` at `/ 2` (`-12` st); `sfx.ts` has no round-robin or micro-variation. | [audioCues.ts](../../../src/presentation/feedback/audioCues.ts#L13-L60), [sfx.ts](../../../src/engine/core/audio/sfx.ts#L40-L59) |
| **Phone-speaker loss & gain/ducking imbalance:** `thud` (120 Hz) and `tap-soft` (180 Hz) sit below phone micro-speaker roll-off; `music-stele` runs at `0.45 × 0.5` (−31.4 dBFS RMS) and victory duck `0.3` drops it to −41.8 dBFS; peak normalization causes +12.4 dB SFX jumps. | [thud.ts](../../../src/content/audio/sources/thud.ts#L12), [tapSoft.ts](../../../src/content/audio/sources/tapSoft.ts#L9), [designTokens.ts](../../../src/presentation/designTokens.ts#L404-L420), [2026-12-15-agy-references-sourcing.md](../../../docs/design/audio-research/2026-12-15-agy-references-sourcing.md#L141) |
| **Format & relative URL conventions already established:** `browserAudioEnv.ts` already exposes `canPlayOgg()`, `music.ts` picks `.ogg` vs `.m4a`, Vite builds with `base: './'`, and `audioManifest.ts` tracks commercial licences. | [browserAudioEnv.ts](../../../src/engine/core/audio/browserAudioEnv.ts#L8), [music.ts](../../../src/engine/core/audio/music.ts#L92-L96), [vite.config.ts](../../../vite.config.ts#L15), [audioManifest.ts](../../../src/infrastructure/audioManifest.ts#L12-L54) |
| **Engine boundary & node cleanup precedent:** `src/engine/core` imports nothing outside itself; Audio Lab already proved `DynamicsCompressorNode` limiting and `onended` node disconnection (missing in `synthSfxDriver.ts`). | [engineBoundary.test.ts](../../../tests/engineBoundary.test.ts#L62-L64), [bus.ts](../../../src/devtools/audiolab/bus.ts#L55-L61), [bus.ts](../../../src/devtools/audiolab/bus.ts#L212-L219) |
| **Existing `audio-synth` cannot hit felt-piano realism without heavy DSP work:** Additive sine prototype has no body resonance/formants and uses truncated cubic decays. | [instruments.ts](../../../src/devtools/audiolab/instruments.ts#L138-L161), [dsp.ts](../../../src/engine/core/audio-synth/dsp.ts#L74) |

---

## 3. Cost

### Code & Asset Surface

| Category | Items | Scope |
| --- | --- | --- |
| **New engine modules (`src/engine/core/audio/`)** | `sampleSfxDriver.ts` (~120 LOC: zone selection, tuning correction, round-robin avoid-repeat, bounded gain/rate jitter, master safety limiter, `onended` disconnect)<br>`sfxLoader.ts` (~90 LOC: batched `fetch` + `decodeAudioData`, `.ogg`/`.m4a` picker, optional AAC priming-silence trim, per-file failure isolation & timeout) | Pure WebAudio / injected interfaces; **zero imports outside `src/engine/core`** |
| **New infrastructure / tooling** | `src/infrastructure/sfxManifest.ts` (~120 LOC: 10-key manifest with anchor rates, take URLs, variation bounds, `tuningCents`, ElevenLabs licence/take metadata)<br>`scripts/audio/master-sfx.py` (offline QC: `f0` + drift measurement, exact pitch-correction resample, LP/HP filter, LUFS balance, `stinger-win` chord assembly, `.ogg`/`.m4a` encode) | Reproducible CLI so the non-audio owner only approves takes by ear |
| **Modified existing files** | [main.ts](../../../src/main.ts#L240-L263) (load samples in `prepareAudio`, per-key fallback to synth)<br>[audioCues.ts](../../../src/presentation/feedback/audioCues.ts#L13) (`PIECE_NOTES` → C minor pentatonic)<br>[designTokens.ts](../../../src/presentation/designTokens.ts#L403-L445) (gentler victory duck, `rotateRate: 1.05`, re-balanced cue gains)<br>[audioManifest.ts](../../../src/infrastructure/audioManifest.ts#L12-L13) (add `'ElevenLabs-Commercial'` to `AUDIO_LICENSES`)<br>[sfx-prompt-pack.md](../../../docs/design/sfx-prompt-pack.md) (update to v0.2: felt piano, C minor, unpitched UI, LUFS) | 5 small, surgical edits; `uiCues.ts`, `PlayScene.ts`, `FeedbackDirector.ts`, `LoadingScene.ts`, `sfx.ts` need **zero changes** |
| **Tests to add / update** | **New:** `tests/sampleSfxDriver.test.ts`, `tests/sfxLoader.test.ts`, `tests/sfxManifest.test.ts`<br>**Update:** [audioCues.test.ts](../../../tests/audioCues.test.ts#L37-L80) (`PIECE_NOTES` values), [designTokens.test.ts](../../../tests/designTokens.test.ts#L114) (updated duck tokens) | Existing `engineBoundary`, `sfx`, `synthSfxDriver`, `audioPatches`, `uiCues`, `music`, `audiolab*` tests stay green |

### Size & Memory Estimate (~25 mono takes, ~29 s total audio)

| Metric | Estimate | Context |
| --- | --- | --- |
| **APK / Web `dist/` — `.ogg` + `.m4a` dual format (96 kbps mono)** | **~810 KB** (~400 KB `.ogg` + ~410 KB `.m4a`) | +10.8% over existing 7.49 MB music (`music-sky.m4a` + `music-stele.m4a`) |
| **APK / Web `dist/` — `.m4a`-only (96 kbps mono, if priming test passes)** | **~410 KB** | +5.5% over existing music |
| **Web download per client** | **~400 KB** (browser fetches only one format) | Less than half of Phaser's ~1 MB gzipped JS chunk ([vite.config.ts](../../../vite.config.ts#L38)) |
| **Decoded WebAudio PCM RAM (48 kHz Float32 mono)** | **~5.6 MB** total (**+3.3 MB** net vs. current ~2.3 MB synth buffers from [report.md](../../../docs/testing/audio/report.md#L9-L18)) | Safe on budget Android handsets; decoded once at boot |

---

## 4. Risks & Mitigations

| Risk | Severity | Mechanism & Mitigation |
| --- | --- | --- |
| **Pitch accuracy & drift** | High | ElevenLabs notes often miss target pitch or sag during decay. **Mitigation:** Reject takes with > ±10 cents tail drift in `master-sfx.py`; offline pitch-correct accepted takes to ±1 cent + optional manifest `tuningCents`; assemble `stinger-win` offline from the tuned piano takes; verify `music-stele` key by ear before generating. |
| **Timbre mismatch across anchor zones** | Medium | Separate ElevenLabs prompts can invent different pianos/rooms. **Mitigation:** Prompt 2–3 spaced notes in one generation (or pick closely matched takes and align spectral tilt in `master-sfx.py`); cap anchor count at 2 (`kalimba-ring`) / 3 (`kalimba`). |
| **Android WebView latency & AAC priming delay** | High | AAC (`.m4a`) adds ~21–48 ms encoder priming silence that some Android WebView versions fail to strip on `decodeAudioData`, making taps feel laggy. **Mitigation:** Serve `.ogg` (exact pre-skip) first on Chromium/Android WebView via existing `canPlayOgg()`, with `.m4a` fallback for Safari/iOS — *or* trim leading near-zero samples post-decode if shipping `.m4a`-only. Keep synchronous `source.start(0)` when `delayMs === 0`. Verify `AudioContext` resumes cleanly after Android backgrounding ([main.ts](../../../src/main.ts#L307-L317)) and AdMob rewarded ads. |
| **Loading latency / network failure on Web** | Medium | Fetching ~25 files on slow mobile web could stall boot or drop `LoadingScene` animation frames during concurrent `decodeAudioData`. **Mitigation:** Load in batches of 4 inside `prepareAudio()` (already masked by `LoadingScene`'s `MIN_MS = 2000`), wrap in `Promise.allSettled` + 4 s timeout, and fall back per-key to synth buffers so boot never blocks and no cue goes silent. |
| **Memory & WebAudio node retention** | Low–Med | ~5.6 MB PCM is modest, but un-disconnected nodes can linger on older Android WebViews (current [synthSfxDriver.ts](../../../src/engine/core/audio/synthSfxDriver.ts#L21-L30) omits `onended` cleanup). **Mitigation:** Disconnect `source` and `gain` in `source.onended` (matching [bus.ts](../../../src/devtools/audiolab/bus.ts#L212-L219)). |
| **Test impact** | Low | [audioCues.test.ts](../../../tests/audioCues.test.ts#L37-L80) and [designTokens.test.ts](../../../tests/designTokens.test.ts#L114) assert exact D-major `PIECE_NOTES` and old `duck` values. **Mitigation:** Update only those assertions; keep all `SfxKey` names, `SfxPort` semantics, and `audio-synth` tests intact; inject `fetch`/RNG/`AudioContext` fakes into new unit tests so Vitest stays fast and deterministic. |
| **AI licence & Content ID** | Low–Med | Paid ElevenLabs terms allow commercial mobile-game embedding (Exhibit 4, [2026-12-15-agy-references-sourcing.md](../../../docs/design/audio-research/2026-12-15-agy-references-sourcing.md#L91)), but plan-specific WAV/perpetuity terms need verification. **Mitigation:** Archive plan invoice, date, and take IDs in `sfxManifest.ts` (matching Suno provenance). |

---

## 5. Reversibility

**High — 1-commit / 1-line rollback, plus incremental per-key migration:**
- Because `sampleSfxDriver` implements the exact `SfxDriver` interface ([sfx.ts](../../../src/engine/core/audio/sfx.ts#L3-L8)) and `src/engine/core/audio-synth/` + `src/content/audio/sources/` stay untouched during rollout, reverting to synth playback is a one-line driver swap in [main.ts](../../../src/main.ts#L244-L255).
- Even better, the loader can fill any unloaded key from `renderAll(SFX_PATCHES, webAudio)` (rendered lazily only for missing keys), letting the team ship and A/B **gameplay keys first** (`kalimba`, `kalimba-ring`, `stinger-win`, `tick`, `thud`, `hollow`, `shimmer`, `swish`) while keeping untouched keys working.
- Swapping ElevenLabs takes later for human-recorded boutique piano packs (if desired post-launch) requires **zero code changes** — only replacing files in `public/audio/sfx/` and updating `sfxManifest.ts`.

---

## 6. Short Implementation Outline (Boundary- & Test-Safe)

1. **Engine layer (`src/engine/core/audio/`, zero external imports → `engineBoundary.test.ts` stays green):**
   - Add `sampleSfxDriver.ts`: accepts `AudioContext`, loaded `SampleBank` (per-key zones with `{ anchorRate, tuningCents, buffers[] }` and `{ pitchJitterCents, gainJitterDb }`), and optional `rng`. Routes voices into a shared `GainNode` → `DynamicsCompressorNode` safety limiter → `ctx.destination`; selects nearest pitch zone, picks non-repeating take, applies exact rate + bounded jitter, cleans up on `onended`.
   - Add `sfxLoader.ts`: accepts `BaseAudioContext`, URL list, `canPlayOgg`, and injected `fetch`; decodes in batches of 4 with `Promise.allSettled`, per-request timeout, and optional leading-silence trim (≤ 60 ms below −60 dBFS).
2. **Infrastructure layer (`src/infrastructure/`):**
   - Update `AUDIO_LICENSES` in [audioManifest.ts](../../../src/infrastructure/audioManifest.ts#L12-L13).
   - Add `sfxManifest.ts` defining the 10 `SfxKey` entries (`public/audio/sfx/<key>_*.ogg|.m4a`), anchor rates, variation ranges, and ElevenLabs licence/take provenance.
3. **Offline mastering tool (`scripts/audio/master-sfx.py`):**
   - Reads raw ElevenLabs WAV takes, checks `f0`/stability, pitch-corrects pitched takes to exact anchor Hz, builds `stinger-win` from the tuned piano takes, applies warm LP/HP + soft attack fades + LUFS normalization (≤ −1 dBTP), exports `.ogg` + `.m4a` to `public/audio/sfx/`, and prints a QC table (mirroring [report.md](../../../docs/testing/audio/report.md)).
4. **Presentation & composition root (`src/presentation/`, `src/main.ts`):**
   - Update `PIECE_NOTES` in [audioCues.ts](../../../src/presentation/feedback/audioCues.ts#L13) to verified C minor pentatonic `[0, 3, 5, 7, 10, 12]`.
   - Update `AUDIO_TOKENS` in [designTokens.ts](../../../src/presentation/designTokens.ts#L403-L445) (gentler `duck`, `rotateRate: 1.05`, re-balanced cue gains).
   - Wire `loadSfxBank` + `sampleSfxDriver` inside `prepareAudio()` in [main.ts](../../../src/main.ts#L240-L263), falling back per-key to `renderPatch` if any key fails to load.
5. **Verification:**
   - Add `tests/sampleSfxDriver.test.ts`, `tests/sfxLoader.test.ts`, `tests/sfxManifest.test.ts`; update assertions in [audioCues.test.ts](../../../tests/audioCues.test.ts#L37-L80) and [designTokens.test.ts](../../../tests/designTokens.test.ts#L114).
   - Run `npm run typecheck`, `npm test` (including `engineBoundary.test.ts`), `npm run build`, and Android device verification.

---

## 7. What the Lead Must Measure Before Committing

Run these **5 gates** before writing production loader code or generating the full 25-take pack:

1. **Ear + tuner verification of both music tracks (10 min — hard blocker):**
   - Play a tuned piano/sine (`A4 = 440 Hz`) across the full ~3.3 min of `music-stele.m4a` and `music-sky.m4a`. Confirm exact tonic/mode (C minor vs. G major/E minor), tuning offset, and whether either track modulates mid-song.
2. **ElevenLabs felt-piano pilot & pitch-stability check (1–2 hours):**
   - Generate 4–6 felt-piano single-note candidates (short + ringing) in ElevenLabs. Measure `f0` and pitch drift across the decay.
   - **Pass bar:** drift ≤ ±10 cents across 2.5 s; post-correction pitch within ±2 cents; re-pitching ±3 st (`kalimba-ring`) and ±5 st (`kalimba`) preserves natural felt-piano character with zero chipmunk/sluggish artifacts; 2–3 anchor notes match timbrally.
3. **ElevenLabs plan licence check (15 min):**
   - Confirm on the exact held paid account: commercial mobile game with ads permitted, WAV export available, perpetual rights retained after cancellation. Record plan name, date, and invoice reference.
4. **Real Android WebView codec, latency & boot benchmark (1 hour, 2 handsets incl. mid/low-end):**
   - Decode a prototype `.m4a` vs. `.ogg` short tap via `AudioContext.decodeAudioData` inside the Capacitor WebView and log leading silence before `|sample| > 1e-3` (**decides `.m4a`-only vs. `.ogg` + `.m4a` dual format**).
   - Measure total `prepareAudio()` decode time for 25 files (target < 500 ms, no `LoadingScene` stutter) and verify SFX resume cleanly after app background/resume and after an AdMob rewarded ad.
5. **In-context phone-speaker mix & owner A/B check (30 min):**
   - Play the pilot gameplay cues (`kalimba`, `kalimba-ring`, `tick`, `thud`, `stinger-win` in `Csus2` vs. `Cm9`) over `music-stele.m4a` at exact in-game gain (`0.45 × 0.5`) on **real Android phone speakers** at 40% and 75% volume, plus headphones.
   - **Pass bar:** `thud`/`tap-soft` clearly audible on phone speaker; energy above 5 kHz ≥ 15 dB below body; 12-voice rapid-fire stress test stays ≤ −1.0 dBTP; 30× `tick`/`kalimba` repetition causes zero fatigue; owner approves the felt-piano timbre and victory voicing in blind A/B.
