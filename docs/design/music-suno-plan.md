# Nozvi — Suno music plan (v0.1, 2026-12-16)

Owner chose Suno for new music (2026-12-16): no revenue cap on paid-plan outputs (Suno terms, checked 2026-12-16, `docs/design/audio-research/2026-12-16-agy-music-next-steps.md`). The owner generates in Suno; the lead measures every candidate and prepares listening demos.

## Why new tracks

Every level of every chapter plays one 3 min 15 s track (`music-stele`), so a 15–20 minute session repeats it 5–6 times. Each chapter already has its own galaxy look; the music should follow.

## Which tracks

| Track | Chapter | Key (fits the piano effects) | Mood | Status |
| --- | --- | --- | --- | --- |
| `music-ch1` | I · Khởi Nguyên | **E♭ major** | warm, hopeful beginning | **make now** |
| `music-stele` (existing) | II · Giao Thoa | C minor | deep, nocturnal | keep |
| `music-ch3` | III · Luân Chuyển | **C Dorian** (C minor with a bright A) | turning, gently mysterious | **make now** |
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
`ambient instrumental, warm hopeful night sky, E-flat major, 55 bpm, soft warm synth pads, gentle low strings, slow evolving chords, very sparse, calm and spacious, dark soft tone, no percussion, seamless loop, meditative, observatory at dawn`

Exclude (if the field exists): `drums, percussion, vocals, piano melody, bells, chimes, bright synth, guitar, build-up, drop`

**`music-ch3` — Chapter III, C Dorian**

Style:
`ambient instrumental, slow turning constellations, C dorian, 52 bpm, soft cello and warm pads, slow circular chord movement, gently mysterious, very sparse, dark soft tone, deep space calm, no percussion, seamless loop, meditative`

Exclude: `drums, percussion, vocals, piano melody, bells, chimes, bright synth, guitar, build-up, drop`

Later — **`music-ch4` (G minor)**: `ambient instrumental, focused tender night, G minor, 54 bpm, soft strings and warm pads, sparse, dark soft tone, no percussion, seamless loop, meditative`. **`music-ch5` (B♭ major)**: `ambient instrumental, open crystalline sky, B-flat major, 58 bpm, warm pads and soft high strings, airy but dark tone, sparse, no percussion, seamless loop, meditative`.

## What happens to each candidate (lead)

1. Measure key and stability per 30 s (`docs/design/audio-research/keyseg.py`): at least 85% of pitch energy in the target scale in every segment, tuning A = 440 Hz within ±5 cents. Suno often misses the asked key: off-key takes are rejected (no pitch-shifting tool on the build machine yet).
2. Measure brightness, level and loop seam (`analyze.py`): centroid under ~650 Hz, little above 2.5 kHz, steady level.
3. Render a level demo with the real effects and outro over the candidate (`levelsim.py`), at the chosen music level.
4. Owner listens to the shortlist and picks.
5. Code: per-chapter track choice (today `trackFor` only knows the scene, not the chapter), licence entries in `audioManifest.ts`, and the files in `public/audio/`.
