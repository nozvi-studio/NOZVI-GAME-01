# Decision record: how Nozvi produces and plays its sound effects (2026-12-15)

**Decided by:** lead (owner delegated this question: "tùy ý bạn thảo luận").
**Process:** two independent proposals on the same brief. Codex was briefed but could not run (login token revoked), so the lead wrote the second proposal before reading agy's.
- `2026-12-15-agy-playback-proposal.md` (agy)
- `2026-12-15-lead-playback-proposal.md` (lead)

## Question
Keep synthesised effects, switch to ElevenLabs sample files, or combine them, given the owner's choices: gameplay first, the 10 current sounds, piano preferred, soothing, mix matters most, ElevenLabs licence held.

## Options
1. Do nothing: keep the current synth set. Rejected: wrong key over the level music, bright, no variation.
2. Synth only, redesigned piano-like patches. Rejected: the synth engine has basic oscillators, FM, noise and one filter per layer; no felt-piano realism, no organic foley, and it ignores the owner's choice of ElevenLabs.
3. ElevenLabs files used raw. Rejected: AI pitch is not reliable to the cent, takes differ in timbre, and one note stretched over 31 semitones stays thin.
4. **Chosen:** ElevenLabs files for all 10 keys, measured and corrected offline, played through the existing `SfxDriver` port, with the synth patches kept as a per-key fallback.

## Chosen design (both proposals agree; agy's additions marked)
- **Playback:** a sample driver behind the existing `SfxDriver` (`src/engine/core/audio/sfx.ts`); `SfxPort`, cues and scenes unchanged. Any key without a loaded file falls back to its synth patch.
- **Mix bus:** all effects go through one bus with a safety compressor/limiter (12 stacked voices must not clip); nodes are disconnected when they end (agy: today's driver never disconnects).
- **Pitch:** piece notes become a one-octave **C minor pentatonic** from C5 (`[0, 3, 5, 7, 10, 12]`), the hand-back note one octave lower. Notes come from a few **anchor notes**, each used for at most ±5 semitones; every take is measured and tuned offline to A = 440 Hz.
- **Variation:** 2–5 takes per sound, never the same take twice in a row; small gain variation; pitch variation only on unpitched sounds.
- **Victory:** built offline from the tuned piano takes as a soft chord (agy), so its notes are certain; an ElevenLabs chord take is auditioned against it.
- **Loudness:** files balanced by LUFS, true peak ≤ −1 dBTP; gentler victory duck (about −5 dB instead of −10.5 dB).
- **Format:** decide `.ogg` + `.m4a` vs. `.m4a` only after measuring AAC start delay in the Android WebView (agy).
- **Tooling:** an offline QC/mastering script (pitch, drift, trim, filter, loudness, report) so the owner only judges by ear.

## Why
Both proposals found that the driver already plays plain `AudioBuffer`s by key, so the switch is small and fully reversible; anchors keep piano notes natural; offline correction removes the AI pitch risk; the mix bus addresses the owner's top priority.

## Open risks
- AI piano takes may fail the pitch/one-note check often; if fewer than ~20% pass, use a recorded felt-piano source for the piece notes only.
- AAC start delay on some Android WebViews.
- Timbre match between anchor notes.

## Gates before code
1. Owner A/B listen: `docs/testing/audio/ab-A-current-Dmajor.wav` vs. `ab-B-proposed-Cminor-pentatonic.wav` (same kalimba, only the key changes) — confirms the C minor choice by ear.
2. ElevenLabs pilot: a few felt-piano anchor takes, measured for pitch and drift.
3. Android WebView decode/latency check on two devices.
4. In-context phone-speaker listen with the owner.

## Reversibility
High: synth patches stay; removing the files returns to today's sound.

## Implementation (2026-12-16, branch `feature/elevenlabs-sfx`)

Owner listened to demos A–E, the level simulations and the outros, approved all three outros (rotate) and the music 4 dB lower. Implemented as designed, with two changes from the plan: the victory sound is a composed piano outro scheduled as cues (not a file), and files ship as WAV (no encoder on the build machine yet). See `STATUS.md` → Audio and `CHANGELOG.md`.
