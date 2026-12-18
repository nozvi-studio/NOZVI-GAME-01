# Nozvi — Sound effect prompt pack (v0.4, 2026-12-18)

Prompts and settings for generating Nozvi's 10 sound effects with **ElevenLabs Sound Effects** (owner holds a paid licence). Gameplay sounds come first.

**Victory (2026-12-15):** `stinger-win` becomes a short soft piano phrase composed offline from the tuned piano takes (`docs/design/audio-research/outro.py`), not a generated chord; three variants rotate. The generated chord prompt below is kept as a fallback.

**Round 4 (2026-12-15):** ringing piano, victory chord, `hollow`, `shimmer` and `bell` re-prompted in the piano family with the soft ending. Victory: 2 of 5 takes in key (C G B♭ D), the rest had B/E, so keep generating 5+ and check notes. `shimmer` came out at C7: shift it down an octave offline.

**Owner feedback (2026-12-15):** short sounds must be generated as short sound effects, not cut from longer takes; round-2 foley was "rough and harsh"; the piano harmony is good but must not sound choppy; nothing harsh. Round 3 adds "smooth, soft, rounded, not sharp" (`docs/testing/audio/elevenlabs-batch3/`).

**Changed in v0.4 (batch5, 2026-12-18, 325 credits):** prompts unchanged (round-4 "soft gentle piano" wording for short and ringing notes), only the note names: short C5 ×3, F5 ×2, G5 ×3; ringing C5 ×3, G5 ×2, C6 ×2. Every take was a single clean note (no re-strike, 0–14 ms leading silence, ±11 cents), but the note name is still not followed: short "C5" came out C4, C5 and C6, "F5" once as C5; both ringing "C6" takes came out C5 (checked on the spectrum: 523 Hz dominant, 1046 Hz 9–18 dB down) and one "G5" as G4. All kept and tuned to the note they really play; the ringing C6 region still has no take of its own (a "high C, two octaves above middle C" retry was not run: the script's worst-case estimate would have passed the 400-credit cap). Mastering adds a soft attack limiter for the piano (crest ≤ 12 dB over the take's active level): kalimba-ring-3 (G5), kalimba-7 and kalimba-9 struck 4–6 dB harder than the set. Round-robin never stretches a take more than 5 semitones unless nothing is closer.

**Foley prompts (v0.3, after two rounds):** `tick`, `thud`, `tap-soft`, `swish` use wood-on-wood wording and a shorter ending; "felt", "muted", "padded", "silk", "glass" and "warm muted highs" gave sub-bass thumps or hiss (see `docs/design/audio-research/README.md`).

**Changed in v0.3 (after the ElevenLabs pilot, 9 takes):** the ringing piano prompt gives clean single notes (drift 3–4 cents) but ElevenLabs does not follow the note name (asked E♭5 got E5, asked B♭5 got F♯5; F4 was right), so every take is measured and tuned offline; the short 1 s piano prompt gives thumpy, mixed takes, so **short piece notes are cut from the ringing takes** (same piano, guaranteed match) and only ringing notes are generated. Output is stereo WAV 48 kHz (sum to mono). Response header `character-cost` showed 10 credits per second, not 40.

**Changed from v0.1:** key is C minor, not D major (the level music `music-stele` measured C minor); piece notes are soft felt piano, not kalimba; pitched notes come from a few anchor notes tuned offline; UI and mechanic sounds are unpitched; files are balanced by loudness (LUFS), not peak; prompts follow ElevenLabs' own guidance (short, studio words, no long "no …" lists).

Sources: `docs/design/audio-research/` (README, decision record, ElevenLabs report). Facts about ElevenLabs marked *(docs)* were checked on its official docs on 2026-12-15; everything else in prompts and numbers is a starting point to audition, not a guarantee.

---

## 1. How the sound should feel

**Whole set in one line:** *a soft felt piano and small glass and wooden objects handled gently in a quiet stone observatory at night.*

- **Key:** C minor (level music). Pitched sounds use only **C, E♭, F, G, B♭** (C minor pentatonic); these cannot clash with each other or with the music.
- **Warm and dark:** the music has almost nothing above 2.5 kHz. Effects carry their body in about 500–2000 Hz, with soft highs; nothing sparkly, hissy or bright.
- **Soft starts:** no click at the start of a sound; taps start in 5–15 ms, blooms in 80–160 ms.
- **Dry:** no room reverb in the file; the game adds its own echo, and up to 12 sounds can overlap.
- **Phone speakers first:** "low" sounds need a woody body around 300–900 Hz, or they vanish on a phone.
- **Calm rewards:** success sounds resolve and fade; nothing rises, speeds up or gets louder.

## 2. ElevenLabs settings (all sounds)

| Setting | Value | Why |
| --- | --- | --- |
| Model | `eleven_text_to_sound_v3` | Better on musical and glassy sounds; v2 is removed on 1 March 2027 *(docs)* |
| Duration | always set it (see each sound) | Docs say 40 credits per second when set; the pilot's `character-cost` header showed 10 per second — check the account usage page |
| Prompt influence | 0.6 for piano, 0.45–0.55 for foley | Higher sticks closer to the prompt *(docs)*; lower gives more varied takes |
| Loop | off | One-shots |
| Output | WAV 48 kHz if the plan allows, else best MP3 | Lossless masters; the game ships compressed files made from them |
| Prompt length | ≤ 450 characters | UI limit *(docs)* |

**Shared ending for every prompt** (keeps the set consistent; there is no seed for sound effects *(docs)*):

`close-mic'd, bone-dry, quiet intimate room, warm muted highs, soft attack, isolated one-shot, clean fade to silence`

**Prompt rules**
1. One sound per prompt. Never "then", never "two taps".
2. Name the material, how it is played, the note name (`C5`, not Hz), the length, the feeling, then the shared ending.
3. At most one or two "no …" words (`single note only, no melody`); long negative lists tend to bring those sounds in.
4. Generate more takes than needed; the lead measures and picks.

## 3. The sounds

`key` = the name in code (`src/content/audio/index.ts`). Some keys keep their old names (`kalimba`, `kalimba-ring`) although the sound is now piano.

### 3.1 Piece notes — `kalimba` (short) and `kalimba-ring` (lock-in)

**When:** `kalimba` on lift, set down off-target, temporary park, and hand back (one octave lower); `kalimba-ring` when a piece locks onto its target (the game adds an echo 380 ms later). Heard the most of all sounds.
**Says:** "you touched this piece" (short) / "yes, it belongs here" (ring).
**Notes the game plays:** C5 E♭5 F5 G5 B♭5 C6; hand back C4 to C5.
**Anchor notes to generate** (each covers ±5 semitones after tuning):

| Key | Source | Duration | Takes → keep |
| --- | --- | --- | --- |
| `kalimba-ring` | ringing prompt, asked at F4, E♭5, B♭5 (whatever note comes back is measured and tuned to the nearest anchor) | 3.5 s | 6–8 per anchor → 2 |
| `kalimba` | **generated natively as a short note** (owner: cutting ringing takes sounds choppy) with the short prompt below, asked at F4, E♭5, B♭5 | 1.0 s | 4–6 per anchor → 2–3 |

Round 3 short prompt: 12 of 12 takes were clean single notes (pitch random, tuned offline). The pilot's "felt hammer" wording gave thumps.

**Prompt — short (replace `E-flat 5` with each anchor):**
`Single soft gentle piano note E-flat 5, one key pressed lightly, warm round clear tone, natural short decay about half a second, calm, single note only, smooth, soft, rounded, not sharp, close, dry, quiet room, isolated one-shot`

**Prompt — ring:**
`Single soft gentle piano note E-flat 5, one key pressed lightly and held, warm round clear tone, rings out smoothly for three seconds, calm, single note only, smooth, soft, rounded, not sharp, close, dry, quiet room, isolated one-shot`

**Reject if:** more than one note, pitch slides or wobbles (> 10 cents drift), hammer or pedal noise louder than the note, bright or metallic ring, room tail, short and ring takes sound like different pianos.

### 3.2 Victory — `stinger-win`

**When:** once, when the level is solved; the music dips under it.
**Says:** "you did it" — warm, calm, never a fanfare.
**Harmony:** open **C–G–D** (Csus2: C4 G4 D5), or Cm9 (C4 E♭4 G4 B♭4 D5) as the second choice.
**Made two ways, owner picks by ear:** (a) assembled offline from the tuned `kalimba-ring` takes (notes are certain); (b) generated:

`Soft gentle piano chord of C, G and D played together lightly, open calm C sus2 chord, warm round tone, rings out smoothly and fades over three seconds, peaceful, no melody, smooth, soft, rounded, not sharp, close, dry, quiet room, isolated one-shot`

Duration 3.5 s, influence 0.65, 8 takes → 1.
**Reject if:** any note outside C, D, E♭, G, B♭; a melody or arpeggio; gets louder after the start; bright bell tone.

### 3.3 Rotate — `tick` (also every button tap)

**When:** every rotation and every menu tap; the most frequent sound.
**Says:** "click, done" — tiny and soft.
**Unpitched.** Duration 0.5 s (the shortest the API takes; trim to 60–130 ms), influence 0.5, 10 takes → 4.

`One single small soft click of a wooden bead tapping a wooden block once, mid-pitched woody click, short and clean, one click only, close-mic'd, dry, quiet room, soft attack, isolated one-shot, clean fade to silence`

**Reject if:** sharp digital or mouse click, ringing tail, hard top end, a clear musical pitch.

### 3.4 Blocked — `thud` (also tap on a locked level)

**When:** a rotation would leave the board.
**Says:** "can't do that" — a gentle no.
**Unpitched, phone-audible body.** Duration 0.5 s (trim to 200–350 ms), influence 0.55, 10 takes → 3.

`Clear soft knock of a knuckle on a small hollow wooden box, round mid-range woody tone, single gentle knock, friendly and calm, close-mic'd, dry, quiet room, soft attack, isolated one-shot, clean fade to silence`

**Reject if:** buzzer or error feel, metallic, deep boom with no mid body (inaudible on a phone), harsh start.

### 3.5 Overlap becomes a hole — `hollow`

**When:** two pieces overlap and the shared area is cut out.
**Says:** "something opened" — airy, a little mysterious, not negative.
**Unpitched.** Duration 0.9 s, influence 0.45, 8 takes → 2.

`Soft low hollow breath blown gently across the mouth of a large clay jar, airy rounded tone that opens and fades, calm and mysterious, unpitched, smooth, soft, rounded, not sharp, close, dry, quiet room, isolated one-shot`

**Reject if:** wind or hiss, a sad "fail" feel, a clear whistle pitch.

### 3.6 Odd overlap fills back in — `shimmer`

**When:** three (or five…) overlapping layers make the area solid again.
**Says:** "it came back" — a small warm glint.
**Pitched only on C and G** (fits every chord of the music). Duration 0.9 s, influence 0.5, 8 takes → 2.

`Brief soft twinkle of two very gentle high piano notes C6 and G6 played lightly together, warm rounded tone, soft sparkle then smooth fade, calm, smooth, soft, rounded, not sharp, close, dry, quiet room, isolated one-shot`

**Reject if:** magic-wand cliché, white-noise sizzle, bright high ringing, notes other than C and G.

### 3.7 Reset — `swish`

**When:** the player resets the board.
**Says:** "cleared, start fresh" — tidy, not destructive.
**Unpitched.** Duration 0.6 s (trim to 0.35–0.55 s), influence 0.5, 8 takes → 2.

`Soft low breathy swish of a wool felt cloth sliding slowly across a wooden table, dark and gentle, smooth swell and fade, close-mic'd, dry, quiet room, soft attack, isolated one-shot, clean fade to silence`

**Reject if:** action-film whoosh, wind gust, pitch sweep, hard ending.

### 3.8 Dialog open/close — `tap-soft` (pause, settings; also menus)

**Unpitched**, softer and lower than `tick`. Duration 0.5 s (trim to 120–250 ms), influence 0.5, 8 takes → 3.

`Single soft tap of a fingertip on a small wooden tabletop, gentle mid-range tap, quiet but clearly audible, one tap only, close-mic'd, dry, quiet room, soft attack, isolated one-shot, clean fade to silence`

### 3.9 Level node on the map — `bell` (menus only, lowest priority)

Plays over the menu music (G major), so the note is **G5** (fits both tracks). Duration 1.5 s, influence 0.6, 8 takes → 2.

`Single soft gentle piano note G5, one key pressed lightly, warm round clear tone, gentle decay about one second, welcoming, single note only, smooth, soft, rounded, not sharp, close, dry, quiet room, isolated one-shot`

## 4. After generation (lead does this; owner only listens)

1. **Keep a record:** plan name and date, prompt, settings and history ID of every kept take (proof the files were made on a paid plan).
2. **Measure each take:** length, leading silence (≤ 5 ms after trim), pitch and drift for pitched keys (tune to A = 440 Hz within ±2 cents), true peak, loudness.
3. **Master:** mono, trim, short fade-in on taps, soft high roll-off to match the music, loudness balance (LUFS, true peak ≤ −1 dBTP).
4. **Listen in context:** over `music-stele` at game volume, 12 sounds in quick succession, on a phone speaker; then the owner picks.

## 5. Not in scope now

New sounds for star rating, chapter unlock, hint or endless mode (owner kept the 10 current sounds).
