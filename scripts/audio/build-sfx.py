"""Build the shipped sound-effect files from the selected ElevenLabs takes.

Usage: python scripts/audio/build-sfx.py

For every selected take: mono, trim, soften (high-pass, 5 kHz low-pass, fade-in), level by loudness;
pitched takes are measured and tuned to the nearest C minor pentatonic note (C Eb F G Bb), which
becomes their anchor. Output: public/audio/sfx/<key>-<n>.wav (mono, 22.05 kHz, 16-bit: everything
above 5 kHz is filtered out anyway) and src/content/audio/sfxFiles.ts (the manifest the game loads).
Sources and their prompts/settings: docs/testing/audio/elevenlabs-*/manifest.json (ElevenLabs Sound
Effects, generated on a paid plan, 2026-12-15).
"""
import pathlib

import numpy as np
from scipy import signal
from scipy.io import wavfile
from scipy.signal import find_peaks
from scipy.ndimage import maximum_filter1d

ROOT = pathlib.Path(__file__).resolve().parents[2]
SRC = ROOT / 'docs/testing/audio'
OUT = ROOT / 'public/audio/sfx'
MANIFEST = ROOT / 'src/content/audio/sfxFiles.ts'
SR = 22050
PENTA = {0, 3, 5, 7, 10}  # pitch classes from C
C5 = 523.25

# key: (takes, pitched, root Hz for cue rate 1, pitch jitter in cents, high-pass Hz, max length s, octave shift)
SELECTION = {
    # F4_t4, Eb5_t3, Bb5_t2 came out at F6, above any note the game asks for: left out.
    # batch5 (2026-12-18): more takes so a piece's note is not one fixed sound; prompts for C5/F5/G5 also came
    # out as C4, C6 and C5, all kept (each is tuned to the note it really plays).
    'kalimba': ([f'elevenlabs-batch3/kalimba_r3_{n}.wav' for n in ('F4_t1', 'F4_t2', 'F4_t3', 'Eb5_t1', 'Eb5_t2', 'Eb5_t4', 'Bb5_t1', 'Bb5_t3', 'Bb5_t4')]
                + [f'elevenlabs-batch5/kalimba_r5_{n}.wav' for n in ('C5_t1', 'C5_t2', 'C5_t3', 'F5_t1', 'F5_t2', 'G5_t1', 'G5_t2', 'G5_t3')], True, C5, 0, 120, 1.0, 0),
    'kalimba-ring': (['elevenlabs-pilot/kalimba-ring_F4_t1.wav', 'elevenlabs-pilot/kalimba-ring_Eb5_t1.wav', 'elevenlabs-pilot/kalimba-ring_Bb5_t1.wav']
                     + [f'elevenlabs-batch4/kalimba-ring_r4_{n}.wav' for n in ('F4_t1', 'F4_t2', 'Eb5_t1', 'Eb5_t2', 'Bb5_t2')]
                     # batch5: the C6 prompts came out at C5; C5_t2 left out (rings 1.8 s, the others ~2.5 s)
                     + [f'elevenlabs-batch5/kalimba-ring_r5_{n}.wav' for n in ('C5_t1', 'C5_t3', 'C6_t1', 'C6_t2', 'G5_t1', 'G5_t2')], True, C5, 0, 120, 2.6, 0),
    'bell': ([f'elevenlabs-batch4/bell_r4_t{t}.wav' for t in (1, 2, 4)], True, 783.99, 0, 120, 1.2, 0),
    'shimmer': ([f'elevenlabs-batch4/shimmer_r4_t{t}.wav' for t in (2, 4)], False, None, 0, 120, 1.8, -12),
    'tick': ([f'elevenlabs-batch3/tick_r3_t{t}.wav' for t in (1, 2, 3, 4)], False, None, 40, 120, 0.3, 0),
    'thud': ([f'elevenlabs-batch3/thud_r3_t{t}.wav' for t in (1, 2, 3, 4)], False, None, 40, 160, 0.4, 0),
    'tap-soft': ([f'elevenlabs-batch3/tap-soft_r3_t{t}.wav' for t in (1, 2, 3, 4)], False, None, 40, 160, 0.3, 0),
    'swish': ([f'elevenlabs-batch3/swish_r3_t{t}.wav' for t in (1, 2, 3)], False, None, 40, 120, 0.7, 0),
    'hollow': ([f'elevenlabs-batch4/hollow_r4_t{t}.wav' for t in (3, 4)], False, None, 30, 120, 1.0, 0),
}


def load(path):
    sr, x = wavfile.read(path)
    x = x.astype(np.float64)
    x = x.mean(1) if x.ndim > 1 else x
    return sr, x / 32768


def resample(x, sr_in, sr_out, pitch_ratio=1.0):
    """Resample so the result plays at sr_out with its pitch multiplied by pitch_ratio."""
    step = sr_in / sr_out * pitch_ratio
    return np.interp(np.arange(0, len(x) - 1, step), np.arange(len(x)), x)


def fundamental(x, sr):
    a = np.argmax(np.abs(x) > np.abs(x).max() * 0.05)
    seg = x[a + int(.02 * sr): a + int(.02 * sr) + int(min(.6, len(x) / sr - .05) * sr)]
    sp = np.abs(np.fft.rfft(seg * np.hanning(len(seg)), 1 << 18)); f = np.fft.rfftfreq(1 << 18, 1 / sr)
    m = (f > 120) & (f < 2800)
    pk, _ = find_peaks(sp[m], height=sp[m].max() * 0.25, distance=200)
    f0 = f[m][pk[np.argmax(sp[m][pk])]]
    # prefer a real sub-octave if the strongest peak is the 2nd harmonic
    for cand in sorted(f[m][pk]):
        if abs(1200 * np.log2(f0 / (2 * cand))) < 40:
            return cand
    return f0


def nearest_penta(hz):
    midi = 69 + 12 * np.log2(hz / 440)
    best = min((m for m in range(int(midi) - 3, int(midi) + 4) if (m - 60) % 12 in PENTA), key=lambda m: abs(m - midi))
    return 440 * 2 ** ((best - 69) / 12), best


def master(x, sr, hp, max_s, pitched=False):
    pk = np.abs(x).max()
    x = x[max(0, np.argmax(np.abs(x) > pk * 0.03) - int(0.002 * sr)):]
    x = signal.sosfilt(signal.butter(2, 5000, 'lowpass', fs=sr, output='sos'),
                       signal.sosfilt(signal.butter(2, hp, 'highpass', fs=sr, output='sos'), x))
    fi = int(0.004 * sr); x[:fi] *= np.linspace(0, 1, fi)
    w = int(0.005 * sr); env = np.convolve(np.abs(x), np.ones(w) / w, 'same')
    end = min(len(x), np.where(env > np.abs(x).max() * 0.01)[0][-1] + int(0.02 * sr), int(max_s * sr))
    x = x[:end]; fo = min(len(x) // 3, int(0.35 * sr) if max_s > 1.5 else int(0.03 * sr)); x[-fo:] *= np.linspace(1, 0, fo) ** 2
    act = x[np.convolve(np.abs(x), np.ones(w) / w, 'same') > np.abs(x).max() * 0.05]
    gain = min(10 ** (-24 / 20) / np.sqrt(np.mean(act ** 2)), 10 ** (-6 / 20) / np.abs(x).max())
    x = x * gain
    if pitched:  # the piano only: a foley transient is what makes it crisp
        for _ in range(4):  # limit, then bring the level back, until both hold
            x = soften_attack(x, sr)
            act = x[np.convolve(np.abs(x), np.ones(w) / w, 'same') > np.abs(x).max() * 0.05]
            x = x * min(10 ** (-24 / 20) / np.sqrt(np.mean(act ** 2)), 10 ** (-6 / 20) / np.abs(x).max())
        x = soften_attack(x, sr)
    return x


MAX_CREST_DB = 12.0


def soften_attack(x, sr):
    """Smooth peak limiter: a strike that rises more than MAX_CREST_DB above the take's active level is
    pulled down to it (2026-12-18: kalimba-ring-3, kalimba-7 and kalimba-9 struck 4-6 dB harder than the
    rest of the set and could sound harsh). Takes already under the limit come out unchanged."""
    w = int(0.005 * sr); env = np.convolve(np.abs(x), np.ones(w) / w, 'same')
    act = x[env > np.abs(x).max() * 0.05]
    limit = np.sqrt(np.mean(act ** 2)) * 10 ** (MAX_CREST_DB / 20)
    if np.abs(x).max() <= limit:
        return x
    peak = maximum_filter1d(np.abs(x), size=int(0.003 * sr) | 1)
    g = np.minimum(1.0, limit / np.maximum(peak, 1e-12))
    k = int(0.004 * sr); g = np.convolve(g, np.ones(k) / k, 'same')  # no clicks from the gain change
    g = np.minimum(g, limit / np.maximum(peak, 1e-12))
    return x * np.minimum(1.0, g)


NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for old in OUT.glob('*.wav'):
        old.unlink()
    lines = []; total = 0.0
    for key, (takes, pitched, root, jitter, hp, max_s, octave) in SELECTION.items():
        entries = []
        for i, rel in enumerate(takes, 1):
            sr, x = load(SRC / rel)
            ratio = 2 ** (octave / 12); anchor = None
            if pitched:
                f0 = fundamental(x, sr); anchor, midi = nearest_penta(f0); ratio *= anchor / f0
                print(f'{key}-{i}: {rel} measured {f0:.1f} Hz -> {NAMES[midi % 12]}{midi // 12 - 1} ({1200 * np.log2(ratio):+.0f} cents)')
            y = master(resample(x, sr, SR, ratio), SR, hp, max_s, pitched)
            name = f'{key}-{i}.wav'
            wavfile.write(OUT / name, SR, (y * 32767).astype(np.int16)); total += len(y) / SR
            entries.append(f"{{ file: '{name}'" + (f', anchorHz: {anchor:.2f}' if anchor else '') + ' }')
        root_s = f'rootHz: {root}, ' if root else ''
        lines.append(f"  '{key}': {{ {root_s}jitterCents: {jitter}, takes: [{', '.join(entries)}] }},")
    MANIFEST.write_text(
        "/**\n * Sound-effect files (public/audio/sfx/), generated by scripts/audio/build-sfx.py: do not edit by hand.\n"
        " * Source: ElevenLabs Sound Effects takes made on a paid plan on 2026-12-15 (prompts and settings in\n"
        " * docs/testing/audio/elevenlabs-<round>/manifest.json); pitched takes are tuned to C minor pentatonic anchors.\n"
        " * Keys missing here fall back to the synth patches (src/content/audio/sources/).\n */\n"
        "import type { SampleKeySpec } from '../../engine/core/audio/sampleSfxDriver.ts';\n"
        "import type { SfxKey } from './index.ts';\n\n"
        "export const SFX_FILES_DIR = 'audio/sfx/';\n\n"
        "export const SFX_FILES: Partial<Record<SfxKey, SampleKeySpec>> = {\n" + '\n'.join(lines) + "\n};\n",
        encoding='utf-8')
    size = sum(p.stat().st_size for p in OUT.glob('*.wav'))
    print(f'{sum(len(v[0]) for v in SELECTION.values())} files, {total:.1f} s, {size / 1024:.0f} KB')


if __name__ == '__main__':
    main()
