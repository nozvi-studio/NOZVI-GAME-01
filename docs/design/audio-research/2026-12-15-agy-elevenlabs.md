# ElevenLabs Sound Generation Research Report (Nozvi SFX)

**Context reviewed:** [sfx-prompt-pack.md](../../../docs/design/sfx-prompt-pack.md) (on hold at v0.1) and [README.md](../../../docs/design/audio-research/README.md).  
**Musical & mixing target:** Level music (`music-stele`) is **C minor**, dark (centroid ~380 Hz, minimal energy above 2.5 kHz), slow (~52 BPM); menu/map music (`music-sky`) is **G major / E minor**; both at A = 440 Hz. Piece notes are shifting from kalimba to **soft piano**; UI/mechanic sounds (`tick`, `tap-soft`, `thud`, `swish`, `hollow`) should be unpitched and tactile; mixing, darkness/warmth, loudness balance (LUFS), and dry capture matter most.

> **Verification tag convention:** Every factual claim and rule below is tagged **`verified`** (with an official `elevenlabs.io` URL) or **`unverified`** (not confirmed verbatim on an official ElevenLabs page — e.g., inferred, from third-party documentation, or undocumented).

---

## 1. ElevenLabs Sound Effects Product

### 1.1 Endpoint, Inputs & Parameters

The API endpoint is `POST https://api.elevenlabs.io/v1/sound-generation` (`verified`: https://elevenlabs.io/docs/api-reference/text-to-sound-effects/convert).

| Parameter | API Location | Allowed Values / Default | Notes & Verification |
| --- | --- | --- | --- |
| `text` | JSON body (required) | String; **450 characters max** in Web UI | `verified` (max 450 chars in UI: https://elevenlabs.io/docs/help-center/product/core-capabilities/sound-effects/what-is-sound-effects). Whether the API enforces the same 450-char limit or allows longer prompts on `v3` is `unverified`. |
| `duration_seconds` | JSON body (optional) | **`0.5–30.0` s** (API reference) / **`0.1–30.0` s** (SFX v3 & Help Center docs); default `null` (Auto) | `verified` (discrepancy exists between API ref `0.5–30` and v3/docs `0.1–30`: https://elevenlabs.io/docs/api-reference/text-to-sound-effects/convert, https://elevenlabs.io/docs/overview/capabilities/sound-effects). Test `0.5 s` as the safe API floor for ultra-short UI sounds (`tick`, `tap-soft`, `thud`) and trim in post. |
| `prompt_influence` | JSON body (optional) | `0.0` to `1.0`; default **`0.3`** (30% in UI) | `verified` (higher = stricter adherence, lower variance; lower = more creative variation: https://elevenlabs.io/docs/api-reference/text-to-sound-effects/convert). |
| `loop` | JSON body (optional) | `boolean`; default **`false`** | `verified` (seamless looping for ambient beds/textures; supported in `v2` and `v3`: https://elevenlabs.io/docs/overview/capabilities/sound-effects). Leave `false` for all 10 Nozvi one-shot SFX. |
| `model_id` | JSON body (optional) | `eleven_text_to_sound_v3` (recommended) or `eleven_text_to_sound_v2` (deprecated, scheduled removal **March 1, 2027**) | `verified` (`v3` improves multi-instruction prompting, music/vocal handling, and reduces harsh high-frequency clipping on chimes/bells: https://elevenlabs.io/docs/overview/capabilities/sound-effects, https://elevenlabs.io/docs/api-reference/text-to-sound-effects/convert). |
| `output_format` | Query parameter (optional) | `codec_sample_rate_bitrate`; default **`mp3_44100_128`** | `verified` (https://elevenlabs.io/docs/api-reference/text-to-sound-effects/convert). See §1.2. |
| `seed` | **Not supported** | — | `verified` absent from `/v1/sound-generation` request schema (unlike Eleven Music): https://elevenlabs.io/docs/api-reference/text-to-sound-effects/convert. |
| Negative prompt field | **Not supported** | — | `verified` absent from `/v1/sound-generation` request schema (exclusions can only be phrased inline in `text`): https://elevenlabs.io/docs/api-reference/text-to-sound-effects/convert. |

### 1.2 Output Formats, Sample Rates & Channels

- **API formats (`output_format` query parameter):** Formatted as `codec_sample_rate_bitrate`. Supported families include MP3 (`mp3_44100_128`, `mp3_44100_192`), Opus (`opus_48000_128`), raw 16-bit little-endian PCM (`pcm_44100`, `pcm_48000`), and WAV (`wav_44100`, `wav_48000`, plus lower sample rates) (`verified`: https://elevenlabs.io/docs/api-reference/text-to-sound-effects/convert).
- **Tier gating on lossless/high-bitrate formats:** Higher-bitrate MP3 (`192 kbps`) requires **Creator** tier or above; uncompressed **PCM / WAV at 44.1 kHz / 48 kHz** requires **Pro** tier or above (`verified`: https://elevenlabs.io/docs/api-reference/text-to-sound-effects/convert).
- **Web UI downloads:** Non-looping SFX can be downloaded as **MP3 (44.1 kHz)** or **WAV (48 kHz)** from History/Favorites (`verified`: https://elevenlabs.io/docs/help-center/product/core-capabilities/sound-effects/what-is-sound-effects). Whether WAV download in the Web UI is gated to Pro+ on all current plans or unlocked on lower paid tiers is `unverified` (check the owner's active plan tier).
- **Channels & bit depth:** Official Sound Effects pages do **not** explicitly document whether WAV/PCM outputs are **mono or stereo**, nor whether Web UI WAV exports are **16-bit or 24-bit** (`unverified`). Because Nozvi requires **mono** WAVs, always inspect and sum to mono (checking phase cancellation) during DAW/FFmpeg post-processing.

### 1.3 Variations per Request, Web UI vs. API & Credit Cost

| Dimension | Web UI (Playground) | REST API (`POST /v1/sound-generation`) | Verification |
| --- | --- | --- | --- |
| Variations per request | **4 variations** per Generate click | **1 audio file** per HTTP request | `verified` (UI: https://elevenlabs.io/docs/help-center/product/core-capabilities/sound-effects/what-is-sound-effects; API: https://elevenlabs.io/docs/api-reference/text-to-sound-effects/convert) |
| Manual duration cost | **40 credits / second** | **40 credits / second** | `verified` (https://elevenlabs.io/docs/overview/capabilities/sound-effects) |
| Auto duration cost | **200 credits / generation** | **200 credits / generation** | `verified` (https://elevenlabs.io/docs/overview/capabilities/sound-effects) |
| Does UI charge 1× or 4× for the 4 variations? | Ambiguous on official docs | N/A (1 file = 1 charge) | `unverified` — official pages confirm 200 credits (Auto) / 40 credits/sec (Manual) and 4 variations in UI, but do not clearly confirm whether manual-duration UI clicks bill 1× or 4× (`4 × 40 cr/s`). Check the account credit counter after a single 1-second test click. |
| Duration floor | `0.1 s` (or `0.5 s` depending on UI build) | `0.5 s` in API ref (`0.1 s` noted in v3 overview) | `verified` (see §1.1) |
| Batching & metadata capture | Manual download from History; no scripting | Scriptable batch loops, exact parameter logging, deterministic file naming | `verified` (https://elevenlabs.io/docs/eleven-api/guides/cookbooks/sound-effects) |

**Cost takeaway for Nozvi:** Because **40 credits/sec × 5 s = 200 credits**, **manual duration is strictly cheaper than Auto for every sound under 5 seconds** (`verified` arithmetic from official rates: https://elevenlabs.io/docs/overview/capabilities/sound-effects). All 10 Nozvi SFX are under 5 seconds (`0.15 s` to `3.5 s`), so **always set an explicit `duration_seconds`** rather than Auto. For example, a `0.5 s` UI tap costs ~20 credits per API call (`10×` cheaper than Auto), and a `3.5 s` chord bloom costs 140 credits per API call.

---

## 2. Official Prompt-Writing Guidance for Sound Effects

### 2.1 What ElevenLabs Official Docs Confirm

1. **Concise, direct natural-language descriptions with studio vocabulary** (`verified`: https://elevenlabs.io/docs/overview/capabilities/sound-effects, https://elevenlabs.io/docs/eleven-api/guides/cookbooks/sound-effects):
   - Simple effects work best with crisp concrete phrasing (e.g., *"Glass shattering on concrete"*, *"Heavy wooden door creaking open"*).
   - Official docs explicitly confirm the model understands production/audio terms including **`stem`**, **BPM**, **musical key**, and space/capture descriptors (and related ElevenLabs audio best practices confirm studio terms such as `close-mic'd`, `bone-dry`, `solo`, `tape saturation`, `plate reverb`: https://elevenlabs.io/docs/overview/capabilities/music/best-practices).
2. **Musical / pitched sounds, keys, instruments & tempo in Sound Effects** (`verified`: https://elevenlabs.io/docs/overview/capabilities/sound-effects, https://elevenlabs.io/docs/help-center/product/core-capabilities/sound-effects/what-is-sound-effects):
   - ElevenLabs officially lists short musical elements as supported by Sound Effects (drum loops, bass lines, synth pads, melodic stabs).
   - Official doc examples include explicit key and BPM:
     - *"Old-school funky brass stabs from a vinyl sample, stem, 88 bpm in F# minor."*
     - *"90s hip-hop drum loop, 90 BPM"*
     - *"Vintage brass stabs in F minor"*
     - *"Atmospheric synth pad with subtle modulation"*
   - **`eleven_text_to_sound_v3` specifically improves musical elements and reduces harsh clipping/artifacts on high-frequency metallic/glassy sounds (chimes, bells, whistles)** compared to `v2` (`verified`: https://elevenlabs.io/docs/overview/capabilities/sound-effects).
3. **Multi-part prompts vs. isolated sounds** (`verified`: https://elevenlabs.io/docs/overview/capabilities/sound-effects, https://elevenlabs.io/docs/eleven-api/guides/cookbooks/sound-effects):
   - Although `v3` can follow chronological multi-step prompts using *"then"*, ElevenLabs officially recommends **generating individual sounds separately and layering them in an audio editor** for maximum control.
4. **Prompt influence tuning** (`verified`: https://elevenlabs.io/docs/overview/capabilities/sound-effects):
   - Default `0.3` gives creative diversity; **raising `prompt_influence`** forces stricter adherence to specific descriptors (key, timbre, dry room).

### 2.2 What Fails or Is Undocumented for Nozvi's Needs

- **Cent-accurate single-note pitch control (e.g., "C5 / 523.25 Hz" within ±5 cents):** `unverified`. Official docs show key-level prompts (*"in F# minor"*) and musical stabs, **not** guaranteed single-pitch calibration or Hz-number parsing. Treating Hz numbers like `(587 Hz)` as reliable tuning controls is unsupported; every pitched take must be measured with a pitch detector (e.g. librosa/aubio/DAW tuner) and pitch-shifted or re-rolled.
- **Guaranteeing a single isolated note (no chord, no melody, no extra hit):** `unverified` in Sound Effects docs. The model is trained heavily on musical phrases and ambient cues, so piano prompts often drift into 2–3 notes, arpeggios, or lush reverb tails unless tightly bounded by duration (`duration_seconds`), high `prompt_influence`, and explicit single-event phrasing (`"single isolated felt piano note, one-shot"`).
- **Inline negative phrasing (`"no reverb, no music, no hiss"`):** Partially `verified` for **Eleven Music** (which explicitly documents *"the negative space is the prompt"*, e.g. *"no melody — just drums"*: https://elevenlabs.io/docs/overview/capabilities/music/best-practices), but `unverified` for **Sound Effects**. In diffusion/audio models, long lists of `"no X, no Y, no Z"` (like the 16-item negative prompt in `sfx-prompt-pack.md`) can paradoxically introduce the named concepts and eat into the 450-character budget. Prefer short positive studio terms (`"bone-dry, close-mic'd, isolated one-shot, silence after decay"`) plus at most 1–2 load-bearing exclusions (`"single note only, no melody"`).
- **Exact repetition counts** (e.g., *"struck 2 times"*): reported as unreliable in third-party guides (`unverified` on official ElevenLabs docs). Avoid multi-hit prompts; generate one hit and trigger multiple hits in game code.
- **Ultra-short transients (`< 0.5 s`):** Because the API floor is `0.5 s` (and diffusion models often pad short clips with trailing noise or extra micro-events), prompts for `tick` (60–130 ms), `tap-soft` (120–250 ms), and `thud` (200–350 ms) should target a clean `0.5 s` generation with trailing silence and be trimmed tightly in post (`unverified` best practice; duration floor `verified`).

---

## 3. Eleven Music (and Other ElevenLabs Audio Products) as an Alternative for Piano Notes/Chords

### 3.1 Eleven Music Capabilities & Constraints

- **Endpoint & models:** `POST /v1/music/compose` (`music_v1`, `music_v2`, `music_v2_5`), supporting free-text `prompt` (up to **4,100 characters**), `force_instrumental: true`, structured `composition_plan`, and an explicit **`seed`** (`0`–`2147483647` when using a composition plan) (`verified`: https://elevenlabs.io/docs/api-reference/music, https://elevenlabs.io/docs/overview/capabilities/music).
- **Length limits (`music_length_ms`):** **Minimum `3,000 ms` (3 seconds)** up to `600,000 ms` (10 minutes) (`verified`: https://elevenlabs.io/docs/api-reference/music).
- **Output formats:** `output_format` query/request parameter (`codec_sample_rate_bitrate` or `"auto"`, defaulting to `mp3_44100_128` on `music_v1` and `mp3_48000_192` on `music_v2`; lossless WAV/PCM available on higher tiers like Pro+) (`verified`: https://elevenlabs.io/docs/api-reference/music, https://elevenlabs.io/docs/overview/capabilities/music).
- **Stem Separation (`POST /v1/music/stem-separation`):** Supports `two_stems_v1` and `six_stems_v1` (can isolate keys/piano from a mix and returns a ZIP of stems) (`verified`: https://elevenlabs.io/docs/api-reference/music). Not needed if generating solo piano directly, and stem separation introduces phase/spectral artifacts that hurt clean SFX.
- **Credit cost:** Third-party sources cite ~900 credits/minute (`unverified` on official ElevenLabs pricing page).

### 3.2 Can Eleven Music Produce a Single Short Piano Note or Chord?

- **Single short note (`kalimba`, `0.6–0.9 s`):** **Poor fit.** Because the hard minimum length is **3.0 seconds** (`verified`), Eleven Music is designed for musical composition and will almost always generate a 1–2 bar phrase rather than a 0.7 s single note (`unverified` empirical limitation, constrained by `verified` 3 s floor). Even with *"solo felt piano, single note, no melody"* and `force_instrumental: true`, you would have to slice out a single transient in a DAW.
- **Sustained single note (`kalimba-ring`, `2.5–3.5 s`) or victory chord (`stinger-win`, `2.5–3.5 s`):** **Plausible fallback** because the target duration matches the `3,000 ms` minimum and Eleven Music has stronger harmonic/key adherence (`"in C minor"`, `"Csus2 chord"`, `"solo felt piano"`), `force_instrumental: true`, and `seed` support (`verified`: https://elevenlabs.io/docs/overview/capabilities/music/best-practices, https://elevenlabs.io/docs/api-reference/music).
- **However — see the Music Terms licence catch in §3.3 / §4 below!**

### 3.3 Commercial Mobile Game with Ads Licence (Eleven Music vs. Sound Effects)

**Critical legal difference:** Eleven Music is governed by **separate, stricter Music Terms** (`https://elevenlabs.io/music-terms` and `https://elevenlabs.io/music-model-terms`), NOT Exhibit 4 (Sound Effects) (`verified`: https://elevenlabs.io/service-specific-terms, https://elevenlabs.io/music-terms):

- **Indie Game vs. Studio Game revenue cap (`verified`, Sections 4.7–4.8 of Music Terms):**
  - **Indie Game** = game has generated **< $500,000** lifetime revenue across all versions/editions/DLC (net of storefront fees, including all ad/monetization streams) **AND** the developer/publisher generated **< $1,000,000** from all games combined in its most recent financial year (`verified`: https://elevenlabs.io/music-terms).
  - **Studio Game** = any commercialized game (including ad-supported mobile games) that does **not** qualify as an Indie Game. **All self-serve plans (Free through Business) exclude Studio Games**; Studio Games require an **Enterprise** agreement (`verified`: https://elevenlabs.io/music-terms).
  - **Grace period:** If an Indie Game crosses either threshold, the developer has **60 days** to upgrade to an Enterprise Music plan or cease shipping new Music outputs in the game (previously distributed copies retain grandfathered rights) (`verified`: https://elevenlabs.io/music-terms).
- **Recommendation for Nozvi:** Use **Sound Effects (`eleven_text_to_sound_v3`)** first because it falls under ElevenCreative Terms Exhibit 4 (no $500k/$1M Indie Game revenue cap). Only use Eleven Music as a fallback for `stinger-win` if the owner confirms Nozvi qualifies as an Indie Game and accepts the revenue-monitoring / 60-day Enterprise upgrade obligation. (And if AI piano single notes fail pitch/timbre QA, a real felt-piano VST or one-time-buyout sample pack remains the cleanest non-AI fallback for `kalimba` / `kalimba-ring`.)

---

## 4. Licence & Commercial Terms Summary

Official legal pages:
- General Terms: https://elevenlabs.io/terms (Non-EEA) / https://elevenlabs.io/terms-eu (EEA/UK/CH)
- Service-Specific Terms hub: https://elevenlabs.io/service-specific-terms
- ElevenCreative Terms (Exhibit 4: Sound Effects): https://elevenlabs.io/creative-terms
- Eleven Music Terms: https://elevenlabs.io/music-terms

| Topic | Sound Effects (`creative-terms`, Exhibit 4) | Eleven Music (`music-terms`) | Verification |
| --- | --- | --- | --- |
| **Commercial mobile game with ads** | **Allowed on paid plans** (Starter and above). Explicitly permits incorporating outputs into *"films, trailers, advertising, video, games, applications, and other productions"* when combined with other material. Free plan prohibits commercial use. | **Paid self-serve plans:** allowed for qualifying **Indie Games** (< $500k game lifetime revenue & < $1M publisher annual game revenue) and standard digital ads; **Studio Games** and offline TV/radio/film broadcasts are excluded on self-serve plans (Enterprise required). | `verified` (https://elevenlabs.io/creative-terms, https://elevenlabs.io/music-terms). Exact per-tier matrix differences between Starter vs. Creator vs. Pro for paid user-acquisition video ads in Exhibit A: `unverified` (verify directly in `music-terms` before using Eleven Music in ad creatives). |
| **Attribution** | **Not required** on paid plans for standard embedded commercial use. Required on Free plan (`elevenlabs.io`). | **Not required** on standard paid plans for embedded use (co-branding/reseller cases under Section 4.6 have separate branding rules). Required on Free plan. | `verified` (https://elevenlabs.io/creative-terms, https://elevenlabs.io/music-terms, https://elevenlabs.io/terms). |
| **Standalone redistribution** | **Strictly prohibited.** Cannot sell, resell, license, sublicense, or distribute outputs standalone, as individual audio files/samples, or inside any sound/sample library. Must be **combined with other material** (e.g., compiled inside Nozvi). | **Strictly prohibited** on a standalone sample/stock-pack basis (must be integrated into a production; streaming distribution rules also apply on Free/tier matrix). | `verified` (https://elevenlabs.io/creative-terms, https://elevenlabs.io/music-terms). *Action for Nozvi:* ship SFX bundled inside the game build — never expose raw downloadable SFX packs or allow user extraction as ringtones/samples. |
| **Subscription cancellation / survival** | Outputs lawfully generated while on an active paid plan remain governed by the plan in effect when created (commercial rights survive cancellation/downgrade). Free-tier assets do **not** gain commercial rights retroactively if you upgrade later. | Same: outputs remain subject to the plan in effect when created (`music-terms`). | `verified` (https://elevenlabs.io/terms, https://elevenlabs.io/music-terms). *Action for Nozvi:* log owner's active plan tier, billing date, and ElevenLabs history/request IDs for every shipped file (as required in `sfx-prompt-pack.md` §3.6). |

---

## 5. Practical Prompt Patterns for Nozvi's 10 Sounds

All patterns below are designed for **`eleven_text_to_sound_v3`**, stay well under **450 characters**, match **`music-stele` (C minor, dark ~380 Hz centroid, slow ~52 BPM)** and **`music-sky` (G major / E minor)**, avoid harsh >4–5 kHz energy, and avoid long negative-prompt lists.

> **Tag note:** The prompt wording templates below are practical engineering syntheses applying verified ElevenLabs mechanics (`stem`/`one-shot`/key/studio vocabulary/`v3`), so the specific wording recipes are **`unverified`** until auditioned in ElevenLabs.

### 5.1 Shared Sonic Anchor (Consistency Prefix/Suffix)

Because `/v1/sound-generation` has **no `seed` parameter** (`verified`), visual/sonic cohesion across all 10 cues comes from a **shared studio-capture suffix** appended to every prompt, combined with a unified DAW/FFmpeg post-chain:

```text
close-mic'd, bone-dry, quiet intimate studio room, warm muted highs, soft attack, isolated one-shot, clean fade to silence
```

### 5.2 Single Soft Felt-Piano Note at a Stated Pitch (`kalimba`, `kalimba-ring`, `bell`)

- **Why felt piano works for Nozvi:** Felt dampers placed between hammers and strings naturally roll off energy above ~2–4 kHz and soften the hammer transient (5–15 ms), sitting naturally above `music-stele`'s ~380 Hz centroid without piercing phone speakers.
- **Pitch strategy (crucial):** Rather than relying on a single sample stretched across 31 semitones (which `README.md` flagged as turning high pieces thin), generate **3 to 6 separate notes in C minor pentatonic** (`C5, Eb5, F5, G5, Bb5, C6`) — or at minimum `C5` and `G5` — then **measure every take's fundamental frequency** and micro-tune to within ±5 cents of A = 440 Hz in post. Do **not** include raw Hz numbers like `(523 Hz)` in the prompt (`unverified` and likely noise to the tokenizer); use standard musical note names (`C5`, `G5`, `in C minor`).
- **Pattern — Short piece note (`kalimba` role, target `0.6–0.9 s`, request `duration_seconds: 1.0`, `prompt_influence: 0.6`):**
  > `Single soft felt piano note, middle-high C5, played very gently with a muted felt hammer, warm dark woody tone, short gentle decay under one second, single note only, no melody, close-mic'd, bone-dry, quiet intimate studio room, warm muted highs, soft attack, isolated one-shot, clean fade to silence`
- **Pattern — Sustained lock note (`kalimba-ring` role, target `2.5–3.5 s`, request `duration_seconds: 3.5`, `prompt_influence: 0.6`):**
  > `Single soft felt piano note, C5, pressed gently and held with soft pedal to ring out smoothly for three seconds, warm dark resonant felt tone, subtle bloom then steady decay, single note only, no chord, no melody, close-mic'd, bone-dry, quiet intimate studio room, warm muted highs, isolated one-shot, clean fade to silence`
- **Pattern — Level-map star note (`bell` role, fits both `music-sky` G major & `music-stele` C minor → **G5** or **D5**, target `1.0–1.4 s`, request `duration_seconds: 1.5`, `prompt_influence: 0.6`):**
  > `Single soft felt piano and delicate muted glass chime harmonic layered together, note G5, gentle welcoming pluck with warm dark body and soft brief glow, one second decay, single note only, no melody, close-mic'd, bone-dry, quiet intimate studio room, warm muted highs, soft attack, isolated one-shot, clean fade to silence`

### 5.3 Soft Piano Chord (`stinger-win`)

- **Harmony (`README.md`):** Open **Csus2 (`C4–G4–D5`)** or **C minor 9 (`C4–Eb4–G4–Bb4–D5`)** — calm, resolved, never triumphant/brass, blooms softly (80–160 ms onset) then only decays.
- **Pattern (`stinger-win`, target `2.5–3.5 s`, request `duration_seconds: 3.5`, `prompt_influence: 0.65`):**
  > `Single soft felt piano chord, warm open C minor 9 chord in C minor, gently rolled together within a split second, dark mellow upright felt piano tone, peaceful quiet resolution, smooth steady fade over three seconds, single chord only, no melody, no rising notes, close-mic'd, bone-dry, quiet intimate studio room, warm muted highs, soft attack, isolated one-shot, clean fade to silence`
- *Fallback if SFX v3 drifts off-key:* Try **Eleven Music** (`music_v2`, `music_length_ms: 3000`, `force_instrumental: true`, `seed` fixed while iterating) ONLY if the owner confirms Nozvi accepts Music Terms' Indie Game revenue cap (§3.3).

### 5.4 Unpitched Tactile Foley (`tick`, `tap-soft`, `thud`, `swish`)

All four must remain **unpitched** so they never clash with `music-stele` (C minor) or `music-sky` (G major). Set `duration_seconds: 0.5` (API minimum) for the three micro-sounds and trim tightly in post; generate **3–5 winning takes per sound** for runtime round-robin variation (`README.md`).

- **`tick` (rotate / UI tap; trim to `60–130 ms`; `duration_seconds: 0.5`, `prompt_influence: 0.5`):**
  > `Tiny soft tactile click of a smooth wooden dial turning one delicate notch, muted felt-damped mechanism, very brief clean unpitched tick under a tenth of a second, gentle and non-fatiguing, close-mic'd, bone-dry, quiet intimate studio room, warm muted highs, soft attack, isolated one-shot, clean fade to silence`
- **`tap-soft` (dialog open/close; trim to `120–250 ms`; `duration_seconds: 0.5`, `prompt_influence: 0.5`):**
  > `Soft padded fingertip tap on thick frosted glass resting on felt, muted warm low-mid thump, unpitched, softer and deeper than a click, very brief, close-mic'd, bone-dry, quiet intimate studio room, warm muted highs, soft attack, isolated one-shot, clean fade to silence`
- **`thud` (blocked rotation / locked level; trim to `200–350 ms`; `duration_seconds: 0.5`, `prompt_influence: 0.55`):**
  > `Soft muted knock of a felt-wrapped wooden block gently bumping a smooth wooden frame, clear warm mid-range woody body audible on small speakers, dull friendly unpitched thud, no harsh impact, close-mic'd, bone-dry, quiet intimate studio room, warm muted highs, soft attack, isolated one-shot, clean fade to silence`
- **`swish` (reset level; target `0.35–0.55 s`; `duration_seconds: 0.6`, `prompt_influence: 0.5`):**
  > `Gentle soft brush of a silk cloth sweeping smoothly across frosted glass, calm airy unpitched swish, smooth gradual swell and fade, tidy and relaxing, not a wind gust, close-mic'd, bone-dry, quiet intimate studio room, warm muted highs, soft attack, isolated one-shot, clean fade to silence`

### 5.5 Airy Textures (`hollow`, `shimmer`)

Pair both in the same quiet glass-and-air world so `hollow` (overlap cuts a hole) and `shimmer` (odd overlap fills back in) read as opposites without sizzle above 5 kHz.

- **`hollow` (target `0.5–0.9 s`; `duration_seconds: 0.9`, `prompt_influence: 0.45`):**
  > `Soft hollow breathy air tone gently exhaled across the mouth of a thick frosted glass vessel, quiet muted woody resonance that opens softly and fades, calm and mysterious, unpitched, no harsh hiss, close-mic'd, bone-dry, quiet intimate studio room, warm muted highs, soft attack, isolated one-shot, clean fade to silence`
- **`shimmer` (target `0.5–0.9 s`; `duration_seconds: 0.9`, `prompt_influence: 0.5`):**
  > `Brief soft warm shimmer of tiny muted frosted glass chimes gently brushing together in C minor, delicate dark starlight sparkle, soft gentle rise and smooth fade, no sharp ringing or white-noise sizzle, close-mic'd, bone-dry, quiet intimate studio room, warm muted highs, soft attack, isolated one-shot, clean fade to silence`

### 5.6 Getting Consistent Takes Across All 10 Sounds

1. **Lock `model_id` to `eleven_text_to_sound_v3`** across the entire pack (`verified` parameter; consistency benefit `unverified`).
2. **Use one shared studio-capture suffix** on every prompt (same mic distance, room dryness, warmth, and roll-off wording) (`unverified` best practice).
3. **Keep `prompt_influence` in `0.55–0.65`** for matched instrument pairs (`kalimba` + `kalimba-ring` + `stinger-win`, `tick` + `tap-soft`) so timbre variance stays tight; drop to `0.35–0.45` when harvesting 3–5 round-robin takes of `tick` / `thud` / `hollow` (`verified` behaviour of `prompt_influence`: https://elevenlabs.io/docs/api-reference/text-to-sound-effects/convert; specific numeric ranges `unverified`).
4. **Batch via API instead of manual UI clicks** when generating multiple takes per sound: since there is no `seed` (`verified`), batch-generating 6–10 takes per sound lets you pick the 3–5 closest timbral matches AND gives you exact JSON logs of prompt + parameters + request IDs for licence recordkeeping.
5. **Unify in post (where consistency actually lives):** Apply one shared mastering chain to all 10 cues — mono sum, leading-silence trim (≤ 5 ms), gentle low-pass/high-shelf tilt above 4–5 kHz to match `music-stele`, pitch verification/micro-tuning (±5 cents at A = 440 Hz) on pitched cues, **integrated/short-term LUFS loudness matching** (per `README.md`), and true peak ≤ −1 dBTP.

---

## (a) Prompt Rules for ElevenLabs — Checklist

- [ ] **Stay ≤ 450 characters per SFX prompt** — `verified` (UI limit: https://elevenlabs.io/docs/help-center/product/core-capabilities/sound-effects/what-is-sound-effects; API enforcement `unverified`).
- [ ] **Always target `eleven_text_to_sound_v3` (never `v2`)** — `verified` (`v2` deprecated, removed March 1, 2027; `v3` improves musical elements and reduces high-frequency chime/bell clipping: https://elevenlabs.io/docs/overview/capabilities/sound-effects).
- [ ] **Always set an explicit `duration_seconds` for sounds < 5 s** — `verified` (40 credits/sec vs. 200 credits Auto; break-even is 5 s: https://elevenlabs.io/docs/overview/capabilities/sound-effects).
- [ ] **Use `0.5 s` as the safe minimum `duration_seconds` via API** and trim shorter UI sounds in post — `verified` (API ref specifies `0.5–30 s` while v3/Help Center notes `0.1–30 s`: https://elevenlabs.io/docs/api-reference/text-to-sound-effects/convert, https://elevenlabs.io/docs/overview/capabilities/sound-effects).
- [ ] **Keep `loop: false`** on all 10 one-shot SFX — `verified` (`loop` parameter: https://elevenlabs.io/docs/api-reference/text-to-sound-effects/convert).
- [ ] **Do not rely on a `seed` or a `negative_prompt` parameter** on Sound Effects — neither exists on `/v1/sound-generation` — `verified` (https://elevenlabs.io/docs/api-reference/text-to-sound-effects/convert).
- [ ] **Generate one isolated sound per prompt**, never chained multi-event sequences — `verified` (official docs advise generating sounds separately and layering in an editor: https://elevenlabs.io/docs/eleven-api/guides/cookbooks/sound-effects).
- [ ] **Use concrete studio/audio vocabulary** (instrument, material, action, mic/room dryness, `one-shot`/`stem`, key signature) — `verified` (https://elevenlabs.io/docs/overview/capabilities/sound-effects, https://elevenlabs.io/docs/overview/capabilities/music/best-practices).
- [ ] **Replace long negative-prompt lists with positive dryness/isolation phrasing** plus at most 1–2 short exclusions (`"single note only, no melody"`) — `unverified` for SFX (negative-space phrasing verified only in Music Best Practices: https://elevenlabs.io/docs/overview/capabilities/music/best-practices).
- [ ] **Use musical note/key names (`C5`, `in C minor`, `C minor 9 chord`) rather than raw Hz numbers (`523 Hz`)**, and verify/micro-tune pitch in post to ±5 cents — `unverified` (key names verified in SFX examples at https://elevenlabs.io/docs/overview/capabilities/sound-effects; exact single-note pitch accuracy is undocumented).
- [ ] **Append one shared acoustic-space suffix** across all 10 prompts (`close-mic'd, bone-dry, quiet intimate studio room, warm muted highs, soft attack, isolated one-shot, clean fade to silence`) to anchor timbral consistency — `unverified`.
- [ ] **Raise `prompt_influence` (`0.55–0.65`) for pitched piano cues and matched pairs; keep lower (`0.35–0.50`) for tactile round-robin takes** — mechanism `verified` (higher = stricter adherence, lower variance; default `0.3`: https://elevenlabs.io/docs/api-reference/text-to-sound-effects/convert); exact target numbers `unverified`.
- [ ] **Never ask for exact hit counts** (e.g., *"two taps"*) — generate one hit and schedule repeats in code — `unverified`.
- [ ] **Generate all shipped assets while on an active paid plan** (never Free) and never redistribute raw files standalone — `verified` (https://elevenlabs.io/creative-terms, https://elevenlabs.io/terms).
- [ ] **Avoid Eleven Music unless the owner explicitly accepts the Indie Game revenue cap** (< $500k game revenue / < $1M studio annual game revenue; 60-day Enterprise upgrade rule) — `verified` (https://elevenlabs.io/music-terms).

---

## (b) Recommended Generation Workflow

### UI vs. API Recommendation

- **Phase 1 — Prompt calibration (Web UI, 1–2 clicks per category):** Use the ElevenLabs Web UI (`Sound Effects`, `SFX v3`) only to audition prompt wording quickly because each click produces **4 variations** (`verified`: https://elevenlabs.io/docs/help-center/product/core-capabilities/sound-effects/what-is-sound-effects). First run **one** 1-second test click and check the credit balance delta to confirm whether UI manual duration bills 1× (40 cr) or 4× (160 cr) (`unverified`).
- **Phase 2 — Production takes (API `POST /v1/sound-generation`):** Switch to a tiny local batch script once prompts are locked (`verified` API endpoint: https://elevenlabs.io/docs/api-reference/text-to-sound-effects/convert). Why API wins for production:
  1. Requests exact uncompressed **`output_format=wav_48000`** (or `pcm_48000` if on **Pro+**, or `mp3_44100_192` if on **Creator** — `verified`: https://elevenlabs.io/docs/api-reference/text-to-sound-effects/convert).
  2. Predictable per-take billing (**40 credits/sec**, `verified`: https://elevenlabs.io/docs/overview/capabilities/sound-effects) — far cheaper than 200-credit Auto calls for short SFX.
  3. Automatically saves `<key>_take<n>.wav` alongside a JSON manifest (date, prompt, `model_id`, `duration_seconds`, `prompt_influence`, response/history ID, active subscription tier) for commercial licence proof (`verified` requirement to prove creation during paid tier: https://elevenlabs.io/terms).

### Settings per Sound Type & Take Counts

| Sound Type | Nozvi Keys | `model_id` | `duration_seconds` | `prompt_influence` | `loop` | Takes to Generate → Keep | Tag |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **Pitched single felt-piano notes** | `kalimba` (generate C5, or C5/Eb5/F5/G5/Bb5/C6), `bell` (G5 or D5) | `eleven_text_to_sound_v3` | `1.0` (`kalimba`), `1.5` (`bell`) | `0.60` | `false` | **8–12 takes** → keep **1–3** (highest rejection rate due to pitch/extra-note drift) | Parameters `verified` (https://elevenlabs.io/docs/api-reference/text-to-sound-effects/convert); influence & take counts `unverified` |
| **Sustained felt-piano lock note** | `kalimba-ring` (C5, or matched pitches) | `eleven_text_to_sound_v3` | `3.5` | `0.60` | `false` | **8–12 takes** → keep **1–2** closest in timbre to `kalimba` | Parameters `verified`; influence & take counts `unverified` |
| **Soft piano chord bloom** | `stinger-win` (Csus2 or Cm9) | `eleven_text_to_sound_v3` (fallback: Eleven Music `music_v2`, `3000 ms`, `force_instrumental: true` only if Indie Game terms accepted) | `3.5` | `0.65` | `false` | **8–10 takes** → keep **1** cleanest bloom-and-fade | SFX & Music params `verified` (https://elevenlabs.io/docs/api-reference/text-to-sound-effects/convert, https://elevenlabs.io/docs/api-reference/music); influence & counts `unverified` |
| **Ultra-short tactile UI foley** | `tick`, `tap-soft`, `thud` | `eleven_text_to_sound_v3` | `0.5` (trim in post to `60–350 ms`) | `0.45–0.55` | `false` | **8–10 takes** → keep **3–5** for runtime round-robin | `0.5 s` API floor `verified` (https://elevenlabs.io/docs/api-reference/text-to-sound-effects/convert); influence & counts `unverified` |
| **Mid-length airy/glass textures** | `swish`, `hollow`, `shimmer` | `eleven_text_to_sound_v3` | `0.6` (`swish`), `0.9` (`hollow`, `shimmer`) | `0.45–0.50` | `false` | **6–8 takes** → keep **2–3** (`swish`: 1–2; `hollow`/`shimmer`: 2–3) | Parameters `verified`; influence & counts `unverified` |

*Estimated API credit budget for the full 10-sound exploration (single-pitch piano set, ~85 takes total across `0.5–3.5 s` at `40 credits/sec`): **~4,500–6,000 credits** (`verified` rate math from https://elevenlabs.io/docs/overview/capabilities/sound-effects; take counts `unverified`).*

### Post-Processing & QA Gate (Mandatory After Generation)

1. **Format & channel check:** Inspect channels/bit depth (`unverified` on ElevenLabs docs), sum cleanly to **mono** WAV (48 kHz, 16- or 24-bit), trim leading silence to ≤ 5 ms, fade tail smoothly to silence (`unverified` post-processing workflow; matches Nozvi delivery spec).
2. **Pitch gate (pitched keys only):** Measure fundamental against A = 440 Hz; discard takes with glides, extra notes, or off-pitch overtones; micro-tune acceptable takes within **±5 cents** (or escalate `kalimba`/`kalimba-ring` to a real felt-piano VST/sample if < 20% of takes pass) (`unverified`).
3. **Spectral & loudness mixing gate:** Check spectrum over `music-stele` (centroid ~380 Hz) — gently roll off energy above 4–5 kHz if bright, confirm `thud` has 300–800 Hz body on a phone speaker, balance all 10 cues by **LUFS** (not peak) with true peak ≤ −1 dBTP (`unverified`; per `README.md`).
4. **Licence audit log:** Archive plan tier screenshot/invoice, generation timestamps, prompts, and ElevenLabs request/history IDs alongside the chosen WAVs before shipping (`verified` need to document paid-tier creation date: https://elevenlabs.io/terms, https://elevenlabs.io/creative-terms).
