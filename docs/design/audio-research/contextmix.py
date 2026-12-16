"""Owner listening demos over music-stele at game levels.
D: native short piano takes (lift/place) + ringing takes (lock-in), tuned to C minor pentatonic.
E: mastered foley takes (tick, thud, tap-soft, swish), each take in turn."""
import json, base64, sys, pathlib, numpy as np
from scipy.io import wavfile
from scipy.signal import find_peaks, butter, sosfilt
S, R = sys.argv[1], pathlib.Path(sys.argv[2]); sr = 44100
music = np.frombuffer(base64.b64decode(json.load(open(f"{S}/music-stele-44k.json"))['pcm']), dtype=np.int16).astype(np.float32)/32767
def load(p):
    r, x = wavfile.read(p); x = x.astype(np.float32); x = x.mean(1) if x.ndim > 1 else x; x /= 32768
    a = max(0, np.argmax(np.abs(x) > np.abs(x).max()*0.03) - int(0.002*r)); x = x[a:]
    fi = int(0.004*r); x[:fi] *= np.linspace(0, 1, fi)
    return np.interp(np.arange(0, len(x), r/sr), np.arange(len(x)), x)
def f0(x):
    seg = x[int(.01*sr):int(.01*sr)+int(min(.35, len(x)/sr-.02)*sr)]
    sp = np.abs(np.fft.rfft(seg*np.hanning(len(seg)), 1 << 18)); f = np.fft.rfftfreq(1 << 18, 1/sr); m = (f > 150) & (f < 2500)
    return f[m][np.argmax(sp[m])]
def level(x, rms_db=-24):  # same loudness rule as master-takes.py
    w = int(.005*sr); act = x[np.convolve(np.abs(x), np.ones(w)/w, 'same') > np.abs(x).max()*0.05]
    g = min(10**(rms_db/20)/np.sqrt(np.mean(act**2)), 0.5/np.abs(x).max()); return x*g
def soften(x):
    return sosfilt(butter(2, 5000, 'lowpass', fs=sr, output='sos'), sosfilt(butter(2, 120, 'highpass', fs=sr, output='sos'), x))
def tuned(x, base, hz): return np.interp(np.arange(0, len(x)-1, hz/base), np.arange(len(x)), x)
def place(out, y, at): a = int(at*sr); out[a:a+len(y)] += y[:max(0, len(out)-a)]
bed = lambda secs: music[int(40*sr):int(40*sr)+int(secs*sr)]*0.45*0.5
# D: piano
shorts = [(level(soften(x)), f0(x)) for x in (load(p) for p in sorted((R/'elevenlabs-batch3').glob('kalimba_r3_*.wav')))]
rings = [(level(soften(load(R/f'elevenlabs-pilot/{n}.wav'))), hz) for n, hz in [('kalimba-ring_F4_t1', 349.23), ('kalimba-ring_Eb5_t1', 659.26), ('kalimba-ring_Bb5_t1', 739.99)]]
rings = [(x, f0(x)) for x, _ in rings]
def nearest(bank, hz): x, b = min(bank, key=lambda t: abs(np.log2(hz/t[1]))); return tuned(x, b, hz)
out = bed(24); t = 1.0
for s in [0, 3, 5, 7, 10, 12]:
    hz = 523.25*2**(s/12)
    for y, vol, dt in [(nearest(shorts, hz), 0.28, 0), (nearest(shorts, hz), 0.55, 1.0), (nearest(rings, hz), 0.8, 2.2), (nearest(rings, hz), 0.24, 2.58)]:
        place(out, y*vol*0.8, t+dt)
    t += 3.3
wavfile.write(R/'ab-D-elevenlabs-piano-native-short.wav', sr, (out*2.2*32767).clip(-32767, 32767).astype(np.int16))
# E: foley
vol = {'tick': 0.4, 'thud': 0.6, 'tap-soft': 0.35, 'swish': 0.4}
out = bed(4*4*1.2+4*1.0+2); t = 1.0; order = []
for k, v in vol.items():
    for p in sorted((R/'elevenlabs-batch3/mastered').glob(f'{k}_r3_t*.wav')):
        place(out, load(p)*v*0.8, t); t += 1.2; order.append(p.stem)
    t += 1.0
wavfile.write(R/'ab-E-elevenlabs-foley-in-context.wav', sr, (out*2.2*32767).clip(-32767, 32767).astype(np.int16))
print('E order:', ' -> '.join(order))
