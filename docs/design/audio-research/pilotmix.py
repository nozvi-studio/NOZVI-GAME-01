"""Owner listening demo C: ElevenLabs felt-piano ring takes, tuned offline to C minor pentatonic, same move sequence as abmix.py."""
import json, base64, sys, numpy as np
from scipy.io import wavfile
S, R = sys.argv[1], sys.argv[2]; sr = 44100
music = np.frombuffer(base64.b64decode(json.load(open(f"{S}/music-stele-44k.json"))['pcm']), dtype=np.int16).astype(np.float32)/32767
def take(name, measured_hz):
    r, x = wavfile.read(f"{R}/elevenlabs-pilot/{name}.wav"); x = x.astype(np.float32).mean(1)/32768
    a = np.argmax(np.abs(x) > np.abs(x).max()*0.05); x = x[max(0, a-int(0.002*r)):]          # trim lead silence
    x = np.interp(np.arange(0, len(x), r/sr), np.arange(len(x)), x)                            # to 44.1 kHz
    return x/np.abs(x).max()*0.4, measured_hz                                                   # same peak as the synth kalimba
takes = {'F4': take('kalimba-ring_F4_t1', 349.23*2**(2/1200)), 'E5': take('kalimba-ring_Eb5_t1', 659.26*2**(2/1200)), 'F#5': take('kalimba-ring_Bb5_t1', 739.99*2**(1/1200))}
def note(hz):  # nearest take, exact tuning by resampling
    x, base = min(takes.values(), key=lambda t: abs(np.log2(hz/t[1])))
    rate = hz/base; return np.interp(np.arange(0, len(x)-1, rate), np.arange(len(x)), x)
def short(y, ms=650):
    n = int(ms/1000*sr); y = y[:n].copy(); f = int(0.25*n); y[-f:] *= np.linspace(1, 0, f)**2; return y
C5 = 523.25; targets = [C5*2**(s/12) for s in [0, 3, 5, 7, 10, 12]]
bed = music[int(40*sr):int(40*sr)+24*sr]*0.45*0.5; out = bed.copy(); t = 1.0
for hz in targets:
    ring = note(hz); s = short(ring)
    for y, vol, dt in [(s, 0.28, 0), (s, 0.55, 1.0), (ring, 0.8, 2.2), (ring, 0.8*0.3, 2.58)]:
        y = y*vol*0.8; a = int((t+dt)*sr); out[a:a+len(y)] += y[:max(0, len(out)-a)]
    t += 3.3
wavfile.write(f"{R}/ab-C-elevenlabs-piano-Cminor.wav", sr, (out*2.2*32767).clip(-32767, 32767).astype(np.int16))
print('peak', round(float(np.abs(out*2.2).max()), 2))
