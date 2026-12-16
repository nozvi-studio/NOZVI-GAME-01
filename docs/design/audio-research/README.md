# Audio direction research (2026-12-15)

Lead summary of two research runs done by **agy** (Antigravity CLI, plan mode, no file changes), checked by the lead. Goal from the owner: the most relaxing sound possible, matched to the existing background music.

| File | What |
| --- | --- |
| `2026-12-15-agy-relaxation-rules.md` | agy report A: evidence on relaxing audio, rules for Nozvi, harmony strategy |
| `2026-12-15-agy-references-sourcing.md` | agy report B: track profiles, reference listening list, sourcing options and licences, A/B method |
| `2026-12-15-music-analysis.json` | Lead's measurements of the two tracks |
| `analyze.py`, `keyseg.py`, `cdp.mjs` | How they were measured (decode via headless Chrome DevTools, analyse with numpy/scipy) |
| `abmix.py` | Renders the owner's A/B: `docs/testing/audio/ab-A-current-Dmajor.wav` vs `ab-B-proposed-Cminor-pentatonic.wav` |
| `2026-12-15-agy-elevenlabs.md` | agy report E: ElevenLabs Sound Effects parameters, prompting, licence, workflow (key facts re-checked by the lead on the official docs) |
| `2026-12-15-agy-playback-proposal.md`, `2026-12-15-lead-playback-proposal.md` | Two independent proposals on synth vs. files |
| `2026-12-15-decision-sfx-playback.md` | **Decision:** ElevenLabs files for all 10 keys, tuned offline, through the existing driver, synth as fallback |

## What the lead checked

- **Music measured by the lead**, not guessed. Both tracks were decoded and analysed (key per 30 s segment, spectrum, loudness, tempo). Automatic key estimates; an ear check is still the first step.
- **agy's code claims** re-read in the source: all correct (kalimba 6.27× partial and noise with 0–1 ms attack, shimmer at A6/D7/F♯7, tick FM ratio 1.3 with 0 ms attack, no randomisation in `sfx.ts`, gains in `AUDIO_TOKENS`).
- **7 cited papers** resolved on Crossref; all exist and match. One wrong journal name: de Witte et al. is *Health Psychology Review* (report A says *Psychology & Health* in one place).
- **Licence quotes and prices** in report B could **not** be re-checked by the lead (vendor pages did not serve the text to a plain fetch). Treat every licence/price line as unverified until read on the vendor page at purchase time.

## Findings

1. **Key clash in the level screen (main cause, measured).** `music-stele` (PlayScene, under every piece sound) sits in **C minor**: 90% of its pitch energy is on C-minor notes, stable in 6 of 7 segments. The SFX are built on **D major**; only 36% of the track's energy falls on D-major notes, and F♯/A/C♯ rub against G/B♭/C. `music-sky` (menus, map) is **G major / E minor** (97% on G-major notes), where D-major SFX mostly fit. Both tracks are tuned to A = 440 Hz (±3 cents).
2. **SFX are much brighter than the music.** Both tracks have almost nothing above 2.5 kHz (centroid 383–450 Hz); the synth SFX put energy at 1.8–11 kHz, in the ear's most sensitive band, with 0 ms attacks.
3. **One sample is stretched across 31 semitones** (−12 to +19), so high pieces turn thin and short.
4. **No variation** on sounds that play hundreds of times a session.
5. **Peak normalisation in the prompt pack is wrong**: files must be balanced by loudness (LUFS), not peak.
6. **Victory duck is deep** (music to 0.3 on top of the 0.5 track level, almost silent).

## Lead recommendation (needs owner decisions below)

- Pitched piece sounds follow the **track they play over**: if C minor is confirmed, piece notes on a one-octave **C minor pentatonic** around C5 (`[0, 3, 5, 7, 10, 12]`), victory as an open **C–G–D** (Csus2) or Cm9 bloom; map `bell` on **G or D** (fits both tracks).
- UI and mechanic sounds (`tick`, `tap-soft`, `thud`, `swish`, `hollow`) become **unpitched** tactile sounds (wood, felt, frosted glass), so they cannot clash with any track.
- Warm timbre: body in 500–2000 Hz, soft roll-off above ~4–5 kHz, attacks 5–15 ms (taps) to 80–160 ms (blooms), dry.
- 3–5 takes per frequent sound plus small gain variation; pitched sounds stay in tune (≤ ±5 cents).
- Loudness-balanced files, true peak ≤ −1 dBTP; gentler victory duck (about −4 to −6 dB).
- Instrument family to audition: damped kalimba vs. handpan / steel tongue drum vs. soft marimba, with frosted glass and felt for UI.

Owner answers (2026-12-15): gameplay first; keep the 10 sounds; piano preferred, mix matters most; ElevenLabs (licence held); synth vs. files left to the lead (see decision record). The prompt pack is now v0.2.

## Sourcing shortlist (agy, licence and price unverified by the lead)

1. Recorded boutique packs (kalimba, organic UI, glass) + free commercial bundles, edited in a DAW: most natural, one-time buyout, no AI copyright question.
2. Physical-modelling synth (e.g. Chromaphone) or free synths (Surge XT, Vital): exact tuning, one coherent family, re-render any time.
3. Paid AI text-to-SFX (e.g. ElevenLabs): fastest and cheapest to try, weakest pitch control; good for unpitched textures.

Avoid: free AI tiers (non-commercial), non-commercial model weights (e.g. AudioGen, CC BY-NC), music sample libraries whose licence forbids single-note SFX, CC-BY-NC files.

## Owner decisions needed

See the questions at the end of both agy reports; the lead's short list is in `STATUS.md` → Audio.

## ElevenLabs pilot (2026-12-15)

9 takes (`docs/testing/audio/elevenlabs-pilot/`, manifest with prompts and settings), generated by `scripts/audio/elevenlabs-generate.py` with a hard credit cap; measured by `scripts/audio/measure-takes.py` and a spectral-peak check.

| Take | Result |
| --- | --- |
| Ringing 3.5 s × 3 | Clean single notes, drift 3–4 cents, pitch within ±2 cents of a semitone. Notes: asked F4 → F4, asked E♭5 → E5, asked B♭5 → F♯5. Warm (centroid 350–590 Hz, nothing above 5 kHz). One take had 214 ms of leading silence. |
| Short 1 s × 6 | Weak: strongest partial around E6/F6 with low thumpy noise; 2 of 6 contain several notes. |

Conclusions: tune every take offline; make short notes from ringing takes; files are stereo WAV 48 kHz. Cost: script estimate 660 credits, but the response header `character-cost` reported 165 (10 per second); owner to confirm on the usage page.

Owner listening demo C: `docs/testing/audio/ab-C-elevenlabs-piano-Cminor.wav` (`pilotmix.py`): the three ringing takes tuned to C minor pentatonic, same move sequence and music as A and B.

## Foley batch (2026-12-15, `docs/testing/audio/elevenlabs-batch1/`)

`tick`, `thud`, `tap-soft`, `swish`, 4 takes each, two prompt rounds, 84 credits per round (by `character-cost`; about 10 credits per second). Measured with `scripts/audio/measure-foley.py`.

| Round | Result |
| --- | --- |
| 1 (pack v0.3 prompts: felt, muted, silk, frosted glass, "warm muted highs") | All fail. `thud`/`tap-soft` were sub-bass only (centroid 64–131 Hz, nothing in 300–900 Hz: silent on a phone); `tick` bright with 2–4 clicks; `swish` mostly hiss (65–73% above 5 kHz). |
| 2 (wood-on-wood words, "mid-range", "one click only", wool felt on wood, shorter shared ending) | `tick` passes (single click; best t2: centroid 1.3 kHz, 93% in 300–2000 Hz). `swish` dark enough (6–13% above 5 kHz) but quiet. `thud`/`tap-soft` improved (centroid 250–300 Hz) but still bass-heavy and short (50–70 ms): fix in mastering (high-pass ~150 Hz). |

Lesson: "felt", "muted", "padded" and "warm muted highs" push ElevenLabs to sub-bass thumps; "silk" and "glass" give hiss. Name wood-on-wood contact and "mid-range"; say "one click only". Audition files: `audition-<key>.wav` (round 1 takes, then round 2). Credits so far: pilot 165 + foley 168 = 333.

## Round 3 (2026-12-15, `docs/testing/audio/elevenlabs-batch3/`, 204 credits)

Owner feedback on rounds 1–2: foley rough and harsh; piano harmony good but choppy (demo C cut ringing takes to make short notes); generate short sounds natively. Round 3: native short piano (12 takes) and foley with "smooth, soft, rounded, not sharp".

- Short piano: 12/12 clean single notes, pitch within ±11 cents of some semitone (random note, tuned offline), soft attacks, nothing in 2–5 kHz.
- Foley: no harsh band left (0% in 2–5 kHz for `tick`, `thud`, `tap-soft`); `thud`/`tap-soft` lean bassy again (centroid 120–220 Hz), so phone audibility must be judged on a device.
- New `scripts/audio/master-takes.py` (mono, trim, 4 ms fade-in, 120 Hz high-pass, 5 kHz low-pass, loudness levelling) — every take is mastered before the owner hears it.
- Demos over the level music at game levels: `ab-D-elevenlabs-piano-native-short.wav`, `ab-E-elevenlabs-foley-in-context.wav` (`contextmix.py`).

Credits so far: 537 (pilot 165, foley rounds 168, round 3 204).

## Round 4 and level simulation (2026-12-15, `docs/testing/audio/elevenlabs-batch4/`, 517 credits)

Owner on D and E: fine, but the music was a bit loud; the gameplay music may be lowered so the effects come forward, so they must sound professional and relaxing.

- Ringing piano: 5/6 single notes within ±2 cents (one too short). `bell`: 4/4 single G notes. Victory chord: 2/5 in key (C G B♭ D). `shimmer`: single notes but at C7, shifted down an octave offline. `hollow`: soft attacks; two least harsh kept.
- `levelsim.py` renders a 33 s simulated level (lifts, rotations, a blocked turn, overlaps, reset, lock-ins, victory with the gentler duck) with round-robin takes, at three music levels: `docs/testing/audio/level-sim-music-current.wav` (track level 0.5), `-minus4dB` (0.316), `-minus6dB` (0.25). Each file is normalised to the same peak, so compare the balance, not the overall volume.

Credits so far: 1,054.

## Victory outro (2026-12-15, no credits)

Owner: piano is the right direction; the end of a level felt rough and flat (the last lock-in notes plus a chord); add a short, soft, lingering piano phrase. `outro.py` composes it offline from the tuned ElevenLabs piano takes (`levelsim_lib.py` is the shared level simulation), so every note is in C minor and the dynamics are controlled: a slow phrase (~55 BPM) that only gets quieter, closing on a soft rolled C–G–B♭–D chord, about 7 s.

Variants: `outro-A-descending.wav` (G F E♭ D → chord), `outro-B-arch.wav` (C E♭ G F → chord), `outro-C-sparse.wav` (B♭ D C → chord); in a level with the music at −4 dB: `level-sim-outro-*.wav`. Checked: out-of-key energy 1.5–5% (piano overtones), loudest at the first note in all three (the first render peaked at the chord; chord gains halved). The game can rotate the three so the ending does not repeat.
