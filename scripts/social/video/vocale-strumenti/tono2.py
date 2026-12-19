import sys, subprocess, numpy as np, json
def carica(f):
  raw=subprocess.check_output(['ffmpeg','-v','error','-i',f,'-ac','1','-ar','16000','-f','s16le','-'])
  return np.frombuffer(raw,np.int16).astype(float)/32768
for f in sys.argv[1:]:
  x=carica(f); w=640; f0=[]; t=[]
  for i in range(0,len(x)-w,160):
    s=x[i:i+w]; r=np.sqrt((s**2).mean())
    if r<0.02: continue
    s=s-s.mean(); c=np.correlate(s,s,'full')[w-1:]
    lo,hi=16000//450,16000//80
    k=lo+np.argmax(c[lo:hi])
    if c[k]>0.6*c[0]: f0.append(16000/k); t.append(i/16000)
  f0=np.array(f0); st=12*np.log2(f0/np.median(f0))
  # parole al secondo
  j=json.load(open(f.replace('.mp3','.json'))) if f.endswith('.mp3') else None
  wps=len(j['parole'])/j['durata'] if j else 0
  print(f, 'mediana %.0f Hz  p10-p90 %.1f st  p5-p95 %.1f st  parole/s %.2f' % (np.median(f0), np.percentile(st,90)-np.percentile(st,10), np.percentile(st,95)-np.percentile(st,5), wps))
