"""Measure decoded music tracks (music-sky, music-ch1, music-stele) with exact BS.1770 LUFS, spectrum, key, and effective mix levels."""
import base64, json, math, pathlib
import numpy as np
from scipy import signal
from measure_all import integrated_lufs, db

OUT = pathlib.Path(r"C:\Users\kn260\AppData\Local\Temp\claude\s\384595781337\scratchpad\agy-audio")
NOTES = ['C','C#','D','Eb','E','F','F#','G','Ab','A','Bb','B']
MAJ = np.array([6.35,2.23,3.48,2.33,4.38,4.09,2.52,5.19,2.39,3.66,2.29,2.88])
MNR = np.array([6.33,2.68,3.52,5.38,2.60,3.53,2.54,4.75,3.98,2.69,3.34,3.17])

TRACK_LEVELS = {'music-sky': 1.0, 'music-ch1': 0.316, 'music-stele': 0.316}
MUSIC_VOL = 0.45
DUCK = 0.55

results = []
for name in ['music-sky', 'music-ch1', 'music-stele']:
    j = json.load(open(OUT / f"{name}.json"))
    sr = j['sr']
    x = np.frombuffer(base64.b64decode(j['pcm']), dtype=np.int16).astype(np.float64) / 32767.0
    lufs, act_lufs = integrated_lufs(x, sr)
    rms = float(np.sqrt(np.mean(x ** 2)))
    pk_db = db(j['peak'])
    crest = pk_db - db(rms)

    f, P = signal.welch(x, sr, nperseg=8192)
    Pn = P / P.sum()
    cent = float((f * Pn).sum())
    lt150 = float(100 * Pn[f < 150].sum())
    b300_2k = float(100 * Pn[(f >= 300) & (f < 2000)].sum())
    b2_5k = float(100 * Pn[(f >= 2000) & (f <= 5000)].sum())
    gt5k = float(100 * Pn[f > 5000].sum())

    # Key detection
    f2, _, Z = signal.stft(x, sr, nperseg=8192, noverlap=4096)
    M = np.abs(Z)
    ch = np.zeros(12)
    m = (f2 > 60) & (f2 < 2000)
    pc = np.round(69 + 12 * np.log2(f2[m] / 440.0)).astype(int) % 12
    for k in range(12):
        ch[k] = (M[m][pc == k] ** 2).sum()
    ch /= ch.sum()
    sc = []
    for k in range(12):
        sc.append((float(np.corrcoef(np.roll(MAJ, k), ch)[0, 1]), NOTES[k] + ' major'))
        sc.append((float(np.corrcoef(np.roll(MNR, k), ch)[0, 1]), NOTES[k] + ' minor'))
    sc.sort(reverse=True)

    gain = MUSIC_VOL * TRACK_LEVELS[name]
    gdb = db(gain)
    duck_gdb = db(gain * DUCK)
    row = {
        'track': name,
        'dur_s': round(j['duration'], 1),
        'file_lufs': round(lufs, 2),
        'file_rms_dbfs': round(db(rms), 2),
        'file_peak_dbfs': round(pk_db, 2),
        'crest_db': round(crest, 2),
        'centroid_hz': round(cent, 0),
        'pct_lt150': round(lt150, 1),
        'pct_300_2k': round(b300_2k, 1),
        'pct_2k_5k': round(b2_5k, 2),
        'pct_gt5k': round(gt5k, 2),
        'top_keys': [(k, round(v, 3)) for v, k in sc[:3]],
        'eff_gain': round(gain, 4),
        'eff_gain_db': round(gdb, 2),
        'eff_lufs': round(lufs + gdb, 2),
        'eff_peak_dbfs': round(pk_db + gdb, 2),
        'ducked_lufs': round(lufs + duck_gdb, 2),
    }
    results.append(row)

(OUT / "music_metrics.json").write_text(json.dumps(results, indent=2), encoding="utf-8")
print("TRACK       | dur s | fileLUFS | filePk | crest | <150% | 300-2k% | 2-5k% | effGain | effLUFS | duckLUFS | topKey")
for r in results:
    print(f"{r['track']:11s} | {r['dur_s']:5.1f} | {r['file_lufs']:8.2f} | {r['file_peak_dbfs']:6.2f} | {r['crest_db']:5.2f} | {r['pct_lt150']:5.1f} | {r['pct_300_2k']:7.1f} | {r['pct_2k_5k']:5.2f} | {r['eff_gain_db']:7.2f} | {r['eff_lufs']:7.2f} | {r['ducked_lufs']:8.2f} | {r['top_keys'][0]}")
