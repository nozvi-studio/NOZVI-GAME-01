# Correctness Review — `feature/elevenlabs-sfx`

Typecheck (`npm run typecheck`) and the existing suite (`npm test`: 196 files, 2502 tests, including `engineBoundary`) currently pass. Below are the correctness bugs, risks, and test gaps found in the uncommitted changes.

---

## Findings

### 1. Late-arriving samples after the 4 s timeout are silently discarded forever
- **Severity:** `bug`
- **Location:** [src/main.ts:272-284](../../../src/main.ts#L272-L284), [src/engine/core/audio/sampleSfxDriver.ts:130-150](../../../src/engine/core/audio/sampleSfxDriver.ts#L130-L150)
- **Failure scenario:**
  `prepareAudio` races `loadSampleBank(...)` against a 4000 ms timer and only runs `Object.assign(bank, loaded)` on the `Promise.race` winner:
  1. On a slow connection or cold Android WebView decoding 42 WAVs, if `loadSampleBank` finishes at 4.1 s, the timer wins with `{}` and `Object.assign(bank, {})` is a no-op. When `loadSampleBank` resolves 100 ms later, nothing handles its result — all 42 decoded `AudioBuffer`s are discarded and the game remains permanently on synth fallback for the entire session (contradicting `AUDIO_TOKENS.sfxLoadTimeoutMs`'s comment *"anything later still arrives, synth plays until then"*).
  2. Compounding this, `loadSampleBank` uses a single `Promise.all` across all 42 takes (`sampleSfxDriver.ts:130-133`), so even **one** stalled HTTP request prevents the other 41 already-decoded takes from ever returning.
  3. Minor side effect: when `loadSampleBank` wins before 4 s, the `setTimeout` is never cleared.
- **Suggested fix:**
  Attach bank population directly to the load promise (not after `Promise.race`), clear the timer in `.finally`, and populate `bank[key]` incrementally as each key completes (or give each fetch an `AbortSignal.timeout`) so one hung file cannot block the other 8 keys:
  ```ts
  const loadPromise = loadSampleBank(webAudio, SFX_FILES, SFX_FILES_DIR, (url) => fetch(url), (key, entry) => {
    bank[key] = entry;
  }).catch(() => ({}));
  let timer: ReturnType<typeof setTimeout> | undefined;
  await Promise.race([
    loadPromise,
    new Promise<void>((resolve) => { timer = setTimeout(resolve, AUDIO_TOKENS.sfxLoadTimeoutMs); }),
  ]).finally(() => clearTimeout(timer));
  ```

---

### 2. Victory outro's first (loudest) note is dropped by `repeatGapMs` on reduced motion or early skip
- **Severity:** `bug`
- **Location:** [src/engine/core/audio/sfx.ts:52-53](../../../src/engine/core/audio/sfx.ts#L52-L53), [src/engine/core/audio/sfx.ts:67-75](../../../src/engine/core/audio/sfx.ts#L67-L75), [src/presentation/designTokens.ts:435-437](../../../src/presentation/designTokens.ts#L435-L437), [src/presentation/feedback/FeedbackDirector.ts:68-73](../../../src/presentation/feedback/FeedbackDirector.ts#L68-L73)
- **Failure scenario:**
  `sfx.ts` only bypasses `repeatGapMs` (`40 ms`) when `cue.delayMs > 0` (`scheduled = true`), while every outro in `AUDIO_TOKENS.victoryOutros` starts its first note at `atMs = 0` (`delayMs: 0`) on key `'kalimba-ring'`.
  1. When the winning piece locks onto its target, `FeedbackDirector.handle([snap(onTarget: true), won])` first calls `playFeedbackAudio`, which immediately fires `'kalimba-ring'` (`delayMs: 0`) and records `lastStart.set('kalimba-ring', now)`.
  2. Next, `this.visual({ type: 'won' })` runs `playVictory()`. With **reduced motion enabled**, `victoryPlan(..., true)` sets `burstAtMs = 0` ([src/presentation/feedback/victorySequence.ts:94](../../../src/presentation/feedback/victorySequence.ts#L94)), so `tl.advance(0)` synchronously calls `playVictoryAudio` in the **same tick** (`0 ms` later).
  3. The outro's first note (`delayMs: 0`) calls `fire(cue, false)`, sees `now - last < 40`, and is **silently dropped**.
  4. The same drop also occurs with normal motion if the player taps to `skipVictory()` within 40 ms of the winning snap or within 40 ms of its 380 ms echo (`380..420 ms`).
- **Suggested fix:**
  Support an explicit composed/bypass flag on `AudioCue` or `sfx.play(cues, { bypassRepeatGap?: boolean })` and pass it from `playVictoryAudio` (so composed phrases aren't subject to the input-burst repeat guard even on `delayMs: 0`).

---

### 3. Scheduled cues overwrite `lastStart`, causing lock-in echoes to drop a player's next lock-in note
- **Severity:** `bug`
- **Location:** [src/engine/core/audio/sfx.ts:55-56](../../../src/engine/core/audio/sfx.ts#L55-L56)
- **Failure scenario:**
  `fire()` unconditionally executes `lastStart.set(cue.key, now)` even when `scheduled === true`.
  1. Player locks piece A onto its target at `t = 0`, scheduling its soft echo (`'kalimba-ring'`, `delayMs: 380`).
  2. At `t = 380 ms`, the scheduled echo fires and writes `lastStart.set('kalimba-ring', 380)`.
  3. Player locks piece B onto its target at `t = 400 ms` (normal fast play, 400 ms after piece A). Piece B's primary lock-in note (`delayMs: 0`, `scheduled = false`) checks `400 - 380 < 40` and is **silently dropped** — only its quiet 30% echo plays 380 ms later.
- **Suggested fix:**
  Guard the write so only unscheduled (player-triggered) cues update the repeat-gap timestamp:
  ```ts
  if (!scheduled) lastStart.set(cue.key, now);
  ```

---

### 4. Callback-only `decodeAudioData` (older Safari / iOS WKWebView) poisons `bank` with `buffer: undefined` and breaks synth fallback
- **Severity:** `bug`
- **Location:** [src/engine/core/audio/sampleSfxDriver.ts:138-145](../../../src/engine/core/audio/sampleSfxDriver.ts#L138-L145)
- **Failure scenario:**
  On Safari < 14.1 / older iOS WKWebView where `BaseAudioContext.prototype.decodeAudioData` uses the callback signature `(data, onSuccess, onError)` and returns `undefined`:
  1. `await ctx.decodeAudioData(await res.arrayBuffer())` resolves to `undefined` without throwing.
  2. Line 139 returns `{ buffer: undefined, anchorHz }` — which is non-null, so line 145 (`t !== null`) keeps it and populates `out[key]`.
  3. On every subsequent `driver.play(key, ...)`, `entry.takes.length > 0` is true, so `start(undefined, ...)` throws `TypeError` on `buffer.duration`. `sfx.ts` catches it, logs once, and **permanently silences the key instead of falling back to the synth buffer**.
- **Suggested fix:**
  Wrap `decodeAudioData` to support both Promise and callback forms, and reject/skip any non-`AudioBuffer` result:
  ```ts
  function decodeAudio(ctx: BaseAudioContext, data: ArrayBuffer): Promise<AudioBuffer> {
    return new Promise((resolve, reject) => {
      let settled = false;
      const ok = (buf: AudioBuffer) => { if (!settled) { settled = true; buf ? resolve(buf) : reject(new Error('empty buffer')); } };
      const fail = (err: unknown) => { if (!settled) { settled = true; reject(err); } };
      const maybePromise = ctx.decodeAudioData(data, ok, fail);
      if (maybePromise && typeof maybePromise.then === 'function') {
        maybePromise.then(ok, fail);
      }
    });
  }
  ```

---

### 5. `maxVoices: 12` drops closing chord note(s) on reduced motion / early skip under synth fallback (and under rapid play + overlaps)
- **Severity:** `risk`
- **Location:** [src/presentation/designTokens.ts:416](../../../src/presentation/designTokens.ts#L416), [src/engine/core/audio/sfx.ts:54](../../../src/engine/core/audio/sfx.ts#L54), [src/content/audio/sources/kalimbaRing.ts:12](../../../src/content/audio/sources/kalimbaRing.ts#L12)
- **Failure scenario:**
  - With **recorded samples** (`kalimba-ring-*.wav`: 1.10–2.53 s) and normal motion (`burstAtMs = 1300 ms`), prior lock-ins finish before the closing chord (`3720..4190 ms`) and peak voices stay around 6–8. However, with **reduced motion (`burstAtMs = 0`) or immediate tap-to-skip** (`skipVictory()`), 4 rapid lock-ins (300 ms apart) reach 11 voices; adding an overlap `shimmer`/`hollow` (0.87–1.51 s) or a 5th rapid lock-in exceeds 12 and drops the closing chord's top note(s).
  - With **synth fallback** (`kalimbaRing.durationMs = 3600 ms`, which stretches to **7200 ms** for C4 `-12 st` and **4805 ms** for G4 `-5 st`), under reduced motion or immediate tap-to-skip, just **3 rapid lock-ins** (6 voices lasting 3.0–3.6 s) + variant 2's 7 outro notes (chord at `2420..2570 ms`) require **13 simultaneous voices**, deterministically dropping the final D5 note of the closing chord.
  - Additionally, because `SfxPort` has no cancellation hook on level leave/replay (`PlayScene` shutdown / `FeedbackDirector.unwindVictory`), skipping victory and tapping Next/Replay within 1–2 s leaves the previous level's scheduled outro notes firing into the new level and holding voice slots for up to 3.4 s (sample) / 7.2 s (synth).
- **Suggested fix:**
  Raise `AUDIO_TOKENS.maxVoices` to `16`–`20` (the dynamics compressor bus already guards against clipping) or steal the oldest voice in `sfx.ts` instead of dropping the newest note.

---

### 6. If `renderAll` throws, `prepareAudio` still fetches and decodes all 42 WAVs into an unreachable `bank`
- **Severity:** `risk`
- **Location:** [src/main.ts:246-284](../../../src/main.ts#L246-L284)
- **Failure scenario:**
  If `renderAll(SFX_PATCHES, webAudio)` throws at line 249, the `catch` at line 266 leaves `sfx = createSfx(null, ...)` without ever constructing `sampleSfxDriver(..., bank, ...)`. Line 272 (`if (webAudio)`) then still fetches and decodes all 42 WAV files into the orphaned `bank` object that nothing reads, wasting network/CPU and still leaving SFX dead even though WAV playback could have worked without synth fallback.
- **Suggested fix:**
  Render fallback buffers inside `try/catch` into `let fallback: Partial<Record<string, AudioBuffer>> = {}`, and construct `sampleSfxDriver(webAudio, bank, fallback, ...)` regardless of whether synth rendering succeeded (or skip `loadSampleBank` if driver construction itself fails).

---

### 7. Node leak on the permanent bus if `source.start()` throws
- **Severity:** `nit`
- **Location:** [src/engine/core/audio/sampleSfxDriver.ts:94-100](../../../src/engine/core/audio/sampleSfxDriver.ts#L94-L100)
- **Failure scenario:**
  `source.connect(gain)` and `gain.connect(out)` run before `source.start()`. If `source.start()` throws (e.g., `ctx.state === 'closed'` or a WebKit/AudioContext error), `source.onended` never fires, leaving `source` and `gain` permanently connected to the long-lived `bus` `GainNode`.
- **Suggested fix:**
  Wrap `source.start()` in `try { source.start(); } catch (err) { source.disconnect(); gain.disconnect(); throw err; }`.

---

### 8. Three `kalimba` F6 takes in `sfxFiles.ts` are unreachable dead assets
- **Severity:** `nit`
- **Location:** [src/content/audio/sfxFiles.ts:13](../../../src/content/audio/sfxFiles.ts#L13)
- **Failure scenario:**
  `kalimba-4.wav`, `kalimba-7.wav`, and `kalimba-10.wav` have `anchorHz: 1396.91` (F6). The highest pitch the game requests for `kalimba` is C6 (`1046.50 Hz`, `PIECE_NOTES` max `+12 st`), which already has exact-anchor takes `kalimba-9.wav` and `kalimba-12.wav` (`1046.50 Hz`). Because `pickTake` selects only anchors within `1e-6` of the minimum log-distance, those 3 WAV files (~49 KB, 3 fetches + 3 decodes on every boot) can never be chosen.
- **Suggested fix:**
  Drop the F6 takes from `SELECTION['kalimba']` in `scripts/audio/build-sfx.py` (or octave-shift them down to F5 where `kalimba` currently only has 1 take) and regenerate `sfxFiles.ts`.

---

### 9. Test gaps hiding the bugs above
- **Severity:** `risk`
- **Locations:** [tests/sampleSfxDriver.test.ts](../../../tests/sampleSfxDriver.test.ts), [tests/sfx.test.ts](../../../tests/sfx.test.ts), [tests/audioCues.test.ts](../../../tests/audioCues.test.ts)
- **Gaps:**
  1. **No test for late-arriving `loadSampleBank` after timeout** — hides Finding #1.
  2. **No test combining a winning `snap` cue with `victoryCues()` through `createSfx` at `0 ms` delta (reduced motion / early skip)**, nor a scheduled cue followed within `repeatGapMs` by an immediate cue — hides Findings #2 and #3.
  3. **No test for callback-only / `undefined`-returning `decodeAudioData`** — hides Finding #4.
  4. **The previous `victoryCues(...).length <= AUDIO_TOKENS.maxVoices` test in `tests/audioCues.test.ts` was removed without replacing it with a concurrency check** against realistic `kalimba-ring` sample and synth fallback durations — hides Finding #5.
  5. **No manifest integrity test for `src/content/audio/sfxFiles.ts`** (analogous to `tests/audioManifest.test.ts` for music) verifying that every listed `.wav` exists in `public/audio/sfx/` and every key is a valid `SfxKey`.

---

## Verified Sound (No Issues Found)
- **Pitch math & anchor selection (`pickTake`):** Log-frequency distance `|log2(target / anchorHz)|` and playback rate `target / anchorHz` produce exact target pitches within ±5 semitones for all C minor pentatonic piece notes, octave-down returns, and all three victory outro variants.
- **WAV asset format & manifest alignment:** All 42 files in `SFX_FILES` exist in `public/audio/sfx/` as standard uncompressed RIFF PCM 16-bit LE mono 22,050 Hz WAVs (`fmt` tag 1), which both Android WebView (Chromium) and Safari/iOS (CoreAudio) decode cleanly when `decodeAudioData` is invoked compatibly.
- **Registry timing on direct boot:** Because `prepareAudio` executes `renderAll` and `game.registry.set(AUDIO_REGISTRY_KEY, audio)` synchronously before its first `await`, `AUDIO_REGISTRY_KEY` is populated before `director.boot(...)` on both direct-boot and `LoadingScene` paths.
- **Engine layering:** `sampleSfxDriver.ts` imports only `type { SfxDriver } from './sfx.ts'`, obeying the `src/engine/core` boundary.
