"""Measure generated takes: channels, length, leading silence, peak, pitch (f0) and drift, extra onsets, brightness.
Usage: python scripts/audio/measure-takes.py <dir> [name=expected_hz ...]"""
import sys, pathlib, numpy as np
from scipy.io import wavfile
from scipy import signal
NOTE = {'F4': 349.23, 'Eb5': 622.25, 'Bb5': 932.33, 'C5': 523.25, 'G5': 783.99, 'G4': 392.0}
def f0_track(x, sr, lo, hi):
    hop = int(0.02*sr); win = int(0.08*sr); out = []
    for i in range(0, len(x)-win, hop):
        fr = x[i:i+win]*np.hanning(win)
        if np.sqrt(np.mean(fr**2)) < 1e-3: out.append(np.nan); continue
        sp = np.abs(np.fft.rfft(fr, 16*win)); f = np.fft.rfftfreq(16*win, 1/sr)
        # harmonic product spectrum for robust f0
        hps = sp.copy()
        for h in (2, 3):
            d = sp[::h]; hps[:len(d)] *= d
        m = (f > lo) & (f < hi); out.append(f[m][np.argmax(hps[m])])
    return np.array(out)
rows = []
for p in sorted(pathlib.Path(sys.argv[1]).glob('*.wav')):
    sr, x = wavfile.read(p); ch = 1 if x.ndim == 1 else x.shape[1]
    x = x.astype(np.float32); x /= 32768 if np.abs(x).max() > 1.5 else 1
    if ch > 1: x = x.mean(1)
    peak = np.abs(x).max(); lead = np.argmax(np.abs(x) > peak*0.05)/sr*1000
    env = np.abs(signal.hilbert(x)); tail = np.where(env > peak*0.01)[0]; audible = tail[-1]/sr if len(tail) else 0
    tag = next((k for k in NOTE if f'_{k}_' in p.name), None); exp = NOTE.get(tag)
    f0 = f0_track(x, sr, exp*0.7, exp*1.4) if exp else np.array([np.nan])
    v = f0[~np.isnan(f0)]; v = v[: max(3, int(len(v)*0.7))]  # body of the note
    med = np.median(v) if len(v) else np.nan
    cents = 1200*np.log2(med/exp) if exp else np.nan
    drift = (1200*np.log2(np.percentile(v,90)/np.percentile(v,10))) if len(v) > 3 else np.nan
    # extra notes: count onsets in envelope
    e = signal.savgol_filter(env, 2001 if len(env) > 2001 else 51, 2); de = np.diff(e[::240])
    pk, _ = signal.find_peaks(de, height=de.max()*0.35, distance=20)
    f, P = signal.welch(x, sr, nperseg=4096); P /= P.sum()
    rows.append((p.name, ch, sr, round(len(x)/sr, 2), round(audible, 2), round(lead, 1), round(20*np.log10(peak), 1),
                 tag, round(med, 1) if exp else '-', round(cents) if exp else '-', round(drift) if exp else '-',
                 len(pk), round((f*P).sum()), round(100*P[f > 5000].sum(), 2)))
print('file | ch | sr | len s | audible s | lead ms | peak dBFS | note | f0 Hz | off cents | drift cents | onsets | centroid Hz | % >5k')
for r in rows: print(' | '.join(map(str, r)))
