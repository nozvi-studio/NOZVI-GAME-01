---
name: directing-game-sfx
description: Use when acting as audio lead for Nozvi - writing or revising prompts for AI-generated sound effects, briefing an AI/worker to produce SFX, or reviewing generated takes before they reach the owner. Not for tuning synth patches by value (use AGENT.md → Audio).
---

# Directing game sound effects with AI generators

Works under `leading-multi-agent-work` (Notion skill): that skill decides *whether* to delegate and what goes to the owner; this one decides *what a good SFX brief and take look like*.

The Nozvi brief lives in `docs/design/sfx-prompt-pack.md`. Edit that file; do not keep prompts only in chat.

## 1. Before writing any prompt

Read from the code, not from memory:
- Which sound keys exist and when each plays: `src/content/audio/index.ts`, `src/presentation/feedback/audioCues.ts`, `src/presentation/audio/uiCues.ts`, event meanings in `src/presentation/feedback/feedbackEvents.ts`.
- Relative volumes, voice cap, echo: `AUDIO_TOKENS` in `src/presentation/designTokens.ts`.
- Music key: `MUSIC_ROOT_HZ` in `src/content/audio/root.ts`.
- Duration limits and pitches of the current set: `docs/testing/audio/report.md`.

## 1b. Measure the music before choosing any pitch

Never trust `MUSIC_ROOT_HZ` or a doc for the music's key: measure each track (`docs/design/audio-research/analyze.py` and `keyseg.py`; decode m4a with `cdp.mjs` through headless Chrome when ffmpeg is missing) and note which scene plays which track (`src/presentation/audio/tracks.ts`). Pitched SFX follow the track they play over; sounds shared across scenes stay unpitched. Lesson from 2026-12-15: the SFX were in D major over a C minor level track.

Balance files by loudness (LUFS, true peak ≤ −1 dBTP), never by peak alone.

## 2. A brief per sound has these fields

| Field | Why |
| --- | --- |
| Key + trigger | Ties the file to code; tells how often it plays (frequent sounds must be short and unobtrusive) |
| What it says to the player | The emotional job; prompts without it come back generic |
| Hard constraints | Pitch, duration limit, re-pitching, mono, dry |
| Full prompt | Material + action + space + feeling + length + "isolated" |
| Short prompt | Some generators do better with few words |
| Reject if | Concrete failure modes, so review is fast |

Prompt formula: **material/instrument → how it is played → pitch (if any) → length/decay → feeling → space (dry, close) → "isolated, single …"**, then the global negative prompt.

## 2b. ElevenLabs specifics (checked on official docs 2026-12-15)

Model `eleven_text_to_sound_v3`; always set duration (40 credits/s); `prompt_influence` higher = closer to the prompt; no seed and no negative-prompt field, so consistency comes from a shared prompt ending and offline mastering; ≤ 450 characters; one sound per prompt; note names, not Hz. AI pitch is not exact: generate anchor notes, measure, tune offline. Details: `docs/design/audio-research/2026-12-15-agy-elevenlabs.md`.

## 3. Rules that are easy to miss

- **Re-pitched files** (Nozvi: `kalimba`, `kalimba-ring`) must be one steady note at the stated pitch; the game shifts them up to +19 / −12 semitones.
- **Phone speakers** lose most bass: low sounds need mid-range body.
- **Stacking:** up to 12 voices; keep reverb out of the file, the game adds echo.
- **One family:** judge the set together, not each sound alone.
- Never state a generator's limits, prices or licence terms unless verified from its current official page; otherwise write "unverified".

## 4. Owner gate (ask, do not decide)

- Choosing a generator or plan (any cost, free tiers included) and its commercial licence.
- Replacing synth playback with sample files (code change, changes what players hear).
- Adding sounds for events that have none today.

Everything else (prompt wording, take selection, file naming) the lead decides and reports in one line.

## 5. Review before the owner hears anything

Run the checklist in section 3 of the prompt pack. Measure, don't eyeball: duration, peak, leading silence and fundamental pitch with `ffprobe`/`ffmpeg` (or a short script) and attach the numbers. A worker's "sounds good" is a claim; only checked numbers and the in-context listen count.

## 6. After a round

Update `docs/design/sfx-prompt-pack.md` (bump version, note which prompts changed and why), then `STATUS.md` and `CHANGELOG.md`.
