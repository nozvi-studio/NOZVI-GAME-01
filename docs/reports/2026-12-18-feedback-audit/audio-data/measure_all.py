"""Comprehensive audio measurement script for Nozvi audio audit (read-only on repo)."""
import base64
import json
import math
import pathlib
import sys
import numpy as np
from scipy import signal
from scipy.io import wavfile

REPO = pathlib.Path(r"D:\Working\ASOL\NOZVI\NOZVI-GAME-01")
SFX_DIR = REPO / "public" / "audio" / "sfx"
OUT_DIR = pathlib.Path(r"C:\Users\kn260\AppData\Local\Temp\claude\s\384595781337\scratchpad\agy-audio")

NOTES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']

def db(v: float) -> float:
    return 20.0 * math.log10(max(v, 1e-12))

def k_weight_filter(x: np.ndarray, sr: int) -> np.ndarray:
    """ITU-R BS.1770-4 K-weighting: pre-filter (+4 dB high shelf ~1681 Hz) + RLB high-pass (~38 Hz)."""
    # Stage 1: High-shelf (+4 dB, f0=1681.97 Hz, Q=0.707175)
    f0 = 1681.974450955533
    G = 3.999843853973347
    Q = 0.7071752369554196
    K = math.tan(math.pi * f0 / sr)
    Vh = 10.0 ** (G / 20.0)
    Vb = Vh ** 0.4996667741545416
    a0 = 1.0 + K / Q + K * K
    b1 = np.array([(Vh + Vb * K / Q + K * K) / a0,
                   2.0 * (K * K - Vh) / a0,
                   (Vh - Vb * K / Q + K * K) / a0])
    a1 = np.array([1.0,
                   2.0 * (K * K - 1.0) / a0,
                   (1.0 - K / Q + K * K) / a0])
    y = signal.lfilter(b1, a1, x)

    # Stage 2: High-pass (f0=38.135 Hz, Q=0.500327)
    f0_hp = 38.13547087602444
    Q_hp = 0.5003270373238773
    K_hp = math.tan(math.pi * f0_hp / sr)
    a0_hp = 1.0 + K_hp / Q_hp + K_hp * K_hp
    b2 = np.array([1.0, -2.0, 1.0]) / a0_hp
    a2 = np.array([1.0,
                   2.0 * (K_hp * K_hp - 1.0) / a0_hp,
                   (1.0 - K_hp / Q_hp + K_hp * K_hp) / a0_hp])
    return signal.lfilter(b2, a2, y)

def integrated_lufs(x: np.ndarray, sr: int) -> tuple[float, float]:
    """Return (gated_integrated_LUFS_400ms, active_K_weighted_LUFS)."""
    y = k_weight_filter(x, sr)
    # Active K-weighted loudness over active envelope (> 5% of peak)
    pk = float(np.max(np.abs(x))) + 1e-12
    w = max(1, int(0.005 * sr))
    env = np.convolve(np.abs(x), np.ones(w) / w, mode='same')
    act_mask = env > pk * 0.05
    if np.any(act_mask):
        act_ms = float(np.mean(y[act_mask] ** 2))
    else:
        act_ms = float(np.mean(y ** 2))
    act_lufs = -0.691 + 10.0 * math.log10(max(act_ms, 1e-12))

    # BS.1770-4 gated 400ms blocks with 75% overlap (100ms hop)
    blk = int(0.4 * sr)
    hop = int(0.1 * sr)
    if len(y) < blk:
        # Pad with zeros to 400ms for short SFX standard 400ms momentary equivalent
        yp = np.pad(y, (0, blk - len(y)))
        ms = float(np.mean(yp ** 2))
        return (-0.691 + 10.0 * math.log10(max(ms, 1e-12))), act_lufs

    energies = []
    for i in range(0, len(y) - blk + 1, hop):
        energies.append(float(np.mean(y[i:i + blk] ** 2)))
    energies = np.array(energies)
    l_blocks = -0.691 + 10.0 * np.log10(np.maximum(energies, 1e-12))
    above_abs = energies[l_blocks > -70.0]
    if len(above_abs) == 0:
        return -99.0, act_lufs
    l_rel = -0.691 + 10.0 * math.log10(max(float(np.mean(above_abs)), 1e-12)) - 10.0
    above_rel = energies[l_blocks > l_rel]
    if len(above_rel) == 0:
        return -99.0, act_lufs
    gated = -0.691 + 10.0 * math.log10(max(float(np.mean(above_rel)), 1e-12))
    return gated, act_lufs

def measure_pitch(x: np.ndarray, sr: int) -> tuple[float | None, str | None, float | None, float]:
    """Return (f0_hz, note_name, cents_off, tonality_ratio)."""
    pk = float(np.max(np.abs(x))) + 1e-12
    a = int(np.argmax(np.abs(x) > pk * 0.05))
    seg = x[a:min(len(x), a + int(0.6 * sr))]
    if len(seg) < 256:
        return None, None, None, 0.0
    nfft = 1 << 17
    sp = np.abs(np.fft.rfft(seg * np.hanning(len(seg)), nfft))
    f = np.fft.rfftfreq(nfft, 1.0 / sr)
    m = (f >= 100) & (f <= 3000)
    sub = sp[m]
    fm = f[m]
    if len(sub) == 0 or sub.max() <= 0:
        return None, None, None, 0.0
    # Tonality: ratio of peak power to median power
    tonality = float(sub.max() / (np.median(sub) + 1e-12))
    pks, _ = signal.find_peaks(sub, height=sub.max() * 0.25, distance=100)
    if len(pks) == 0:
        return None, None, None, tonality
    f0 = float(fm[pks[np.argmax(sub[pks])]])
    for idx in sorted(pks, key=lambda i: fm[i]):
        cand = float(fm[idx])
        if abs(1200.0 * math.log2(f0 / (2.0 * cand))) < 40.0:
            f0 = cand
            break
    midi_f = 69.0 + 12.0 * math.log2(f0 / 440.0)
    midi = round(midi_f)
    cents = (midi_f - midi) * 100.0
    name = f"{NOTES[midi % 12]}{midi // 12 - 1}"
    return round(f0, 2), name, round(cents, 1), round(tonality, 1)

def analyze_wav(path: pathlib.Path) -> dict:
    sr, raw = wavfile.read(path)
    x = raw.astype(np.float64)
    if x.ndim > 1:
        x = x.mean(axis=1)
    x /= 32768.0
    pk = float(np.max(np.abs(x))) + 1e-12
    pk_db = db(pk)
    rms_all = float(np.sqrt(np.mean(x ** 2)))
    w = max(1, int(0.005 * sr))
    env = np.convolve(np.abs(x), np.ones(w) / w, mode='same')
    above = np.where(env > pk * 0.05)[0]
    if len(above) > 0:
        lead_ms = above[0] / sr * 1000.0
        aud_ms = (above[-1] - above[0]) / sr * 1000.0
        act_rms = float(np.sqrt(np.mean(x[above] ** 2)))
        seg = x[above[0]:above[-1] + 1]
    else:
        lead_ms, aud_ms, act_rms, seg = 0.0, 0.0, rms_all, x

    # Attack time: 10% -> 90% of peak on 1ms envelope
    w1 = max(1, int(0.001 * sr))
    env1 = np.convolve(np.abs(x), np.ones(w1) / w1, mode='same')
    e_pk = float(env1.max()) + 1e-12
    i10 = int(np.argmax(env1 >= e_pk * 0.10))
    i90 = int(np.argmax(env1 >= e_pk * 0.90))
    attack_ms = max(0.0, (i90 - i10) / sr * 1000.0)

    gated_lufs, act_lufs = integrated_lufs(x, sr)
    crest_db = pk_db - db(act_rms)

    # Spectrum
    nperseg = min(4096, len(seg))
    f, P = signal.welch(seg, sr, nperseg=nperseg)
    P_sum = float(P.sum()) + 1e-12
    Pn = P / P_sum
    centroid = float((f * Pn).sum())
    e_low = float(100.0 * Pn[f < 150].sum())
    e_phone = float(100.0 * Pn[(f >= 300) & (f < 2000)].sum())
    e_harsh = float(100.0 * Pn[(f >= 2000) & (f <= 5000)].sum())
    e_hi = float(100.0 * Pn[f > 5000].sum())

    f0, note, cents, tonality = measure_pitch(x, sr)
    key = path.stem.rsplit('-', 1)[0]
    return {
        "file": path.name,
        "key": key,
        "sr": sr,
        "dur_ms": round(len(x) / sr * 1000.0, 1),
        "aud_ms": round(aud_ms, 1),
        "lead_ms": round(lead_ms, 1),
        "attack_ms": round(attack_ms, 1),
        "peak_dbfs": round(pk_db, 2),
        "act_rms_dbfs": round(db(act_rms), 2),
        "gated_lufs": round(gated_lufs, 2),
        "act_lufs": round(act_lufs, 2),
        "crest_db": round(crest_db, 2),
        "centroid_hz": round(centroid, 0),
        "pct_lt150": round(e_low, 1),
        "pct_300_2k": round(e_phone, 1),
        "pct_2k_5k": round(e_harsh, 1),
        "pct_gt5k": round(e_hi, 2),
        "f0_hz": f0,
        "note": note,
        "cents": cents,
        "tonality": tonality,
    }

def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    sfx_rows = [analyze_wav(p) for p in sorted(SFX_DIR.glob("*.wav"))]
    (OUT_DIR / "sfx_metrics.json").write_text(json.dumps(sfx_rows, indent=2), encoding="utf-8")

    # Group summary by key
    by_key = {}
    for r in sfx_rows:
        by_key.setdefault(r["key"], []).append(r)

    print("KEY           | N | dur ms (min-max) | peak dBFS | actLUFS | 400msLUFS | crest dB | atk ms | cent Hz | 2-5k% | >5k%")
    for k, items in sorted(by_key.items()):
        dmin = min(i["dur_ms"] for i in items)
        dmax = max(i["dur_ms"] for i in items)
        pk = np.mean([i["peak_dbfs"] for i in items])
        al = np.mean([i["act_lufs"] for i in items])
        gl = np.mean([i["gated_lufs"] for i in items])
        cr = np.mean([i["crest_db"] for i in items])
        ak = np.mean([i["attack_ms"] for i in items])
        ce = np.mean([i["centroid_hz"] for i in items])
        h25 = np.mean([i["pct_2k_5k"] for i in items])
        h5 = np.mean([i["pct_gt5k"] for i in items])
        print(f"{k:13s} | {len(items)} | {dmin:5.0f}-{dmax:5.0f}      | {pk:9.2f} | {al:7.2f} | {gl:9.2f} | {cr:8.2f} | {ak:6.1f} | {ce:7.0f} | {h25:5.1f} | {h5:4.2f}")

    print("\nPITCHED / TONAL CHECK (tonality > 15 or pitched key):")
    for r in sfx_rows:
        if r["key"] in ("kalimba", "kalimba-ring", "bell", "hollow", "shimmer") or r["tonality"] > 15:
            print(f"{r['file']:20s} | f0={str(r['f0_hz']):>7s} Hz ({str(r['note']):>3s} {str(r['cents']):>5s}c) | tonality={r['tonality']:5.1f} | 2-5k={r['pct_2k_5k']:4.1f}% | atk={r['attack_ms']:4.1f}ms | actLUFS={r['act_lufs']:6.2f}")

if __name__ == "__main__":
    main()
