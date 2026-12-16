"""Level demo over a candidate music track, loudness-matched to music-stele, plus a phone-speaker version
(high-pass 300 Hz). Usage: python musicsim.py <dir with <name>-44100.json and music-stele-44100.json> <out dir> <name...>"""
import json, base64, sys, pathlib, shutil, importlib.util, numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt
src, out = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
def pcm(name):
    j = json.load(open(src / f'{name}-44100.json')); return np.frombuffer(base64.b64decode(j['pcm']), dtype=np.int16).astype(np.float32) / 32767
rms = lambda x: np.sqrt(np.mean(x[x != 0] ** 2))
ref = rms(pcm('music-stele'))
here = pathlib.Path(__file__).parent
for name in sys.argv[3:]:
    x = pcm(name); x = x * ref / rms(x)                                     # same loudness as music-stele
    work = src / f'sim-{name}'; work.mkdir(exist_ok=True)
    b64 = base64.b64encode((x.clip(-1, 1) * 32767).astype(np.int16).tobytes()).decode()
    (work / 'music-stele-44k.json').write_text(json.dumps({'pcm': b64}))
    sys.argv = ['levelsim_lib', str(work), str(out)]
    spec = importlib.util.spec_from_file_location(f'sim_{name}', here / 'levelsim_lib.py'); sim = importlib.util.module_from_spec(spec); spec.loader.exec_module(sim)
    spec2 = importlib.util.spec_from_file_location(f'outro_{name}', here / 'outro.py')
    # outro A, built the same way as the approved demo
    outro_src = (here / 'outro.py').read_text(encoding='utf-8').split('for name, ph in VARIANTS.items():')[0]
    ns = {'__file__': str(here / 'outro.py')}; sys.argv = ['outro', str(work), str(out)]; exec(outro_src, ns)
    win = ns['outro'](ns['VARIANTS']['A-descending'])
    path = out / f'suno-{name}-level-sim.wav'
    sim.render(path, music_level=0.316, win=win, win_gain=1.0)
    r, y = wavfile.read(path); y = y.astype(np.float32) / 32767
    phone = sosfilt(butter(4, 300, 'highpass', fs=r, output='sos'), y)
    wavfile.write(out / f'suno-{name}-level-sim-phone.wav', r, (phone / np.abs(y).max() * 0.7 * 32767).astype(np.int16))
    print(name, 'ok')
