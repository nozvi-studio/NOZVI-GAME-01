import json,base64,sys,numpy as np
from scipy import signal
NOTES=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B']
maj=np.array([6.35,2.23,3.48,2.33,4.38,4.09,2.52,5.19,2.39,3.66,2.29,2.88]);mnr=np.array([6.33,2.68,3.52,5.38,2.60,3.53,2.54,4.75,3.98,2.69,3.34,3.17])
for n in sys.argv[2:]:
    j=json.load(open(f"{sys.argv[1]}/{n}.json")); sr=j['sr']
    x=np.frombuffer(base64.b64decode(j['pcm']),dtype=np.int16).astype(np.float32)/32767
    rms=np.sqrt(np.mean(x**2)); db=lambda v:20*np.log10(max(v,1e-9))
    # 400ms windows loudness envelope
    w=int(.4*sr); env=np.array([np.sqrt(np.mean(x[i:i+w]**2)) for i in range(0,len(x)-w,w)]); envdb=20*np.log10(env+1e-9); act=envdb[envdb>envdb.max()-40]
    f,P=signal.welch(x,sr,nperseg=8192); P=P/P.sum()
    bands=[(20,60),(60,150),(150,300),(300,600),(600,1200),(1200,2500),(2500,5000),(5000,11000)]
    be={f"{a}-{b}":round(100*P[(f>=a)&(f<b)].sum(),1) for a,b in bands}
    cent=(f*P).sum(); roll=f[np.searchsorted(np.cumsum(P),0.85)]
    # chroma
    f2,t2,Z=signal.stft(x,sr,nperseg=8192,noverlap=4096); M=np.abs(Z); ch=np.zeros(12)
    m=(f2>60)&(f2<2000); midi=69+12*np.log2(f2[m]/440); pc=np.round(midi).astype(int)%12
    for k in range(12): ch[k]=(M[m][pc==k]**2).sum()
    ch/=ch.sum(); sc=[]
    for k in range(12):
        sc.append((np.corrcoef(np.roll(maj,k),ch)[0,1],NOTES[k]+' major')); sc.append((np.corrcoef(np.roll(mnr,k),ch)[0,1],NOTES[k]+' minor'))
    sc.sort(reverse=True)
    # tempo via onset envelope autocorrelation
    hop=512; f3,t3,Z3=signal.stft(x,sr,nperseg=2048,noverlap=2048-hop); S3=np.log1p(np.abs(Z3)); flux=np.maximum(0,np.diff(S3,axis=1)).sum(0); flux-=flux.mean()
    ac=np.correlate(flux,flux,'full')[len(flux)-1:]; fps=sr/hop; lags=np.arange(len(ac))/fps; bpm=60/lags[1:]
    sel=(bpm>40)&(bpm<180); cand=bpm[sel][np.argsort(ac[1:][sel])[::-1][:5]]
    # onset density: peaks in flux per second
    pk,_=signal.find_peaks(flux,height=flux.std()*1.5,distance=int(fps*0.1))
    print(json.dumps({'track':n,'duration_s':round(j['duration'],1),'channels':j['channels'],'source_sr':j['sampleRate'],'peak_dbfs':round(db(j['peak']),1),
      'rms_dbfs':round(db(rms),1),'crest_db':round(db(j['peak'])-db(rms),1),'dynamic_range_p95_p10_db':round(np.percentile(act,95)-np.percentile(act,10),1),
      'band_energy_pct':be,'spectral_centroid_hz':round(cent),'rolloff85_hz':round(roll),'chroma_top':[NOTES[i] for i in np.argsort(ch)[::-1][:6]],
      'key_candidates':[(k,round(float(v),2)) for v,k in sc[:3]],'tempo_candidates_bpm':[round(float(b),1) for b in cand],'onsets_per_s':round(len(pk)/j['duration'],2),
      'intro_fade_s':round(float(np.argmax(envdb>envdb.max()-12))*0.4,1),'tail_fade_s':round((len(envdb)-np.where(envdb>envdb.max()-12)[0][-1])*0.4,1)},ensure_ascii=False,default=float))
