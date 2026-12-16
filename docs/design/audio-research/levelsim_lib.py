"""Simulated level over music-stele with the selected ElevenLabs takes, at three music levels.
Cue volumes follow AUDIO_TOKENS (sfxVolume 0.8); victory duck is the gentler one proposed (to 0.55)."""
import json, base64, sys, pathlib, random, numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt
S, R = sys.argv[1], pathlib.Path(sys.argv[2]); sr = 44100; random.seed(7)  # same argv as the caller
music = np.frombuffer(base64.b64decode(json.load(open(f"{S}/music-stele-44k.json"))['pcm']), dtype=np.int16).astype(np.float32)/32767
def load(p):
    r, x = wavfile.read(p); x = x.astype(np.float32); x = x.mean(1) if x.ndim > 1 else x; x /= 32768
    a = max(0, np.argmax(np.abs(x) > np.abs(x).max()*0.03) - int(0.002*r)); x = x[a:]; fi = int(0.004*r); x[:fi] *= np.linspace(0, 1, fi)
    x = np.interp(np.arange(0, len(x), r/sr), np.arange(len(x)), x)
    x = sosfilt(butter(2, 5000, 'lowpass', fs=sr, output='sos'), sosfilt(butter(2, 120, 'highpass', fs=sr, output='sos'), x))
    w = int(.005*sr); act = x[np.convolve(np.abs(x), np.ones(w)/w, 'same') > np.abs(x).max()*0.05]
    return x*min(10**(-24/20)/np.sqrt(np.mean(act**2)), 0.5/np.abs(x).max())
def f0(x):
    seg = x[int(.02*sr):int(.02*sr)+int(min(.5, len(x)/sr-.03)*sr)]; sp = np.abs(np.fft.rfft(seg*np.hanning(len(seg)), 1 << 18))
    f = np.fft.rfftfreq(1 << 18, 1/sr); m = (f > 150) & (f < 2600); return f[m][np.argmax(sp[m])]
def rs(x, rate): return np.interp(np.arange(0, len(x)-1, rate), np.arange(len(x)), x)
g = lambda d, pat: [load(p) for p in sorted((R/d).glob(pat))]
shorts = [(x, f0(x)) for x in g('elevenlabs-batch3', 'kalimba_r3_*.wav')]
rings = [(x, f0(x)) for x in g('elevenlabs-pilot', 'kalimba-ring_*.wav') + [load(p) for p in sorted((R/'elevenlabs-batch4').glob('kalimba-ring_r4_*.wav')) if 'Bb5_t1' not in p.name]]
bank = {'tick': g('elevenlabs-batch3', 'tick_r3_t*.wav'), 'thud': g('elevenlabs-batch3', 'thud_r3_t*.wav'),
        'swish': [load(R/f'elevenlabs-batch3/swish_r3_t{i}.wav') for i in (1, 2, 3)],
        'hollow': [load(R/f'elevenlabs-batch4/hollow_r4_t{i}.wav') for i in (3, 4)],
        'shimmer': [rs(load(R/f'elevenlabs-batch4/shimmer_r4_t{i}.wav'), 0.5) for i in (2, 4)],   # down one octave
        'win': [load(R/f'elevenlabs-batch4/stinger-win_r4_t{i}.wav') for i in (1, 4)]}
last = {}
def take(k):
    opts = [i for i in range(len(bank[k])) if i != last.get(k)] or [0]; i = random.choice(opts); last[k] = i; return bank[k][i]
def note(b, hz):
    x, base = min(b, key=lambda t: abs(np.log2(hz/t[1]))); return rs(x, hz/base)
PN = [523.25*2**(s/12) for s in (0, 3, 5, 7, 10, 12)]
ev = []; t = 1.0
for i, hz in enumerate(PN):                                   # each piece: lift, rotate, (blocked), place, lift, lock in
    ev += [(t, note(shorts, hz), .28), (t+.8, take('tick'), .4), (t+1.5, note(shorts, hz), .55)]
    if i == 1: ev += [(t+1.1, take('thud'), .6)]
    if i == 2: ev += [(t+1.56, take('hollow'), .6)]
    if i == 4: ev += [(t+2.86, take('shimmer'), .6)]
    ev += [(t+2.3, note(shorts, hz), .28), (t+2.8, note(rings, hz), .8), (t+3.18, note(rings, hz), .24)]
    t += 4.2
    if i == 2: ev += [(t, take('swish'), .4)]; t += 1.2
win_at = t + 0.6
ev_play = list(ev)


def render(path, music_level, win=None, win_gain=.5):
    w = win if win is not None else take('win'); total = win_at + len(w)/sr + 0.5
    bed = music[int(40*sr):int(40*sr)+int(total*sr)]*0.45*music_level
    duck = np.ones(len(bed)); a = int(win_at*sr); d = int(.3*sr); h = int(len(w)/sr*sr); u = int(2.2*sr)
    duck[a:a+d] = np.linspace(1, .55, d); duck[a+d:a+d+h] = .55
    e = min(u, len(duck)-a-d-h)
    if e > 0: duck[a+d+h:a+d+h+e] = np.linspace(.55, 1, u)[:e]
    out = bed*duck
    for at, y, v in ev_play + [(win_at, w, win_gain)]:
        s = int(at*sr); out[s:s+len(y)] += (y*v*0.8)[:max(0, len(out)-s)]
    out = out/np.abs(out).max()*0.7
    wavfile.write(path, sr, (out*32767).astype(np.int16))
