"""Measure unpitched foley takes: audible length, leading silence, peak, hits, brightness, phone-speaker body.
Usage: python scripts/audio/measure-foley.py <dir> [glob]"""
import sys, pathlib, numpy as np
from scipy.io import wavfile
from scipy import signal
print('file | audible ms | lead ms | peak dBFS | hits | centroid Hz | 300-2000Hz % | >5k %')
for p in sorted(pathlib.Path(sys.argv[1]).glob(sys.argv[2] if len(sys.argv) > 2 else '*.wav')):
    sr, x = wavfile.read(p); x = (x.astype(np.float32).mean(1) if x.ndim > 1 else x.astype(np.float32)) / 32768
    pk = np.abs(x).max(); w = int(.005*sr); env = np.convolve(np.abs(x), np.ones(w)/w, 'same')
    above = np.where(env > pk*0.03)[0]; lead = above[0]/sr*1000; aud = (above[-1]-above[0])/sr*1000
    e = env[::48]; d = np.diff(e); hits, _ = signal.find_peaks(d, height=d.max()*0.3, distance=int(0.06*sr/48))
    seg = x[above[0]:above[-1]+1]; f, P = signal.welch(seg, sr, nperseg=min(4096, len(seg))); P /= P.sum()
    print(f"{p.name:20s} | {aud:5.0f} | {lead:4.0f} | {20*np.log10(pk):5.1f} | {len(hits)} | {(f*P).sum():5.0f} | {100*P[(f>=300)&(f<2000)].sum():4.0f} | {100*P[f>5000].sum():4.1f}")
