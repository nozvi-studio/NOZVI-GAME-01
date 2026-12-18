"""Listening demos for the 2026-12-18 piano round (soft G5 attack + batch5 takes).

A: the G5 ringing take before/after the attack limiter, alone and as four lock-ins in a row.
B: a player placing pieces: for each piece note, lift (short piano) then lock (ringing piano), four times,
   over the chapter I music at the game's level. Played once with the old set and once with the new set,
   picking takes with the game's round-robin rule (sampleSfxDriver.pickTake), gains as AUDIO_TOKENS.

Usage: python piano-variety-demo.py <old sfx dir> <old sfxFiles.ts> <music-ch1.json> <out dir>
"""
import sys, re, json, base64, math, pathlib, random
import numpy as np
from scipy.io import wavfile

ROOT = pathlib.Path(__file__).resolve().parents[3]
NEW_DIR, NEW_TS = ROOT / 'public/audio/sfx', ROOT / 'src/content/audio/sfxFiles.ts'
OLD_DIR, OLD_TS, MUSIC, OUT = map(pathlib.Path, sys.argv[1:5]); OUT.mkdir(parents=True, exist_ok=True)
SR = 22050; C5 = 523.25; SPREAD, MAXS = 3, 5
PIECE_NOTES = [0, 3, 5, 7, 10, 12]
SFX = 0.8; LIFT, SNAP = 0.28, 0.8; MUSIC_LEVEL = 0.45 * 0.316


def bank(d, ts):
    s = ts.read_text(encoding='utf-8'); out = {}
    for key in ('kalimba', 'kalimba-ring'):
        line = [l for l in s.splitlines() if l.strip().startswith(f"'{key}':")][0]
        out[key] = [(wavfile.read(d / f)[1].astype(np.float32) / 32768, float(a))
                    for f, a in re.findall(r"file: '([^']+)', anchorHz: ([\d.]+)", line)]
    return out


def pick(takes, semis, last, rng):
    target = C5 * 2 ** (semis / 12)
    d = [abs(12 * math.log2(target / a)) for _, a in takes]; best = min(d); reach = max(best, MAXS)
    cand = [i for i, x in enumerate(d) if x - best <= SPREAD + 1e-6 and x <= reach + 1e-6]
    pool = [i for i in cand if i != last] or cand
    i = pool[int(rng.random() * len(pool))]
    x, a = takes[i]
    return i, np.interp(np.arange(0, len(x) - 1, target / a), np.arange(len(x)), x)


def place(out, y, at, g):
    s = int(at * SR); n = min(len(y), len(out) - s)
    if n > 0: out[s:s + n] += y[:n] * g


def player(b, seed=3):
    rng = random.Random(seed); last = {}; t = 0.5
    out = np.zeros(int(SR * (0.5 + len(PIECE_NOTES) * 4 * 1.25 + 3)), np.float32)
    for semis in PIECE_NOTES:
        for _ in range(4):
            for key, g, dt in (('kalimba', LIFT, 0.0), ('kalimba-ring', SNAP, 0.55)):
                i, y = pick(b[key], semis, last.get(key), rng); last[key] = i
                place(out, y, t + dt, g * SFX * (10 ** ((rng.random() * 2 - 1) / 20)))
            t += 1.25
    return out


def with_music(x):
    m = json.load(open(MUSIC)); pcm = np.frombuffer(base64.b64decode(m['pcm']), np.int16).astype(np.float32) / 32767
    if m['sr'] != SR: pcm = np.interp(np.arange(0, len(pcm) - 1, m['sr'] / SR), np.arange(len(pcm)), pcm)
    bed = pcm[int(60 * SR):int(60 * SR) + len(x)] * MUSIC_LEVEL
    return np.clip(x + bed, -1, 1)


def write(name, x):
    wavfile.write(OUT / name, SR, (np.clip(x, -1, 1) * 32767).astype(np.int16)); print(name, f'{len(x) / SR:.1f}s')


old, new = bank(OLD_DIR, OLD_TS), bank(NEW_DIR, NEW_TS)
# A: G5 ringing take before/after (kalimba-ring-3 in both sets)
for tag, d in (('before', OLD_DIR), ('after', NEW_DIR)):
    y = wavfile.read(d / 'kalimba-ring-3.wav')[1].astype(np.float32) / 32768
    seq = np.zeros(int(SR * 6), np.float32)
    for k in range(4): place(seq, y, 0.3 + k * 1.3, SNAP * SFX)
    write(f'A-G5-attack-{tag}.wav', with_music(seq))
# B: variety
write('B-pieces-old-set.wav', with_music(player(old)))
write('B-pieces-new-set.wav', with_music(player(new)))
