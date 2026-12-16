"""Victory outro: a short, soft piano phrase composed offline from the tuned ElevenLabs piano takes,
closing on a C-G-Bb-D chord. Every note is in C minor; the phrase only gets quieter.
Writes three variants (standalone) and the simulated level with each, music at -4 dB."""
import sys, pathlib, importlib.util, numpy as np
from scipy.io import wavfile
spec = importlib.util.spec_from_file_location('sim', pathlib.Path(__file__).with_name('levelsim_lib.py')); sim = importlib.util.module_from_spec(spec); spec.loader.exec_module(sim)
S, R = sys.argv[1], pathlib.Path(sys.argv[2]); sr = sim.sr
NOTE = {'C4': 261.63, 'G4': 392.0, 'Bb4': 466.16, 'C5': 523.25, 'D5': 587.33, 'Eb5': 622.25, 'F5': 698.46, 'G5': 783.99}
CHORD = [('C4', 0.0, .17), ('G4', .05, .14), ('Bb4', .10, .12), ('D5', .15, .11)]   # rolled gently, softer upward
VARIANTS = {   # (note, start s, gain): a slow phrase at ~55 BPM that only gets quieter, then the chord
    'A-descending': [('G5', 0.0, .42), ('F5', .62, .38), ('Eb5', 1.24, .35), ('D5', 1.86, .32)],
    'B-arch':       [('C5', 0.0, .40), ('Eb5', .62, .37), ('G5', 1.24, .34), ('F5', 1.96, .30)],
    'C-sparse':     [('Bb4', 0.0, .40), ('D5', .82, .36), ('C5', 1.64, .33)],
}
def outro(phrase):
    chord_at = phrase[-1][1] + 0.78; out = np.zeros(int((chord_at + 4.5)*sr))
    for n, at, gn in phrase + [(n, chord_at + dt, gn) for n, dt, gn in CHORD]:
        y = sim.note(sim.rings, NOTE[n])*gn; s = int(at*sr); out[s:s+len(y)] += y[:len(out)-s]
    f = int(1.2*sr); out[-f:] *= np.linspace(1, 0, f)**2
    return out/np.abs(out).max()*0.45
for name, ph in VARIANTS.items():
    y = outro(ph); wavfile.write(R/f'outro-{name}.wav', sr, (y*32767).astype(np.int16))
    sim.render(R/f'level-sim-outro-{name}.wav', music_level=0.316, win=y, win_gain=1.0)
    print(name, f'{len(y)/sr:.1f}s')
