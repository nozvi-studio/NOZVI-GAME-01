"""Victory outro v2 (2026-12-18): faster phrases that rise to a peak and hold a suspension before resolving.

Owner on v1 (AUDIO_TOKENS.victoryOutros): too slow; flat and sleepy because the notes only go down; no
"pull" (níu kéo, day dứt). v2: notes ~330-400 ms apart (v1: 620-820), the contour climbs to a held peak,
and each variant delays its resolution (appoggiatura / sus4 -> 3 / bVI -> i / leading tone -> tonic).

Rendered exactly as the game plays it: the shipped ringing-piano takes (public/audio/sfx/kalimba-ring-*.wav),
nearest take within 3 semitones (as sampleSfxDriver), resampled to the exact pitch; gains = cue gain x
AUDIO_TOKENS.cues.victory (0.75) x sfxVolume (0.8). In-context files add the chapter I music at the game
level (musicVolume 0.45 x trackLevel 0.316) ducked to 0.55 over 300 ms when the outro starts.

Usage: python outro2.py <music-ch1.json from the audio audit (22.05 kHz int16 base64)> <out dir>
"""
import sys, json, base64, pathlib, numpy as np
from scipy.io import wavfile

ROOT = pathlib.Path(__file__).resolve().parents[3]
SFX = ROOT / 'public' / 'audio' / 'sfx'
C5 = 523.25
# kalimba-ring takes and the note each is tuned to (src/content/audio/sfxFiles.ts)
ANCHORS = [349.23, 698.46, 783.99, 698.46, 349.23, 698.46, 349.23, 466.16]

def load(p):
    sr, x = wavfile.read(p)
    x = x.astype(np.float32) / (32768.0 if x.dtype == np.int16 else 1.0)
    return sr, (x.mean(axis=1) if x.ndim > 1 else x)

TAKES = [load(SFX / f'kalimba-ring-{i + 1}.wav') for i in range(len(ANCHORS))]
SR = TAKES[0][0]
last = [None]

def note(semis):
    hz = C5 * 2 ** (semis / 12)
    d = [abs(12 * np.log2(hz / a)) for a in ANCHORS]
    best = min(d)
    pool = [i for i, x in enumerate(d) if x <= best + 3 + 1e-6 and i != last[0]] or [d.index(best)]
    i = pool[np.random.randint(len(pool))]; last[0] = i
    rate = hz / ANCHORS[i]
    x = TAKES[i][1]
    return np.interp(np.arange(0, len(x) - 1, rate), np.arange(len(x)), x)

VARIANTS = {
    # v1, as shipped (for A/B)
    'v1-A-descending': [(7, 0, 1), (5, 620, .9), (3, 1240, .83), (2, 1860, .76), (-12, 2640, .4), (-5, 2690, .33), (-2, 2740, .29), (2, 2790, .26)],
    'v1-B-arch':       [(0, 0, .95), (3, 620, .88), (7, 1240, .81), (5, 1960, .71), (-12, 2740, .4), (-5, 2790, .33), (-2, 2840, .29), (2, 2890, .26)],
    # v2 proposals
    'v2-1-sigh':     [(-5, 0, .72), (0, 380, .8), (3, 760, .88), (8, 1140, 1.0), (7, 1720, .8),        # Ab5 held, sighs to G5
                      (-12, 2100, .42), (-5, 2150, .34), (5, 2200, .32), (3, 2780, .34)],             # C-G-F (sus4) ... then Eb
    'v2-2-question': [(0, 0, .72), (3, 340, .8), (7, 680, .86), (10, 1020, .92), (12, 1360, 1.0), (10, 1900, .78),
                      (-4, 2250, .4), (0, 2300, .33), (3, 2350, .3),                                   # Ab major: warm, open
                      (-12, 2950, .38), (-5, 3000, .32), (3, 3050, .28)],                              # ... home to C minor
    'v2-3-pull':     [(3, 0, .75), (5, 330, .8), (7, 660, .88), (3, 990, .84), (2, 1320, .95), (-1, 1780, .86),  # D held, B leads
                      (0, 2300, .62), (-12, 2330, .34), (-5, 2380, .28), (3, 2430, .24)],
}

def outro(events):
    np.random.seed(7); last[0] = None
    end = max(t for _, t, _ in events) / 1000 + 3.2
    out = np.zeros(int(end * SR), np.float32)
    for semis, at, g in events:
        y = note(semis) * g * 0.75 * 0.8
        s = int(at / 1000 * SR); out[s:s + len(y)] += y[:len(out) - s]
    f = int(0.8 * SR); out[-f:] *= np.linspace(1, 0, f) ** 2
    return out

def main():
    music_json, out_dir = sys.argv[1], pathlib.Path(sys.argv[2]); out_dir.mkdir(parents=True, exist_ok=True)
    m = json.load(open(music_json))
    music = np.frombuffer(base64.b64decode(m['pcm']), np.int16).astype(np.float32) / 32767
    msr = m['sr']
    music = np.interp(np.arange(0, len(music) - 1, msr / SR), np.arange(len(music)), music) if msr != SR else music
    pre = 3.0
    for name, ev in VARIANTS.items():
        y = outro(ev)
        wavfile.write(out_dir / f'outro-{name}.wav', SR, (y / max(1e-9, np.abs(y).max()) * 0.5 * 32767).astype(np.int16))
        n = int(pre * SR) + len(y)
        bed = music[int(60 * SR):int(60 * SR) + n].copy() * 0.45 * 0.316
        duck = np.ones(n, np.float32); s = int(pre * SR); r = int(0.3 * SR)
        duck[s:s + r] = np.linspace(1, 0.55, r); duck[s + r:] = 0.55
        mix = bed * duck; mix[s:s + len(y)] += y
        wavfile.write(out_dir / f'ingame-{name}.wav', SR, (np.clip(mix, -1, 1) * 32767).astype(np.int16))
        print(f'{name}: {len(y) / SR:.1f}s, peak {20 * np.log10(np.abs(mix).max()):.1f} dBFS in context')

main()
