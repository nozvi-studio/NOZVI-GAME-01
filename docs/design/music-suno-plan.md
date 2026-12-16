# Nozvi — Suno music plan (v0.2, 2026-12-16)

Owner chose Suno for new music (2026-12-16): no revenue cap on paid-plan outputs (Suno terms, checked 2026-12-16, `docs/design/audio-research/2026-12-16-agy-music-next-steps.md`). The owner generates in Suno; the lead measures every candidate and prepares listening demos.

## First candidates (2026-12-16): "Dawn at the Observatory" 123 and 153

| | 123 | 153 | music-stele (reference) |
| --- | --- | --- | --- |
| Length | 1:23 | 1:53 | 3:15 |
| Key (per 30 s) | C minor / E♭ major, 94% in scale, stable | F / B♭ major (has A), 89% on the effect notes | C minor |
| Energy under 150 Hz | 69% | 72% | 44% |
| Energy above 300 Hz (what a phone speaker plays) | 20% | 17% | 46% |
| Level swing (p95–p10) | 11.9 dB | 5.5 dB | 5.9 dB |
| Tempo | ~56 BPM | ~55 BPM | ~52 BPM |

Both are in tune with the piano effects (123 is the asked E♭ major / C minor family; 153 is closer to the chapter V B♭ major plan). Both are too short (more repetition than today) and carry most of their energy in deep bass, which phone speakers drop. Demos (loudness-matched to music-stele, effects and outro A, music at −4 dB), each with a phone version (high-pass 300 Hz): `docs/testing/audio/suno-dawn123-level-sim*.wav`, `suno-dawn153-level-sim*.wav`, reference `suno-music-stele-level-sim*.wav` (`docs/design/audio-research/musicsim.py`).

Prompt changes from these results: ask for about 4 minutes (or extend the best take), and for warm mid-range instead of a deep sub-bass drone.

## Candidate "Observatory at Dawn" 412 (2026-12-16) — owner likes it

4:13 long; E♭ major / C minor, 93% of pitch energy in the scale, stable in all nine 30 s segments, tuned +2 cents; level swing 6.6 dB. Still bass-heavy: 65% of energy under 150 Hz, 19% above 300 Hz (music-stele: 44% / 46%). An offline EQ (about −6 dB below 120 Hz, high-pass 30 Hz, phase-aligned) brings it to 35% / 38% without touching the melody. Demos: `docs/testing/audio/suno-dawn412-level-sim*.wav` (as generated) and `suno-dawn412eq-level-sim*.wav` (bass tamed), each with a phone version.

Shipping it needs: the chosen version encoded to AAC `.m4a` (an encoder such as ffmpeg on the build machine; the EQ cannot be applied at run time because music plays through an `<audio>` element), a per-chapter track rule (`trackFor` knows only the scene today), and a licence entry in `audioManifest.ts` with the Suno song link. The source file now sits in `public/audio/` with spaces in its name and would ship as-is in a build; it moves out when integrated.

## Why new tracks

Every level of every chapter plays one 3 min 15 s track (`music-stele`), so a 15–20 minute session repeats it 5–6 times. Each chapter already has its own galaxy look; the music should follow.

## Which tracks

| Track | Chapter | Key (fits the piano effects) | Mood | Status |
| --- | --- | --- | --- | --- |
| `music-ch1` | I · Khởi Nguyên | **E♭ major** | warm, hopeful beginning | **shipped 2026-12-16** ("Observatory at Dawn", as generated) |
| (shares `music-ch1`) | II · Giao Thoa | E♭ major | | owner 2026-12-16: two tracks for three chapters |
| `music-stele` (existing) | III · Luân Chuyển | C minor | deep, nocturnal | keep for now; a C Dorian track is optional later |
| `music-ch4` | IV · Hội Tụ | G minor | focused, tender | when chapter 4 has levels |
| `music-ch5` | V · Lăng Kính | B♭ major | open, crystalline finale | when chapter 5 has levels |

All five keys contain every note the effects play (C, D, E♭, F, G, B♭), so the piano effects and the victory outro stay in tune in every chapter. Menus keep `music-sky`.

## Rules for every track (the mix)

- **No piano lead in the middle register.** The players' moves are soft piano notes around C4–C6; a piano melody there would fight them. Use warm pads, soft low strings, cello, distant airy textures; a few low felt-piano notes below middle C are fine.
- Slow and steady: about 50–60 BPM, no drums, no beat, no vocals.
- Dark and soft: almost nothing bright above ~2.5 kHz (no shimmer, no bells, no hiss), like the current tracks.
- Even level: no big build-ups or drops; gentle start and end so the loop is not felt.
- 3–4 minutes.

## Suno prompts

Settings: Instrumental on; generate 4 candidates per track (2 runs); download the best 2–3 as WAV if the plan allows, else the best quality offered. Keep the song page links and the plan invoice (licence proof, as for the current tracks).

**`music-ch1` — Chapter I, E♭ major**

Style:
`ambient instrumental, warm hopeful night sky, E-flat major, 55 bpm, warm mid-range synth pads, soft cello and viola, slow evolving chords, very sparse, calm and spacious, mellow soft tone, light bass, no percussion, steady volume, about 4 minutes, seamless loop, meditative, observatory at dawn`

Exclude (if the field exists): `drums, percussion, vocals, piano melody, bells, chimes, bright synth, guitar, build-up, drop, sub bass, deep drone`

**`music-ch3` — Chapter III, C Dorian**

Style:
`ambient instrumental, slow turning constellations, C dorian, 52 bpm, soft cello and warm mid-range pads, slow circular chord movement, gently mysterious, very sparse, mellow soft tone, light bass, no percussion, steady volume, about 4 minutes, seamless loop, meditative`

Exclude: `drums, percussion, vocals, piano melody, bells, chimes, bright synth, guitar, build-up, drop, sub bass, deep drone`

Later — **`music-ch4` (G minor)**: `ambient instrumental, focused tender night, G minor, 54 bpm, soft strings and warm pads, sparse, dark soft tone, no percussion, seamless loop, meditative`. **`music-ch5` (B♭ major)**: `ambient instrumental, open crystalline sky, B-flat major, 58 bpm, warm pads and soft high strings, airy but dark tone, sparse, no percussion, seamless loop, meditative`.

## What happens to each candidate (lead)

1. Measure key and stability per 30 s (`docs/design/audio-research/keyseg.py`): at least 85% of pitch energy in the target scale in every segment, tuning A = 440 Hz within ±5 cents. Suno often misses the asked key: off-key takes are rejected (no pitch-shifting tool on the build machine yet).
2. Measure brightness, level and loop seam (`analyze.py`): centroid about 300–650 Hz (not lower: phones drop deep bass), at least ~40% of energy above 300 Hz, little above 2.5 kHz, level swing under ~6 dB, at least 3 minutes long.
3. Render a level demo with the real effects and outro over the candidate (`levelsim.py`), at the chosen music level.
4. Owner listens to the shortlist and picks.
5. Code: per-chapter track choice (today `trackFor` only knows the scene, not the chapter), licence entries in `audioManifest.ts`, and the files in `public/audio/`.
