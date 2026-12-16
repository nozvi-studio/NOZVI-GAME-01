# Proposal (lead, written before reading agy's): ElevenLabs files through the existing driver, with synth as fallback

## Option
(c) Hybrid in the safe sense: all 10 gameplay keys move to **ElevenLabs sample files**; the synth patches stay as the **fallback** for any key whose file is missing or fails to decode. Pitched piano notes come from **anchor notes** (several generated takes per anchor, measured and tuning-corrected), never one note stretched far.

## Evidence
- `src/engine/core/audio/synthSfxDriver.ts`: the driver only plays `AudioBuffer`s by key with `playbackRate` and a gain node. It does not care whether a buffer was synthesised or decoded. Swapping the source of buffers is a boot-time change in `src/main.ts:244-251` (`renderAll(SFX_PATCHES, …)` → decoded files merged over rendered patches).
- `src/engine/core/audio/sfx.ts`: voice cap, repeat gap and delays are key-based and source-agnostic; nothing in the port changes.
- Gaps found: voices connect straight to `ctx.destination` (no SFX bus, no limiter: 12 stacked voices can clip, nowhere to shape the mix); no take variation; one key = one buffer.

## Design
1. **Files**: `public/audio/sfx/<key>/<take>.m4a` (AAC like the music; WAV masters kept outside the bundle). A content manifest (game side, `src/content/audio/sfxFiles.ts`) lists takes per key and, per take, `tuneCents` (measured correction) and `gainDb` (loudness balance).
2. **Engine (core, no game imports)**: `decodeAll(files, ctx)` → `Record<string, AudioBuffer[]>`; a `sampleSfxDriver` that picks a take per play (no immediate repeat), applies `rate × 2^(tuneCents/1200)`, small gain jitter (±1 dB), and routes through an **SFX bus**: gentle high-shelf/low-pass around 5 kHz, then a soft compressor/limiter (true-peak safety) → destination. Fallback: keys without takes use the synth buffers.
3. **Pitched piece notes**: piece notes become C minor pentatonic `[0,3,5,7,10,12]` from C5; `return` stays one octave lower. Anchors: generate C4, G4, C5, G5 felt-piano notes; each played note uses the nearest anchor, so no shift exceeds ±5 semitones. `audioCues.ts` asks for a note (semitones) and the driver resolves anchor + rate (keeps `audioCues` musical, not file-aware).
4. **Victory**: one generated soft piano chord (C–G–D bloom), no re-pitch. Duck gentler (−4 to −6 dB).
5. **Unpitched** (`tick`, `thud`, `hollow`, `swish`, `tap-soft`): 3–5 takes each, ±40 cents jitter allowed.
6. `MUSIC_ROOT_HZ` becomes C (or the play track's root) for anything still synthesised.

## Cost
- New: `sampleSfxDriver.ts`, `decodeAll` (engine/core), `sfxFiles.ts` (content), small change in `main.ts`, `audioCues.ts` (scale + anchors), `designTokens.ts` (duck, bus settings). Tests: driver take rotation, tuning maths, fallback, anchor choice; update `audioCues.test.ts`. Audio Lab: add a file-playback panel later (not required for v1).
- Size: ~30–40 takes, mostly < 1 s, mono AAC 96–128 kbps → roughly 0.5–1 MB (estimate, to measure).

## Risks
- **Pitch accuracy** of AI notes: mitigated by measuring each take and correcting `tuneCents`; reject takes with drifting pitch or audible second notes.
- **Decode time / memory** on low-end Android WebView: ~40 short buffers decoded at boot; decode lazily after the first scene if measured > ~200 ms. Synth fallback covers the window.
- **Latency**: same `AudioBufferSourceNode` path as today, so no change expected; measure tap-to-sound on a device.
- **Consistency** across AI takes (one family): shared style prefix in prompts, pick by ear in context.
- Tests that assume synth buffers or `victoryCues` shape need updating.

## Reversibility
High: synth patches stay in the repo and are used whenever a file is absent; removing the files (or a flag) returns to today's sound.

## What the lead must measure before committing
1. Each take: fundamental (±10 cents after correction), duration, leading silence, true peak, short-term loudness.
2. Boot decode time and memory on a low-end Android device.
3. 12-voice stress through the bus: no clipping, no pumping.
4. In-context A/B over music-stele on a phone speaker, owner listens.
