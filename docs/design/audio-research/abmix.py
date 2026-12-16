import json,base64,sys,numpy as np
from scipy.io import wavfile
S,R=sys.argv[1],sys.argv[2]
j=json.load(open(f"{S}/music-stele-44k.json")); sr=44100
music=np.frombuffer(base64.b64decode(j['pcm']),dtype=np.int16).astype(np.float32)/32767
def load(p):
    r,x=wavfile.read(p); x=x.astype(np.float32); x/= (32767 if x.max()>1.5 else 1); 
    if x.ndim>1: x=x.mean(1)
    if r!=sr: x=np.interp(np.arange(0,len(x),r/sr),np.arange(len(x)),x)
    return x
kal=load(f"{R}/kalimba.wav"); ring=load(f"{R}/kalimba-ring.wav")  # both at D5 = 587.33 Hz
def pitched(x,rate): return np.interp(np.arange(0,len(x)-1,rate),np.arange(len(x)),x)
start=int(40*sr); dur=24; bed=music[start:start+dur*sr]*0.45*0.5
def make(semis,root_rate):
    out=bed.copy(); t=1.0
    for i,s in enumerate(semis):
        r=root_rate*2**(s/12)
        for snd,vol,dt in [(kal,0.28,0),(kal,0.55,1.0),(ring,0.8,2.2),(ring,0.8*0.3,2.2+0.38)]:  # lift, place, snap on target, echo
            y=pitched(snd,r)*vol*0.8; a=int((t+dt)*sr); out[a:a+len(y)]+=y[:max(0,len(out)-a)]
        t+=3.3
    return out
A=make([0,4,7,12,16,19],1.0)                       # current: D major from D5
B=make([0,3,5,7,10,12],523.25/587.33)               # proposed: C minor pentatonic from C5, one octave
for name,x in [('A-current-Dmajor',A),('B-proposed-Cminor-pentatonic',B)]:
    x=x*2.2  # same listening gain for A and B
    wavfile.write(f"{R}/ab-{name}.wav",sr,(x*32767).astype(np.int16)); print(name,round(len(x)/sr,1),'s peak',round(float(np.abs(x).max()),2))
