"""Soften and level generated takes so they can be judged (and later shipped) the same way.

Usage: python scripts/audio/master-takes.py <in_dir> <out_dir> [glob]

Per take: mono, trim leading silence (keep 2 ms), 4 ms fade-in (no click), high-pass 120 Hz (rumble
that phones cannot play), low-pass 5 kHz (removes the harsh top), short fade-out at the end, then
level by the loudness of the sounding part (RMS -24 dBFS) with the peak kept under -6 dBFS.
Prints, per take: length, attack (10-90% rise), share of energy in 2-5 kHz (where harshness lives)
before and after, and the gain applied.
"""
import pathlib
import sys

import numpy as np
from scipy import signal
from scipy.io import wavfile

TARGET_RMS_DB = -24.0
PEAK_CEIL_DB = -6.0


def load(p: pathlib.Path):
    sr, x = wavfile.read(p)
    x = x.astype(np.float32)
    if x.ndim > 1:
        x = x.mean(1)
    if np.abs(x).max() > 1.5:
        x /= 32768
    return sr, x


def harsh_share(x, sr):
    f, P = signal.welch(x, sr, nperseg=min(4096, len(x)))
    return 100 * P[(f >= 2000) & (f < 5000)].sum() / P.sum()


def attack_ms(x, sr):
    w = max(1, int(0.002 * sr)); env = np.convolve(np.abs(x), np.ones(w) / w, 'same')
    pk = env.argmax(); a = np.argmax(env[:pk + 1] >= 0.1 * env[pk]); b = np.argmax(env[:pk + 1] >= 0.9 * env[pk])
    return (b - a) / sr * 1000


def master(x, sr):
    pk = np.abs(x).max()
    start = max(0, np.argmax(np.abs(x) > pk * 0.03) - int(0.002 * sr)); x = x[start:]
    sos_hp = signal.butter(2, 120, 'highpass', fs=sr, output='sos')
    sos_lp = signal.butter(2, 5000, 'lowpass', fs=sr, output='sos')
    x = signal.sosfilt(sos_lp, signal.sosfilt(sos_hp, x))
    fi = int(0.004 * sr); x[:fi] *= np.linspace(0, 1, fi)
    w = int(0.005 * sr); env = np.convolve(np.abs(x), np.ones(w) / w, 'same')
    end = np.where(env > np.abs(x).max() * 0.01)[0][-1] + int(0.02 * sr); x = x[:min(len(x), end)]
    fo = min(len(x) // 4, int(0.03 * sr)); x[-fo:] *= np.linspace(1, 0, fo)
    act = x[np.convolve(np.abs(x), np.ones(w) / w, 'same') > np.abs(x).max() * 0.05]
    gain = 10 ** (TARGET_RMS_DB / 20) / max(np.sqrt(np.mean(act ** 2)), 1e-9)
    gain = min(gain, 10 ** (PEAK_CEIL_DB / 20) / np.abs(x).max())
    return x * gain, 20 * np.log10(gain)


def main():
    src, dst = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2]); dst.mkdir(parents=True, exist_ok=True)
    print('file | ms | attack ms | 2-5k % before -> after | gain dB')
    for p in sorted(src.glob(sys.argv[3] if len(sys.argv) > 3 else '*.wav')):
        sr, x = load(p)
        before = harsh_share(x, sr); att = attack_ms(x, sr)
        y, g = master(x, sr)
        wavfile.write(dst / p.name, sr, (y * 32767).astype(np.int16))
        print(f"{p.name:24s} | {len(y) / sr * 1000:5.0f} | {att:5.1f} | {before:4.1f} -> {harsh_share(y, sr):4.1f} | {g:+5.1f}")


if __name__ == '__main__':
    main()
