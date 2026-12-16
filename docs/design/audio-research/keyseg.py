import json,base64,sys,numpy as np
from scipy import signal
N=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B']
maj=np.array([6.35,2.23,3.48,2.33,4.38,4.09,2.52,5.19,2.39,3.66,2.29,2.88]);mnr=np.array([6.33,2.68,3.52,5.38,2.60,3.53,2.54,4.75,3.98,2.69,3.34,3.17])
for n in sys.argv[2:]:
    j=json.load(open(f"{sys.argv[1]}/{n}.json")); sr=j['sr']; x=np.frombuffer(base64.b64decode(j['pcm']),dtype=np.int16).astype(np.float32)/32767
    f,t,Z=signal.stft(x,sr,nperseg=8192,noverlap=4096); M=np.abs(Z)**2
    m=(f>60)&(f<2000); pc=np.round(69+12*np.log2(f[m]/440)).astype(int)%12
    # tuning offset in cents
    cents=(69+12*np.log2(f[m]/440))-np.round(69+12*np.log2(f[m]/440)); w=M[m].sum(1); tune=np.average(cents,weights=w)*100
    seg=int(30*sr/4096); out=[]
    for s in range(0,M.shape[1],seg):
        ch=np.array([M[m][pc==k][:,s:s+seg].sum() for k in range(12)]); ch/=ch.sum()
        sc=max([(np.corrcoef(np.roll(maj,k),ch)[0,1],N[k]) for k in range(12)]+[(np.corrcoef(np.roll(mnr,k),ch)[0,1],N[k]+'m') for k in range(12)])
        out.append(f"{sc[1]}({sc[0]:.2f})")
    # D major scale membership share
    ch=np.array([M[m][pc==k].sum() for k in range(12)]); ch/=ch.sum()
    dmaj=[2,4,6,7,9,11,1]; print(n,'tuning offset ~%.0f cents (rough)'%tune,'| per 30s:',' '.join(out),'| energy on D-major notes: %.0f%%'%(100*ch[dmaj].sum()),'| on C-minor notes: %.0f%%'%(100*ch[[0,2,3,5,7,8,10]].sum()),'| on G-major: %.0f%%'%(100*ch[[7,9,11,0,2,4,6]].sum()))
